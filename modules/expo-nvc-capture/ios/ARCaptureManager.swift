import ARKit
import AVFoundation
import ExpoModulesCore
import UIKit

enum ARCaptureError: Error, LocalizedError {
  case alreadyRecording
  case notRecording
  case writerNotReady
  case exportFailed(String)

  var errorDescription: String? {
    switch self {
    case .alreadyRecording:
      return "Recording is already in progress."
    case .notRecording:
      return "No active recording session."
    case .writerNotReady:
      return "Video writer is not ready."
    case .exportFailed(let message):
      return message
    }
  }
}

struct PoseSample {
  let timestampSec: Double
  let transform: [[Double]]
}

/// A take as stopRecording hands it over to be saved, read under the capture lock.
private struct RecordedTake {
  let captureId: String
  let directory: URL
  let videoURL: URL
  let writer: AVAssetWriter?
  let videoInput: AVAssetWriterInput?
  let poses: [PoseSample]
}

private enum FrameOutcome {
  case notRecording
  case skipped
  case recorded(timestampSec: Double)
}

private struct CaptureZoneMetrics {
  let pathLengthM: Double
  let horizontalSpanXM: Double
  let horizontalSpanZM: Double
  let maxHorizontalSpanM: Double
  let yawCoverageDeg: Double
}

private enum CaptureZoneAnalyzer {
  // Keep in sync with MAP_ZONE_MAX_M in src/res/constants.ts
  static let mapZoneMaxM: Float = 0.8

  static func analyze(from samples: [PoseSample]) -> CaptureZoneMetrics {
    guard !samples.isEmpty else {
      return CaptureZoneMetrics(
        pathLengthM: 0,
        horizontalSpanXM: 0,
        horizontalSpanZM: 0,
        maxHorizontalSpanM: 0,
        yawCoverageDeg: 0
      )
    }

    let positions = samples.map { cameraPosition(from: $0.transform) }
    let xs = positions.map(\.x)
    let zs = positions.map(\.z)

    var pathLengthM = 0.0
    for index in 1..<positions.count {
      let previous = positions[index - 1]
      let current = positions[index]
      pathLengthM += hypot(current.x - previous.x, current.z - previous.z)
    }

    let horizontalSpanXM = (xs.max() ?? 0) - (xs.min() ?? 0)
    let horizontalSpanZM = (zs.max() ?? 0) - (zs.min() ?? 0)

    var yawCoverageDeg = 0.0
    for index in 1..<samples.count {
      yawCoverageDeg += angleBetween2D(
        horizontalForward(from: samples[index - 1].transform),
        horizontalForward(from: samples[index].transform)
      )
    }

    return CaptureZoneMetrics(
      pathLengthM: pathLengthM,
      horizontalSpanXM: horizontalSpanXM,
      horizontalSpanZM: horizontalSpanZM,
      maxHorizontalSpanM: max(horizontalSpanXM, horizontalSpanZM),
      yawCoverageDeg: yawCoverageDeg
    )
  }

  static func payload(from metrics: CaptureZoneMetrics) -> [String: Any] {
    [
      "pathLengthM": metrics.pathLengthM,
      "horizontalSpanXM": metrics.horizontalSpanXM,
      "horizontalSpanZM": metrics.horizontalSpanZM,
      "maxHorizontalSpanM": metrics.maxHorizontalSpanM,
      "yawCoverageDeg": metrics.yawCoverageDeg,
    ]
  }

  private static func cameraPosition(from transform: [[Double]]) -> (x: Double, y: Double, z: Double) {
    (transform[0][3], transform[1][3], transform[2][3])
  }

  private static func horizontalForward(from transform: [[Double]]) -> (x: Double, z: Double) {
    let forwardX = -transform[0][2]
    let forwardZ = -transform[2][2]
    let length = hypot(forwardX, forwardZ)
    if length < 1e-6 {
      return (0, 1)
    }
    return (forwardX / length, forwardZ / length)
  }

  private static func angleBetween2D(
    _ left: (x: Double, z: Double),
    _ right: (x: Double, z: Double)
  ) -> Double {
    let dot = left.x * right.x + left.z * right.z
    let clamped = min(1, max(-1, dot))
    return acos(clamped) * 180 / .pi
  }
}

final class ARCaptureManager: NSObject {
  static let shared = ARCaptureManager()

  private weak var renderingView: ARSCNView?
  private var currentConfiguration: ARWorldTrackingConfiguration?

  // Frames arrive on the SceneKit render thread, startRecording and stopRecording run on the module
  // queue and getStatus on the JS thread. The take (isRecording, poses, video writer, depth), the
  // tracking state and the floor tracker are read and changed under this lock. Nothing inside it
  // calls SceneKit or the ARKit view, so it never waits for the render thread.
  private let captureLock = NSLock()

