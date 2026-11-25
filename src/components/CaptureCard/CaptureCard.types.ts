import type { CaptureStatus, SavedCapture } from '@/data';

export interface CaptureCardProps {
  capture: SavedCapture;
  status: CaptureStatus;
  /** A delete from the service or a share file is being made: ⋯ spins and waits. */
  isWorking?: boolean;
  onBuild: (capture: SavedCapture) => void;
  onCancelSending: (capture: SavedCapture) => void;
  onUseOnComputer: () => void;
  onScanAgain: () => void;
  onShare: (capture: SavedCapture) => void;
  onDelete: (capture: SavedCapture) => void;
  onDeleteFromService: (capture: SavedCapture, jobId: string) => void;
}

export interface CardActionProps {
  status: CaptureStatus;
  title: string;
  onBuild: () => void;
  onCancelSending: () => void;
  onUseOnComputer: () => void;
  onScanAgain: () => void;
}

/** Colour of the status badge. */
export const StatusTone = {
  Neutral: 'neutral',
  Progress: 'progress',
  Ok: 'ok',
  Error: 'error',
} as const;

export type StatusTone = (typeof StatusTone)[keyof typeof StatusTone];

/** What the card says about a status: badge text, its colour, and a line under it. */
export interface StatusDescription {
  label: string;
  tone: StatusTone;
  hint: string | null;
}
