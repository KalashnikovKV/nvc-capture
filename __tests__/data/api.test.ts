import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

import {
  approvePairing,
  deleteJob,
  disconnectComputer,
  inspectPairing,
  listComputers,
  listJobs,
  serviceHost,
  uploadCapture,
} from '@/data/api';
import { REQUEST_TIMEOUT_MS } from '@/res';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-file-system', () => {
  const upload = jest.fn();
  return {
    UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
    File: jest.fn().mockImplementation((uri: string) => ({ uri, upload })),
    __upload: upload,
  };
});

const getItem = SecureStore.getItemAsync as jest.Mock;
const setItem = SecureStore.setItemAsync as jest.Mock;
const deleteItem = SecureStore.deleteItemAsync as jest.Mock;
const upload = (jest.requireMock('expo-file-system') as { __upload: jest.Mock }).__upload;
const fetchMock = jest.fn();

const KEY = 'k'.repeat(43);
const URL = 'https://maps.example.com';

function answer(status: number, body: unknown = ''): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => text,
    json: async () => JSON.parse(text),
  } as Response;
}

const previousUrl = process.env.EXPO_PUBLIC_NVC_SERVICE_URL;

beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  process.env.EXPO_PUBLIC_NVC_SERVICE_URL = ` ${URL}/ `;
  getItem.mockResolvedValue(KEY);
});

afterAll(() => {
  process.env.EXPO_PUBLIC_NVC_SERVICE_URL = previousUrl;
});

