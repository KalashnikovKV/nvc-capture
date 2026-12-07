import ARKit
import SceneKit
import UIKit
import simd

/// What the depth sensor has measured inside the locked zone, shown as dots over the camera.
///
/// Five times a second, every second pixel of the scene depth with medium or high confidence is
/// put into the zone's coordinates and added to a grid of 1 cm cells: 80 × 80 cm plus a margin,
/// up to 65 cm above the floor. A sample counts more when it is close (full weight at 45 cm and
/// nearer, a quarter at 90 cm) and when its confidence is high, so a side filmed from far away or
/// with poor confidence fills slowly, and the user sees where to come closer. Only the cells the
/// camera sees right now are drawn, as small bright dots, so a gap shows exactly where the sensor
/// has not measured the surface yet (thin dark parts such as backpack straps).
///
/// Display only: the recorded video, poses and depth do not change.
final class ZoneCoverage {
  /// Cell edge and the box around the zone, in the zone's own axes (Y up, the square at y = 0).
  static let cellM: Float = 0.01
  static let halfSpanM: Float = 0.45
  static let belowM: Float = 0.05
  static let aboveM: Float = 0.65
  /// Every n-th depth pixel in both directions, and how often a depth frame is taken.
  static let pixelStride = 2
  static let intervalSec: TimeInterval = 0.2
  /// Score of a cell at which its dot turns from "a little" to "more", and to "enough".
  static let moreScore: Float = 2
  static let enoughScore: Float = 6
  /// The colours of `CoverageColors` in the app (src/res/colors.ts), given in sRGB: bright, so
  /// the dots stand out on dark fabric and on a light floor alike. SceneKit reads vertex colours
  /// as linear, so they are converted, or the dots would come out pale.
  // iOS system pink, yellow and green: far apart, so a small dot of one is not read as another.
  static let littleColour = linear(red: 0xFF, green: 0x2D, blue: 0x55)
  static let moreColour = linear(red: 0xFF, green: 0xD6, blue: 0x0A)
  static let enoughColour = linear(red: 0x30, green: 0xD1, blue: 0x58)

  private static func linear(red: Int, green: Int, blue: Int) -> SIMD4<Float> {
    func channel(_ value: Int) -> Float {
      let srgb = Float(value) / 255
      return srgb <= 0.04045 ? srgb / 12.92 : powf((srgb + 0.055) / 1.055, 2.4)
    }
    return SIMD4<Float>(channel(red), channel(green), channel(blue), 1)
  }

  private static let nx = Int((2 * halfSpanM / cellM).rounded())
  private static let ny = Int(((belowM + aboveM) / cellM).rounded())
  private static let nz = nx

  /// Added to the guide node by the capture manager; the dots are in the zone's axes.
  let node: SCNNode = {
    let node = SCNNode()
    node.name = "coverage"
    node.opacity = 0.95
    node.renderingOrder = 10
    return node
  }()

  private let queue = DispatchQueue(label: "dev.neuralvideocartography.coverage", qos: .userInitiated)
  private let pendingLock = NSLock()
  // Touched on `queue` only.
  private var score = [Float](repeating: 0, count: ZoneCoverage.nx * ZoneCoverage.ny * ZoneCoverage.nz)
  private var occupied: [Int32] = []
  private var generation = 0
  // Touched on the render thread only.
  private var lastSampleTimestamp: TimeInterval = -1
  private var busy = false
  // Shared between `queue` and the render thread under `pendingLock`.
  private var pendingGeometry: SCNGeometry?
  private var hasPending = false
  private var finishedJob = false

  /// Forgets every measurement: a new take starts with no dots.
  func reset() {
    pendingLock.lock()
    pendingGeometry = nil
    hasPending = true
    pendingLock.unlock()
    queue.async {
      self.generation += 1
      self.score = [Float](repeating: 0, count: self.score.count)
      self.occupied.removeAll(keepingCapacity: true)
    }
  }

