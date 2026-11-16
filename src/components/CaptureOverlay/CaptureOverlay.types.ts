import type { TrackingStatus, WizardStepId } from '@/data';

export interface CaptureOverlayProps {
  activeStep: WizardStepId;
  hint: string;
  trackingStatus: TrackingStatus;
  isExpoGo: boolean;
  isRecording?: boolean;
  durationSec?: number;
  cancelDisabled?: boolean;
  onCancel?: () => void;
}

export interface RecordingProgressProps {
  durationSec: number;
}