describe('service address', () => {
  it('comes from the build, trimmed and without a trailing slash', async () => {
    fetchMock.mockResolvedValue(answer(200, []));

    expect(serviceHost()).toBe('maps.example.com');
    await listJobs();
    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/api/jobs`);
  });

  it('is missing when the build has none, and calls say so', async () => {
    process.env.EXPO_PUBLIC_NVC_SERVICE_URL = '  ';
    expect(serviceHost()).toBeNull();
    await expect(listJobs()).rejects.toThrow(
      'The service address is not set in this build of the app.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the device key over plain HTTP only from a development build', async () => {
    process.env.EXPO_PUBLIC_NVC_SERVICE_URL = 'http://192.168.1.20:8000';
    fetchMock.mockResolvedValue(answer(200, []));
    const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
    try {
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
      await expect(listJobs()).rejects.toThrow('The service address must start with https://.');
      expect(fetchMock).not.toHaveBeenCalled();

      (globalThis as { __DEV__?: boolean }).__DEV__ = true;
      await expect(listJobs()).resolves.toEqual([]);
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    }
  });
});

describe('device key', () => {
  it('registers once on first use and keeps the key on this device only', async () => {
    getItem.mockResolvedValue(null);
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('/api/devices') ? answer(201, { device_key: KEY }) : answer(200, []),
    );

    await Promise.all([listJobs(), listJobs()]);

    const registrations = fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/devices'));
    expect(registrations).toHaveLength(1);
    expect(registrations[0][1]).toEqual(expect.objectContaining({ method: 'POST' }));
    expect(setItem).toHaveBeenCalledWith('nvc.device-key', KEY, {
      keychainAccessible: 'when-unlocked-this-device-only',
    });
    const jobCalls = fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/jobs'));
    expect(jobCalls.every(([, init]) => init.headers.Authorization === `Bearer ${KEY}`)).toBe(true);
  });

  it('reports a refused or broken registration', async () => {
    getItem.mockResolvedValue(null);
    fetchMock.mockResolvedValueOnce(answer(429, { detail: 'Too many requests. Try again later.' }));
    await expect(listJobs()).rejects.toThrow('Too many requests. Try again later.');

    fetchMock.mockResolvedValueOnce(answer(201, { device_key: 'short' }));
    await expect(listJobs()).rejects.toThrow(
      'The service answered with an error (201). Try again later.',
    );

    fetchMock.mockResolvedValueOnce(answer(201, '<html>proxy</html>'));
    await expect(listJobs()).rejects.toThrow(
      'The service answered with an error (201). Try again later.',
    );
    expect(setItem).not.toHaveBeenCalled();
  });

  it('registers again when the service no longer knows the key', async () => {
    // Read for the call, read again before forgetting it, then gone.
    getItem
      .mockResolvedValueOnce('old-key')
      .mockResolvedValueOnce('old-key')
      .mockResolvedValueOnce(null);
    fetchMock
      .mockResolvedValueOnce(answer(401, { detail: 'Sign in again.' }))
      .mockResolvedValueOnce(answer(201, { device_key: KEY }))
      .mockResolvedValueOnce(answer(200, []));

    await expect(listJobs()).resolves.toEqual([]);

    expect(deleteItem).toHaveBeenCalledWith('nvc.device-key', expect.any(Object));
    const lastCall = fetchMock.mock.calls[2];
    expect(lastCall[0]).toBe(`${URL}/api/jobs`);
    expect(lastCall[1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it('does not forget a new key because an older one was refused late', async () => {
    // Another request has already registered again: the store holds the new key.
    getItem.mockResolvedValueOnce('old-key').mockResolvedValue(KEY);
    fetchMock
      .mockResolvedValueOnce(answer(401, { detail: 'Sign in again.' }))
      .mockResolvedValueOnce(answer(200, []));

    await expect(listJobs()).resolves.toEqual([]);

    expect(deleteItem).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it('keeps the key when a 401 does not come from the service', async () => {
    // A proxy or a captive portal: the phone must not lose the only link to its maps.
    fetchMock.mockResolvedValueOnce(answer(401, '<html>Sign in to the Wi-Fi</html>'));

    await expect(listJobs()).rejects.toThrow(
      'The service answered with an error (401). Try again later.',
    );
    expect(deleteItem).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    upload.mockResolvedValueOnce({ status: 401, body: '<html>proxy</html>', headers: {} });
    const sent = await uploadCapture('file:///a.zip', null, jest.fn());
    await expect(sent.done).rejects.toThrow('The service answered with an error (401).');
    expect(deleteItem).not.toHaveBeenCalled();
  });
});

describe('calls', () => {
  it('reads the jobs with the device key', async () => {
    const jobs = [{ id: 'job_000000000001', status: 'queued', created_at: '2026-11-15T12:00:00Z' }];
    fetchMock.mockResolvedValue(answer(200, jobs));

    await expect(listJobs()).resolves.toEqual(jobs);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/api/jobs`);
    expect(init.headers).toEqual({ Accept: 'application/json', Authorization: `Bearer ${KEY}` });
  });

  it('checks and approves a pairing with exactly what the phone read', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(200, { browser: 'Chrome on macOS', requested_at: 'now' }))
      .mockResolvedValueOnce(answer(204));

    await expect(inspectPairing({ code: 'KQ7P4XHM' })).resolves.toEqual({
      browser: 'Chrome on macOS',
      requested_at: 'now',
    });
    await approvePairing({ qr: 'nvcmaps://pair?s=abc' });

    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/api/pairings/inspect`);
    expect(fetchMock.mock.calls[0][1]).toEqual(
      expect.objectContaining({ method: 'POST', body: '{"code":"KQ7P4XHM"}' }),
    );
    expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
    expect(fetchMock.mock.calls[1][0]).toBe(`${URL}/api/pairings/approve`);
    expect(fetchMock.mock.calls[1][1].body).toBe('{"qr":"nvcmaps://pair?s=abc"}');
  });

  it('lists and disconnects computers', async () => {
    const computers = [
      { id: 7, browser: 'Firefox on Windows', connected_at: 'a', expires_at: 'b' },
    ];
    fetchMock.mockResolvedValueOnce(answer(200, computers)).mockResolvedValueOnce(answer(204));

    await expect(listComputers()).resolves.toEqual(computers);
    await disconnectComputer(7);

    expect(fetchMock.mock.calls[1][0]).toBe(`${URL}/api/computers/7`);
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE');
  });

  it('deletes a map with the device key; the service not having it counts as done', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(204))
      .mockResolvedValueOnce(answer(404, { detail: 'This map was not found.' }));

    await deleteJob('job_0123456789ab');
    await deleteJob('job_0123456789ab');

    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/api/jobs/job_0123456789ab`);
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it('reports a map that cannot be deleted and sends only a job id as the path', async () => {
    fetchMock
      .mockResolvedValueOnce(
        answer(409, { detail: 'This map is being built. Delete it when the build has finished.' }),
      )
      .mockResolvedValueOnce(answer(404, '<html>Not found</html>'));

    await expect(deleteJob('job_0123456789ab')).rejects.toThrow(
      'This map is being built. Delete it when the build has finished.',
    );
    // A 404 page of a proxy is not the service saying the map is gone.
    await expect(deleteJob('job_0123456789ab')).rejects.toThrow(
      'The service answered with an error (404). Try again later.',
    );
    await expect(deleteJob('../devices')).rejects.toThrow('Invalid job id');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('passes on the reason the service gives', async () => {
    fetchMock.mockResolvedValue(
      answer(404, {
        detail:
          'This code is wrong or has expired. Refresh the page on the computer and try again.',
      }),
    );

    await expect(inspectPairing({ code: 'KQ7P4XHM' })).rejects.toThrow(
      'This code is wrong or has expired. Refresh the page on the computer and try again.',
    );
  });

  it('turns a dead network or a hung service into plain words', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(listJobs()).rejects.toThrow(
      "Can't reach the service. Check the internet connection and try again.",
    );

    const aborted = new Error('Aborted');
    aborted.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(aborted);
    await expect(listJobs()).rejects.toThrow('The service did not answer in time. Try again.');
  });

  it('gives up on a service that sends its headers and then stalls', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce(async (_url: string, init: RequestInit) => ({
        ok: true,
        status: 200,
        text: () =>
          new Promise<string>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => {
              const aborted = new Error('Aborted');
              aborted.name = 'AbortError';
              reject(aborted);
            });
          }),
      }));

      const jobs = expect(listJobs()).rejects.toThrow(
        'The service did not answer in time. Try again.',
      );
      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      await jobs;
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('error answers', () => {
  it.each([
    [
      '{"detail":"Send either the QR code or the typed code."}',
      'Send either the QR code or the typed code.',
    ],
    [
      '{"detail":{"missing":["video"],"message":"The capture is missing: video."}}',
      'The capture is missing: video.',
    ],
    ['<html>Bad gateway</html>', 'The service answered with an error (502). Try again later.'],
    ['{"detail":{"message":""}}', 'The service answered with an error (502). Try again later.'],
  ])('reads %s', async (body, message) => {
    fetchMock.mockResolvedValue(answer(502, body));

    await expect(inspectPairing({ code: 'KQ7P4XHM' })).rejects.toThrow(message);
  });

  it('treats a successful answer that is not JSON as a service error', async () => {
    fetchMock.mockResolvedValue(answer(200, 'not json'));

    await expect(listComputers()).rejects.toThrow(
      'The service answered with an error (200). Try again later.',
    );
  });
});

