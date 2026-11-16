import type { ServiceJob } from './service';

/** Where Build map is for a capture before the service has a job for it. */
export const SendPhase = {
  Preparing: 'preparing',
  Sending: 'sending',
  Failed: 'failed',
} as const;

export type SendPhase = (typeof SendPhase)[keyof typeof SendPhase];

export type SendState =
  | { phase: typeof SendPhase.Preparing }
  | { phase: typeof SendPhase.Sending; progress: number }
  | { phase: typeof SendPhase.Failed; message: string };

export interface BuildsState {
  /** Captures being zipped or sent, or whose sending failed, by capture id. */
  sending: Readonly<Record<string, SendState>>;
  /** Jobs sent from this phone in this session, by capture id (the index has them too). */
  jobIdByCapture: Readonly<Record<string, string>>;
  /** The service's answer for the jobs of this phone, by job id. */
  jobs: Readonly<Record<string, ServiceJob>>;
  /** When the job list was last read from the service; null until it was. */
  syncedAt: string | null;
  /** Why the last reading failed; null when it worked. */
  syncError: string | null;
}

/** What a card in My maps says about its capture. */
export const CaptureStatusKind = {
  NotSent: 'not-sent',
  Preparing: 'preparing',
  Sending: 'sending',
  SendFailed: 'send-failed',
  Queued: 'queued',
  Running: 'running',
  Success: 'success',
  Fail: 'fail',
  Gone: 'gone',
  Unknown: 'unknown',
} as const;

export type CaptureStatusKind = (typeof CaptureStatusKind)[keyof typeof CaptureStatusKind];

export type CaptureStatus =
  | { kind: typeof CaptureStatusKind.NotSent }
  | { kind: typeof CaptureStatusKind.Preparing }
  | { kind: typeof CaptureStatusKind.Sending; progress: number }
  | { kind: typeof CaptureStatusKind.SendFailed; message: string }
  | {
      kind:
        | typeof CaptureStatusKind.Queued
        | typeof CaptureStatusKind.Running
        | typeof CaptureStatusKind.Success;
      jobId: string;
    }
  | { kind: typeof CaptureStatusKind.Fail; jobId: string; reason: string | null }
  | { kind: typeof CaptureStatusKind.Gone; jobId: string }
  | { kind: typeof CaptureStatusKind.Unknown; jobId: string };
