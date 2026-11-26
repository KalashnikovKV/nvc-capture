import { act, cleanup, renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { SavedCapture, ServiceJob } from '@/data';
import { deleteJob, listJobs, uploadCapture } from '@/data/api';
import { writeUploadZip } from '@/data/captureExport';
import { captureRepository } from '@/data/captureRepository';
import { useMapsScreen } from '@/data/hooks/useMapsScreen';
import { resetMapBuilds } from '@/data/mapBuilds';
import { confirmAndShareCapture } from '@/data/shareCapture';
import { JOB_POLL_MS } from '@/res';

const mockNavigation = { navigate: jest.fn() };

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => effect(), [effect]);
    },
    useNavigation: () => mockNavigation,
  };
});

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: jest.fn(async () => undefined),
}));

jest.mock('@/data/captureRepository', () => ({
  captureRepository: {
    listCaptures: jest.fn(),
    deleteCapture: jest.fn(),
    setCaptureJob: jest.fn(async () => undefined),
    clearCaptureJob: jest.fn(async () => undefined),
    shareCaptureBundle: jest.fn(),
  },
}));

jest.mock('@/data/captureExport', () => ({
  writeUploadZip: jest.fn(async () => '/cache/uploads/capture.zip'),
}));

jest.mock('@/data/api', () => ({
  deleteJob: jest.fn(async () => undefined),
  listJobs: jest.fn(),
  uploadCapture: jest.fn(),
}));

jest.mock('@/data/captureTerms', () => ({
  acceptedTermsVersion: jest.fn(async () => '2026-11-26'),
}));

jest.mock('@/data/shareCapture', () => ({
  confirmAndShareCapture: jest.fn(),
}));

const listCaptures = captureRepository.listCaptures as jest.Mock;
const deleteCapture = captureRepository.deleteCapture as jest.Mock;
const setCaptureJob = captureRepository.setCaptureJob as jest.Mock;
const mockListJobs = listJobs as jest.Mock;
const mockUpload = uploadCapture as jest.Mock;
const mockDeleteJob = deleteJob as jest.Mock;
const clearCaptureJob = captureRepository.clearCaptureJob as jest.Mock;

function makeCapture(id: string, preflightOk: boolean, jobId?: string): SavedCapture {
  return {
    captureId: id,
    directory: `/documents/captures/${id}`,
    videoPath: `/documents/captures/${id}/video.mp4`,
    posesPath: `/documents/captures/${id}/poses.json`,
    metadataPath: `/documents/captures/${id}/metadata.json`,
    durationSec: 22,
    poseCount: 186,
    depthFrameCount: 186,
    floorDetected: true,
    preflightOk,
    savedAt: '2026-10-06T11:59:00.000Z',
    ...(jobId ? { jobId } : {}),
  };
}

function job(id: string, status: ServiceJob['status'], reason: string | null = null): ServiceJob {
  return { id, status, reason, created_at: '2026-11-15T12:00:00Z', finished_at: null };
}

