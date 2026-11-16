import type { PoseFrame, Transform4x4 } from 'expo-nvc-capture';

import {
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MIN_SEC,
  type PreflightCode,
} from '@/res';

import { ZoneLimit, type CaptureZoneMetrics, type ZoneLimitStatus } from './types';

function cameraPosition(transform: Transform4x4): [number, number, number] {
  return [transform[0][3], transform[1][3], transform[2][3]];
}

function horizontalForward(transform: Transform4x4): [number, number] {
  const forwardX = -transform[0][2];
  const forwardZ = -transform[2][2];
  const length = Math.hypot(forwardX, forwardZ);
  if (length < 1e-6) {
    return [0, 1];
  }
  return [forwardX / length, forwardZ / length];
}

function angleBetween2D(
  left: [number, number],
  right: [number, number],
): number {
  const dot = left[0] * right[0] + left[1] * right[1];
  const clamped = Math.max(-1, Math.min(1, dot));
  return (Math.acos(clamped) * 180) / Math.PI;
}

export function analyzeCaptureZone(frames: PoseFrame[]): CaptureZoneMetrics {
  if (frames.length === 0) {
    return {
      pathLengthM: 0,
      horizontalSpanXM: 0,
      horizontalSpanZM: 0,
      maxHorizontalSpanM: 0,
      yawCoverageDeg: 0,
    };
  }

  const positions = frames.map((frame) => cameraPosition(frame.transform));
  const xs = positions.map(([x]) => x);
  const zs = positions.map(([, , z]) => z);

  let pathLengthM = 0;
  for (let index = 1; index < positions.length; index += 1) {
    const [x0, , z0] = positions[index - 1];
    const [x1, , z1] = positions[index];
    pathLengthM += Math.hypot(x1 - x0, z1 - z0);
  }

  const horizontalSpanXM = Math.max(...xs) - Math.min(...xs);
  const horizontalSpanZM = Math.max(...zs) - Math.min(...zs);

  let yawCoverageDeg = 0;
  for (let index = 1; index < frames.length; index += 1) {
    yawCoverageDeg += angleBetween2D(
      horizontalForward(frames[index - 1].transform),
      horizontalForward(frames[index].transform),
    );
  }

  return {
    pathLengthM,
    horizontalSpanXM,
    horizontalSpanZM,
    maxHorizontalSpanM: Math.max(horizontalSpanXM, horizontalSpanZM),
    yawCoverageDeg,
  };
}

/** What keeps the walk around the spot from making a map, as preflight codes. */
export function validateCaptureZone(
  metrics: CaptureZoneMetrics,
  durationSec: number,
): PreflightCode[] {
  const codes: PreflightCode[] = [];

  if (metrics.pathLengthM < MIN_ORBIT_PATH_M) {
    codes.push('orbit_too_small');
  }
  if (metrics.yawCoverageDeg < MIN_YAW_COVERAGE_DEG) {
    codes.push('yaw_too_limited');
  }
  if (metrics.maxHorizontalSpanM > MAP_ZONE_SOFT_MAX_M) {
    codes.push('zone_too_large');
  }
  if (durationSec < RECOMMENDED_DURATION_MIN_SEC) {
    codes.push('duration_short_for_zone');
  }

  return codes;
}

export function formatCaptureZoneSummary(metrics: CaptureZoneMetrics): string {
  return `Area ${metrics.maxHorizontalSpanM.toFixed(2)} m · walk ${metrics.pathLengthM.toFixed(2)} m · angles ${Math.round(metrics.yawCoverageDeg)}°`;
}

export function getSpanLimitStatus(spanM: number): ZoneLimitStatus {
  if (spanM <= MAP_ZONE_MAX_M) {
    return ZoneLimit.Ok;
  }
  if (spanM <= MAP_ZONE_SOFT_MAX_M) {
    return ZoneLimit.Warn;
  }
  return ZoneLimit.Over;
}

export function getPathLimitStatus(pathM: number): ZoneLimitStatus {
  return pathM >= MIN_ORBIT_PATH_M ? ZoneLimit.Ok : ZoneLimit.Warn;
}

export function getYawLimitStatus(yawDeg: number): ZoneLimitStatus {
  return yawDeg >= MIN_YAW_COVERAGE_DEG ? ZoneLimit.Ok : ZoneLimit.Warn;
}
