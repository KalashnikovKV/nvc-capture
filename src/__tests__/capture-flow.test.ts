import type { CaptureResult } from 'expo-nvc-capture';

import { finishCaptureRecording } from '@/lib/capture-flow';
import { captureRepository } from '@/lib/capture-repository';
import { runPreflight } from '@/lib/preflight';

jest.mock('@/lib/preflight', () => ({
  runPreflight: jest.fn(),
}));

jest.mock('@/lib/capture-repository', () => ({
  captureRepository: {
    saveCapture: jest.fn(),
  },
}));

const runPreflightMock = runPreflight as jest.Mock;
const saveCaptureMock = captureRepository.saveCapture as jest.Mock;

describe('capture-flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // it('builds nvc command from capture id', () => {
  //   expect(buildNvcCommand('capture_2026-08-15_163953')).toBe(
  //     'nvc build capture_2026-08-15_163953/video.mp4 --poses capture_2026-08-15_163953/poses.json --metadata capture_2026-08-15_163953/metadata.json --out ./map_artifact',
  //   );
  // });

  it('runs preflight and saves capture after stopRecording', async () => {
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
    expect(saveCaptureMock).toHaveBeenCalledWith(capture, true);
    // expect(result.buildCommand).toContain(capture.captureId);
    expect(result.saved.preflightOk).toBe(true);
  });
});
