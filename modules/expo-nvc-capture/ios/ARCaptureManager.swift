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

private struct CaptureZoneMetrics {
  let pathLengthM: Double
  let horizontalSpanXM: Double
  let horizontalSpanZM: Double
  let maxHorizontalSpanM: Double
  let yawCoverageDeg: Double
}

private enum CaptureZoneAnalyzer {
  // Keep in sync with src/lib/capture-zone-constants.ts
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
  private var shouldRunSession = false

  private(set) var isRecording = false
  private var safetySquareEnabled = true
  private(set) var trackingState: String = "notAvailable"
  private(set) var trackingReason: String = ""
  private(set) var trackingReasonCode: String = "unavailable"

  private var recordingStartTimestamp: TimeInterval = 0
  private var poseSamples: [PoseSample] = []
  private var lastPoseTimestamp: Double = -1
  private var lostTrackingSince: TimeInterval?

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
  private var lastZoneGuideUpdate: TimeInterval = 0
  private var distanceFromZoneCenterM: Double?

  private var lastStatusEmitTime: TimeInterval = 0
  private var cachedZonePayload: [String: Any]?
  private var lastZoneMetricsUpdate: TimeInterval = 0
  private var lastTrackingStateKey = ""

  private static let statusEmitInterval: TimeInterval = 0.1
  private static let zoneMetricsInterval: TimeInterval = 0.25

  private let depthRecorder = DepthRecorder()
  private let floorTracker = FloorPlaneTracker()
  private var cameraIntrinsics: CameraIntrinsics?

  var onStatusUpdate: (([String: Any]) -> Void)?

  private override init() {
    super.init()
  }

  private var activeSession: ARSession? {
    renderingView?.session
  }

  func requestSessionStart() throws {
    guard ARWorldTrackingConfiguration.isSupported else {
      throw ARCaptureError.exportFailed("ARKit world tracking is not supported on this device.")
    }

    shouldRunSession = true
    trackingState = "limited"
    trackingReason = "Starting camera"
    trackingReasonCode = "starting"
    emitStatus(durationSec: 0)
    try startSessionOnMainThread(forceRestart: true)
  }

  func bindRenderingView(_ view: ARSCNView) {
    renderingView = view
    view.automaticallyUpdatesLighting = true
    view.antialiasingMode = .multisampling4X

    let savedLockedTransform = zoneGuideLocked ? lockedZoneTransform : nil
    resetZoneGuideNode()
    view.scene = SCNScene()

    if let savedLockedTransform {
      placeZoneGuide(at: savedLockedTransform, in: view)
      applyZoneGuideStyle(locked: true)
    }

    shouldRunSession = true
    try? startSessionOnMainThread(forceRestart: !sessionStarted)
  }

  func unbindRenderingView(_ view: ARSCNView) {
    guard renderingView === view else {
      return
    }

    renderingView = nil
    resetZoneGuideNode()
    view.session.pause()
    sessionStarted = false
    trackingState = "notAvailable"
    trackingReason = "Camera preview hidden"
    trackingReasonCode = "preview_hidden"
    emitStatus(durationSec: 0)
  }

  func resumeSessionIfNeeded() {
    guard shouldRunSession, renderingView != nil else {
      return
    }

    try? startSessionOnMainThread(forceRestart: false)
  }

  func handleViewLayout() {
    guard let view = renderingView, view.bounds.width > 1, view.bounds.height > 1 else {
      return
    }

    if shouldRunSession {
      try? startSessionOnMainThread(forceRestart: !sessionStarted)
    }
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
      trackingReason = "Waiting for camera preview"
      trackingReasonCode = "waiting_preview"
      emitStatus(durationSec: 0)
      return
    }

