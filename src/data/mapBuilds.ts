import * as FileSystem from 'expo-file-system/legacy';

import { t } from '@/res';
import { createStore, errorMessage, haptics } from '@/utils';

import { writeUploadZip } from './captureExport';
import { captureRepository } from './captureRepository';
import { acceptedTermsVersion } from './captureTerms';
import { deleteJob, listJobs, uploadCapture } from './api';
import {
  CaptureStatusKind,
  JobStatus,
  SendPhase,
  type BuildsState,
  type CaptureStatus,
  type SavedCapture,
  type SendState,
  type ServiceJob,
} from './types';

/**
 * Build map on the phone: zip a capture, send it to the service and follow its job. The state
 * lives outside the screens, so a capture keeps sending while the user switches tabs.
 */

const INITIAL_BUILDS: BuildsState = {
  sending: {},
  jobIdByCapture: {},
  jobs: {},
  syncedAt: null,
  syncError: null,
};

const buildsStore = createStore<BuildsState>(INITIAL_BUILDS);
const uploadCancels = new Map<string, () => void>();
const cancelledCaptures = new Set<string>();
/** Jobs stored by buildMap, numbered in order, so a list answer that started earlier can't drop them. */
let localJobCounter = 0;
const localJobOrder = new Map<string, number>();

export const useMapBuilds = buildsStore.use;

/** For tests: forget every send and job. */
export function resetMapBuilds(): void {
  uploadCancels.clear();
  cancelledCaptures.clear();
  localJobOrder.clear();
  localJobCounter = 0;
  refreshInFlight = null;
  buildsStore.set(INITIAL_BUILDS);
}

function setSendState(captureId: string, next: SendState | null): void {
  buildsStore.set((current) => {
    const sending = { ...current.sending };
    if (next) {
      sending[captureId] = next;
    } else {
      delete sending[captureId];
    }
    return { ...current, sending };
  });
}

let refreshInFlight: Promise<void> | null = null;

/**
 * Read the jobs of this phone from the service; a failure is kept to be shown, not thrown.
 * A call made while one is running gets that one: with a slow service the 5-second poll
 * would otherwise pile requests up and let an older answer overwrite a newer one.
 */
