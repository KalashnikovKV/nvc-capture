import ARKit
import Foundation

/// Per-frame metric depth exported alongside video and poses.
///
/// ARKit returns depth in meters already aligned to `frame.capturedImage`, so the
/// reconstruction pipeline can skip monocular depth estimation entirely.
final class DepthRecorder {
  struct FrameRecord {
    let timestampSec: Double
    let depthFile: String
    let confidenceFile: String?
  }

  struct Summary {
    let source: String
    let width: Int
    let height: Int
    let frameCount: Int
    let indexRelativePath: String
    let intrinsics: CameraIntrinsics?
  }

  /// Writing every ARKit frame would produce hundreds of megabytes; 5 Hz keeps
  /// multi-view coverage while staying shareable over AirDrop.
  private static let captureIntervalSec: Double = 0.2
  private static let maxFrames = 200
  private static let directoryName = "depth"

  private let ioQueue = DispatchQueue(label: "nvc.depth.writer", qos: .utility)

  private var directory: URL?
  private var records: [FrameRecord] = []
  private var lastCaptureTimestamp: Double = -1
  private var depthWidth = 0
  private var depthHeight = 0
  private var source = ""
  private var intrinsics: CameraIntrinsics?

  private(set) var isActive = false

  static var isSupported: Bool {
    ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
      || ARWorldTrackingConfiguration.supportsFrameSemantics(.smoothedSceneDepth)
  }

  var frameCount: Int {
    records.count
  }

  func begin(in captureDirectory: URL) throws {
    let depthDirectory = captureDirectory.appendingPathComponent(Self.directoryName, isDirectory: true)
    try FileManager.default.createDirectory(at: depthDirectory, withIntermediateDirectories: true)

    directory = depthDirectory
    records.removeAll(keepingCapacity: true)
    lastCaptureTimestamp = -1
    depthWidth = 0
    depthHeight = 0
    source = ""
    intrinsics = nil
    isActive = true
  }

  func reset() {
    isActive = false
    directory = nil
    records.removeAll(keepingCapacity: true)
    lastCaptureTimestamp = -1
  }

  func record(frame: ARFrame, timestampSec: Double) {
    guard isActive, let directory, records.count < Self.maxFrames else {
      return
    }
    guard lastCaptureTimestamp < 0 || timestampSec - lastCaptureTimestamp >= Self.captureIntervalSec else {
      return
    }

    let smoothed = frame.smoothedSceneDepth
    guard let depthData = smoothed ?? frame.sceneDepth else {
      return
    }

    let depthMap = depthData.depthMap
    let width = CVPixelBufferGetWidth(depthMap)
    let height = CVPixelBufferGetHeight(depthMap)
    guard width > 0, height > 0 else {
      return
    }

    guard let depthBytes = Self.copyPlane(from: depthMap, bytesPerElement: MemoryLayout<Float32>.size) else {
      return
    }

    let confidenceBytes = depthData.confidenceMap.flatMap {
      Self.copyPlane(from: $0, bytesPerElement: MemoryLayout<UInt8>.size)
    }

    if depthWidth == 0 {
      depthWidth = width
      depthHeight = height
      source = smoothed != nil ? "arkit_smoothed_scene_depth" : "arkit_scene_depth"
      intrinsics = CameraIntrinsics(camera: frame.camera).scaled(toWidth: width, height: height)
    }

    lastCaptureTimestamp = timestampSec

    let index = records.count
    let depthName = String(format: "%@/%06d.depth", Self.directoryName, index)
    let confidenceName = confidenceBytes == nil
      ? nil
      : String(format: "%@/%06d.conf", Self.directoryName, index)

    records.append(
      FrameRecord(
        timestampSec: timestampSec,
        depthFile: depthName,
        confidenceFile: confidenceName
      )
    )

    let depthURL = directory.appendingPathComponent(String(format: "%06d.depth", index))
    let confidenceURL = directory.appendingPathComponent(String(format: "%06d.conf", index))

    ioQueue.async {
      try? depthBytes.write(to: depthURL, options: .atomic)
      if let confidenceBytes {
        try? confidenceBytes.write(to: confidenceURL, options: .atomic)
      }
    }
  }

