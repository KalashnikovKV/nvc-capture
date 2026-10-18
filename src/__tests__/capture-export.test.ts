import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { shareCaptureBundle } from '@/lib/capture-export';
import type { CaptureResult } from 'expo-nvc-capture';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  cacheDirectory: '/cache/',
  EncodingType: { Base64: 'base64' },
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;
const readDirectoryAsync = FileSystem.readDirectoryAsync as jest.Mock;
const deleteAsync = FileSystem.deleteAsync as jest.Mock;
const isAvailableAsync = Sharing.isAvailableAsync as jest.Mock;
const shareAsync = Sharing.shareAsync as jest.Mock;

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

describe('shareCaptureBundle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(FileSystem, { cacheDirectory: '/cache/' });
    isAvailableAsync.mockResolvedValue(true);
    readDirectoryAsync.mockResolvedValue([`${CAPTURE_ID}.zip`, 'old.zip', 'notes.txt']);
    deleteAsync.mockResolvedValue(undefined);
    writeAsStringAsync.mockResolvedValue(undefined);
    shareAsync.mockResolvedValue(undefined);
  });

  it('packs video, poses, metadata, and safe depth frames into a zip', async () => {
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: !path.endsWith('depth/missing.bin'),
    }));
    readAsStringAsync.mockImplementation(async (path: string, options?: { encoding?: string }) => {
      if (path.endsWith('depth/index.json') && options?.encoding !== 'base64') {
        return JSON.stringify({
          frames: [
            { depth_file: 'depth/0.bin', confidence_file: '../secret.bin' },
            { depth_file: 'depth/missing.bin' },
            { depth_file: '' },
          ],
        });
      }
      return btoa(path.split('/').pop() ?? 'file');
    });

    await shareCaptureBundle(makeCapture());

    expect(deleteAsync).toHaveBeenCalledWith('/cache/old.zip', { idempotent: true });
    expect(deleteAsync).not.toHaveBeenCalledWith(`/cache/${CAPTURE_ID}.zip`, expect.anything());
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      `/cache/${CAPTURE_ID}.zip`,
      expect.any(String),
      { encoding: 'base64' },
    );
    expect(shareAsync).toHaveBeenCalledWith(`/cache/${CAPTURE_ID}.zip`, {
      dialogTitle: `Share ${CAPTURE_ID}`,
      mimeType: 'application/zip',
      UTI: 'public.zip-archive',
    });
  });

  it('shares without metadata or depth when those files are absent', async () => {
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.endsWith('video.mp4') || path.endsWith('poses.json'),
    }));
    readAsStringAsync.mockResolvedValue(btoa('bytes'));

    await shareCaptureBundle(makeCapture());

    expect(shareAsync).toHaveBeenCalled();
  });

  it('refuses to share when the sheet is unavailable or the bundle is incomplete', async () => {
    isAvailableAsync.mockResolvedValue(false);
    await expect(shareCaptureBundle(makeCapture())).rejects.toThrow(/Sharing is not available/);

    isAvailableAsync.mockResolvedValue(true);
    getInfoAsync.mockResolvedValue({ exists: false });
    await expect(shareCaptureBundle(makeCapture())).rejects.toThrow(/incomplete/);
  });

  it('still shares when the cache cannot be listed or the depth index is unreadable', async () => {
    Object.assign(FileSystem, { cacheDirectory: '' });
    getInfoAsync.mockImplementation(async (path: string) => ({
      exists: path.endsWith('video.mp4') || path.endsWith('poses.json') || path.endsWith('depth/index.json'),
    }));
    readAsStringAsync.mockImplementation(async (path: string) => {
      if (path.endsWith('depth/index.json')) {
        return '{';
      }
      return btoa('bytes');
    });

    await shareCaptureBundle(makeCapture());
    expect(shareAsync).toHaveBeenCalled();

    Object.assign(FileSystem, { cacheDirectory: '/cache/' });
    readDirectoryAsync.mockRejectedValue(new Error('cache'));
    readAsStringAsync.mockImplementation(async (path: string, options?: { encoding?: string }) => {
      if (path.endsWith('depth/index.json') && options?.encoding !== 'base64') {
        return JSON.stringify({ frames: 'nope' });
      }
      return btoa('bytes');
    });

    await shareCaptureBundle(makeCapture());
    expect(shareAsync).toHaveBeenCalledTimes(2);
  });
});
