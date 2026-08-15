import { Alert } from 'react-native';

import { confirmAndShareCapture, showShareError } from '@/lib/share-capture';

jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

describe('share-capture', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows confirmation before sharing', () => {
    const share = jest.fn().mockResolvedValue(undefined);
    const capture = {
      captureId: 'capture_2026-08-15_163953',
      directory: '/documents/captures/capture_2026-08-15_163953',
      videoPath: '/documents/captures/capture_2026-08-15_163953/video.mp4',
      posesPath: '/documents/captures/capture_2026-08-15_163953/poses.json',
      metadataPath: '/documents/captures/capture_2026-08-15_163953/metadata.json',
      durationSec: 12,
      poseCount: 90,
      depthFrameCount: 0,
      floorDetected: true,
    };

    confirmAndShareCapture(capture, share);

    expect(Alert.alert).toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('shows share error alert', () => {
    showShareError(new Error('boom'));
    expect(Alert.alert).toHaveBeenCalled();
  });
});