  /// Flushes the queued writes and emits `depth/index.json`.
  func finish() throws -> Summary? {
    isActive = false

    guard let directory, !records.isEmpty else {
      return nil
    }

    ioQueue.sync {}

    var payload: [String: Any] = [
      "schema_version": "1.0.0",
      "source": source,
      "format": "float32_le",
      "units": "meters",
      "width": depthWidth,
      "height": depthHeight,
      "confidence_format": "uint8",
      "confidence_levels": ["0": "low", "1": "medium", "2": "high"],
      "frames": records.map { record -> [String: Any] in
        var entry: [String: Any] = [
          "timestamp_sec": record.timestampSec,
          "depth_file": record.depthFile,
        ]
        if let confidenceFile = record.confidenceFile {
          entry["confidence_file"] = confidenceFile
        }
        return entry
      },
    ]

    if let intrinsics {
      payload["intrinsics"] = intrinsics.payload
    }

    let indexURL = directory.appendingPathComponent("index.json")
    let data = try JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys])
    try data.write(to: indexURL)

    return Summary(
      source: source,
      width: depthWidth,
      height: depthHeight,
      frameCount: records.count,
      indexRelativePath: "\(Self.directoryName)/index.json",
      intrinsics: intrinsics
    )
  }

  /// Copies a pixel buffer plane into tightly packed bytes, dropping row padding.
  private static func copyPlane(from buffer: CVPixelBuffer, bytesPerElement: Int) -> Data? {
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }

    guard let baseAddress = CVPixelBufferGetBaseAddress(buffer) else {
      return nil
    }

    let width = CVPixelBufferGetWidth(buffer)
    let height = CVPixelBufferGetHeight(buffer)
    let bytesPerRow = CVPixelBufferGetBytesPerRow(buffer)
    let packedRowBytes = width * bytesPerElement

    if bytesPerRow == packedRowBytes {
      return Data(bytes: baseAddress, count: packedRowBytes * height)
    }

    var data = Data(capacity: packedRowBytes * height)
    for row in 0..<height {
      let rowStart = baseAddress.advanced(by: row * bytesPerRow)
      data.append(Data(bytes: rowStart, count: packedRowBytes))
    }
    return data
  }
}

/// Pinhole intrinsics for the recorded frames, in pixels.
struct CameraIntrinsics {
  let fx: Double
  let fy: Double
  let cx: Double
  let cy: Double
  let width: Int
  let height: Int

  init(fx: Double, fy: Double, cx: Double, cy: Double, width: Int, height: Int) {
    self.fx = fx
    self.fy = fy
    self.cx = cx
    self.cy = cy
    self.width = width
    self.height = height
  }

  init(camera: ARCamera) {
    let matrix = camera.intrinsics
    self.fx = Double(matrix.columns.0.x)
    self.fy = Double(matrix.columns.1.y)
    self.cx = Double(matrix.columns.2.x)
    self.cy = Double(matrix.columns.2.y)
    self.width = Int(camera.imageResolution.width)
    self.height = Int(camera.imageResolution.height)
  }

  func scaled(toWidth targetWidth: Int, height targetHeight: Int) -> CameraIntrinsics {
    guard width > 0, height > 0 else {
      return self
    }

    let scaleX = Double(targetWidth) / Double(width)
    let scaleY = Double(targetHeight) / Double(height)

    return CameraIntrinsics(
      fx: fx * scaleX,
      fy: fy * scaleY,
      cx: cx * scaleX,
      cy: cy * scaleY,
      width: targetWidth,
      height: targetHeight
    )
  }

  var horizontalFovDeg: Double {
    guard fx > 0 else {
      return 62.0
    }
    return 2 * atan(Double(width) / (2 * fx)) * 180 / .pi
  }

  var payload: [String: Any] {
    [
      "fx": fx,
      "fy": fy,
      "cx": cx,
      "cy": cy,
      "width": width,
      "height": height,
    ]
  }
}
