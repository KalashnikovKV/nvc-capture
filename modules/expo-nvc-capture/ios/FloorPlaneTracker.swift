import ARKit
import Foundation

/// Tracks the dominant horizontal plane so the pipeline knows where the floor is
/// instead of guessing it from a noisy point cloud.
final class FloorPlaneTracker {
  struct FloorPlane {
    let y: Double
    let center: [Double]
    let extent: [Double]
    let classification: String
    let anchorIdentifier: String
  }

  private(set) var floorPlane: FloorPlane?

  var isDetected: Bool {
    floorPlane != nil
  }

  func reset() {
    floorPlane = nil
  }

  func update(with anchors: [ARAnchor]) {
    let candidates = anchors
      .compactMap { $0 as? ARPlaneAnchor }
      .filter { $0.alignment == .horizontal }

    guard !candidates.isEmpty else {
      return
    }

    let best = candidates.max { left, right in
      score(for: left) < score(for: right)
    }

    guard let best else {
      return
    }

    let worldCenter = best.transform * simd_float4(best.center, 1)

    floorPlane = FloorPlane(
      y: Double(worldCenter.y),
      center: [Double(worldCenter.x), Double(worldCenter.y), Double(worldCenter.z)],
      extent: [Double(best.planeExtent.width), Double(best.planeExtent.height)],
      classification: Self.classificationName(best.classification),
      anchorIdentifier: best.identifier.uuidString
    )
  }

  /// Prefers ARKit's own floor classification, then the lowest large plane —
  /// a table top should never win over the actual floor.
  private func score(for anchor: ARPlaneAnchor) -> Float {
    let area = anchor.planeExtent.width * anchor.planeExtent.height
    let worldCenter = anchor.transform * simd_float4(anchor.center, 1)
    let heightPenalty = worldCenter.y * 2.0

    var score = area - heightPenalty
    if anchor.classification == .floor {
      score += 100
    }
    return score
  }

  var payload: [String: Any]? {
    guard let floorPlane else {
      return nil
    }

    return [
      "y": floorPlane.y,
      "normal": [0.0, 1.0, 0.0],
      "center": floorPlane.center,
      "extent": floorPlane.extent,
      "classification": floorPlane.classification,
      "source": "arkit_plane_anchor",
      "anchor_id": floorPlane.anchorIdentifier,
    ]
  }

  private static func classificationName(_ classification: ARPlaneAnchor.Classification) -> String {
    switch classification {
    case .floor:
      return "floor"
    case .table:
      return "table"
    case .seat:
      return "seat"
    case .wall:
      return "wall"
    case .ceiling:
      return "ceiling"
    case .door:
      return "door"
    case .window:
      return "window"
    default:
      return "unknown"
    }
  }
}
