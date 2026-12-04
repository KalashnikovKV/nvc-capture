import { File, UploadType } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

import { DEVICE_KEY_ITEM, REQUEST_TIMEOUT_MS, t } from '@/res';

import { JOB_ID_PATTERN } from './captureRecords';
import type { Computer, PairingKey, PairingRequest, ServiceJob, UploadHandle } from './types';

/**
 * The NVC Maps service as the phone sees it. The phone registers once and keeps the device key
 * in the Keychain (this device only); every call carries it as a Bearer token. The key is the
 * only credential: there are no accounts, names or e-mails.
 */

class ServiceError extends Error {
  /** The status of an error answer that came from the service itself (its JSON); else null. */
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
  }
}

const DEVICE_KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** Base address of the service from the build, without a trailing slash; null if not set. */
function serviceUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_NVC_SERVICE_URL?.trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}

/** The address as people type it: maps.example.com, without the scheme. */
export function serviceHost(): string | null {
  return serviceUrl()?.replace(/^https?:\/\//, '') ?? null;
}

/**
 * The address calls go to. The device key travels in every request, so a release build talks
 * to the service over HTTPS only; plain HTTP is allowed in development builds for a local stack.
 */
function requireServiceUrl(): string {
  const url = serviceUrl();
  if (!url) {
    throw new ServiceError(t('service.notConfigured'));
  }
  const secure = url.startsWith('https://');
  if (!secure && !(__DEV__ && url.startsWith('http://'))) {
    throw new ServiceError(t('service.insecure'));
  }
  return url;
}

/** The text of an error answer from the service: FastAPI puts it in detail, as a string or {message}. */
function readProblemDetail(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { detail?: unknown } | null;
    const detail = parsed?.detail;
    if (typeof detail === 'string' && detail) {
      return detail;
    }
    if (detail && typeof detail === 'object' && 'message' in detail) {
      const message = (detail as { message?: unknown }).message;
      if (typeof message === 'string' && message) {
        return message;
      }
    }
  } catch {
    // Not JSON: a proxy or a crash page.
  }
  return null;
}

function readProblemMessage(status: number, body: string): string {
  return readProblemDetail(body) ?? t('service.failed', { status });
}

/**
 * True when the service itself says it does not know the device key (its database was reset).
 * A 401 page from a proxy or a captive portal is not the service's JSON and keeps the key: the
 * key is the only link to this phone's maps.
 */
function isUnknownDeviceAnswer(status: number, body: string): boolean {
  return status === 401 && readProblemDetail(body) !== null;
}

/** A successful answer that is not the JSON the app expects is treated as a service error. */
function parseJson<T>(status: number, body: string): T {
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ServiceError(t('service.failed', { status }));
  }
}

/** A whole answer of the service: status and body, read within the time limit. */
type Answer = { ok: boolean; status: number; body: string };

