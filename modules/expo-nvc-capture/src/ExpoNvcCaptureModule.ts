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
  resumeSessionIfNeeded(): void;
  startRecording(safetySquare?: boolean, invisibleWalls?: boolean): Promise<void>;
  stopRecording(): Promise<CaptureResult>;
  getStatus(): CaptureStatusEvent;
  /**
   * Pack the listed files of a capture folder (paths relative to it) into a zip at zipUri,
   * streamed from disk. Listed files that do not exist are left out. iOS only.
   */
  writeCaptureZip(captureDirectory: string, files: string[], zipUri: string): Promise<void>;
}

export default requireNativeModule<ExpoNvcCaptureModule>('ExpoNvcCapture');
