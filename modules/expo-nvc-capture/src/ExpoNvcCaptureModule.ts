import { NativeModule, requireNativeModule } from 'expo';

import type {
  CaptureResult,
  CaptureStatusEvent,
  ExpoNvcCaptureModuleEvents,
} from './ExpoNvcCapture.types';

declare class ExpoNvcCaptureModule extends NativeModule<ExpoNvcCaptureModuleEvents> {
  isSupported(): boolean;
  startSession(): Promise<void>;
  stopSession(): Promise<void>;
  resumeSessionIfNeeded(): void;
  startRecording(): Promise<void>;
  stopRecording(): Promise<CaptureResult>;
  getStatus(): CaptureStatusEvent;
}

export default requireNativeModule<ExpoNvcCaptureModule>('ExpoNvcCapture');
