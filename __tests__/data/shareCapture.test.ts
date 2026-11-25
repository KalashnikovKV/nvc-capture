import { Alert } from 'react-native';

import { confirmAndShareCapture } from '@/data/shareCapture';

type AlertButtons = { text?: string; onPress?: () => void }[];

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

describe('confirmAndShareCapture', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('warns what the file holds and shares only after Share', () => {
    const share = jest.fn().mockResolvedValue(undefined);

    confirmAndShareCapture(capture, share);

    const [title, message, buttons] = (Alert.alert as jest.Mock).mock.calls[0];
    expect(title).toBe('Share the capture file?');
    expect(message).toMatch(/Share it only with people you trust/);
    expect(share).not.toHaveBeenCalled();

    (buttons as AlertButtons).find((button) => button.text === 'Share')?.onPress?.();
    expect(share).toHaveBeenCalledWith(capture);
  });

  it('explains a failed share', async () => {
    const share = jest
      .fn()
      .mockRejectedValue(new Error('Sharing is not available on this device.'));

    confirmAndShareCapture(capture, share);
    const [, , buttons] = (Alert.alert as jest.Mock).mock.calls[0];
    (buttons as AlertButtons).find((button) => button.text === 'Share')?.onPress?.();
    await Promise.resolve();
    await Promise.resolve();

    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Could not share the file',
      'Sharing is not available on this device.',
    );
  });
});
