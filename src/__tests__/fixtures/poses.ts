import type { PoseFrame, PosesDocument, Transform4x4 } from 'expo-nvc-capture';

export function makeTransform(x: number, y: number, z: number, yawDeg = 0): Transform4x4 {
  const radians = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return [
    [cos, 0, sin, x],
    [0, 1, 0, y],
    [-sin, 0, cos, z],
    [0, 0, 0, 1],
  ];
}

export function makePoseFrame(timestampSec: number, x: number, z: number, yawDeg = 0): PoseFrame {
  return {
    timestamp_sec: timestampSec,
    transform: makeTransform(x, 0, z, yawDeg),
  };
}

export function makePosesDocument(frames: PoseFrame[]): PosesDocument {
  return {
    schema_version: '1.0.0',
    coordinate_system: {
      up_axis: 'Y',
      units: 'meters',
      convention: 'camera_to_world',
    },
    source: 'arkit',
    frames,
  };
}
