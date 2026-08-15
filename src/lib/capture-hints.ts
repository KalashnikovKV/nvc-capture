import type { CaptureStatusEvent } from 'expo-nvc-capture';

import {
  getPathLimitStatus,
  getSpanLimitStatus,
  getYawLimitStatus,
  MAP_ZONE_LABEL,
  MAP_ZONE_SOFT_MAX_M,
  MIN_ORBIT_PATH_M,
  MIN_YAW_COVERAGE_DEG,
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

export function getPreRecordingWarning(status: CaptureStatusEvent): CaptureWarning | null {
  if (status.isRecording) {
    return null;
  }

  if (status.zonePlaced !== true) {
    return null;
  }

  return {
    id: 'align-subject',
    message: 'Разместите объект внутри зелёного квадрата, затем нажмите «Запись»',
    tone: 'info',
  };
}

export function getLiveCaptureWarning(status: CaptureStatusEvent): CaptureWarning | null {
  if (!status.isRecording) {
    return getPreRecordingWarning(status);
  }

  const zone = status.zone;
  const duration = status.durationSec;

  if (
    typeof status.distanceFromZoneCenterM === 'number' &&
    status.distanceFromZoneCenterM > MAX_DISTANCE_FROM_ZONE_M
  ) {
    return {
      id: 'too-far-from-zone',
      message: 'Вы слишком далеко от зоны — подойдите ближе к квадрату',
      tone: 'warn',
    };
  }

  if (zone) {
    const spanStatus = getSpanLimitStatus(zone.maxHorizontalSpanM);
    if (spanStatus === 'over' || zone.maxHorizontalSpanM > MAP_ZONE_SOFT_MAX_M) {
      return {
        id: 'zone-too-large',
        message: `Снимаете слишком большую область — держитесь над одним участком ${MAP_ZONE_LABEL}`,
        tone: 'warn',
      };
    }

    if (duration >= 5 && getPathLimitStatus(zone.pathLengthM) !== 'ok') {
      return {
        id: 'standing-still',
        message: 'Не стойте на месте — медленно обойдите круг вокруг зоны',
        tone: 'error',
      };
    }

    if (duration >= 8 && getYawLimitStatus(zone.yawCoverageDeg) !== 'ok') {
      return {
        id: 'yaw-limited',
        message: 'Покажите зону с разных сторон — повернитесь и пройдите вокруг',
        tone: 'warn',
      };
    }
  } else if (duration >= 5) {
    return {
      id: 'standing-still',
      message: 'Не стойте на месте — медленно обойдите круг вокруг зоны',
      tone: 'error',
    };
  }

  if (duration > 0 && duration < RECOMMENDED_DURATION_MIN_SEC && duration >= 3) {
    return {
      id: 'keep-going',
      message: `Продолжайте обход ещё ~${Math.ceil(RECOMMENDED_DURATION_MIN_SEC - duration)} сек`,
      tone: 'info',
    };
  }

  return null;
}

const PREFLIGHT_MESSAGES_RU: Record<string, string> = {
  video_missing: 'Видеофайл не найден.',
  poses_missing: 'Файл poses.json не найден.',
  duration_too_short: 'Запись должна быть не короче 5 секунд.',
  poses_too_few: 'Слишком мало кадров позы — двигайтесь медленнее и переснимите.',
  poses_invalid_schema: 'Файл poses.json не соответствует схеме.',
  poses_duplicate_timestamps: 'Дублирующиеся метки времени в poses.json.',
  poses_start_gap: 'Poses должны начинаться с начала видео.',
  poses_end_gap: 'Poses должны покрывать всю длительность видео.',
  poses_gap_too_large: 'Слишком большой разрыв между кадрами — переснимите плавнее.',
  poses_read_failed: 'Не удалось прочитать poses.json.',
  orbit_too_small: `Не стойте на месте — медленно обойдите круг вокруг зоны ${MAP_ZONE_LABEL}.`,
  yaw_too_limited: 'Слишком одинаковые ракурсы — пройдите вокруг и покажите все стороны.',
  zone_too_large: `Снимали слишком большую область — держитесь над одним участком ${MAP_ZONE_LABEL}.`,
  duration_short_for_zone: `Запись слишком короткая для зоны ${MAP_ZONE_LABEL} — снимайте 10–30 секунд.`,
};

export function localizePreflightMessage(code: string, fallback: string): string {
  return PREFLIGHT_MESSAGES_RU[code] ?? fallback;
}

export function formatCaptureZoneSummaryRu(metrics: {
  maxHorizontalSpanM: number;
  pathLengthM: number;
  yawCoverageDeg: number;
}): string {
  return `Зона ${metrics.maxHorizontalSpanM.toFixed(1)} м · обход ${metrics.pathLengthM.toFixed(1)} м · ракурсы ${Math.round(metrics.yawCoverageDeg)}°`;
}