  // The zone guide, the session flag and the status throttle are shared by threads too: the
  // render thread moves the guide, the module queue locks and unlocks it for a take, the main
  // thread resets it with the session, and getStatus reads them on the JS thread. They are read
  // and changed under this lock. Off the render thread the scene graph is changed only under
  // SCNTransaction.lock, taken before this lock; the capture lock may be taken inside this one,
  // never the other way round.
  private let zoneLock = NSRecursiveLock()

  private(set) var isRecording = false
  // A stopped take whose files are still being written: no new take starts until it is saved.
  private var isSaving = false
  private var safetySquareEnabled = true
  private var invisibleWallsEnabled = true
  private(set) var trackingState: String = "notAvailable"
  private(set) var trackingReason: String = ""
  private(set) var trackingReasonCode: String = "unavailable"

  private var recordingStartTimestamp: TimeInterval = 0
  private var poseSamples: [PoseSample] = []
  private var lastPoseTimestamp: Double = -1

  private var assetWriter: AVAssetWriter?
  private var videoInput: AVAssetWriterInput?
  private var pixelBufferAdaptor: AVAssetWriterInputPixelBufferAdaptor?
  private var outputURL: URL?
  private var captureDirectory: URL?
  private var captureId: String = ""
  private var videoWidth: Int = 0
  private var videoHeight: Int = 0
  private(set) var sessionStarted = false

  private var zoneGuideNode: SCNNode?
  private var zoneGuideLocked = false
  private var lockedZoneTransform: simd_float4x4?
  /// ARKit's anchor where the zone was locked. Tracking corrects its drift by moving anchors with
  /// the real world, so the guide follows this one and stays on the floor during the walk; a node
  /// left at a fixed world transform slides away from the floor instead.
  private var zoneAnchor: ARAnchor?
  private static let zoneAnchorName = "nvc-zone"
  /// Dots over what the depth sensor has measured in the locked zone, while a take is recorded.
  private let coverage = ZoneCoverage()
  private var lastZoneGuideUpdate: TimeInterval = 0
  private var distanceFromZoneCenterM: Double?

  private var lastStatusEmitTime: TimeInterval = 0
  private var cachedZonePayload: [String: Any]?
  private var lastZoneMetricsUpdate: TimeInterval = 0
  private var lastTrackingStateKey = ""

  private static let statusEmitInterval: TimeInterval = 0.1
  private static let zoneMetricsInterval: TimeInterval = 0.25
  /// How long stopRecording waits for the video file to be finished.
  private static let finishWritingTimeout: DispatchTimeInterval = .seconds(10)

  /// capture_2026-11-16_143000 with Latin digits and the Gregorian calendar whatever the phone's
  /// region settings are, so the id always matches CAPTURE_ID_PATTERN in the app.
  private static let captureIdFormatter: DateFormatter = {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.dateFormat = "yyyy-MM-dd_HHmmss"
    return formatter
  }()

  /// The captures folder (a video of a place and its depth) stays on this phone: it is left out
  /// of iCloud and computer backups. A failure only leaves the backup setting as it was.
  private static func excludeFromBackup(_ folder: URL) {
    var url = folder
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? url.setResourceValues(values)
  }

  private let depthRecorder = DepthRecorder()
  private let floorTracker = FloorPlaneTracker()
  private var cameraIntrinsics: CameraIntrinsics?

  var onStatusUpdate: (([String: Any]) -> Void)?

  private override init() {
    super.init()
    // Captures recorded before this setting existed are covered at app start, not at the next take.
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
    let capturesRoot = documents.appendingPathComponent("captures", isDirectory: true)
    if FileManager.default.fileExists(atPath: capturesRoot.path) {
      Self.excludeFromBackup(capturesRoot)
    }
  }

  @discardableResult
  private func withCaptureLock<T>(_ body: () throws -> T) rethrows -> T {
    captureLock.lock()
    defer { captureLock.unlock() }
    return try body()
  }

  @discardableResult
  private func withZoneLock<T>(_ body: () throws -> T) rethrows -> T {
    zoneLock.lock()
    defer { zoneLock.unlock() }
    return try body()
  }

  /// A change of the scene graph made off the render thread: SceneKit's lock, then the zone lock.
  private func changingScene<T>(_ body: () throws -> T) rethrows -> T {
    SCNTransaction.lock()
    defer { SCNTransaction.unlock() }
    return try withZoneLock(body)
  }

  /// Seconds into the take being recorded, 0 when nothing is recorded.
  private func currentDurationSec() -> Double {
    withCaptureLock { isRecording ? max(0, lastPoseTimestamp) : 0 }
  }

  private func setTracking(state: String, reason: String, code: String) {
    withCaptureLock {
      trackingState = state
      trackingReason = reason
      trackingReasonCode = code
    }
  }

  func bindRenderingView(_ view: ARSCNView) {
    renderingView = view
    view.automaticallyUpdatesLighting = true
    view.antialiasingMode = .multisampling4X

    let savedLockedTransform = withZoneLock { zoneGuideLocked ? lockedZoneTransform : nil }
    resetZoneGuideNode()
    view.scene = SCNScene()

    if let savedLockedTransform {
      changingScene {
        placeZoneGuide(at: savedLockedTransform, in: view, emit: false)
        applyZoneGuideStyle(locked: true)
      }
    }

    try? startSessionOnMainThread(forceRestart: !withZoneLock { sessionStarted })
  }

