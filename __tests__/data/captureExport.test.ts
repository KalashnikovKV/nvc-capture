import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { clearUploadLeftovers, shareCaptureBundle, writeUploadZip } from '@/data/captureExport';
import { ExpoNvcCaptureModule, type CaptureResult } from 'expo-nvc-capture';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  cacheDirectory: '/cache/',
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

jest.mock('expo-nvc-capture', () => ({
  ExpoNvcCaptureModule: { writeCaptureZip: jest.fn() },
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const readDirectoryAsync = FileSystem.readDirectoryAsync as jest.Mock;
const makeDirectoryAsync = FileSystem.makeDirectoryAsync as jest.Mock;
const deleteAsync = FileSystem.deleteAsync as jest.Mock;
const isAvailableAsync = Sharing.isAvailableAsync as jest.Mock;
const shareAsync = Sharing.shareAsync as jest.Mock;
const writeCaptureZip = ExpoNvcCaptureModule.writeCaptureZip as jest.Mock;

const CAPTURE_ID = 'capture_2026-10-06_145900';
const DIRECTORY = `/documents/captures/${CAPTURE_ID}`;

function makeCapture(): CaptureResult {
  return {
    captureId: CAPTURE_ID,
    directory: `${DIRECTORY}/`,
    videoPath: `${DIRECTORY}/video.mp4`,
    posesPath: `${DIRECTORY}/poses.json`,
    metadataPath: `${DIRECTORY}/metadata.json`,
    durationSec: 22,
    poseCount: 186,
    depthFrameCount: 1,
    floorDetected: true,
  };
}

function withDepthIndex(index: string): void {
  getInfoAsync.mockResolvedValue({ exists: true });
  readAsStringAsync.mockImplementation(async (path: string) => {
    if (path.endsWith('depth/index.json')) {
      return index;
    }
    throw new Error(`The zip must not be read in JavaScript: ${path}`);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(FileSystem, { cacheDirectory: '/cache/' });
  isAvailableAsync.mockResolvedValue(true);
  readDirectoryAsync.mockResolvedValue([`${CAPTURE_ID}.zip`, 'old.zip', 'notes.txt']);
  makeDirectoryAsync.mockResolvedValue(undefined);
  deleteAsync.mockResolvedValue(undefined);
  shareAsync.mockResolvedValue(undefined);
  writeCaptureZip.mockResolvedValue(undefined);
});

describe('capture zip', () => {
  it('has the AR module pack the video, poses, metadata and safe depth frames', async () => {
    withDepthIndex(
      JSON.stringify({
        frames: [
          { depth_file: 'depth/000000.depth', confidence_file: '../secret.bin' },
          { depth_file: 'depth/000001.depth', confidence_file: 'depth/000001.conf' },
          { depth_file: '' },
        ],
      }),
    );

    const zipUri = await writeUploadZip(makeCapture());

    expect(makeDirectoryAsync).toHaveBeenCalledWith('/cache/uploads/', { intermediates: true });
    expect(zipUri).toBe(`/cache/uploads/${CAPTURE_ID}.zip`);
    // Paths are relative to the capture folder; one that would leave it is never passed on.
    expect(writeCaptureZip).toHaveBeenCalledWith(
      DIRECTORY,
      [
        'video.mp4',
        'poses.json',
        'metadata.json',
        'depth/index.json',
        'depth/000000.depth',
        'depth/000001.depth',
        'depth/000001.conf',
      ],
      zipUri,
    );
  });

  it('leaves depth out when the capture has no readable depth index', async () => {
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.endsWith('video.mp4') || path.endsWith('poses.json'),
    }));
    await writeUploadZip(makeCapture());
    expect(writeCaptureZip.mock.calls[0][1]).toEqual(['video.mp4', 'poses.json', 'metadata.json']);

    withDepthIndex('{');
    await writeUploadZip(makeCapture());
    withDepthIndex(JSON.stringify({ frames: 'nope' }));
    await writeUploadZip(makeCapture());
    expect(writeCaptureZip.mock.calls[1][1]).toEqual(['video.mp4', 'poses.json', 'metadata.json']);
    expect(writeCaptureZip.mock.calls[2][1]).toEqual(['video.mp4', 'poses.json', 'metadata.json']);
  });

  it('refuses a capture without its video or camera poses', async () => {
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: !path.endsWith('video.mp4'),
    }));

    await expect(writeUploadZip(makeCapture())).rejects.toThrow(/incomplete/);
    expect(writeCaptureZip).not.toHaveBeenCalled();
  });

  it('passes on a failure of the AR module', async () => {
    withDepthIndex(JSON.stringify({ frames: [] }));
    writeCaptureZip.mockRejectedValue(new Error('The capture is too large to pack.'));

    await expect(writeUploadZip(makeCapture())).rejects.toThrow(
      'The capture is too large to pack.',
    );
  });
});