    ensureCameraAccess { [weak self] granted in
      guard let self else {
        return
      }

      if !granted {
        self.trackingState = "notAvailable"
        self.trackingReason = "Camera permission denied"
        self.trackingReasonCode = "permission_denied"
        self.emitStatus(durationSec: 0)
        return
      }

      let configuration = self.currentConfiguration ?? self.makeConfiguration()
      self.currentConfiguration = configuration

      let options: ARSession.RunOptions = forceRestart
        ? [.resetTracking, .removeExistingAnchors]
        : []

      if forceRestart && !zoneGuideLocked {
        resetZoneGuideNode()
      }

      view.session.run(configuration, options: options)
      self.sessionStarted = true
      self.shouldRunSession = true
      self.trackingState = "limited"
      self.trackingReason = "Initializing tracking"
      self.trackingReasonCode = "initializing"
      self.emitStatus(durationSec: self.isRecording ? max(0, self.lastPoseTimestamp) : 0)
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

  func stopSession() {
    if isRecording {
      _ = try? stopRecording()
    }

    shouldRunSession = false
    activeSession?.pause()
    sessionStarted = false
    depthRecorder.reset()
    floorTracker.reset()
    trackingState = "notAvailable"
    trackingReason = "Session stopped"
    trackingReasonCode = "session_stopped"
    emitStatus(durationSec: 0)
  }

  func startRecording(safetySquare: Bool = true) throws {
    guard sessionStarted else {
      throw ARCaptureError.exportFailed("Start AR session before recording.")
    }
    guard !isRecording else {
      throw ARCaptureError.alreadyRecording
    }

    if zoneGuideNode == nil, let view = renderingView {
      let center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
      if let transform = findHorizontalPlaneTransform(at: center, in: view) {
        placeZoneGuide(at: transform, in: view)
      }
    }

    guard let lockTransform = zoneGuideNode?.simdTransform else {
      throw ARCaptureError.exportFailed(
        "Aim at the surface until the AR zone appears, then tap Record."
      )
    }

    zoneGuideLocked = true
    lockedZoneTransform = lockTransform
    safetySquareEnabled = safetySquare
    zoneGuideNode?.simdTransform = lockTransform
    applyZoneGuideStyle(locked: true)

    let formatter = DateFormatter()
    formatter.dateFormat = "yyyy-MM-dd_HHmmss"
    captureId = "capture_\(formatter.string(from: Date()))"

    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
    let directory = documents.appendingPathComponent("captures", isDirectory: true)
      .appendingPathComponent(captureId, isDirectory: true)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)

    captureDirectory = directory
    outputURL = directory.appendingPathComponent("video.mp4")
    poseSamples.removeAll(keepingCapacity: true)
    lastPoseTimestamp = -1
    lostTrackingSince = nil
    cameraIntrinsics = nil
    cachedZonePayload = nil
    lastZoneMetricsUpdate = 0
    try depthRecorder.begin(in: directory)

    isRecording = true
    recordingStartTimestamp = 0
    assetWriter = nil
    videoInput = nil
    pixelBufferAdaptor = nil

    emitStatus(durationSec: 0, force: true)
  }

