import type { CaptureResult } from 'expo-nvc-capture';

import {
  deleteCapture as deleteCaptureImpl,
  listCaptures as listCapturesImpl,
  saveCapture as saveCaptureImpl,
  shareCaptureBundle as shareCaptureBundleImpl,
  type SavedCapture,
} from '@/lib/captures';

export type { SavedCapture };

export interface CaptureRepository {
  listCaptures(): Promise<SavedCapture[]>;
  saveCapture(capture: CaptureResult, preflightOk: boolean): Promise<SavedCapture>;
  deleteCapture(captureId: string): Promise<void>;
  shareCaptureBundle(capture: CaptureResult): Promise<void>;
}

export const captureRepository: CaptureRepository = {
  listCaptures: listCapturesImpl,
  saveCapture: saveCaptureImpl,
  deleteCapture: deleteCaptureImpl,
  shareCaptureBundle: shareCaptureBundleImpl,
};