export function refreshJobs(): Promise<void> {
  refreshInFlight ??= loadJobs().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function loadJobs(): Promise<void> {
  const startedAt = localJobCounter;
  try {
    const jobs = await listJobs();
    buildsStore.set((current) => {
      const fresh = Object.fromEntries(jobs.map((job) => [job.id, job]));
      // A job stored after this request started may be missing from its answer: keep it.
      for (const [id, job] of Object.entries(current.jobs)) {
        if (!(id in fresh) && (localJobOrder.get(id) ?? 0) > startedAt) {
          fresh[id] = job;
        }
      }
      return { ...current, jobs: fresh, syncedAt: new Date().toISOString(), syncError: null };
    });
  } catch (error) {
    buildsStore.set((current) => ({
      ...current,
      syncError: errorMessage(error, t('common.error')),
    }));
  }
}

async function sendZip(captureId: string, zipUri: string): Promise<ServiceJob> {
  const terms = await acceptedTermsVersion();
  const upload = await uploadCapture(zipUri, terms, (share) => {
    const progress = Math.floor(share * 100);
    const latest = buildsStore.get().sending[captureId];
    if (latest?.phase === SendPhase.Sending && latest.progress !== progress) {
      setSendState(captureId, { phase: SendPhase.Sending, progress });
    }
  });
  uploadCancels.set(captureId, upload.cancel);
  // Stop sending was tapped while the upload was being set up, e.g. while the phone registered.
  if (cancelledCaptures.has(captureId)) {
    upload.cancel();
  }
  return upload.done;
}

/** Zip the capture and send it; the job then shows up in My maps. Safe to call twice. */
export async function buildMap(capture: SavedCapture): Promise<void> {
  const captureId = capture.captureId;
  const current = buildsStore.get().sending[captureId];
  if (current && current.phase !== SendPhase.Failed) {
    return;
  }

  cancelledCaptures.delete(captureId);
  setSendState(captureId, { phase: SendPhase.Preparing });
  let zipUri: string | null = null;
  try {
    zipUri = await writeUploadZip(capture);
    if (cancelledCaptures.has(captureId)) {
      return;
    }
    setSendState(captureId, { phase: SendPhase.Sending, progress: 0 });
    const job = await sendZip(captureId, zipUri);
    // The service has the capture: show its map at once, whatever happens to the index below.
    localJobOrder.set(job.id, ++localJobCounter);
    buildsStore.set((latest) => {
      const sending = { ...latest.sending };
      delete sending[captureId];
      return {
        ...latest,
        sending,
        jobIdByCapture: { ...latest.jobIdByCapture, [captureId]: job.id },
        jobs: { ...latest.jobs, [job.id]: job },
      };
    });
    haptics.success();
    // Remembered for the next start; if that fails, sending the capture again finds the same job.
    await captureRepository.setCaptureJob(captureId, job.id).catch((indexError: unknown) => {
      console.error('Could not remember the job of a capture', indexError);
    });
  } catch (error) {
    if (!cancelledCaptures.has(captureId)) {
      haptics.warning();
      setSendState(captureId, {
        phase: SendPhase.Failed,
        message: errorMessage(error, t('common.error')),
      });
    }
  } finally {
    uploadCancels.delete(captureId);
    if (cancelledCaptures.delete(captureId)) {
      setSendState(captureId, null);
    }
    if (zipUri) {
      await FileSystem.deleteAsync(zipUri, { idempotent: true }).catch(() => undefined);
    }
  }
}

/** Stop sending a capture; it goes back to "Not sent". */
export function cancelBuild(captureId: string): void {
  const current = buildsStore.get().sending[captureId];
  if (!current || current.phase === SendPhase.Failed) {
    setSendState(captureId, null);
    return;
  }
  cancelledCaptures.add(captureId);
  uploadCancels.get(captureId)?.();
}

/**
 * Delete the map of a capture from the service (job, capture there, files). The capture stays on
 * the phone and shows as not sent, so it can be built again.
 */
export async function deleteFromService(capture: SavedCapture, jobId: string): Promise<void> {
  await deleteJob(jobId);
  localJobOrder.delete(jobId);
  buildsStore.set((current) => {
    const jobs = { ...current.jobs };
    delete jobs[jobId];
    const jobIdByCapture = { ...current.jobIdByCapture };
    delete jobIdByCapture[capture.captureId];
    return { ...current, jobs, jobIdByCapture };
  });
  // The service no longer has the map: a failure to forget it on the phone is not "Could not delete".
  await captureRepository.clearCaptureJob(capture.captureId).catch((indexError: unknown) => {
    console.error('Could not forget the job of a capture', indexError);
  });
}

/** What My maps shows for a capture: the sending state first, then the service's job. */
export function getCaptureStatus(capture: SavedCapture, builds: BuildsState): CaptureStatus {
  const sending = builds.sending[capture.captureId];
  if (sending?.phase === SendPhase.Preparing) {
    return { kind: CaptureStatusKind.Preparing };
  }
  if (sending?.phase === SendPhase.Sending) {
    return { kind: CaptureStatusKind.Sending, progress: sending.progress };
  }
  if (sending?.phase === SendPhase.Failed) {
    return { kind: CaptureStatusKind.SendFailed, message: sending.message };
  }
  const jobId = builds.jobIdByCapture[capture.captureId] ?? capture.jobId;
  if (!jobId) {
    return { kind: CaptureStatusKind.NotSent };
  }
  const job = builds.jobs[jobId];
  if (job) {
    switch (job.status) {
      case JobStatus.Fail:
        return { kind: CaptureStatusKind.Fail, jobId, reason: job.reason ?? null };
      case JobStatus.Queued:
      case JobStatus.Running:
      case JobStatus.Success:
        return { kind: job.status, jobId };
      default:
        // A status this version of the app does not know.
        return { kind: CaptureStatusKind.Unknown, jobId };
    }
  }
  // The service answered and does not have it: the job was deleted after the retention period.
  return builds.syncedAt && !builds.syncError
    ? { kind: CaptureStatusKind.Gone, jobId }
    : { kind: CaptureStatusKind.Unknown, jobId };
}

/** True while a shown capture is still being built, so the screen keeps asking. */
export function hasActiveJobs(captures: SavedCapture[], builds: BuildsState): boolean {
  return captures.some((capture) => {
    const status = getCaptureStatus(capture, builds);
    return status.kind === CaptureStatusKind.Queued || status.kind === CaptureStatusKind.Running;
  });
}