const BUILT = 'capture_2026-10-06_145900';
const FRESH = 'capture_2026-10-06_150500';

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe('useMapsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMapBuilds();
    listCaptures.mockResolvedValue([
      makeCapture(BUILT, true, 'job_000000000001'),
      makeCapture(FRESH, true),
      makeCapture('capture_2026-10-06_151000', false),
    ]);
    mockListJobs.mockResolvedValue([job('job_000000000001', 'success')]);
  });

  it('lists captures that passed the check with the status of their builds', async () => {
    const { result } = await renderHook(() => useMapsScreen());

    await waitFor(() => {
      expect(result.current.captures.map((capture) => capture.captureId)).toEqual([BUILT, FRESH]);
      expect(result.current.syncedAt).not.toBeNull();
    });
    expect(result.current.statuses[BUILT]).toEqual({ kind: 'success', jobId: 'job_000000000001' });
    expect(result.current.statuses[FRESH]).toEqual({ kind: 'not-sent' });
    expect(result.current.syncError).toBeNull();
  });

  it('keeps the service error to show it and marks unknown builds', async () => {
    mockListJobs.mockRejectedValue(new Error("Can't reach the service."));

    const { result } = await renderHook(() => useMapsScreen());

    await waitFor(() => {
      expect(result.current.syncError).toBe("Can't reach the service.");
    });
    expect(result.current.statuses[BUILT]).toEqual({ kind: 'unknown', jobId: 'job_000000000001' });
  });

  it('keeps the screen working when the captures cannot be read', async () => {
    listCaptures.mockRejectedValue(new Error('index unreadable'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const { result } = await renderHook(() => useMapsScreen());

    await waitFor(() => {
      expect(logged).toHaveBeenCalledWith('Could not read the captures', expect.any(Error));
      expect(result.current.syncedAt).not.toBeNull();
    });
    expect(result.current.captures).toEqual([]);
    logged.mockRestore();
  });

  it('asks the service again while a map is building and stops once it is ready', async () => {
    jest.useFakeTimers();
    mockListJobs.mockResolvedValue([job('job_000000000001', 'running')]);

    const { result } = await renderHook(() => useMapsScreen());
    await act(async () => {
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.statuses[BUILT]).toEqual({
        kind: 'running',
        jobId: 'job_000000000001',
      });
    });
    const callsBefore = mockListJobs.mock.calls.length;

    mockListJobs.mockResolvedValue([job('job_000000000001', 'success')]);
    await act(async () => {
      jest.advanceTimersByTime(JOB_POLL_MS);
    });
    await waitFor(() => {
      expect(result.current.statuses[BUILT]).toEqual({
        kind: 'success',
        jobId: 'job_000000000001',
      });
    });
    expect(mockListJobs.mock.calls.length).toBe(callsBefore + 1);

    await act(async () => {
      jest.advanceTimersByTime(JOB_POLL_MS * 3);
    });
    expect(mockListJobs.mock.calls.length).toBe(callsBefore + 1);
  });

  it('builds a map: sends the zip, remembers the job and shows it queued', async () => {
    let finish: (value: ServiceJob) => void = () => undefined;
    let report: (share: number) => void = () => undefined;
    mockUpload.mockImplementation(
      async (_uri: string, _terms: string | null, onProgress: (share: number) => void) => {
        report = onProgress;
        return {
          done: new Promise<ServiceJob>((resolve) => (finish = resolve)),
          cancel: jest.fn(),
        };
      },
    );

    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));

    await act(async () => {
      result.current.handleBuild(result.current.captures[1]);
    });
    await waitFor(() =>
      expect(result.current.statuses[FRESH]).toEqual({ kind: 'sending', progress: 0 }),
    );
    expect(writeUploadZip).toHaveBeenCalledWith(expect.objectContaining({ captureId: FRESH }));
    // The capture goes with the version of the terms accepted on this phone.
    expect(mockUpload).toHaveBeenCalledWith(
      '/cache/uploads/capture.zip',
      '2026-11-26',
      expect.any(Function),
    );

    await act(async () => {
      report(0.456);
    });
    expect(result.current.statuses[FRESH]).toEqual({ kind: 'sending', progress: 45 });

    await act(async () => {
      finish(job('job_000000000002', 'queued'));
    });
    await waitFor(() =>
      expect(result.current.statuses[FRESH]).toEqual({ kind: 'queued', jobId: 'job_000000000002' }),
    );
    expect(setCaptureJob).toHaveBeenCalledWith(FRESH, 'job_000000000002');
  });

  it('stops sending on request and shows a failed send with its reason', async () => {
    let fail: (error: Error) => void = () => undefined;
    const cancel = jest.fn(() => fail(new Error('aborted')));
    mockUpload.mockImplementation(async () => ({
      done: new Promise<ServiceJob>((_resolve, reject) => (fail = reject)),
      cancel,
    }));

    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));
    const fresh = result.current.captures[1];

    await act(async () => {
      result.current.handleBuild(fresh);
    });
    await waitFor(() => expect(result.current.statuses[FRESH].kind).toBe('sending'));
    await act(async () => {
      result.current.handleCancelSending(fresh);
    });
    await waitFor(() => expect(result.current.statuses[FRESH]).toEqual({ kind: 'not-sent' }));
    expect(cancel).toHaveBeenCalledTimes(1);

    mockUpload.mockRejectedValueOnce(new Error('The capture file is larger than 400 MB.'));
    await act(async () => {
      result.current.handleBuild(fresh);
    });
    await waitFor(() =>
      expect(result.current.statuses[FRESH]).toEqual({
        kind: 'send-failed',
        message: 'The capture file is larger than 400 MB.',
      }),
    );
  });

  it('refreshes on pull and reports the spinner state', async () => {
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));
    const reads = listCaptures.mock.calls.length;

    await act(async () => {
      await result.current.refresh();
    });

    expect(listCaptures.mock.calls.length).toBe(reads + 1);
    expect(result.current.isRefreshing).toBe(false);
  });

  it('deletes, shares, and opens the scanner and Use on a computer', async () => {
    deleteCapture.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));
    const fresh = result.current.captures[1];

    await act(async () => {
      result.current.handleDelete(fresh);
    });
    await waitFor(() => expect(deleteCapture).toHaveBeenCalledWith(FRESH));

    result.current.handleShare(fresh);
    expect(confirmAndShareCapture).toHaveBeenCalledWith(fresh, expect.any(Function));

    result.current.handleScan();
    expect(mockNavigation.navigate).toHaveBeenCalledWith('scan_screen');

    result.current.openConnect();
    expect(mockNavigation.navigate).toHaveBeenCalledWith('connect_screen');
  });

  it('deletes a map from the service and shows the capture as not sent', async () => {
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.statuses[BUILT]?.kind).toBe('success'));
    listCaptures.mockResolvedValue([makeCapture(BUILT, true), makeCapture(FRESH, true)]);

    await act(async () => {
      result.current.handleDeleteFromService(result.current.captures[0], 'job_000000000001');
    });

    await waitFor(() => expect(result.current.statuses[BUILT]).toEqual({ kind: 'not-sent' }));
    expect(mockDeleteJob).toHaveBeenCalledWith('job_000000000001');
    expect(clearCaptureJob).toHaveBeenCalledWith(BUILT);
  });

  it('marks the card as working while its delete or its share file runs', async () => {
    let deleted = () => {};
    mockDeleteJob.mockReturnValueOnce(new Promise<void>((resolve) => (deleted = resolve)));
    let shared = () => {};
    (captureRepository.shareCaptureBundle as jest.Mock).mockReturnValueOnce(
      new Promise<void>((resolve) => (shared = resolve)),
    );
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));
    const [built, fresh] = result.current.captures;

    await act(async () => {
      result.current.handleDeleteFromService(built, 'job_000000000001');
    });
    expect([...result.current.workingCaptureIds]).toEqual([BUILT]);

    result.current.handleShare(fresh);
    const share = (confirmAndShareCapture as jest.Mock).mock.calls.at(-1)[1];
    await act(async () => {
      void share(fresh);
    });
    expect([...result.current.workingCaptureIds].sort()).toEqual([BUILT, FRESH].sort());

    await act(async () => deleted());
    await act(async () => shared());
    expect(result.current.workingCaptureIds.size).toBe(0);
  });

  it('explains why the service did not delete a map', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const busy = 'This map is being built. Delete it when the build has finished.';
    mockDeleteJob.mockRejectedValueOnce(new Error(busy));
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));

    await act(async () => {
      result.current.handleDeleteFromService(result.current.captures[0], 'job_000000000001');
    });

    await waitFor(() => expect(alert).toHaveBeenCalledWith('Something went wrong', busy));
    expect(result.current.statuses[BUILT]?.kind).toBe('success');
    alert.mockRestore();
  });

  it('explains a failed delete', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    deleteCapture.mockRejectedValue(new Error('Capture "x" not found.'));
    const { result } = await renderHook(() => useMapsScreen());
    await waitFor(() => expect(result.current.captures).toHaveLength(2));

    await act(async () => {
      result.current.handleDelete(result.current.captures[0]);
    });

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Something went wrong', 'Capture "x" not found.'),
    );
    alert.mockRestore();
  });
});