  func unbindRenderingView(_ view: ARSCNView) {
    guard renderingView === view else {
      return
    }

    renderingView = nil
    resetZoneGuideNode()
    view.session.pause()
    withZoneLock { sessionStarted = false }
    setTracking(state: "notAvailable", reason: "Camera preview hidden", code: "preview_hidden")
    emitStatus(durationSec: 0)
  }

  func resumeSessionIfNeeded() {
    guard renderingView != nil else {
      return
    }

    try? startSessionOnMainThread(forceRestart: false)
  }

  func handleViewLayout() {
    guard let view = renderingView, view.bounds.width > 1, view.bounds.height > 1 else {
      return
    }

    try? startSessionOnMainThread(forceRestart: !withZoneLock { sessionStarted })
  }

  private func makeConfiguration() -> ARWorldTrackingConfiguration {
    let configuration = ARWorldTrackingConfiguration()
    configuration.worldAlignment = .gravity
    configuration.planeDetection = [.horizontal, .vertical]

    // Smoothed depth is more stable across frames, which matters for multi-view fusion.
    if ARWorldTrackingConfiguration.supportsFrameSemantics(.smoothedSceneDepth) {
      configuration.frameSemantics.insert(.smoothedSceneDepth)
    } else if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
      configuration.frameSemantics.insert(.sceneDepth)
    }

