import { Platform } from 'react-native';
import { ExpoNvcCaptureModule } from 'expo-nvc-capture';

import {
  getCameraPermissionStatus,
  isCameraAccessAllowed,
  requestCameraPermission,
} from '@/data/cameraPermissions';

jest.mock('expo-nvc-capture', () => ({
  ExpoNvcCaptureModule: {},
}));

const native = ExpoNvcCaptureModule as {
  requestCameraPermission?: jest.Mock;
  getCameraPermissionStatus?: jest.Mock | (() => string);
};

describe('camera-permissions', () => {
  const previousOs = Platform.OS;

  afterEach(() => {
    delete native.requestCameraPermission;
    delete native.getCameraPermissionStatus;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => previousOs });
  });

  it('allows AR when permission is granted or native API is unavailable', () => {
    expect(isCameraAccessAllowed('granted')).toBe(true);
    expect(isCameraAccessAllowed('unavailable')).toBe(true);
    expect(isCameraAccessAllowed('denied')).toBe(false);
  });

  it('does not ask the native module for camera access on web', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });

    await expect(requestCameraPermission()).resolves.toBe('unavailable');
    await expect(getCameraPermissionStatus()).resolves.toBe('unavailable');
  });

  it('maps granted, denied, and unknown native statuses', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    native.requestCameraPermission = jest.fn().mockResolvedValue('granted');
    native.getCameraPermissionStatus = jest.fn().mockReturnValue('denied');

    await expect(requestCameraPermission()).resolves.toBe('granted');
    await expect(getCameraPermissionStatus()).resolves.toBe('denied');

    native.requestCameraPermission.mockResolvedValue('restricted');
    await expect(requestCameraPermission()).resolves.toBe('unavailable');
  });

  it('reports unavailable when the native call is missing or throws', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });

    await expect(requestCameraPermission()).resolves.toBe('unavailable');
    await expect(getCameraPermissionStatus()).resolves.toBe('unavailable');

    native.requestCameraPermission = jest.fn().mockRejectedValue(new Error('camera'));
    native.getCameraPermissionStatus = () => {
      throw new Error('camera');
    };

    await expect(requestCameraPermission()).resolves.toBe('unavailable');
    await expect(getCameraPermissionStatus()).resolves.toBe('unavailable');
  });
});
