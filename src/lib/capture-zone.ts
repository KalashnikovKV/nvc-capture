import type { PoseFrame, Transform4x4 } from 'expo-nvc-capture';

import { localizePreflightMessage } from '@/i18n';
import {
  MAP_ZONE_LABEL,
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MAX_RECORDING_DURATION_SEC,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MAX_SEC,
  RECOMMENDED_DURATION_MIN_SEC,
  ZONE_CONSTANTS,
} from '@/lib/capture-zone-constants';

export {
  MAP_ZONE_LABEL,
  MAP_ZONE_MAX_M,
  MAP_ZONE_SOFT_MAX_M,
  MAX_RECORDING_DURATION_SEC,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
  RECOMMENDED_DURATION_MAX_SEC,
  RECOMMENDED_DURATION_MIN_SEC,
  ZONE_CONSTANTS,
};

export interface CaptureZoneMetrics {
  pathLengthM: number;
  horizontalSpanXM: number;
  horizontalSpanZM: number;
  maxHorizontalSpanM: number;
  yawCoverageDeg: number;
}

export interface CaptureZoneIssue {
  code: string;
  message: string;
}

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

export function validateCaptureZone(
  metrics: CaptureZoneMetrics,
  durationSec: number,
): CaptureZoneIssue[] {
  const issues: CaptureZoneIssue[] = [];

  if (metrics.pathLengthM < MIN_ORBIT_PATH_M) {
    const fallback = `Мало движения вокруг зоны (${metrics.pathLengthM.toFixed(2)} м). Медленно обойдите круг, не стойте на месте.`;
    issues.push({
      code: 'orbit_too_small',
      message: localizePreflightMessage('orbit_too_small', fallback),
    });
  }

  if (metrics.yawCoverageDeg < MIN_YAW_COVERAGE_DEG) {
    const fallback = `Мало смены ракурсов (${Math.round(metrics.yawCoverageDeg)}°). Пройдите вокруг и покажите все стороны.`;
    issues.push({
      code: 'yaw_too_limited',
      message: localizePreflightMessage('yaw_too_limited', fallback),
    });
  }

  if (metrics.maxHorizontalSpanM > MAP_ZONE_SOFT_MAX_M) {
    const fallback = `Зона съёмки слишком большая (${metrics.maxHorizontalSpanM.toFixed(2)} м). Держитесь над участком ${MAP_ZONE_LABEL}.`;
    issues.push({
      code: 'zone_too_large',
      message: localizePreflightMessage('zone_too_large', fallback),
    });
  }

  if (durationSec < RECOMMENDED_DURATION_MIN_SEC) {
    const fallback = `Короткая запись (${durationSec.toFixed(1)} с). Для зоны ${MAP_ZONE_LABEL} лучше ${RECOMMENDED_DURATION_MIN_SEC}–${RECOMMENDED_DURATION_MAX_SEC} с.`;
    issues.push({
      code: 'duration_short_for_zone',
      message: localizePreflightMessage('duration_short_for_zone', fallback),
    });
  }

  return issues;
}

export function formatCaptureZoneSummary(metrics: CaptureZoneMetrics): string {
  return `Зона ${metrics.maxHorizontalSpanM.toFixed(2)} м · обход ${metrics.pathLengthM.toFixed(2)} м · ракурсы ${Math.round(metrics.yawCoverageDeg)}°`;
}

export type ZoneLimitStatus = 'ok' | 'warn' | 'over';

export function getSpanLimitStatus(spanM: number): ZoneLimitStatus {
  if (spanM <= MAP_ZONE_MAX_M) {
    return 'ok';
  }
  if (spanM <= MAP_ZONE_SOFT_MAX_M) {
    return 'warn';
  }
  return 'over';
}

export function getPathLimitStatus(pathM: number): ZoneLimitStatus {
  return pathM >= MIN_ORBIT_PATH_M ? 'ok' : 'warn';
}

export function getYawLimitStatus(yawDeg: number): ZoneLimitStatus {
  return yawDeg >= MIN_YAW_COVERAGE_DEG ? 'ok' : 'warn';
}

// Мёртвый код: цвета и худший статус читают только тесты, экран их не рисует.
// export function zoneLimitColor(status: ZoneLimitStatus): string {
//   switch (status) {
//     case 'ok':
//       return '#4caf50';
//     case 'warn':
//       return '#ff9800';
//     case 'over':
//       return '#f44336';
//   }
// }
//
// export function worstZoneLimitStatus(statuses: ZoneLimitStatus[]): ZoneLimitStatus {
//   if (statuses.includes('over')) {
//     return 'over';
//   }
//   if (statuses.includes('warn')) {
//     return 'warn';
//   }
//   return 'ok';
// }
