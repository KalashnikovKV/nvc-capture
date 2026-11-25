import type { CaptureResult } from 'expo-nvc-capture';

import type { PreflightResult } from './preflight';

/** A take kept on the phone, as My maps lists it. */
export interface SavedCapture extends CaptureResult {
  preflightOk: boolean;
  savedAt: string;
  /** The service job built from this capture, once Build map has sent it. */
  jobId?: string;
}

/** Where the files of a capture are on the phone, by its id. */
export interface CaptureFiles {
  directory: string;
  videoPath: string;
  posesPath: string;
  metadataPath: string;
  depthIndexPath: string;
}

/** A finished take and its check; the take stays on the phone only when the check passed. */
export interface CaptureFlowResult {
  capture: SavedCapture;
  preflight: PreflightResult;
}

export interface CaptureRepository {
  listCaptures(): Promise<SavedCapture[]>;
  /** Keep a take that passed the check, so My maps shows it. */
  saveCapture(capture: CaptureResult): Promise<SavedCapture>;
  deleteCapture(captureId: string): Promise<void>;
  setCaptureJob(captureId: string, jobId: string): Promise<void>;
  /** Forget the job of a capture: its map was deleted from the service. */
  clearCaptureJob(captureId: string): Promise<void>;
  shareCaptureBundle(capture: CaptureResult): Promise<void>;
}
