import * as FileSystem from 'expo-file-system/legacy';

import type { SavedCapture } from '@/data';
import {
  clearCaptureJob,
  deleteCapture,
  listCaptures,
  saveCapture,
  setCaptureJob,
} from '@/data/captureIndex';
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
        frames: [
          { timestamp_sec: 0, transform: makeIdentity() },
          { timestamp_sec: 12, transform: makeIdentity() },
        ],
      });
    }
    return '[]';
  });
}

/** index.json exists with this text; everything else stays as mocked before. */
function mockIndex(text: string): void {
  const info = getInfoAsync.getMockImplementation();
  const read = readAsStringAsync.getMockImplementation();
  getInfoAsync.mockImplementation(async (path: string) =>
    path.endsWith('/captures/index.json') ? { exists: true, isDirectory: false } : info?.(path),
  );
  readAsStringAsync.mockImplementation(async (path: string) =>
    path.endsWith('/captures/index.json') ? text : read?.(path),
  );
}

function savedRecord(captureId: string, jobId: string): SavedCapture {
  const directory = `/documents/captures/${captureId}`;
  return {
    ...makeCaptureResult({
      captureId,
      directory,
      videoPath: `${directory}/video.mp4`,
      posesPath: `${directory}/poses.json`,
      metadataPath: `${directory}/metadata.json`,
    }),
    preflightOk: true,
    savedAt: '2026-08-15T16:00:00.000Z',
    jobId,
  };
}

