/** Build status of a job on the service, the same four as on the computer. */
export const JobStatus = {
  Queued: 'queued',
  Running: 'running',
  Success: 'success',
  Fail: 'fail',
} as const;

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

/** A job as GET /api/jobs returns it; the phone reads only these fields. */
export interface ServiceJob {
  id: string;
  status: JobStatus;
  reason?: string | null;
  created_at: string;
  finished_at?: string | null;
}

/** The computer waiting for approval, as POST /api/pairings/inspect describes it. */
export interface PairingRequest {
  browser: string;
  requested_at: string;
}

/** A browser signed in to this phone's maps, from GET /api/computers. */
export interface Computer {
  id: number;
  browser?: string | null;
  connected_at: string;
  expires_at: string;
}

/** What the phone read from the computer screen: the QR code text or the typed code. */
export type PairingKey = { qr: string } | { code: string };

export interface UploadHandle {
  done: Promise<ServiceJob>;
  cancel: () => void;
}
