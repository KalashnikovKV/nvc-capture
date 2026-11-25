import * as FileSystem from 'expo-file-system/legacy';

import { makePoseFrame, makePosesDocument } from '../fixtures/poses';
import { finishCaptureRecording } from '@/data/captureFlow';
import { captureRepository } from '@/data/captureRepository';
import type { CaptureResult } from 'expo-nvc-capture';

type MemoryStore = {
  files: Map<string, string>;
  dirs: Set<string>;
};

jest.mock('expo-file-system/legacy', () => {
  const store: MemoryStore = {
    files: new Map(),
    dirs: new Set(['/documents', '/documents/captures', '/cache']),
  };

  const normalize = (path: string) => path.replace(/\/+$/, '');

  return {
    documentDirectory: '/documents/',
    cacheDirectory: '/cache/',
    EncodingType: { Base64: 'base64' },
    __store: store,
    makeDirectoryAsync: async (path: string) => {
      store.dirs.add(normalize(path));
    },
    getInfoAsync: async (path: string) => {
      if (store.files.has(path)) {
        return { exists: true, isDirectory: false, modificationTime: 1_700_000_000 };
      }
      if (store.dirs.has(normalize(path))) {
        return { exists: true, isDirectory: true, modificationTime: 1_700_000_000 };
      }
      return { exists: false, isDirectory: false };
    },
    readAsStringAsync: async (path: string) => {
      const content = store.files.get(path);
      if (content == null) {
        throw new Error(`Missing file ${path}`);
      }
      return content;
    },
    writeAsStringAsync: async (path: string, content: string) => {
      store.files.set(path, content);
    },
    readDirectoryAsync: async (dirPath: string) => {
      const prefix = dirPath.endsWith('/') ? dirPath : `${dirPath}/`;
      const names = new Set<string>();
      const consider = (full: string) => {
        if (!full.startsWith(prefix)) {
          return;
        }
        const rest = full.slice(prefix.length);
        if (rest) {
          names.add(rest.split('/')[0]);
        }
      };
      for (const file of store.files.keys()) {
        consider(file);
      }
      for (const dir of store.dirs) {
        consider(dir);
      }
      return [...names];
    },
    // Like the real one: a folder goes with everything inside it.
    deleteAsync: async (path: string) => {
      const target = normalize(path);
      for (const file of [...store.files.keys()]) {
        if (file === target || file.startsWith(`${target}/`)) {
          store.files.delete(file);
        }
      }
      for (const dir of [...store.dirs]) {
        if (dir === target || dir.startsWith(`${target}/`)) {
          store.dirs.delete(dir);
        }
      }
    },
  };
});

const store = (FileSystem as typeof FileSystem & { __store: MemoryStore }).__store;

const CAPTURE_ID = 'capture_2026-10-06_145900';
const DIRECTORY = `/documents/captures/${CAPTURE_ID}`;

function orbitPoses() {
  const frames = [];
  for (let index = 0; index <= 30; index += 1) {
    const radians = (index * 30 * Math.PI) / 180;
    frames.push(
      makePoseFrame(index * 0.4, 0.15 * Math.sin(radians), 0.15 * Math.cos(radians), index * 30),
    );
  }
  return makePosesDocument(frames);
}

function seedCapture(posesJson: string): CaptureResult {
  store.dirs.add(DIRECTORY);
  store.files.set(`${DIRECTORY}/video.mp4`, 'video');
  store.files.set(`${DIRECTORY}/poses.json`, posesJson);
  const poses = JSON.parse(posesJson) as { frames: unknown[] };
  return {
    captureId: CAPTURE_ID,
    directory: DIRECTORY,
    videoPath: `${DIRECTORY}/video.mp4`,
    posesPath: `${DIRECTORY}/poses.json`,
    metadataPath: `${DIRECTORY}/metadata.json`,
    durationSec: 12,
    poseCount: poses.frames.length,
    depthFrameCount: 0,
    floorDetected: false,
  };
}

describe('capture pipeline', () => {
  beforeEach(() => {
    store.files.clear();
    store.dirs.clear();
    store.dirs.add('/documents');
    store.dirs.add('/documents/captures');
    store.dirs.add('/cache');
  });

  it('stores a ready map when the stopped take passes preflight', async () => {
    const capture = seedCapture(JSON.stringify(orbitPoses()));

    const result = await finishCaptureRecording(async () => capture);
    const listed = await captureRepository.listCaptures();

    expect(result.preflight.ok).toBe(true);
    expect(listed).toEqual([
      expect.objectContaining({
        captureId: CAPTURE_ID,
        preflightOk: true,
      }),
    ]);
  });

  it('deletes a take that fails preflight: it takes no space and never reaches My maps', async () => {
    const poses = makePosesDocument([makePoseFrame(0, 0, 0, 0), makePoseFrame(3, 0.01, 0, 5)]);
    const capture = {
      ...seedCapture(JSON.stringify(poses)),
      durationSec: 3,
      poseCount: 2,
    };

    const result = await finishCaptureRecording(async () => capture);

    expect(result.preflight.ok).toBe(false);
    expect(result.capture).toEqual(
      expect.objectContaining({ captureId: CAPTURE_ID, preflightOk: false, durationSec: 3 }),
    );
    expect(result.preflight.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['duration_too_short', 'orbit_too_small']),
    );
    expect([...store.files.keys()].filter((path) => path.startsWith(DIRECTORY))).toEqual([]);
    expect(await captureRepository.listCaptures()).toEqual([]);
  });

  it('gives each advice once even when several checks fail for the same reason', async () => {
    const poses = makePosesDocument([makePoseFrame(0, 0, 0, 0)]);
    const capture = { ...seedCapture(JSON.stringify(poses)), durationSec: 3 };

    const { preflight } = await finishCaptureRecording(async () => capture);
    const messages = preflight.issues.map((issue) => issue.message);
    const codes = preflight.issues.map((issue) => issue.code);

    // Too short (< 5 s) and short for the zone (< 10 s) give the same advice; so does the pose
    // count checked twice, from the take and from poses.json.
    expect(codes).toContain('duration_too_short');
    expect(codes).not.toContain('duration_short_for_zone');
    expect(codes.filter((code) => code === 'poses_too_few')).toHaveLength(1);
    expect(new Set(messages).size).toBe(messages.length);
  });
});
