import type { CaptureResult, CaptureStatusEvent } from './ExpoNvcCapture.types';

const unsupported = (): never => {
  throw new Error('AR capture is only available on iOS and Android devices.');
};

const ExpoNvcCaptureModule = {
  isSupported: () => false,
  getCameraPermissionStatus: () => 'unavailable',
  requestCameraPermission: async () => 'unavailable',
  resumeSessionIfNeeded: () => undefined,
  startRecording: async (_safetySquare?: boolean, _invisibleWalls?: boolean) => unsupported(),
  stopRecording: async (): Promise<CaptureResult> => unsupported(),
  writeCaptureZip: async (_captureDirectory: string, _files: string[], _zipUri: string) =>
    unsupported(),
  getStatus: (): CaptureStatusEvent => ({
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'notAvailable',
    trackingReason: 'Web platform is not supported',
    trackingReasonCode: 'unavailable',
  }),
  addListener: (_eventName: 'onStatusUpdate', _listener: (event: CaptureStatusEvent) => void) => ({
    remove: () => undefined,
  }),
  removeAllListeners: (_eventName?: 'onStatusUpdate') => undefined,
};

export default ExpoNvcCaptureModule;