    return configuration
  }

  private func startSessionOnMainThread(forceRestart: Bool) throws {
    if !Thread.isMainThread {
      DispatchQueue.main.async { [weak self] in
        try? self?.startSessionOnMainThread(forceRestart: forceRestart)
      }
      return
    }

    guard let view = renderingView else {
      setTracking(state: "notAvailable", reason: "Waiting for camera preview", code: "waiting_preview")
      emitStatus(durationSec: 0)
      return
    }

    ensureCameraAccess { [weak self] granted in
      guard let self else {
        return
      }

      if !granted {
        self.setTracking(state: "notAvailable", reason: "Camera permission denied", code: "permission_denied")
        self.emitStatus(durationSec: 0)
        return
      }

      let configuration = self.currentConfiguration ?? self.makeConfiguration()
      self.currentConfiguration = configuration

      let options: ARSession.RunOptions = forceRestart
        ? [.resetTracking, .removeExistingAnchors]
        : []

      if forceRestart {
        // Tracking restarts in a new world: a floor found before is in other coordinates.
        self.withCaptureLock { self.floorTracker.reset() }
        if !self.withZoneLock({ self.zoneGuideLocked }) {
          self.resetZoneGuideNode()
        }
      }

      view.session.run(configuration, options: options)
      self.withZoneLock { self.sessionStarted = true }
      self.setTracking(state: "limited", reason: "Initializing tracking", code: "initializing")
      self.emitStatus(durationSec: self.currentDurationSec())
    }
  }

  private func ensureCameraAccess(completion: @escaping (Bool) -> Void) {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      completion(true)
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { granted in
        DispatchQueue.main.async {
          completion(granted)
        }
      }
    default:
      completion(false)
    }
  }

  func cameraPermissionStatus() -> String {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      return "granted"
    default:
      return "denied"
    }
  }

  func requestCameraPermission(completion: @escaping (String) -> Void) {
    ensureCameraAccess { granted in
      completion(granted ? "granted" : "denied")
    }
  }

  func startRecording(safetySquare: Bool = true, invisibleWalls: Bool = true) throws {
    guard withZoneLock({ sessionStarted }) else {
      throw ARCaptureError.exportFailed("Start AR session before recording.")
    }
    try withCaptureLock {
      // The take before is still being saved: its files and its zone are not free yet.
      guard !isRecording, !isSaving else {
        throw ARCaptureError.alreadyRecording
      }
    }

    // The guide is placed if the user has not seen it yet, then locked where it is. This runs on
    // the module queue, so the scene graph is changed under SceneKit's lock.
    let view = renderingView
    let locked: simd_float4x4? = changingScene {
      if zoneGuideNode == nil, let view, let frame = view.session.currentFrame,
        let transform = findHorizontalPlaneTransform(in: frame, session: view.session) {
        placeZoneGuide(at: transform, in: view, emit: false)
      }
      guard let lockTransform = zoneGuideNode?.simdTransform else {
        return nil
      }
      zoneGuideLocked = true
      lockedZoneTransform = lockTransform
      zoneGuideNode?.simdTransform = lockTransform
      applyZoneGuideStyle(locked: true)
      return lockTransform
    }
    guard let locked else {
      throw ARCaptureError.exportFailed(
        "Aim at the surface until the AR zone appears, then tap Record."
      )
    }
    if let view {
      let anchor = ARAnchor(name: Self.zoneAnchorName, transform: locked)
      view.session.add(anchor: anchor)
      withZoneLock { zoneAnchor = anchor }
    }
    coverage.reset()

    let newCaptureId = "capture_\(Self.captureIdFormatter.string(from: Date()))"
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
    let directory = documents.appendingPathComponent("captures", isDirectory: true)
      .appendingPathComponent(newCaptureId, isDirectory: true)

    do {
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      Self.excludeFromBackup(directory.deletingLastPathComponent())
      try withCaptureLock {
        try depthRecorder.begin(in: directory)
        safetySquareEnabled = safetySquare
        invisibleWallsEnabled = invisibleWalls
        captureId = newCaptureId
        captureDirectory = directory
        outputURL = directory.appendingPathComponent("video.mp4")
        poseSamples.removeAll(keepingCapacity: true)
        lastPoseTimestamp = -1
        recordingStartTimestamp = 0
        cameraIntrinsics = nil
        cachedZonePayload = nil
        lastZoneMetricsUpdate = 0
        assetWriter = nil
        videoInput = nil
        pixelBufferAdaptor = nil
        isRecording = true
      }
    } catch {
      try? FileManager.default.removeItem(at: directory)
      unlockZoneGuide()
      throw error
    }

    emitStatus(durationSec: 0, force: true)
  }

  func stopRecording() throws -> [String: Any] {
    let take = try withCaptureLock { () throws -> RecordedTake in
      guard isRecording else {
        throw ARCaptureError.notRecording
      }
      isRecording = false
      guard let captureDirectory, let outputURL else {
        throw ARCaptureError.exportFailed("Capture directory is missing.")
      }
      isSaving = true
      return RecordedTake(
        captureId: captureId,
        directory: captureDirectory,
        videoURL: outputURL,
        writer: assetWriter,
        videoInput: videoInput,
        poses: poseSamples
      )
    }

    // Whatever happens below, the next take starts with a free zone guide, and only once this one
    // is saved. The deferred block runs after saveTake, which still reads the locked zone for
    // metadata.json.
    defer {
      unlockZoneGuide()
      withCaptureLock { isSaving = false }
    }

    do {
      return try saveTake(take)
    } catch {
      // A take that cannot be saved leaves nothing behind on the phone.
      withCaptureLock { depthRecorder.reset() }
      try? FileManager.default.removeItem(at: take.directory)
      throw error
    }
  }

  /// Finishes the video, then writes poses.json, depth/index.json and metadata.json of a take.
  /// A take shorter than the app's minimum is still saved: the app explains why it cannot make a
  /// map and shows how to scan again.
  private func saveTake(_ take: RecordedTake) throws -> [String: Any] {
    guard take.poses.count >= 2 else {
      if take.writer?.status == .writing {
        take.writer?.cancelWriting()
      }
      throw ARCaptureError.exportFailed("Need at least 2 pose frames. Move slowly and retry.")
    }

    if let writer = take.writer, writer.status == .writing {
      take.videoInput?.markAsFinished()
      let group = DispatchGroup()
      group.enter()
      writer.finishWriting {
        group.leave()
      }
      _ = group.wait(timeout: .now() + Self.finishWritingTimeout)
    }
    guard take.writer?.status == .completed else {
      throw ARCaptureError.exportFailed("The video could not be saved. Record the spot again.")
    }

    let directory = take.directory
    let durationSec = take.poses.last?.timestampSec ?? 0
    let posesPayload: [String: Any] = [
      "schema_version": "1.0.0",
      "coordinate_system": [
        "up_axis": "Y",
        "units": "meters",
        "convention": "camera_to_world",
      ],
      "source": "arkit",
      "frames": take.poses.map { sample in
        [
          "timestamp_sec": sample.timestampSec,
          "transform": sample.transform,
        ]
      },
    ]

    let posesURL = directory.appendingPathComponent("poses.json")
    let posesData = try JSONSerialization.data(withJSONObject: posesPayload, options: [.prettyPrinted, .sortedKeys])
    try posesData.write(to: posesURL)

    let depthSummary = try depthRecorder.finish()
    let intrinsics = cameraIntrinsics ?? CameraIntrinsics(
      fx: 0,
      fy: 0,
      cx: Double(videoWidth) / 2,
      cy: Double(videoHeight) / 2,
      width: videoWidth,
      height: videoHeight
    )
    let videoFps = durationSec > 0 ? Double(take.poses.count) / durationSec : 0
    let (floorPayload, floorDetected) = withCaptureLock { (floorTracker.payload, floorTracker.isDetected) }

    let metadataURL = directory.appendingPathComponent("metadata.json")
    var metadata: [String: Any] = [
      "capture_mode": "map_zone",
      "device_model": UIDevice.current.model,
      "os_version": "iOS \(UIDevice.current.systemVersion)",
      "video_fps": videoFps,
      "video_width": videoWidth,
      "video_height": videoHeight,
      "duration_sec": durationSec,
      "horizontal_fov_deg": intrinsics.horizontalFovDeg,
      "safety_square": safetySquareEnabled,
      "invisible_walls": invisibleWallsEnabled,
      "camera_intrinsics": intrinsics.payload,
      "recorded_at": ISO8601DateFormatter().string(from: Date()),
    ]

    if let floorPayload {
      metadata["floor_plane"] = floorPayload
    }

    if let zonePayload = zoneAnchorPayload() {
      metadata["zone_anchor"] = zonePayload
    }

    if let depthSummary {
      var depthPayload: [String: Any] = [
        "available": true,
        "source": depthSummary.source,
        "format": "float32_le",
        "units": "meters",
        "width": depthSummary.width,
        "height": depthSummary.height,
        "frame_count": depthSummary.frameCount,
        "index": depthSummary.indexRelativePath,
      ]
      if let depthIntrinsics = depthSummary.intrinsics {
        depthPayload["intrinsics"] = depthIntrinsics.payload
      }
      metadata["depth"] = depthPayload
    } else {
      metadata["depth"] = ["available": false]
    }

    let metadataData = try JSONSerialization.data(withJSONObject: metadata, options: [.prettyPrinted, .sortedKeys])
    try metadataData.write(to: metadataURL)

    var result: [String: Any] = [
      "captureId": take.captureId,
      "directory": directory.path,
      "videoPath": take.videoURL.path,
      "posesPath": posesURL.path,
      "metadataPath": metadataURL.path,
      "durationSec": durationSec,
      "poseCount": take.poses.count,
      "depthFrameCount": depthSummary?.frameCount ?? 0,
      "floorDetected": floorDetected,
    ]

    if let depthSummary {
      result["depthIndexPath"] = directory.appendingPathComponent(depthSummary.indexRelativePath).path
    }

    emitStatus(durationSec: durationSec, force: true)
    return result
  }

  private func unlockZoneGuide() {
    let anchor: ARAnchor? = changingScene {
      zoneGuideLocked = false
      lockedZoneTransform = nil
      applyZoneGuideStyle(locked: false)
      coverage.node.removeFromParentNode()
      defer { zoneAnchor = nil }
      return zoneAnchor
    }
    coverage.reset()
    if let anchor {
      renderingView?.session.remove(anchor: anchor)
    }
  }

  private var lastProcessedFrameTimestamp: TimeInterval = 0

  func processFrame(_ frame: ARFrame) {
    guard frame.timestamp != lastProcessedFrameTimestamp else {
      return
    }
    lastProcessedFrameTimestamp = frame.timestamp

    updateTrackingState(frame.camera.trackingState)
    updateZoneGuide(from: frame, in: renderingView)
    followZoneAnchor(in: frame)
    updateCoverage(with: frame)
    updateDistanceFromZoneCenter(from: frame)
    withCaptureLock { floorTracker.update(with: frame.anchors) }

    switch recordFrame(frame) {
    case .notRecording:
      emitStatus(durationSec: 0)
    case .recorded(let timestampSec):
      emitStatus(durationSec: timestampSec)
    case .skipped:
      break
    }
  }

  /// Adds the frame to the take: its pose, the video frame and, five times a second, depth.
  private func recordFrame(_ frame: ARFrame) -> FrameOutcome {
    withCaptureLock {
      guard isRecording else {
        return .notRecording
      }

      if recordingStartTimestamp == 0 {
        recordingStartTimestamp = frame.timestamp
      }

      let timestampSec = max(0, frame.timestamp - recordingStartTimestamp)
      if lastPoseTimestamp >= 0 && timestampSec <= lastPoseTimestamp {
        return .skipped
      }

      lastPoseTimestamp = timestampSec
      poseSamples.append(
        PoseSample(timestampSec: timestampSec, transform: Self.transformToRowMajor(frame.camera.transform))
      )

      if cameraIntrinsics == nil {
        cameraIntrinsics = CameraIntrinsics(camera: frame.camera)
      }

      do {
        try appendVideoFrame(from: frame, timestampSec: timestampSec)
      } catch {
        NSLog("Failed to append AR video frame: \(error.localizedDescription)")
      }

      depthRecorder.record(frame: frame, timestampSec: timestampSec)
      return .recorded(timestampSec: timestampSec)
    }
  }

  private func updateTrackingState(_ state: ARCamera.TrackingState) {
    let (name, reason, code) = Self.describe(state)
    setTracking(state: name, reason: reason, code: code)

    let key = "\(name)|\(reason)"
    if key != lastTrackingStateKey {
      lastTrackingStateKey = key
      emitStatus(durationSec: currentDurationSec(), force: true)
    }
  }

  /// The tracking state as the app reads it: state, a text for logs and a stable reason code.
  private static func describe(_ state: ARCamera.TrackingState) -> (String, String, String) {
    switch state {
    case .normal:
      return ("normal", "", "")
    case .limited(.initializing):
      return ("limited", "Initializing tracking", "initializing")
    case .limited(.excessiveMotion):
      return ("limited", "Move slower", "excessive_motion")
    case .limited(.insufficientFeatures):
      return ("limited", "Point camera at textured surfaces", "insufficient_features")
    case .limited(.relocalizing):
      return ("limited", "Relocalizing", "relocalizing")
    case .limited:
      return ("limited", "Limited tracking", "limited_unknown")
    case .notAvailable:
      return ("notAvailable", "Tracking unavailable", "unavailable")
    }
  }

  private func appendVideoFrame(from frame: ARFrame, timestampSec: Double) throws {
    guard let outputURL else {
      throw ARCaptureError.writerNotReady
    }

    let pixelBuffer = frame.capturedImage
    let width = CVPixelBufferGetWidth(pixelBuffer)
    let height = CVPixelBufferGetHeight(pixelBuffer)

    if assetWriter == nil {
      videoWidth = width
      videoHeight = height
      let writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
      let settings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
      ]
      let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
      input.expectsMediaDataInRealTime = true

      let attributes: [String: Any] = [
        kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_420YpCbCr8BiPlanarFullRange),
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
      ]
      let adaptor = AVAssetWriterInputPixelBufferAdaptor(
        assetWriterInput: input,
        sourcePixelBufferAttributes: attributes
      )

      guard writer.canAdd(input) else {
        throw ARCaptureError.writerNotReady
      }
      writer.add(input)
      writer.startWriting()
      writer.startSession(atSourceTime: .zero)

      assetWriter = writer
      videoInput = input
      pixelBufferAdaptor = adaptor
    }

    guard
      let input = videoInput,
      let adaptor = pixelBufferAdaptor,
      input.isReadyForMoreMediaData
    else {
      return
    }

    let presentationTime = CMTime(seconds: timestampSec, preferredTimescale: 600)
    adaptor.append(pixelBuffer, withPresentationTime: presentationTime)
  }

  func currentStatus() -> [String: Any] {
    statusPayload(durationSec: currentDurationSec())
  }

  /// The status fields kept under the capture lock, read in one go. The zone metrics of a take are
  /// recomputed at most four times a second.
  private func lockedStatusPayload() -> [String: Any] {
    withCaptureLock {
      var payload: [String: Any] = [
        "isRecording": isRecording,
        "poseCount": poseSamples.count,
        "trackingState": trackingState,
        "trackingReason": trackingReason,
        "trackingReasonCode": trackingReasonCode,
        "depthFrameCount": depthRecorder.frameCount,
        "floorDetected": floorTracker.isDetected,
      ]
      if let floorY = floorTracker.floorPlane?.y {
        payload["floorY"] = floorY
      }

      guard isRecording, poseSamples.count >= 2 else {
        cachedZonePayload = nil
        return payload
      }
      let now = CACurrentMediaTime()
      if cachedZonePayload == nil || now - lastZoneMetricsUpdate >= Self.zoneMetricsInterval {
        lastZoneMetricsUpdate = now
        cachedZonePayload = CaptureZoneAnalyzer.payload(from: CaptureZoneAnalyzer.analyze(from: poseSamples))
      }
      payload["zone"] = cachedZonePayload
      return payload
    }
  }

  private func statusPayload(durationSec: Double) -> [String: Any] {
    var payload = lockedStatusPayload()
    payload["durationSec"] = durationSec
    payload["depthSupported"] = DepthRecorder.isSupported
    let zone = withZoneLock {
      (
        center: zoneCenterPayload(), distance: distanceFromZoneCenterM,
        locked: zoneGuideLocked, placed: zoneGuideNode != nil
      )
    }
    if let center = zone.center {
      payload["zoneCenter"] = center
    }
    if let distance = zone.distance {
      payload["distanceFromZoneCenterM"] = distance
    }
    payload["zoneLocked"] = zone.locked
    payload["zonePlaced"] = zone.placed
    return payload
  }

  private func emitStatus(durationSec: Double, force: Bool = false) {
    let now = CACurrentMediaTime()
    let due = withZoneLock { () -> Bool in
      if !force, now - lastStatusEmitTime < Self.statusEmitInterval {
        return false
      }
      lastStatusEmitTime = now
      return true
    }
    if due {
      onStatusUpdate?(statusPayload(durationSec: durationSec))
    }
  }

  /// Called on the main thread with the session.
  private func resetZoneGuideNode() {
    changingScene {
      zoneGuideNode?.removeFromParentNode()
      zoneGuideNode = nil
      distanceFromZoneCenterM = nil
    }
  }

  private func updateDistanceFromZoneCenter(from frame: ARFrame) {
    let recording = withCaptureLock { isRecording }
    withZoneLock {
      guard recording, let center = zoneCenterPayload(), center.count >= 3 else {
        distanceFromZoneCenterM = nil
        return
      }
      let camera = frame.camera.transform
      let cameraX = Double(camera.columns.3.x)
      let cameraZ = Double(camera.columns.3.z)
      let deltaX = cameraX - center[0]
      let deltaZ = cameraZ - center[2]
      distanceFromZoneCenterM = hypot(deltaX, deltaZ)
    }
  }

  /// On the render thread: while the zone is locked, the guide sits where ARKit now keeps the
  /// zone's anchor. The zone written to metadata.json stays the one locked at the start.
  private func followZoneAnchor(in frame: ARFrame) {
    withZoneLock {
      guard zoneGuideLocked, let id = zoneAnchor?.identifier,
        let anchor = frame.anchors.first(where: { $0.identifier == id }) else {
        return
      }
      zoneGuideNode?.simdTransform = anchor.transform
    }
  }

  /// On the render thread: while a take is recorded, the coverage takes this frame's depth a few
  /// times a second and its newest dots are shown on the locked guide.
  private func updateCoverage(with frame: ARFrame) {
    let recording = withCaptureLock { isRecording }
    withZoneLock {
      guard recording, zoneGuideLocked, let guide = zoneGuideNode else {
        return
      }
      if coverage.node.parent !== guide {
        guide.addChildNode(coverage.node)
      }
      coverage.consider(frame: frame, zoneToWorld: guide.simdTransform)
      coverage.applyPendingGeometry()
    }
  }

  private func updateZoneGuide(from frame: ARFrame?, in view: ARSCNView?) {
    guard let view, let frame else {
      return
    }
    let due = withZoneLock { !zoneGuideLocked && CACurrentMediaTime() - lastZoneGuideUpdate > 0.15 }
    guard due, frame.camera.trackingState != .notAvailable else {
      return
    }
    if let transform = findHorizontalPlaneTransform(in: frame, session: view.session) {
      placeZoneGuide(at: transform, in: view)
    }
  }

  /// The horizontal surface under the middle of the screen. The camera image fills the view
  /// centred, so the middle of the screen is the middle of the image: the query is made from the
  /// frame, without UIKit, and may run on any thread.
  private func findHorizontalPlaneTransform(in frame: ARFrame, session: ARSession) -> simd_float4x4? {
    let middle = CGPoint(x: 0.5, y: 0.5)
    let raycastTargets: [ARRaycastQuery.Target] = [
      .existingPlaneGeometry,
      .estimatedPlane,
      .existingPlaneInfinite,
    ]

    for target in raycastTargets {
      let query = frame.raycastQuery(from: middle, allowing: target, alignment: .horizontal)
      if let hit = session.raycast(query).first {
        return hit.worldTransform
      }
    }

    return nil
  }

  /// On the render thread, or off it inside changingScene. `emit` sends the new status at once.
  private func placeZoneGuide(at transform: simd_float4x4, in view: ARSCNView, emit: Bool = true) {
    let placed = withZoneLock { () -> Bool in
      guard !zoneGuideLocked else {
        return false
      }
      lastZoneGuideUpdate = CACurrentMediaTime()
      if zoneGuideNode == nil {
        zoneGuideNode = Self.makeZoneGuideNode(size: CaptureZoneAnalyzer.mapZoneMaxM)
        view.scene.rootNode.addChildNode(zoneGuideNode!)
        applyZoneGuideStyle(locked: zoneGuideLocked)
      } else if zoneGuideNode?.parent == nil {
        view.scene.rootNode.addChildNode(zoneGuideNode!)
      }
      zoneGuideNode?.simdTransform = transform
      zoneGuideNode?.isHidden = false
      return true
    }
    if placed && emit {
      emitStatus(durationSec: currentDurationSec(), force: true)
    }
  }

  private func zoneCenterPayload() -> [Double]? {
    guard let transform = withZoneLock({ lockedZoneTransform ?? zoneGuideNode?.simdTransform }) else {
      return nil
    }
    let center = transform * simd_float4(0, 0, 0, 1)
    return [Double(center.x), Double(center.y), Double(center.z)]
  }

  private func zoneAnchorPayload() -> [String: Any]? {
    let (transform, lockedAtStart) = withZoneLock {
      (lockedZoneTransform ?? zoneGuideNode?.simdTransform, lockedZoneTransform != nil)
    }
    guard let transform else {
      return nil
    }
    let center = transform * simd_float4(0, 0, 0, 1)
    return [
      "size_m": Double(CaptureZoneAnalyzer.mapZoneMaxM),
      "center": [Double(center.x), Double(center.y), Double(center.z)],
      "transform": Self.transformToRowMajor(transform),
      "source": "arkit_raycast",
      "locked_at_recording_start": lockedAtStart,
    ]
  }

  private func applyZoneGuideStyle(locked: Bool) {
    guard let guide = zoneGuideNode else {
      return
    }

    let borderColor = locked
      ? UIColor.systemOrange.withAlphaComponent(0.98)
      : UIColor.systemGreen.withAlphaComponent(0.98)
    let fillColor = locked
      ? UIColor.systemOrange.withAlphaComponent(0.22)
      : UIColor.systemGreen.withAlphaComponent(0.18)
    let postColor = locked
      ? UIColor.white.withAlphaComponent(0.95)
      : UIColor.systemGreen.withAlphaComponent(0.95)

    guide.enumerateChildNodes { node, _ in
      guard let name = node.name else {
        return
      }
      if name.hasPrefix("rail-") {
        node.geometry?.firstMaterial?.diffuse.contents = borderColor
        node.geometry?.firstMaterial?.emission.contents = borderColor.withAlphaComponent(locked ? 0.35 : 0.2)
      } else if name == "fill" {
        node.geometry?.firstMaterial?.diffuse.contents = fillColor
      } else if name.hasPrefix("post-") {
        node.geometry?.firstMaterial?.diffuse.contents = postColor
        node.geometry?.firstMaterial?.emission.contents = postColor.withAlphaComponent(0.25)
      }
    }

    if locked {
      let pulse = SCNAction.sequence([
        SCNAction.fadeOpacity(to: 0.82, duration: 0.55),
        SCNAction.fadeOpacity(to: 1.0, duration: 0.55),
      ])
      guide.runAction(SCNAction.repeatForever(pulse), forKey: "zonePulse")
    } else {
      guide.removeAction(forKey: "zonePulse")
      guide.opacity = 1.0
    }
  }

  private static func makeZoneGuideNode(size: Float) -> SCNNode {
    let container = SCNNode()
    let half = size / 2
    let railThickness: CGFloat = 0.018
    let railHeight: CGFloat = 0.028
    let postSize: CGFloat = 0.034
    let postHeight: CGFloat = 0.055

    func addRail(name: String, width: CGFloat, length: CGFloat, position: SCNVector3) {
      let box = SCNBox(width: width, height: railHeight, length: length, chamferRadius: 0.002)
      box.firstMaterial?.diffuse.contents = UIColor.systemGreen.withAlphaComponent(0.98)
      box.firstMaterial?.emission.contents = UIColor.systemGreen.withAlphaComponent(0.45)
      box.firstMaterial?.lightingModel = .constant
      box.firstMaterial?.isDoubleSided = true
      let node = SCNNode(geometry: box)
      node.name = name
      node.position = position
      container.addChildNode(node)
    }

    addRail(
      name: "rail-north",
      width: CGFloat(size) + railThickness * 2,
      length: railThickness,
      position: SCNVector3(0, Float(railHeight / 2), half)
    )
    addRail(
      name: "rail-south",
      width: CGFloat(size) + railThickness * 2,
      length: railThickness,
      position: SCNVector3(0, Float(railHeight / 2), -half)
    )
    addRail(
      name: "rail-east",
      width: railThickness,
      length: CGFloat(size),
      position: SCNVector3(half, Float(railHeight / 2), 0)
    )
    addRail(
      name: "rail-west",
      width: railThickness,
      length: CGFloat(size),
      position: SCNVector3(-half, Float(railHeight / 2), 0)
    )

    let corners: [(String, Float, Float)] = [
      ("post-nw", -half, -half),
      ("post-ne", half, -half),
      ("post-se", half, half),
      ("post-sw", -half, half),
    ]
    for (name, x, z) in corners {
      let post = SCNBox(width: postSize, height: postHeight, length: postSize, chamferRadius: 0.003)
      post.firstMaterial?.diffuse.contents = UIColor.white.withAlphaComponent(0.95)
      post.firstMaterial?.isDoubleSided = true
      let node = SCNNode(geometry: post)
      node.name = name
      node.position = SCNVector3(x, Float(postHeight / 2), z)
      container.addChildNode(node)
    }

    let fill = SCNPlane(width: CGFloat(size), height: CGFloat(size))
    fill.firstMaterial?.diffuse.contents = UIColor.systemGreen.withAlphaComponent(0.28)
    fill.firstMaterial?.emission.contents = UIColor.systemGreen.withAlphaComponent(0.15)
    fill.firstMaterial?.lightingModel = .constant
    fill.firstMaterial?.isDoubleSided = true
    fill.firstMaterial?.transparency = 0.4
    let fillNode = SCNNode(geometry: fill)
    fillNode.name = "fill"
    fillNode.eulerAngles.x = -.pi / 2
    fillNode.position = SCNVector3(0, 0.001, 0)
    container.addChildNode(fillNode)

    return container
  }

  static func transformToRowMajor(_ matrix: simd_float4x4) -> [[Double]] {
    [
      [
        Double(matrix.columns.0.x),
        Double(matrix.columns.1.x),
        Double(matrix.columns.2.x),
        Double(matrix.columns.3.x),
      ],
      [
        Double(matrix.columns.0.y),
        Double(matrix.columns.1.y),
        Double(matrix.columns.2.y),
        Double(matrix.columns.3.y),
      ],
      [
        Double(matrix.columns.0.z),
        Double(matrix.columns.1.z),
        Double(matrix.columns.2.z),
        Double(matrix.columns.3.z),
      ],
      [
        Double(matrix.columns.0.w),
        Double(matrix.columns.1.w),
        Double(matrix.columns.2.w),
        Double(matrix.columns.3.w),
      ],
    ]
  }
}
