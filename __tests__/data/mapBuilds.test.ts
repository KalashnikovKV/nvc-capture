import { act, renderHook } from '@testing-library/react-native';

import type { SavedCapture } from '@/data';
import { deleteJob, listJobs, uploadCapture } from '@/data/api';
import { captureRepository } from '@/data/captureRepository';
import { haptics } from '@/utils/haptics';
import {
  buildMap,
  cancelBuild,
  deleteFromService,
  getCaptureStatus,
  refreshJobs,
  resetMapBuilds,
  useMapBuilds,
} from '@/data/mapBuilds';

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: jest.fn(async () => undefined),
}));

jest.mock('@/utils/haptics', () => ({
  haptics: { press: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

jest.mock('@/data/captureExport', () => ({
  writeUploadZip: jest.fn(async () => 'file:///cache/uploads/capture.zip'),
}));

jest.mock('@/data/captureRepository', () => ({
  captureRepository: {
    setCaptureJob: jest.fn(async () => undefined),
    clearCaptureJob: jest.fn(async () => undefined),
  },
}));

jest.mock('@/data/api', () => ({
  deleteJob: jest.fn(async () => undefined),
  listJobs: jest.fn(),
  uploadCapture: jest.fn(),
}));

const upload = uploadCapture as jest.Mock;
const setCaptureJob = captureRepository.setCaptureJob as jest.Mock;
const clearCaptureJob = captureRepository.clearCaptureJob as jest.Mock;
const mockDeleteJob = deleteJob as jest.Mock;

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

  it('keeps a job stored while an older list request was on its way', async () => {
    const jobId = 'job_000000000002';
    let answer: (jobs: unknown[]) => void = () => undefined;
    (listJobs as jest.Mock).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    upload.mockResolvedValue({
      cancel: jest.fn(),
      done: Promise.resolve({ id: jobId, status: 'queued', created_at: '2026-11-19T10:00:00Z' }),
    });
    const { result } = await renderHook(() => useMapBuilds());

    const listing = refreshJobs();
    await act(() => buildMap(capture));
    // The answer was made before the service knew the new job.
    answer([]);
    await act(() => listing);

    expect(getCaptureStatus(capture, result.current)).toEqual({ kind: 'queued', jobId });
    // The next list request starts after the job was stored: its answer is the truth.
    (listJobs as jest.Mock).mockResolvedValueOnce([]);
    await act(() => refreshJobs());
    expect(getCaptureStatus(capture, result.current)).toEqual({ kind: 'gone', jobId });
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
    expect(haptics.success).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(
      'Could not remember the job of a capture',
      expect.any(Error),
    );
    await unmount();
    logged.mockRestore();
  });

  it('deletes a map from the service and shows its capture as not sent', async () => {
    const jobId = 'job_000000000001';
    (listJobs as jest.Mock).mockResolvedValue([
      { id: jobId, status: 'success', created_at: '2026-10-06T12:00:00Z' },
    ]);
    const { result } = await renderHook(() => useMapBuilds());
    await act(async () => {
      await refreshJobs();
    });
    expect(getCaptureStatus({ ...capture, jobId }, result.current)).toEqual({
      kind: 'success',
      jobId,
    });

    await act(async () => {
      await deleteFromService({ ...capture, jobId }, jobId);
    });

    expect(mockDeleteJob).toHaveBeenCalledWith(jobId);
    expect(clearCaptureJob).toHaveBeenCalledWith(capture.captureId);
    expect(result.current.jobs[jobId]).toBeUndefined();
    expect(getCaptureStatus(capture, result.current)).toEqual({ kind: 'not-sent' });
  });

  it('still succeeds when the phone cannot forget the job after the delete', async () => {
    const jobId = 'job_000000000001';
    clearCaptureJob.mockRejectedValueOnce(new Error('disk full'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(deleteFromService({ ...capture, jobId }, jobId)).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledWith('Could not forget the job of a capture', expect.any(Error));
    logged.mockRestore();
  });

  it('keeps the map when the service refuses to delete it', async () => {
    mockDeleteJob.mockRejectedValueOnce(new Error('This map is being built.'));

    await expect(deleteFromService(capture, 'job_000000000001')).rejects.toThrow(
      'This map is being built.',
    );
    expect(clearCaptureJob).not.toHaveBeenCalled();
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
