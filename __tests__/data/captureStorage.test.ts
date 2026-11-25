import * as FileSystem from 'expo-file-system/legacy';

import { scanDiskCaptures } from '@/data/captureStorage';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  makeDirectoryAsync: jest.fn(async () => undefined),
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const readDirectoryAsync = FileSystem.readDirectoryAsync as jest.Mock;

const ROOT = '/documents/captures';
const FOLDER = Symbol('folder');
const SAVED_AT = 1_700_000_000;

/** Paths of a file system: a folder, or a file with its text. */
type Entries = Record<string, string | typeof FOLDER>;

function disk(entries: Entries): void {
  getInfoAsync.mockImplementation(async (path: string) => {
    const entry = entries[path];
    if (entry === undefined) {
      return { exists: false };
    }
    return entry === FOLDER
      ? { exists: true, isDirectory: true, modificationTime: SAVED_AT }
      : { exists: true, isDirectory: false };
  });
  readAsStringAsync.mockImplementation(async (path: string) => {
    const entry = entries[path];
    if (typeof entry !== 'string') {
      throw new Error(`ENOENT: ${path}`);
    }
    return entry;
  });
}

function poses(...times: number[]): string {
  return JSON.stringify({ frames: times.map((timestamp_sec) => ({ timestamp_sec })) });
}

function capture(id: string, files: Record<string, string>): Entries {
  const entries: Entries = { [`${ROOT}/${id}`]: FOLDER };
  for (const [name, text] of Object.entries(files)) {
    entries[`${ROOT}/${id}/${name}`] = text;
  }
  return entries;
}

const A = 'capture_2026-08-15_163953';
const B = 'capture_2026-08-15_170000';
const C = 'capture_2026-08-15_171500';
const D = 'capture_2026-08-15_173000';

beforeEach(() => {
  jest.clearAllMocks();
});

describe('captures found on disk', () => {
  it('reads what a capture holds from its metadata, or from its poses when that is broken', async () => {
    readDirectoryAsync.mockResolvedValue([A, B, 'index.json', 'notes']);
    disk({
      ...capture(A, {
        'video.mp4': 'video',
        'poses.json': poses(0, 14.5),
        'metadata.json': JSON.stringify({
          duration_sec: 22,
          depth: { frame_count: 180 },
          floor_plane: { y: 0 },
        }),
        'depth/index.json': '{}',
      }),
      ...capture(B, { 'video.mp4': 'video', 'poses.json': poses(0, 4, 9.5), 'metadata.json': '{' }),
    });

    const found = await scanDiskCaptures();

    expect(
      found.map((item) => [
        item.captureId,
        item.durationSec,
        item.poseCount,
        item.depthFrameCount,
        item.floorDetected,
        item.depthIndexPath !== undefined,
      ]),
    ).toEqual([
      [A, 22, 2, 180, true, true],
      [B, 9.5, 3, 0, false, false],
    ]);
    expect(found[0].savedAt).toBe(new Date(SAVED_AT * 1000).toISOString());
    expect(found.every((item) => item.preflightOk === false)).toBe(true);
  });

  it('skips what is not a whole capture, and what the index already has', async () => {
    readDirectoryAsync.mockResolvedValue([A, B, C, D]);
    disk({
      ...capture(A, { 'poses.json': poses(0, 1) }), // no video
      ...capture(B, { 'video.mp4': 'video', 'poses.json': 'not json' }),
      [`${ROOT}/${C}`]: 'a file, not a folder',
      ...capture(D, { 'video.mp4': 'video', 'poses.json': poses(0, 1) }),
    });

    await expect(scanDiskCaptures(new Set([D]))).resolves.toEqual([]);
    expect(readAsStringAsync).not.toHaveBeenCalledWith(`${ROOT}/${D}/poses.json`);
  });

  it('finds nothing when the captures folder cannot be read', async () => {
    readDirectoryAsync.mockRejectedValue(new Error('permission denied'));

    await expect(scanDiskCaptures()).resolves.toEqual([]);
  });
});
