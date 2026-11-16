import type { SavedCapture } from '@/data';
import { uploadCapture } from '@/data/api';
import { captureRepository } from '@/data/captureRepository';
import { buildMap, cancelBuild, getCaptureStatus, resetMapBuilds } from '@/data/mapBuilds';

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: jest.fn(async () => undefined),
}));

jest.mock('@/data/captureExport', () => ({
  writeUploadZip: jest.fn(async () => 'file:///cache/uploads/capture.zip'),
}));

jest.mock('@/data/captureRepository', () => ({
  captureRepository: { setCaptureJob: jest.fn(async () => undefined) },
}));

jest.mock('@/data/api', () => ({
  listJobs: jest.fn(),
  uploadCapture: jest.fn(),
}));

const upload = uploadCapture as jest.Mock;
const setCaptureJob = captureRepository.setCaptureJob as jest.Mock;

const capture: SavedCapture = {
  captureId: 'capture_2026-10-06_145900',
  directory: '/documents/captures/capture_2026-10-06_145900',
  videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
  posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
  metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
  durationSec: 22,
  poseCount: 186,
  depthFrameCount: 0,
  floorDetected: true,
  preflightOk: true,
  savedAt: '2026-10-06T11:59:00.000Z',
};

const flush = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

beforeEach(() => {
  jest.clearAllMocks();
  resetMapBuilds();
});

describe('map builds', () => {
  it('stops an upload that was asked to stop while it was being set up', async () => {
    // Setting up may take a request: the phone registers before its first upload.
    let finishSetup: () => void = () => undefined;
    const cancel = jest.fn();
    upload.mockImplementation(async () => {
      await new Promise<void>((resolve) => {
        finishSetup = resolve;
      });
      return {
        cancel,
        done: new Promise((_resolve, reject) => {
          cancel.mockImplementation(() => reject(new Error('Aborted')));
        }),
      };
    });

    const building = buildMap(capture);
    await flush();
    expect(upload).toHaveBeenCalledTimes(1);

    cancelBuild(capture.captureId);
    finishSetup();
    await building;

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(setCaptureJob).not.toHaveBeenCalled();
  });

  it('shows a job status this version of the app does not know as unknown', () => {
    const jobId = 'job_000000000001';
    const status = getCaptureStatus(
      { ...capture, jobId },
      {
        sending: {},
        jobIdByCapture: {},
        jobs: {
          [jobId]: {
            id: jobId,
            status: 'cancelled' as never,
            created_at: '2026-10-06T12:00:00Z',
          },
        },
        syncedAt: '2026-10-06T12:01:00Z',
        syncError: null,
      },
    );

    expect(status).toEqual({ kind: 'unknown', jobId });
  });
});