describe('uploadCapture', () => {
  it('sends the zip as the multipart field bundle and reports progress', async () => {
    const job = { id: 'job_000000000002', status: 'queued', created_at: 'now' };
    upload.mockImplementation(
      async (_url: string, options: { onProgress: (p: object) => void }) => {
        options.onProgress({ bytesSent: 0, totalBytes: 0 });
        options.onProgress({ bytesSent: 50, totalBytes: 200 });
        options.onProgress({ bytesSent: 260, totalBytes: 200 });
        return { status: 201, body: JSON.stringify(job), headers: {} };
      },
    );
    const progress = jest.fn();

    const handle = await uploadCapture('file:///cache/uploads/capture.zip', '2026-11-26', progress);

    await expect(handle.done).resolves.toEqual(job);
    expect(File).toHaveBeenCalledWith('file:///cache/uploads/capture.zip');
    const [url, options] = upload.mock.calls[0];
    expect(url).toBe(`${URL}/api/jobs`);
    expect(options).toEqual(
      expect.objectContaining({
        httpMethod: 'POST',
        uploadType: 1,
        fieldName: 'bundle',
        mimeType: 'application/zip',
        sessionType: 'foreground',
        headers: { Accept: 'application/json', Authorization: `Bearer ${KEY}` },
        parameters: { terms: '2026-11-26' },
      }),
    );
    expect(progress.mock.calls).toEqual([[0.25], [1]]);
  });

  it('reports what the service refused and forgets a key it no longer knows', async () => {
    upload.mockResolvedValueOnce({
      status: 413,
      body: '{"detail":"The capture file is larger than 400 MB."}',
      headers: {},
    });
    const tooBig = await uploadCapture('file:///a.zip', null, jest.fn());
    // Without accepted terms the upload carries no form field but the bundle.
    expect(upload.mock.calls.at(-1)[1]).not.toHaveProperty('parameters');
    await expect(tooBig.done).rejects.toThrow('The capture file is larger than 400 MB.');

    upload.mockResolvedValue({
      status: 401,
      body: '{"detail":"Unknown device."}',
      headers: {},
    });
    const unknown = await uploadCapture('file:///a.zip', null, jest.fn());
    await expect(unknown.done).rejects.toThrow('Unknown device.');
    expect(deleteItem).toHaveBeenCalled();
    // One retry only: the second refusal is the answer.
    expect(upload).toHaveBeenCalledTimes(3);
    upload.mockReset();
  });

  it('registers again and sends once more when the service no longer knows the key', async () => {
    const job = { id: 'job_000000000003', status: 'queued', created_at: 'now' };
    getItem
      .mockResolvedValueOnce('old-key')
      .mockResolvedValueOnce('old-key')
      .mockResolvedValueOnce(null);
    fetchMock.mockResolvedValueOnce(answer(201, { device_key: KEY }));
    upload
      .mockResolvedValueOnce({ status: 401, body: '{"detail":"Unknown device."}', headers: {} })
      .mockResolvedValueOnce({ status: 201, body: JSON.stringify(job), headers: {} });

    const handle = await uploadCapture('file:///a.zip', null, jest.fn());

    await expect(handle.done).resolves.toEqual(job);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[0][1].headers.Authorization).toBe('Bearer old-key');
    expect(upload.mock.calls[1][1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it('does not send again after the upload was cancelled', async () => {
    getItem.mockResolvedValue('old-key');
    upload.mockImplementationOnce(async () => ({
      status: 401,
      body: '{"detail":"Unknown device."}',
      headers: {},
    }));
    const handle = await uploadCapture('file:///a.zip', null, jest.fn());
    handle.cancel();

    await expect(handle.done).rejects.toThrow('Unknown device.');
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('turns a dropped connection into plain words but keeps a cancel as a cancel', async () => {
    upload.mockRejectedValueOnce(new Error('The network connection was lost.'));
    const dropped = await uploadCapture('file:///a.zip', null, jest.fn());
    await expect(dropped.done).rejects.toThrow(
      "Can't reach the service. Check the internet connection and try again.",
    );

    upload.mockImplementationOnce(
      (_url: string, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => reject(new Error('AbortError')));
        }),
    );
    const cancelled = await uploadCapture('file:///a.zip', null, jest.fn());
    cancelled.cancel();
    await expect(cancelled.done).rejects.toThrow('AbortError');
  });
});