  /// On the render thread: takes this frame's depth if it is time for a new sample and the last
  /// one is done. `zoneToWorld` is where the zone is now (it follows the ARKit anchor).
  func consider(frame: ARFrame, zoneToWorld: simd_float4x4) {
    pendingLock.lock()
    if finishedJob {
      busy = false
      finishedJob = false
    }
    pendingLock.unlock()
    guard !busy, lastSampleTimestamp < 0 || frame.timestamp - lastSampleTimestamp >= Self.intervalSec,
      let depthData = frame.smoothedSceneDepth ?? frame.sceneDepth,
      let sample = Sample(depthData: depthData, camera: frame.camera, zoneToWorld: zoneToWorld)
    else {
      return
    }
    lastSampleTimestamp = frame.timestamp
    busy = true
    queue.async {
      let generation = self.generation
      self.integrate(sample)
      let geometry = self.visibleDots(from: sample)
      self.pendingLock.lock()
      if generation == self.generation {
        self.pendingGeometry = geometry
        self.hasPending = true
      }
      self.finishedJob = true
      self.pendingLock.unlock()
    }
  }

  /// On the render thread: shows the newest dots, if there are new ones.
  func applyPendingGeometry() {
    pendingLock.lock()
    defer { pendingLock.unlock() }
    guard hasPending else {
      return
    }
    node.geometry = pendingGeometry
    pendingGeometry = nil
    hasPending = false
  }

  /// One depth frame, copied out of ARKit so the frame itself is not held.
  private struct Sample {
    let depth: [Float32]
    let confidence: [UInt8]?
    let width: Int
    let height: Int
    let fx: Float
    let fy: Float
    let cx: Float
    let cy: Float
    /// Camera axes (ARKit: X right, Y up, looking along -Z) to the zone's axes, and back.
    let cameraToZone: simd_float4x4
    let zoneToCamera: simd_float4x4

    init?(depthData: ARDepthData, camera: ARCamera, zoneToWorld: simd_float4x4) {
      let depthMap = depthData.depthMap
      width = CVPixelBufferGetWidth(depthMap)
      height = CVPixelBufferGetHeight(depthMap)
      guard width > 0, height > 0, let depth: [Float32] = Self.copy(depthMap) else {
        return nil
      }
      self.depth = depth
      confidence = depthData.confidenceMap.flatMap { Self.copy($0) as [UInt8]? }
      let intrinsics = CameraIntrinsics(camera: camera).scaled(toWidth: width, height: height)
      fx = Float(intrinsics.fx)
      fy = Float(intrinsics.fy)
      cx = Float(intrinsics.cx)
      cy = Float(intrinsics.cy)
      cameraToZone = zoneToWorld.inverse * camera.transform
      zoneToCamera = cameraToZone.inverse
    }

    private static func copy<T>(_ buffer: CVPixelBuffer) -> [T]? {
      CVPixelBufferLockBaseAddress(buffer, .readOnly)
      defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
      guard let base = CVPixelBufferGetBaseAddress(buffer) else {
        return nil
      }
      let width = CVPixelBufferGetWidth(buffer)
      let height = CVPixelBufferGetHeight(buffer)
      let rowBytes = CVPixelBufferGetBytesPerRow(buffer)
      var out = [T]()
      out.reserveCapacity(width * height)
      for row in 0..<height {
        let pointer = base.advanced(by: row * rowBytes).assumingMemoryBound(to: T.self)
        out.append(contentsOf: UnsafeBufferPointer(start: pointer, count: width))
      }
      return out
    }
  }

  private static func cellIndex(_ point: SIMD3<Float>) -> Int? {
    guard abs(point.x) < halfSpanM, abs(point.z) < halfSpanM, point.y > -belowM, point.y < aboveM else {
      return nil
    }
    let ix = min(Int((point.x + halfSpanM) / cellM), nx - 1)
    let iy = min(Int((point.y + belowM) / cellM), ny - 1)
    let iz = min(Int((point.z + halfSpanM) / cellM), nz - 1)
    return (ix * ny + iy) * nz + iz
  }

