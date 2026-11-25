import { shareCaptureBundle } from './captureExport';
import {
  clearCaptureJob,
  deleteCapture,
  listCaptures,
  saveCapture,
  setCaptureJob,
} from './captureIndex';
import type { CaptureRepository } from './types';

export const captureRepository: CaptureRepository = {
  listCaptures,
  saveCapture,
  deleteCapture,
  setCaptureJob,
  clearCaptureJob,
  shareCaptureBundle,
};