function makeIdentity(): Transform4x4 {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

describe('capture index', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    readDirectoryAsync.mockResolvedValue([CAPTURE_ID]);
    (FileSystem.makeDirectoryAsync as jest.Mock).mockResolvedValue(undefined);
    writeAsStringAsync.mockResolvedValue(undefined);
    deleteAsync.mockResolvedValue(undefined);
  });

  it('discovers captures on disk and writes index', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    const captures = await listCaptures();

    expect(captures).toHaveLength(1);
    expect(captures[0].captureId).toBe(CAPTURE_ID);
    expect(writeAsStringAsync).toHaveBeenCalled();
  });

  it('keeps a checked take in the index for My maps', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    const saved = await saveCapture(capture);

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
    expect(deleteAsync).toHaveBeenCalledWith(`/cache/uploads/${CAPTURE_ID}.zip`, {
      idempotent: true,
    });
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/captures/index.json',
      expect.not.stringContaining(CAPTURE_ID),
    );
  });

  it('deletes only the folder of the capture id, whatever path the index holds', async () => {
    const indexed: SavedCapture[] = [
      {
        ...makeCaptureResult({ directory: '/documents' }),
        preflightOk: true,
        savedAt: '2026-08-15T13:00:00.000Z',
      },
    ];
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: !path.endsWith('.zip'),
      isDirectory: path === DIRECTORY,
    }));
    readAsStringAsync.mockImplementation(async (path: string) =>
      path.endsWith('/captures/index.json') ? JSON.stringify(indexed) : '[]',
    );

    await deleteCapture(CAPTURE_ID);

    expect(deleteAsync).toHaveBeenCalledWith(DIRECTORY, { idempotent: true });
    expect(deleteAsync).not.toHaveBeenCalledWith('/documents', expect.anything());
  });

  it('keeps captures and their maps when iOS moves the app folder', async () => {
    // The index was written by an older install, whose folder had another path.
    const old = `/var/mobile/Containers/Data/Application/OLD/Documents/captures/${CAPTURE_ID}`;
    const indexed: SavedCapture[] = [
      {
        ...makeCaptureResult({
          directory: old,
          videoPath: `${old}/video.mp4`,
          posesPath: `${old}/poses.json`,
          metadataPath: `${old}/metadata.json`,
          depthIndexPath: `${old}/depth/index.json`,
        }),
        preflightOk: true,
        savedAt: '2026-08-15T13:00:00.000Z',
        jobId: 'job_0123456789ab',
      },
    ];
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.startsWith('/documents/'),
      isDirectory: path === DIRECTORY,
    }));
    readAsStringAsync.mockImplementation(async (path: string) =>
      path.endsWith('/captures/index.json') ? JSON.stringify(indexed) : '[]',
    );

    const captures = await listCaptures();

    expect(captures).toEqual([
      expect.objectContaining({
        captureId: CAPTURE_ID,
        preflightOk: true,
        jobId: 'job_0123456789ab',
        directory: DIRECTORY,
        videoPath: `${DIRECTORY}/video.mp4`,
        depthIndexPath: `${DIRECTORY}/depth/index.json`,
      }),
    ]);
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

  it('remembers the job built from a capture and keeps it on the next read', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);

    await setCaptureJob(CAPTURE_ID, 'job_0123456789ab');

    const written = JSON.parse(writeAsStringAsync.mock.calls.at(-1)[1]) as SavedCapture[];
    expect(written[0].jobId).toBe('job_0123456789ab');

    readAsStringAsync.mockImplementation(async (path: string) =>
      path.endsWith('/captures/index.json') ? JSON.stringify(written) : '[]',
    );
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.endsWith('index.json') || path.endsWith('video.mp4'),
    }));
    const [read] = await listCaptures();
    expect(read.jobId).toBe('job_0123456789ab');
  });

  it('forgets the job of a capture whose map was deleted from the service', async () => {
    const capture = makeCaptureResult();
    mockExistingCapture(capture);
    await setCaptureJob(CAPTURE_ID, 'job_0123456789ab');
    const remembered = JSON.parse(writeAsStringAsync.mock.calls.at(-1)[1]) as SavedCapture[];
    readAsStringAsync.mockImplementation(async (path: string) =>
      path.endsWith('/captures/index.json') ? JSON.stringify(remembered) : '[]',
    );

    await clearCaptureJob(CAPTURE_ID);

    const written = JSON.parse(writeAsStringAsync.mock.calls.at(-1)[1]) as SavedCapture[];
    expect(written).toHaveLength(1);
    expect(written[0].captureId).toBe(CAPTURE_ID);
    expect(written[0]).not.toHaveProperty('jobId');
    await expect(clearCaptureJob('../x')).rejects.toThrow('Invalid capture id');
  });

  it.each(['{"captures": []}', '[{"captureId"'])(
    'rebuilds an index that is not a list of captures from the disk: %s',
    async (text) => {
      mockExistingCapture(makeCaptureResult());
      mockIndex(text);

      const captures = await listCaptures();

      expect(captures.map((capture) => capture.captureId)).toEqual([CAPTURE_ID]);
      const written = JSON.parse(writeAsStringAsync.mock.calls.at(-1)[1]) as SavedCapture[];
      expect(written.map((capture) => capture.captureId)).toEqual([CAPTURE_ID]);
    },
  );

  it('forgets the job of one capture and keeps the job of the others', async () => {
    const other = 'capture_2026-08-15_170000';
    mockExistingCapture(makeCaptureResult());
    mockIndex(
      JSON.stringify([
        savedRecord(CAPTURE_ID, 'job_0123456789ab'),
        savedRecord(other, 'job_ba9876543210'),
      ]),
    );

    await clearCaptureJob(CAPTURE_ID);

    const written = JSON.parse(writeAsStringAsync.mock.calls.at(-1)[1]) as SavedCapture[];
    const jobs = Object.fromEntries(written.map((capture) => [capture.captureId, capture.jobId]));
    expect(jobs).toEqual({ [CAPTURE_ID]: undefined, [other]: 'job_ba9876543210' });
  });

  it('refuses to delete a capture it does not have', async () => {
    mockExistingCapture(makeCaptureResult());

    await expect(deleteCapture('capture_2026-01-01_000000')).rejects.toThrow('not found');
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('refuses a job id that is not one and drops a broken one from the index', async () => {
    await expect(setCaptureJob(CAPTURE_ID, '../../etc')).rejects.toThrow('Invalid job id');
    await expect(setCaptureJob('../x', 'job_0123456789ab')).rejects.toThrow('Invalid capture id');

    readDirectoryAsync.mockResolvedValue([]);
    const broken = { ...makeCaptureResult(), preflightOk: true, savedAt: 'x', jobId: 'job_nope' };
    readAsStringAsync.mockResolvedValue(JSON.stringify([broken]));
    getInfoAsync.mockResolvedValue({ exists: true });
    await expect(listCaptures()).resolves.toEqual([]);
  });

  it('does not read the files of a capture the index already has', async () => {
    const capture = makeCaptureResult();
    const indexed: SavedCapture[] = [
      { ...capture, preflightOk: true, savedAt: '2026-10-06T11:59:00.000Z' },
    ];
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: !path.endsWith('.zip'),
      isDirectory: path === capture.directory,
    }));
    readAsStringAsync.mockResolvedValue(JSON.stringify(indexed));
    readDirectoryAsync.mockResolvedValue([capture.captureId]);

    const captures = await listCaptures();

    expect(captures.map((entry) => entry.captureId)).toEqual([capture.captureId]);
    // Only index.json was read: poses.json of a long capture is megabytes of JSON.
    expect(readAsStringAsync.mock.calls.map(([path]) => path)).toEqual([
      '/documents/captures/index.json',
    ]);
    expect(writeAsStringAsync).not.toHaveBeenCalled();
  });
});