  private static func cellCentre(_ index: Int) -> SIMD3<Float> {
    let iz = index % nz
    let iy = (index / nz) % ny
    let ix = index / (nz * ny)
    return SIMD3<Float>(
      (Float(ix) + 0.5) * cellM - halfSpanM,
      (Float(iy) + 0.5) * cellM - belowM,
      (Float(iz) + 0.5) * cellM - halfSpanM
    )
  }

  private func integrate(_ sample: Sample) {
    for row in stride(from: 0, to: sample.height, by: Self.pixelStride) {
      for column in stride(from: 0, to: sample.width, by: Self.pixelStride) {
        let pixel = row * sample.width + column
        let level = sample.confidence?[pixel] ?? 2
        let depth = sample.depth[pixel]
        guard level >= 1, depth > 0.1, depth < 3 else {
          continue
        }
        let camera = SIMD4<Float>(
          (Float(column) - sample.cx) / sample.fx * depth,
          -(Float(row) - sample.cy) / sample.fy * depth,
          -depth,
          1
        )
        let zone = sample.cameraToZone * camera
        guard let cell = Self.cellIndex(SIMD3(zone.x, zone.y, zone.z)) else {
          continue
        }
        let near = min(1, (0.45 / depth) * (0.45 / depth))
        if score[cell] == 0 {
          occupied.append(Int32(cell))
        }
        score[cell] += (level >= 2 ? 1 : 0.5) * near
      }
    }
  }

  /// Dots for the cells the camera sees in this depth frame, coloured by their score.
  private func visibleDots(from sample: Sample) -> SCNGeometry? {
    var positions: [SCNVector3] = []
    var colours: [SIMD4<Float>] = []
    positions.reserveCapacity(occupied.count)
    colours.reserveCapacity(occupied.count)
    for cell in occupied {
      let centre = Self.cellCentre(Int(cell))
      let camera = sample.zoneToCamera * SIMD4<Float>(centre, 1)
      let depth = -camera.z
      guard depth > 0.1 else {
        continue
      }
      let column = Int((sample.fx * camera.x / depth + sample.cx).rounded())
      let row = Int((sample.cy - sample.fy * camera.y / depth).rounded())
      guard column >= 0, column < sample.width, row >= 0, row < sample.height,
        abs(sample.depth[row * sample.width + column] - depth) < 0.03
      else {
        continue
      }
      let value = score[Int(cell)]
      positions.append(SCNVector3(centre.x, centre.y, centre.z))
      colours.append(
        value >= Self.enoughScore ? Self.enoughColour : value >= Self.moreScore ? Self.moreColour : Self.littleColour
      )
    }
    guard !positions.isEmpty else {
      return nil
    }
    let colourData = colours.withUnsafeBufferPointer { Data(buffer: $0) }
    let colourSource = SCNGeometrySource(
      data: colourData,
      semantic: .color,
      vectorCount: colours.count,
      usesFloatComponents: true,
      componentsPerVector: 4,
      bytesPerComponent: MemoryLayout<Float>.size,
      dataOffset: 0,
      dataStride: MemoryLayout<SIMD4<Float>>.stride
    )
    let element = SCNGeometryElement(indices: Array(0..<UInt32(positions.count)), primitiveType: .point)
    // A little larger than a cell, so neighbouring dots touch and a measured surface reads as
    // painted, while a gap stays a gap.
    element.pointSize = 0.012
    element.minimumPointScreenSpaceRadius = 3.5
    element.maximumPointScreenSpaceRadius = 7
    let geometry = SCNGeometry(sources: [SCNGeometrySource(vertices: positions), colourSource], elements: [element])
    let material = SCNMaterial()
    material.lightingModel = .constant
    material.diffuse.contents = UIColor.white
    // Over the guide's own fill, which lies on the floor in the same plane.
    material.readsFromDepthBuffer = false
    material.writesToDepthBuffer = false
    geometry.materials = [material]
    return geometry
  }
}
