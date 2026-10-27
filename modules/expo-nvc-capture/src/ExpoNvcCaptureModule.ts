import { NativeModule, requireNativeModule } from 'expo';

import type {
  CaptureResult,
  CaptureStatusEvent,
  ExpoNvcCaptureModuleEvents,
} from './ExpoNvcCapture.types';

declare class ExpoNvcCaptureModule extends NativeModule<ExpoNvcCaptureModuleEvents> {
  isSupported(): boolean;
  getCameraPermissionStatus?(): string;
  requestCameraPermission?(): Promise<string>;
  startSession(): Promise<void>;
  stopSession(): Promise<void>;
  resumeSessionIfNeeded(): void;
  startRecording(safetySquare?: boolean): Promise<void>;
  stopRecording(): Promise<CaptureResult>;
  getStatus(): CaptureStatusEvent;
}

export default requireNativeModule<ExpoNvcCaptureModule>('ExpoNvcCapture');
