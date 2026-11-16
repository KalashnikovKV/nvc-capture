import { CAPTURE_ID_PATTERN, isSavedCapture } from '@/data/captureRecords';

describe('capture-types', () => {
  it('validates saved capture entries', () => {
    expect(
      isSavedCapture({
        captureId: 'capture_2026-08-15_163953',
        directory: '/documents/captures/capture_2026-08-15_163953',
        videoPath: '/documents/captures/capture_2026-08-15_163953/video.mp4',
        posesPath: '/documents/captures/capture_2026-08-15_163953/poses.json',
        metadataPath: '/documents/captures/captures/capture_2026-08-15_163953/metadata.json',
        durationSec: 12,
        poseCount: 90,
        depthFrameCount: 0,
        floorDetected: true,
        preflightOk: true,
        savedAt: '2026-08-15T13:00:00.000Z',
      }),
    ).toBe(true);
  });

  it('rejects malformed index entries', () => {
    expect(isSavedCapture({ captureId: '../escape' })).toBe(false);
    expect(isSavedCapture(null)).toBe(false);
    expect(
      isSavedCapture({
        captureId: 'capture_2026-08-15_163953',
        directory: '/documents/captures/capture_2026-08-15_163953',
        videoPath: '/video.mp4',
        posesPath: '/poses.json',
        metadataPath: '/metadata.json',
        durationSec: '12',
        poseCount: 90,
        preflightOk: true,
        savedAt: '2026-08-15T13:00:00.000Z',
      }),
    ).toBe(false);
  });

  it('matches capture id pattern', () => {
    expect(CAPTURE_ID_PATTERN.test('capture_2026-08-15_163953')).toBe(true);
    expect(CAPTURE_ID_PATTERN.test('invalid')).toBe(false);
  });
});
