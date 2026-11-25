import type { CaptureStatusEvent } from 'expo-nvc-capture';

import { RECOMMENDED_DURATION_MIN_SEC, t } from '@/res';

import { getPathLimitStatus, getSpanLimitStatus, getYawLimitStatus } from './captureZone';
import { CaptureWarningTone, ZoneLimit, type CaptureWarning } from './types';

/** Horizontal distance from camera to zone center above which we warn. */
const MAX_DISTANCE_FROM_ZONE_M = 1.3;
/** From this second on, a take that barely moves is asked to walk. */
const STANDING_STILL_AFTER_SEC = 5;
/** From this second on, a take that sees the spot from too few sides is asked to walk around it. */
const FEW_SIDES_AFTER_SEC = 8;
/** "Keep walking" shows from this second until the take is long enough. */
const KEEP_GOING_AFTER_SEC = 3;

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
      tone: CaptureWarningTone.Warn,
    };
  }

  if (zone) {
    if (getSpanLimitStatus(zone.maxHorizontalSpanM) === ZoneLimit.Over) {
      return {
        id: 'zone-too-large',
        message: t('hints.zoneTooLarge'),
        tone: CaptureWarningTone.Warn,
      };
    }

    if (
      duration >= STANDING_STILL_AFTER_SEC &&
      getPathLimitStatus(zone.pathLengthM) !== ZoneLimit.Ok
    ) {
      return {
        id: 'standing-still',
        message: t('hints.standingStill'),
        tone: CaptureWarningTone.Error,
      };
    }

    if (
      duration >= FEW_SIDES_AFTER_SEC &&
      getYawLimitStatus(zone.yawCoverageDeg) !== ZoneLimit.Ok
    ) {
      return {
        id: 'yaw-limited',
        message: t('hints.yawLimited'),
        tone: CaptureWarningTone.Warn,
      };
    }
  } else if (duration >= STANDING_STILL_AFTER_SEC) {
    return {
      id: 'standing-still',
      message: t('hints.standingStill'),
      tone: CaptureWarningTone.Error,
    };
  }

  if (duration >= KEEP_GOING_AFTER_SEC && duration < RECOMMENDED_DURATION_MIN_SEC) {
    return {
      id: 'keep-going',
      message: t('hints.keepGoing', {
        sec: Math.ceil(RECOMMENDED_DURATION_MIN_SEC - duration),
      }),
      tone: CaptureWarningTone.Info,
    };
  }

  return null;
}
