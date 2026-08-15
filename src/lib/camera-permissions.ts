import { Platform } from 'react-native';

import { ExpoNvcCaptureModule } from 'expo-nvc-capture';

export type CameraPermissionStatus = 'granted' | 'denied' | 'unavailable';

function mapNativeStatus(status: string | undefined): CameraPermissionStatus {
  if (status === 'granted' || status === 'denied') {
    return status;
  }
  return 'unavailable';
}

export async function requestCameraPermission(): Promise<CameraPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }

  try {
    if (!ExpoNvcCaptureModule.requestCameraPermission) {
      return 'unavailable';
    }
    return mapNativeStatus(await ExpoNvcCaptureModule.requestCameraPermission());
  } catch {
    return 'unavailable';
  }
}

export async function getCameraPermissionStatus(): Promise<CameraPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }

  try {
    if (!ExpoNvcCaptureModule.getCameraPermissionStatus) {
      return 'unavailable';
    }
    return mapNativeStatus(ExpoNvcCaptureModule.getCameraPermissionStatus());
  } catch {
    return 'unavailable';
  }
}

/** True when JS should not block the AR session over camera permission. */
export function isCameraAccessAllowed(status: CameraPermissionStatus): boolean {
  return status === 'granted' || status === 'unavailable';
}
