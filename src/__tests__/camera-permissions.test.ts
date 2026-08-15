jest.mock('expo-nvc-capture', () => ({
  ExpoNvcCaptureModule: {},
}));

import { isCameraAccessAllowed } from '@/lib/camera-permissions';

describe('camera-permissions', () => {
  it('allows AR when permission is granted or native API is unavailable', () => {
    expect(isCameraAccessAllowed('granted')).toBe(true);
    expect(isCameraAccessAllowed('unavailable')).toBe(true);
    expect(isCameraAccessAllowed('denied')).toBe(false);
  });
});
