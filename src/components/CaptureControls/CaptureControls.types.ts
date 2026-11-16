export interface CaptureControlsProps {
  isSaving: boolean;
  isRecording: boolean;
  error: string | null;
  recordDisabled: boolean;
  recordLabel: string;
  onRecordPress: () => void;
}
