import * as FileSystem from 'expo-file-system/legacy';

import { makePoseFrame, makePosesDocument } from '../fixtures/poses';
import { runPreflight } from '@/data/preflight';

jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;

function makeValidOrbitPoses() {
  const frames = [];
  for (let index = 0; index <= 30; index += 1) {
    const timestamp = index * 0.4;
    const angle = index * 30;
    const radians = (angle * Math.PI) / 180;
    const x = 0.15 * Math.sin(radians);
    const z = 0.15 * Math.cos(radians);
    frames.push(makePoseFrame(timestamp, x, z, angle));
  }

  return makePosesDocument(frames);
}

describe('preflight', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes for a valid capture', async () => {
    const poses = makeValidOrbitPoses();

    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValue(JSON.stringify(poses));

    const result = await runPreflight({
      videoPath: '/tmp/video.mp4',
      posesPath: '/tmp/poses.json',
      durationSec: 12,
      poseCount: poses.frames.length,
    });

    expect(result.issues.map((issue) => issue.code)).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.zoneSummary).toMatch(/^Walk .* m across/);
  });

  it('reports missing files and invalid schema', async () => {
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.endsWith('poses.json'),
    }));
    readAsStringAsync.mockResolvedValue(JSON.stringify({ invalid: true }));

    const result = await runPreflight({
      videoPath: '/tmp/video.mp4',
      posesPath: '/tmp/poses.json',
      durationSec: 2,
      poseCount: 1,
    });

    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['video_missing', 'duration_too_short', 'poses_invalid_schema']),
    );
  });

  it('reports pose gaps and duplicate timestamps', async () => {
    const poses = makePosesDocument([
      makePoseFrame(0, 0, 0, 0),
      makePoseFrame(0, 0.1, 0, 0),
      makePoseFrame(2, 0.2, 0, 10),
    ]);

    getInfoAsync.mockResolvedValue({ exists: true });
    readAsStringAsync.mockResolvedValue(JSON.stringify(poses));

    const result = await runPreflight({
      videoPath: '/tmp/video.mp4',
      posesPath: '/tmp/poses.json',
      durationSec: 2,
      poseCount: poses.frames.length,
    });

    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['poses_duplicate_timestamps', 'poses_gap_too_large']),
    );
  });
});
