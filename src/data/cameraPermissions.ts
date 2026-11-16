import { Platform } from 'react-native';

import { ExpoNvcCaptureModule } from 'expo-nvc-capture';

import { CameraPermission, type CameraPermissionStatus } from './types';

function mapNativeStatus(status: string | undefined): CameraPermissionStatus {
  if (status === CameraPermission.Granted || status === CameraPermission.Denied) {
    return status;
  }
  return CameraPermission.Unavailable;
}

export async function requestCameraPermission(): Promise<CameraPermissionStatus> {
  if (Platform.OS === 'web') {
    return CameraPermission.Unavailable;
  }

  try {
    if (!ExpoNvcCaptureModule.requestCameraPermission) {
      return CameraPermission.Unavailable;
    }
    return mapNativeStatus(await ExpoNvcCaptureModule.requestCameraPermission());
  } catch {
    return CameraPermission.Unavailable;
  }
}

export async function getCameraPermissionStatus(): Promise<CameraPermissionStatus> {
  if (Platform.OS === 'web') {
    return CameraPermission.Unavailable;
  }

  try {
    if (!ExpoNvcCaptureModule.getCameraPermissionStatus) {
      return CameraPermission.Unavailable;
    }
    return mapNativeStatus(ExpoNvcCaptureModule.getCameraPermissionStatus());
  } catch {
    return CameraPermission.Unavailable;
  }
}

/** True when JS should not block the AR session over camera permission. */
export function isCameraAccessAllowed(status: CameraPermissionStatus): boolean {
  return status === CameraPermission.Granted || status === CameraPermission.Unavailable;
}