  func stopRecording() throws -> [String: Any] {
    guard isRecording else {
      throw ARCaptureError.notRecording
    }
    guard let directory = captureDirectory, let videoURL = outputURL else {
      throw ARCaptureError.exportFailed("Capture directory is missing.")
    }

    isRecording = false

    if let writer = assetWriter, writer.status == .writing {
      videoInput?.markAsFinished()
      let group = DispatchGroup()
      group.enter()
      writer.finishWriting {
        group.leave()
      }
      _ = group.wait(timeout: .now() + 5)
    }

    if poseSamples.count < 2 {
      depthRecorder.reset()
      throw ARCaptureError.exportFailed("Need at least 2 pose frames. Move slowly and retry.")
    }

    let durationSec = poseSamples.last?.timestampSec ?? 0
    if durationSec < 5 {
      depthRecorder.reset()
      throw ARCaptureError.exportFailed("Recording must be at least 5 seconds.")
    }

    let posesPayload: [String: Any] = [
      "schema_version": "1.0.0",
      "coordinate_system": [
        "up_axis": "Y",
        "units": "meters",
        "convention": "camera_to_world",
      ],
      "source": "arkit",
      "frames": poseSamples.map { sample in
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
    let videoFps = durationSec > 0 ? Double(poseSamples.count) / durationSec : 0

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
      "camera_intrinsics": intrinsics.payload,
      "recorded_at": ISO8601DateFormatter().string(from: Date()),
    ]

    if let floorPayload = floorTracker.payload {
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
      "captureId": captureId,
      "directory": directory.path,
      "videoPath": videoURL.path,
      "posesPath": posesURL.path,
      "metadataPath": metadataURL.path,
      "durationSec": durationSec,
      "poseCount": poseSamples.count,
      "depthFrameCount": depthSummary?.frameCount ?? 0,
      "floorDetected": floorTracker.isDetected,
    ]

    if let depthSummary {
      result["depthIndexPath"] = directory.appendingPathComponent(depthSummary.indexRelativePath).path
    }

    emitStatus(durationSec: durationSec, force: true)
    zoneGuideLocked = false
    lockedZoneTransform = nil
    applyZoneGuideStyle(locked: false)
    return result
  }

  private var lastProcessedFrameTimestamp: TimeInterval = 0

  func processFrame(_ frame: ARFrame) {
    guard frame.timestamp != lastProcessedFrameTimestamp else {
      return
    }
    lastProcessedFrameTimestamp = frame.timestamp

    updateTrackingState(frame.camera.trackingState)
    updateZoneGuide(from: frame, in: renderingView)
    updateDistanceFromZoneCenter(from: frame)
    floorTracker.update(with: frame.anchors)

    guard isRecording else {
      emitStatus(durationSec: 0)
      return
    }

    if recordingStartTimestamp == 0 {
      recordingStartTimestamp = frame.timestamp
    }

    let timestampSec = max(0, frame.timestamp - recordingStartTimestamp)
    let transform = Self.transformToRowMajor(frame.camera.transform)

    if lastPoseTimestamp >= 0 && timestampSec <= lastPoseTimestamp {
      return
    }

    lastPoseTimestamp = timestampSec
    poseSamples.append(PoseSample(timestampSec: timestampSec, transform: transform))

    if cameraIntrinsics == nil {
      cameraIntrinsics = CameraIntrinsics(camera: frame.camera)
    }

    do {
      try appendVideoFrame(from: frame, timestampSec: timestampSec)
    } catch {
      NSLog("Failed to append AR video frame: \(error.localizedDescription)")
    }

    depthRecorder.record(frame: frame, timestampSec: timestampSec)

    emitStatus(durationSec: timestampSec)
  }

  private func refreshZoneMetricsIfNeeded(force: Bool = false) {
    guard isRecording, poseSamples.count >= 2 else {
      cachedZonePayload = nil
      return
    }

    let now = CACurrentMediaTime()
    guard force || now - lastZoneMetricsUpdate >= Self.zoneMetricsInterval else {
      return
    }

    lastZoneMetricsUpdate = now
    cachedZonePayload = CaptureZoneAnalyzer.payload(from: CaptureZoneAnalyzer.analyze(from: poseSamples))
  }

  private func updateTrackingState(_ state: ARCamera.TrackingState) {
    let previousKey = lastTrackingStateKey

    switch state {
    case .normal:
      trackingState = "normal"
      trackingReason = ""
      trackingReasonCode = ""
      lostTrackingSince = nil
    case .limited(let reason):
      trackingState = "limited"
      switch reason {
      case .initializing:
        trackingReason = "Initializing tracking"
        trackingReasonCode = "initializing"
      case .excessiveMotion:
        trackingReason = "Move slower"
        trackingReasonCode = "excessive_motion"
      case .insufficientFeatures:
        trackingReason = "Point camera at textured surfaces"
        trackingReasonCode = "insufficient_features"
      case .relocalizing:
        trackingReason = "Relocalizing"
        trackingReasonCode = "relocalizing"
      @unknown default:
        trackingReason = "Limited tracking"
        trackingReasonCode = "limited_unknown"
      }
      if lostTrackingSince == nil {
        lostTrackingSince = CACurrentMediaTime()
      }
    case .notAvailable:
      trackingState = "notAvailable"
      trackingReason = "Tracking unavailable"
      trackingReasonCode = "unavailable"
      if lostTrackingSince == nil {
        lostTrackingSince = CACurrentMediaTime()
      }
    }

    let nextKey = "\(trackingState)|\(trackingReason)"
    if nextKey != previousKey {
      lastTrackingStateKey = nextKey
      emitStatus(durationSec: isRecording ? max(0, lastPoseTimestamp) : 0, force: true)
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
    statusPayload(durationSec: isRecording ? max(0, lastPoseTimestamp) : 0)
  }

  private func zonePayload() -> [String: Any]? {
    refreshZoneMetricsIfNeeded()
    return cachedZonePayload
  }

  private func statusPayload(durationSec: Double) -> [String: Any] {
    var payload: [String: Any] = [
      "isRecording": isRecording,
      "durationSec": durationSec,
      "poseCount": poseSamples.count,
      "trackingState": trackingState,
      "trackingReason": trackingReason,
      "trackingReasonCode": trackingReasonCode,
      "depthSupported": DepthRecorder.isSupported,
      "depthFrameCount": depthRecorder.frameCount,
      "floorDetected": floorTracker.isDetected,
    ]
    if let floorY = floorTracker.floorPlane?.y {
      payload["floorY"] = floorY
    }
    if let zone = zonePayload() {
      payload["zone"] = zone
    }
    if let center = zoneCenterPayload() {
      payload["zoneCenter"] = center
    }
    if let distanceFromZoneCenterM {
      payload["distanceFromZoneCenterM"] = distanceFromZoneCenterM
    }
    payload["zoneLocked"] = zoneGuideLocked
    payload["zonePlaced"] = zoneGuideNode != nil
    return payload
  }

  private func emitStatus(durationSec: Double, force: Bool = false) {
    let now = CACurrentMediaTime()
    if !force, now - lastStatusEmitTime < Self.statusEmitInterval {
      return
    }
    lastStatusEmitTime = now
    onStatusUpdate?(statusPayload(durationSec: durationSec))
  }

  private func resetZoneGuideNode() {
    zoneGuideNode?.removeFromParentNode()
    zoneGuideNode = nil
    distanceFromZoneCenterM = nil
  }

  private func updateDistanceFromZoneCenter(from frame: ARFrame) {
    guard isRecording, let center = zoneCenterPayload(), center.count >= 3 else {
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

  private func updateZoneGuide(from frame: ARFrame?, in view: ARSCNView?) {
    guard let view, let frame else {
      return
    }
    guard !zoneGuideLocked else {
      return
    }

    let now = CACurrentMediaTime()
    guard now - lastZoneGuideUpdate > 0.15 else {
      return
    }

    guard frame.camera.trackingState != .notAvailable else {
      return
    }

    let center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
    guard view.bounds.width > 1, view.bounds.height > 1 else {
      return
    }

    if let transform = findHorizontalPlaneTransform(at: center, in: view) {
      placeZoneGuide(at: transform, in: view)
    }
  }

  private func findHorizontalPlaneTransform(at point: CGPoint, in view: ARSCNView) -> simd_float4x4? {
    let raycastTargets: [ARRaycastQuery.Target] = [
      .existingPlaneGeometry,
      .estimatedPlane,
      .existingPlaneInfinite,
    ]

    for target in raycastTargets {
      guard let query = view.raycastQuery(from: point, allowing: target, alignment: .horizontal) else {
        continue
      }
      if let hit = view.session.raycast(query).first {
        return hit.worldTransform
      }
    }

    let hitTypes: ARHitTestResult.ResultType = [
      .existingPlaneUsingExtent,
      .estimatedHorizontalPlane,
    ]
    if let hit = view.hitTest(point, types: hitTypes).first {
      return hit.worldTransform
    }

    return nil
  }

  private func placeZoneGuide(at transform: simd_float4x4, in view: ARSCNView) {
    guard !zoneGuideLocked else {
      return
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
    emitStatus(durationSec: isRecording ? max(0, lastPoseTimestamp) : 0, force: true)
  }

  private func zoneCenterPayload() -> [Double]? {
    guard let transform = lockedZoneTransform ?? zoneGuideNode?.simdTransform else {
      return nil
    }
    let center = transform * simd_float4(0, 0, 0, 1)
    return [Double(center.x), Double(center.y), Double(center.z)]
  }

  private func zoneAnchorPayload() -> [String: Any]? {
    guard let transform = lockedZoneTransform ?? zoneGuideNode?.simdTransform else {
      return nil
    }
    let center = transform * simd_float4(0, 0, 0, 1)
    return [
      "size_m": Double(CaptureZoneAnalyzer.mapZoneMaxM),
      "center": [Double(center.x), Double(center.y), Double(center.z)],
      "transform": Self.transformToRowMajor(transform),
      "source": "arkit_raycast",
      "locked_at_recording_start": lockedZoneTransform != nil,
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
      if name.hasPrefix("rail-") || name == "outline" {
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

    // Legacy outline node name kept for style updates on older builds.
    let outline = SCNNode()
    outline.name = "outline"
    outline.isHidden = true
    container.addChildNode(outline)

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
