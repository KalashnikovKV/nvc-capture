import * as FileSystem from 'expo-file-system/legacy';

import {
  deleteCapture,
  formatCaptureDateLabel,
  formatDuration,
  listCaptures,
  saveCapture,
  type SavedCapture,
} from '@/lib/captures';
import type { CaptureResult, Transform4x4 } from 'expo-nvc-capture';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  cacheDirectory: '/cache/',
  EncodingType: { Base64: 'base64' },
  makeDirectoryAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;
const readDirectoryAsync = FileSystem.readDirectoryAsync as jest.Mock;
const deleteAsync = FileSystem.deleteAsync as jest.Mock;

const CAPTURE_ID = 'capture_2026-08-15_163953';
const DIRECTORY = `/documents/captures/${CAPTURE_ID}`;

function makeCaptureResult(overrides: Partial<CaptureResult> = {}): CaptureResult {
  return {
    captureId: CAPTURE_ID,
    directory: DIRECTORY,
    videoPath: `${DIRECTORY}/video.mp4`,
    posesPath: `${DIRECTORY}/poses.json`,
    metadataPath: `${DIRECTORY}/metadata.json`,
    durationSec: 12,
    poseCount: 120,
    depthFrameCount: 0,
    floorDetected: true,
    ...overrides,
  };
}

function mockExistingCapture(capture: CaptureResult): void {
  getInfoAsync.mockImplementation(async (path: string) => {
    if (path.endsWith('video.mp4') || path.endsWith('poses.json')) {
      return { exists: true, isDirectory: false, modificationTime: 1_700_000_000 };
    }
    if (path === capture.directory) {
      return { exists: true, isDirectory: true, modificationTime: 1_700_000_000 };
    }
    if (path.endsWith('metadata.json') || path.endsWith('depth/index.json')) {
      return { exists: false };
    }
    if (path.endsWith('/captures/index.json')) {
      return { exists: false };
    }
    return { exists: false };
  });

  readAsStringAsync.mockImplementation(async (path: string) => {
    if (path.endsWith('poses.json')) {
      return JSON.stringify({
        schema_version: '1.0.0',
        coordinate_system: {
          up_axis: 'Y',
          units: 'meters',
          convention: 'camera_to_world',
        },
        source: 'arkit',
        frames: [{ timestamp_sec: 0, transform: makeIdentity() }, { timestamp_sec: 12, transform: makeIdentity() }],
      });
    }
    return '[]';
  });
}

function makeIdentity(): Transform4x4 {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

describe('captures', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    readDirectoryAsync.mockResolvedValue([CAPTURE_ID]);
    (FileSystem.makeDirectoryAsync as jest.Mock).mockResolvedValue(undefined);
    writeAsStringAsync.mockResolvedValue(undefined);
    deleteAsync.mockResolvedValue(undefined);
  });

  it('formats duration as mm:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(-3)).toBe('0:00');
  });

  it('formats a capture date for the map card', () => {
    expect(formatCaptureDateLabel('capture_2026-10-06_145900')).toBe('6 октября, 14:59');
  });

  it('discovers captures on disk and writes index', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    const captures = await listCaptures();

    expect(captures).toHaveLength(1);
    expect(captures[0].captureId).toBe(CAPTURE_ID);
    expect(writeAsStringAsync).toHaveBeenCalled();
  });

  it('saves capture to index with preflight flag', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    const saved = await saveCapture(capture, true);

    expect(saved.preflightOk).toBe(true);
    expect(saved.captureId).toBe(CAPTURE_ID);
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/captures/index.json',
      expect.stringContaining(CAPTURE_ID),
    );
  });

  it('deletes capture directory and index entry', async () => {
    const capture = makeCaptureResult();
    const indexed: SavedCapture[] = [
      {
        ...capture,
        preflightOk: true,
        savedAt: new Date().toISOString(),
      },
    ];

    getInfoAsync.mockImplementation(async (path: string) => {
      if (path.endsWith('/captures/index.json')) {
        return { exists: true };
      }
      if (path === capture.directory) {
        return { exists: true, isDirectory: true };
      }
      if (path.endsWith('.zip')) {
        return { exists: false };
      }
      return { exists: true };
    });

    readAsStringAsync.mockResolvedValue(JSON.stringify(indexed));
    readDirectoryAsync.mockResolvedValue([CAPTURE_ID]);
    mockExistingCapture(capture);

    await deleteCapture(CAPTURE_ID);

    expect(deleteAsync).toHaveBeenCalledWith(capture.directory, { idempotent: true });
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/captures/index.json',
      expect.not.stringContaining(CAPTURE_ID),
    );
  });

  it('rejects invalid capture ids on delete', async () => {
    await expect(deleteCapture('../escape')).rejects.toThrow(/Invalid capture id/);
  });

  it('filters invalid entries from index.json', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    getInfoAsync.mockImplementation(async (path: string) => {
      if (path.endsWith('/captures/index.json')) {
        return { exists: true };
      }
      return { exists: true, isDirectory: false, modificationTime: 1_700_000_000 };
    });

    readAsStringAsync.mockImplementation(async (path: string) => {
      if (path.endsWith('/captures/index.json')) {
        return JSON.stringify([
          { captureId: '../escape', directory: '/bad' },
          {
            ...capture,
            preflightOk: true,
            savedAt: '2026-08-15T13:00:00.000Z',
          },
        ]);
      }
      if (path.endsWith('poses.json')) {
        return JSON.stringify({
          schema_version: '1.0.0',
          coordinate_system: {
            up_axis: 'Y',
            units: 'meters',
            convention: 'camera_to_world',
          },
          source: 'arkit',
          frames: [{ timestamp_sec: 0, transform: makeIdentity() }],
        });
      }
      return '[]';
    });

    const captures = await listCaptures();
    expect(captures).toHaveLength(1);
    expect(captures[0].captureId).toBe(CAPTURE_ID);
  });
});
