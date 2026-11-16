/** Camera access for the AR scan; unavailable means there is no native check (web, tests). */
export const CameraPermission = {
  Granted: 'granted',
  Denied: 'denied',
  Unavailable: 'unavailable',
} as const;

export type CameraPermissionStatus = (typeof CameraPermission)[keyof typeof CameraPermission];
