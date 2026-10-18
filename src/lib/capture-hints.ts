import type { CaptureStatusEvent } from 'expo-nvc-capture';

import { t } from '@/i18n';
import {
  getPathLimitStatus,
  getSpanLimitStatus,
  getYawLimitStatus,
  MAP_ZONE_SOFT_MAX_M,
  RECOMMENDED_DURATION_MIN_SEC,
} from '@/lib/capture-zone';

/** Horizontal distance from camera to zone center above which we warn. */
export const MAX_DISTANCE_FROM_ZONE_M = 1.3;

export type CaptureWarningTone = 'info' | 'warn' | 'error';

export interface CaptureWarning {
  id: string;
  message: string;
  tone: CaptureWarningTone;
}

export function getLiveCaptureWarning(status: CaptureStatusEvent): CaptureWarning | null {
  if (!status.isRecording) {
    return null;
  }

  const zone = status.zone;
  const duration = status.durationSec;

  if (
    typeof status.distanceFromZoneCenterM === 'number' &&
    status.distanceFromZoneCenterM > MAX_DISTANCE_FROM_ZONE_M
  ) {
    return {
      id: 'too-far-from-zone',
      message: t('hints.tooFarFromZone'),
      tone: 'warn',
    };
  }

  if (zone) {
    const spanStatus = getSpanLimitStatus(zone.maxHorizontalSpanM);
    if (spanStatus === 'over' || zone.maxHorizontalSpanM > MAP_ZONE_SOFT_MAX_M) {
      return {
        id: 'zone-too-large',
        message: t('hints.zoneTooLarge'),
        tone: 'warn',
      };
    }

    if (duration >= 5 && getPathLimitStatus(zone.pathLengthM) !== 'ok') {
      return {
        id: 'standing-still',
        message: t('hints.standingStill'),
        tone: 'error',
      };
    }

    if (duration >= 8 && getYawLimitStatus(zone.yawCoverageDeg) !== 'ok') {
      return {
        id: 'yaw-limited',
        message: t('hints.yawLimited'),
        tone: 'warn',
      };
    }
  } else if (duration >= 5) {
    return {
      id: 'standing-still',
      message: t('hints.standingStill'),
      tone: 'error',
    };
  }

  if (duration > 0 && duration < RECOMMENDED_DURATION_MIN_SEC && duration >= 3) {
    return {
      id: 'keep-going',
      message: t('hints.keepGoing', {
        sec: Math.ceil(RECOMMENDED_DURATION_MIN_SEC - duration),
      }),
      tone: 'info',
    };
  }

  return null;
}

// Мёртвый код: экран показывает formatCaptureZoneSummary, не эту строку.
// export function formatCaptureZoneSummaryRu(metrics: {
//   maxHorizontalSpanM: number;
//   pathLengthM: number;
//   yawCoverageDeg: number;
// }): string {
//   return `Зона ${metrics.maxHorizontalSpanM.toFixed(1)} м · обход ${metrics.pathLengthM.toFixed(1)} м · ракурсы ${Math.round(metrics.yawCoverageDeg)}°`;
// }

export { localizePreflightMessage } from '@/i18n';
