import { act, renderHook } from '@testing-library/react-native';

import type { SavedCapture } from '@/data';
import { listJobs, uploadCapture } from '@/data/api';
import { captureRepository } from '@/data/captureRepository';
import {
  buildMap,
  cancelBuild,
  getCaptureStatus,
  refreshJobs,
  resetMapBuilds,
  useMapBuilds,
} from '@/data/mapBuilds';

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
  it('asks the service for the jobs once while an answer is on its way', async () => {
    let answer: (jobs: unknown[]) => void = () => undefined;
    const list = listJobs as jest.Mock;
    list.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );

    const first = refreshJobs();
    const second = refreshJobs();
    answer([]);
    await Promise.all([first, second]);
    expect(list).toHaveBeenCalledTimes(1);

    // The next poll asks again.
    list.mockResolvedValueOnce([]);
    await refreshJobs();
    expect(list).toHaveBeenCalledTimes(2);
  });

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

  it('shows the new job even when the phone cannot remember it', async () => {
    const jobId = 'job_000000000002';
    upload.mockResolvedValue({
      cancel: jest.fn(),
      done: Promise.resolve({ id: jobId, status: 'queued', created_at: '2026-11-19T10:00:00Z' }),
    });
    setCaptureJob.mockRejectedValueOnce(new Error('disk full'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { result, unmount } = await renderHook(() => useMapBuilds());

    await act(() => buildMap(capture));

    expect(getCaptureStatus(capture, result.current)).toEqual({ kind: 'queued', jobId });
    expect(logged).toHaveBeenCalledWith(
      'Could not remember the job of a capture',
      expect.any(Error),
    );
    await unmount();
    logged.mockRestore();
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