describe('shareCaptureBundle', () => {
  it('shares the zip from the cache after removing older ones', async () => {
    withDepthIndex(JSON.stringify({ frames: [] }));

    await shareCaptureBundle(makeCapture());

    expect(deleteAsync).toHaveBeenCalledWith('/cache/old.zip', { idempotent: true });
    expect(deleteAsync).not.toHaveBeenCalledWith(`/cache/${CAPTURE_ID}.zip`, expect.anything());
    expect(writeCaptureZip).toHaveBeenCalledWith(
      DIRECTORY,
      expect.any(Array),
      `/cache/${CAPTURE_ID}.zip`,
    );
    expect(shareAsync).toHaveBeenCalledWith(`/cache/${CAPTURE_ID}.zip`, {
      dialogTitle: `Share ${CAPTURE_ID}`,
      mimeType: 'application/zip',
      UTI: 'public.zip-archive',
    });
  });

  it('refuses to share when the share sheet is unavailable', async () => {
    isAvailableAsync.mockResolvedValue(false);

    await expect(shareCaptureBundle(makeCapture())).rejects.toThrow(/Sharing is not available/);
    expect(writeCaptureZip).not.toHaveBeenCalled();
  });

  it('still shares when the cache cannot be listed', async () => {
    withDepthIndex(JSON.stringify({ frames: [] }));
    readDirectoryAsync.mockRejectedValue(new Error('cache'));
    await shareCaptureBundle(makeCapture());

    Object.assign(FileSystem, { cacheDirectory: '' });
    await shareCaptureBundle(makeCapture());

    expect(shareAsync).toHaveBeenCalledTimes(2);
  });
});

describe('clearUploadLeftovers', () => {
  it('removes the zips an interrupted send left in the cache', async () => {
    await clearUploadLeftovers();
    expect(deleteAsync).toHaveBeenCalledWith('/cache/uploads/', { idempotent: true });
  });

  it('removes the zips the share sheet left, and nothing else', async () => {
    await clearUploadLeftovers();
    expect(deleteAsync).toHaveBeenCalledWith(`/cache/${CAPTURE_ID}.zip`, { idempotent: true });
    expect(deleteAsync).toHaveBeenCalledWith('/cache/old.zip', { idempotent: true });
    expect(deleteAsync).not.toHaveBeenCalledWith('/cache/notes.txt', expect.anything());
  });

  it('logs a shared zip that cannot be removed and goes on', async () => {
    deleteAsync.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('busy'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(clearUploadLeftovers()).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledWith('Could not clear old shared zips', expect.any(Error));
    logged.mockRestore();
  });

  it('logs a cache that cannot be cleared and goes on', async () => {
    deleteAsync.mockRejectedValueOnce(new Error('busy'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(clearUploadLeftovers()).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledWith('Could not clear old upload zips', expect.any(Error));
    logged.mockRestore();
  });
});
