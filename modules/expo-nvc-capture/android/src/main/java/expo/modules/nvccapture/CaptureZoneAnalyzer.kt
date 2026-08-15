package expo.modules.nvccapture

import kotlin.math.acos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

data class CaptureZoneMetrics(
  val pathLengthM: Double,
  val horizontalSpanXM: Double,
  val horizontalSpanZM: Double,
  val maxHorizontalSpanM: Double,
  val yawCoverageDeg: Double,
)

object CaptureZoneAnalyzer {
  // Keep in sync with src/lib/capture-zone-constants.ts
  const val MAP_ZONE_MAX_M = 0.8f

  fun analyze(samples: List<ARCaptureManager.PoseSample>): CaptureZoneMetrics {
    if (samples.isEmpty()) {
      return CaptureZoneMetrics(0.0, 0.0, 0.0, 0.0, 0.0)
    }

    val positions = samples.map { cameraPosition(it.transform) }
    val xs = positions.map { it.first }
    val zs = positions.map { it.third }

    var pathLengthM = 0.0
    for (index in 1 until positions.size) {
      val previous = positions[index - 1]
      val current = positions[index]
      pathLengthM += hypot(current.first - previous.first, current.third - previous.third)
    }

    val horizontalSpanXM = (xs.maxOrNull() ?: 0.0) - (xs.minOrNull() ?: 0.0)
    val horizontalSpanZM = (zs.maxOrNull() ?: 0.0) - (zs.minOrNull() ?: 0.0)

    var yawCoverageDeg = 0.0
    for (index in 1 until samples.size) {
      yawCoverageDeg += angleBetween2D(
        horizontalForward(samples[index - 1].transform),
        horizontalForward(samples[index].transform),
      )
    }

    return CaptureZoneMetrics(
      pathLengthM = pathLengthM,
      horizontalSpanXM = horizontalSpanXM,
      horizontalSpanZM = horizontalSpanZM,
      maxHorizontalSpanM = max(horizontalSpanXM, horizontalSpanZM),
      yawCoverageDeg = yawCoverageDeg,
    )
  }

  fun payload(metrics: CaptureZoneMetrics): Map<String, Any> {
    return mapOf(
      "pathLengthM" to metrics.pathLengthM,
      "horizontalSpanXM" to metrics.horizontalSpanXM,
      "horizontalSpanZM" to metrics.horizontalSpanZM,
      "maxHorizontalSpanM" to metrics.maxHorizontalSpanM,
      "yawCoverageDeg" to metrics.yawCoverageDeg,
    )
  }

  private fun cameraPosition(transform: Array<DoubleArray>): Triple<Double, Double, Double> {
    return Triple(transform[0][3], transform[1][3], transform[2][3])
  }

  private fun horizontalForward(transform: Array<DoubleArray>): Pair<Double, Double> {
    val forwardX = -transform[0][2]
    val forwardZ = -transform[2][2]
    val length = hypot(forwardX, forwardZ)
    if (length < 1e-6) {
      return 0.0 to 1.0
    }
    return forwardX / length to forwardZ / length
  }

  private fun angleBetween2D(left: Pair<Double, Double>, right: Pair<Double, Double>): Double {
    val dot = left.first * right.first + left.second * right.second
    val clamped = min(1.0, max(-1.0, dot))
    return acos(clamped) * 180.0 / Math.PI
  }
}