async function fetchWithTimeout(path: string, init: RequestInit = {}): Promise<Answer> {
  const url = `${requireServiceUrl()}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    // The body counts too: a service that sends its headers and then stalls must not hang a screen.
    return { ok: response.ok, status: response.status, body: await response.text() };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    throw new ServiceError(timedOut ? t('service.timeout') : t('service.offline'));
  } finally {
    clearTimeout(timer);
  }
}

let pendingRegistration: Promise<string> | null = null;

async function registerDevice(): Promise<string> {
  const answer = await fetchWithTimeout('/api/devices', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!answer.ok) {
    throw new ServiceError(readProblemMessage(answer.status, answer.body));
  }
  const key = parseJson<{ device_key?: unknown }>(answer.status, answer.body).device_key;
  if (typeof key !== 'string' || key.length < 32) {
    throw new ServiceError(t('service.failed', { status: answer.status }));
  }
  await SecureStore.setItemAsync(DEVICE_KEY_ITEM, key, DEVICE_KEY_OPTIONS);
  return key;
}

/** The device key from the Keychain; the first call registers the phone. */
async function deviceKey(): Promise<string> {
  const stored = await SecureStore.getItemAsync(DEVICE_KEY_ITEM, DEVICE_KEY_OPTIONS);
  if (stored) {
    return stored;
  }
  // Two screens may ask at once: register only once.
  pendingRegistration ??= registerDevice().finally(() => {
    pendingRegistration = null;
  });
  return pendingRegistration;
}

/**
 * Forget a key the service no longer knows (its database was reset); the next call registers.
 * Only the key that was refused is forgotten: a slower request must not delete the new key
 * another request has registered meanwhile.
 */
async function forgetDeviceKey(refused: string): Promise<void> {
  const stored = await SecureStore.getItemAsync(DEVICE_KEY_ITEM, DEVICE_KEY_OPTIONS);
  if (stored === refused) {
    await SecureStore.deleteItemAsync(DEVICE_KEY_ITEM, DEVICE_KEY_OPTIONS);
  }
}

async function fetchWithDeviceKey(
  path: string,
  init: RequestInit = {},
  isRetry = false,
): Promise<Answer> {
  const key = await deviceKey();
  const answer = await fetchWithTimeout(path, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
      Authorization: `Bearer ${key}`,
    },
  });
  if (answer.ok) {
    return answer;
  }
  if (!isRetry && isUnknownDeviceAnswer(answer.status, answer.body)) {
    await forgetDeviceKey(key);
    return fetchWithDeviceKey(path, init, true);
  }
  const fromService = readProblemDetail(answer.body) !== null;
  throw new ServiceError(
    readProblemMessage(answer.status, answer.body),
    fromService ? answer.status : null,
  );
}

function readJson<T>(answer: Answer): T {
  return parseJson<T>(answer.status, answer.body);
}

export async function listJobs(): Promise<ServiceJob[]> {
  return readJson<ServiceJob[]>(await fetchWithDeviceKey('/api/jobs'));
}

export async function inspectPairing(key: PairingKey): Promise<PairingRequest> {
  const response = await fetchWithDeviceKey('/api/pairings/inspect', {
    method: 'POST',
    body: JSON.stringify(key),
  });
  return readJson<PairingRequest>(response);
}

export async function approvePairing(key: PairingKey): Promise<void> {
  await fetchWithDeviceKey('/api/pairings/approve', {
    method: 'POST',
    body: JSON.stringify(key),
  });
}

export async function listComputers(): Promise<Computer[]> {
  return readJson<Computer[]>(await fetchWithDeviceKey('/api/computers'));
}

export async function disconnectComputer(id: number): Promise<void> {
  await fetchWithDeviceKey(`/api/computers/${id}`, { method: 'DELETE' });
}

/**
 * Delete a map from the service: the job, its capture and every file. Only the phone can do it.
 * The service saying it has no such map (404) counts as done: a second tap, or a map the service
 * already removed. A 404 page that is not the service's answer is still an error.
 */
export async function deleteJob(jobId: string): Promise<void> {
  if (!JOB_ID_PATTERN.test(jobId)) {
    throw new Error(`Invalid job id: "${jobId}"`);
  }
  try {
    await fetchWithDeviceKey(`/api/jobs/${jobId}`, { method: 'DELETE' });
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      return;
    }
    throw error;
  }
}

/**
 * Send a capture zip as the multipart field ``bundle``, with the version of the capture terms
 * accepted on this phone as ``terms``. The answer is the job: new (201) or the one built from the
 * same file before (200). Progress goes from 0 to 1.
 */
export async function uploadCapture(
  zipUri: string,
  terms: string | null,
  onProgress: (share: number) => void,
): Promise<UploadHandle> {
  const url = `${requireServiceUrl()}/api/jobs`;
  const key = await deviceKey();
  const controller = new AbortController();

  const attempt = async (key: string) => {
    try {
      return await new File(zipUri).upload(url, {
        httpMethod: 'POST',
        uploadType: UploadType.MULTIPART,
        fieldName: 'bundle',
        mimeType: 'application/zip',
        ...(terms ? { parameters: { terms } } : {}),
        headers: { Accept: 'application/json', Authorization: `Bearer ${key}` },
        // A foreground session reports a dead network at once instead of retrying forever.
        sessionType: 'foreground',
        signal: controller.signal,
        onProgress: ({ bytesSent, totalBytes }) => {
          if (totalBytes > 0) {
            onProgress(Math.min(1, bytesSent / totalBytes));
          }
        },
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw error;
      }
      throw new ServiceError(t('service.offline'));
    }
  };

  const done = (async () => {
    let result = await attempt(key);
    if (isUnknownDeviceAnswer(result.status, result.body)) {
      await forgetDeviceKey(key);
      // Like the other calls: register again and send once more, unless Stop sending was tapped.
      if (!controller.signal.aborted) {
        result = await attempt(await deviceKey());
      }
    }
    if (result.status < 200 || result.status >= 300) {
      throw new ServiceError(readProblemMessage(result.status, result.body));
    }
    return parseJson<ServiceJob>(result.status, result.body);
  })();

  return { done, cancel: () => controller.abort() };
}
