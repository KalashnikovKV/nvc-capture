import type {
  PoseFrame,
  PosesDocument,
  PoseSource,
  Transform4x4,
} from 'expo-nvc-capture';

export const POSES_SCHEMA_VERSION = '1.0.0' as const;

export const MAX_POSE_GAP_SEC = 0.5;
export const MIN_DURATION_SEC = 5;
// Мёртвый код: автостоп смотрит на 30 с, эта константа нигде не читается.
// export const MAX_DURATION_SEC = 60;
export const MIN_POSE_FRAMES = 2;

export function createEmptyPosesDocument(source: PoseSource = 'unknown'): PosesDocument {
  return {
    schema_version: POSES_SCHEMA_VERSION,
    coordinate_system: {
      up_axis: 'Y',
      units: 'meters',
      convention: 'camera_to_world',
    },
    source,
    frames: [],
  };
}

export function isTransform4x4(value: unknown): value is Transform4x4 {
  if (!Array.isArray(value) || value.length !== 4) {
    return false;
  }

  return value.every(
    (row) =>
      Array.isArray(row) &&
      row.length === 4 &&
      row.every((cell) => typeof cell === 'number' && Number.isFinite(cell)),
  );
}

export function isPoseFrame(value: unknown): value is PoseFrame {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const frame = value as PoseFrame;
  return (
    typeof frame.timestamp_sec === 'number' &&
    Number.isFinite(frame.timestamp_sec) &&
    frame.timestamp_sec >= 0 &&
    isTransform4x4(frame.transform)
  );
}

export function isPosesDocument(value: unknown): value is PosesDocument {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const document = value as PosesDocument;
  const coordinateSystem = document.coordinate_system;

  return (
    document.schema_version === POSES_SCHEMA_VERSION &&
    coordinateSystem?.up_axis === 'Y' &&
    coordinateSystem?.units === 'meters' &&
    coordinateSystem?.convention === 'camera_to_world' &&
    Array.isArray(document.frames) &&
    document.frames.every(isPoseFrame)
  );
}

export function sortPoseFrames(frames: PoseFrame[]): PoseFrame[] {
  return [...frames].sort((left, right) => left.timestamp_sec - right.timestamp_sec);
}

export function findMaxPoseGap(frames: PoseFrame[]): number {
  if (frames.length < 2) {
    return Number.POSITIVE_INFINITY;
  }

  let maxGap = 0;
  for (let index = 1; index < frames.length; index += 1) {
    maxGap = Math.max(maxGap, frames[index].timestamp_sec - frames[index - 1].timestamp_sec);
  }

  return maxGap;
}

export function hasUniqueTimestamps(frames: PoseFrame[]): boolean {
  const timestamps = frames.map((frame) => frame.timestamp_sec);
  return new Set(timestamps).size === timestamps.length;
}
