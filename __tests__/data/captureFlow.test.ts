import * as FileSystem from 'expo-file-system/legacy';
import type { CaptureResult } from 'expo-nvc-capture';

import { discardCaptureRecording, finishCaptureRecording } from '@/data/captureFlow';
import { captureRepository } from '@/data/captureRepository';
import { runPreflight } from '@/data/preflight';

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: jest.fn(async () => undefined),
}));

jest.mock('@/data/preflight', () => ({
  runPreflight: jest.fn(),
}));

jest.mock('@/data/captureRepository', () => ({
  captureRepository: {
    saveCapture: jest.fn(),
  },
}));

const runPreflightMock = runPreflight as jest.Mock;
const saveCaptureMock = captureRepository.saveCapture as jest.Mock;
const deleteAsync = FileSystem.deleteAsync as jest.Mock;

const capture: CaptureResult = {
  captureId: 'capture_2026-08-15_163953',
  directory: '/documents/captures/capture_2026-08-15_163953',
  videoPath: '/documents/captures/capture_2026-08-15_163953/video.mp4',
  posesPath: '/documents/captures/capture_2026-08-15_163953/poses.json',
  metadataPath: '/documents/captures/capture_2026-08-15_163953/metadata.json',
  durationSec: 15,
  poseCount: 90,
  depthFrameCount: 0,
  floorDetected: true,
};

describe('capture-flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('checks a stopped take and keeps it for My maps when it passes', async () => {
    runPreflightMock.mockResolvedValue({ ok: true, issues: [] });
    saveCaptureMock.mockResolvedValue({
      ...capture,
      preflightOk: true,
      savedAt: '2026-08-15T13:00:00.000Z',
    });

    const stopRecording = jest.fn().mockResolvedValue(capture);
    const result = await finishCaptureRecording(stopRecording);

    expect(stopRecording).toHaveBeenCalledTimes(1);
    expect(runPreflightMock).toHaveBeenCalledWith({
      videoPath: capture.videoPath,
      posesPath: capture.posesPath,
      durationSec: capture.durationSec,
      poseCount: capture.poseCount,
    });
    expect(saveCaptureMock).toHaveBeenCalledWith(capture);
    expect(result.capture.preflightOk).toBe(true);
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('deletes a take that fails the check and still returns it for the result sheet', async () => {
    const issues = [{ code: 'orbit_too_small', message: 'Walk all the way around the spot.' }];
    runPreflightMock.mockResolvedValue({ ok: false, issues });

    const result = await finishCaptureRecording(jest.fn().mockResolvedValue(capture));

    expect(saveCaptureMock).not.toHaveBeenCalled();
    expect(deleteAsync).toHaveBeenCalledWith(capture.directory, { idempotent: true });
    expect(result.preflight.issues).toEqual(issues);
    expect(result.capture).toEqual(
      expect.objectContaining({ captureId: capture.captureId, preflightOk: false }),
    );
  });

  it('deletes the take folder when the check itself fails', async () => {
    runPreflightMock.mockRejectedValue(new Error('Could not read the video.'));

    await expect(finishCaptureRecording(jest.fn().mockResolvedValue(capture))).rejects.toThrow(
      'Could not read the video.',
    );
    expect(deleteAsync).toHaveBeenCalledWith(capture.directory, { idempotent: true });
  });

  it('deletes the take folder when saving a good take fails', async () => {
    runPreflightMock.mockResolvedValue({ ok: true, issues: [] });
    saveCaptureMock.mockRejectedValue(new Error('disk full'));

    await expect(finishCaptureRecording(jest.fn().mockResolvedValue(capture))).rejects.toThrow(
      'disk full',
    );
    expect(deleteAsync).toHaveBeenCalledWith(capture.directory, { idempotent: true });
  });

  it('cancel stops the take and deletes only its own folder', async () => {
    const take = (directory: string, captureId = 'capture_2026-08-15_163953') =>
      jest.fn(async () => ({ captureId, directory }) as CaptureResult);

    await discardCaptureRecording(take('/documents/captures/capture_2026-08-15_163953/'));
    expect(deleteAsync).toHaveBeenCalledWith('/documents/captures/capture_2026-08-15_163953', {
      idempotent: true,
    });

    deleteAsync.mockClear();
    await discardCaptureRecording(take('/documents'));
    await discardCaptureRecording(take('/documents/captures/other', 'other'));
    await discardCaptureRecording(jest.fn(async () => null as unknown as CaptureResult));
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(saveCaptureMock).not.toHaveBeenCalled();
  });

  it('cancel ends quietly when the AR module could not save the take', async () => {
    const stopRecording = jest.fn(async () => {
      throw new Error('Need at least 2 pose frames. Move slowly and retry.');
    });

    await expect(discardCaptureRecording(stopRecording)).resolves.toBeUndefined();
    expect(deleteAsync).not.toHaveBeenCalled();
  });
});
