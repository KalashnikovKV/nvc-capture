import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as FileSystem from 'expo-file-system/legacy';

import { TERMS_VERSION } from '@/res';
import { ScanScreen } from '@/screens';
import {
  ExpoNvcCaptureModule,
  type CaptureResult,
  type CaptureStatusEvent,
} from 'expo-nvc-capture';
import { makePoseFrame, makePosesDocument } from '../fixtures/poses';

type MemoryStore = {
  files: Map<string, string>;
  dirs: Set<string>;
};

// The jest.mock factory below may only name outer things that start with "mock".
type MockStatus = CaptureStatusEvent;
type MockListener = (event: MockStatus) => void;

type NativeDouble = typeof ExpoNvcCaptureModule & {
  __listeners: Set<MockListener>;
  __nextCapture: CaptureResult | null;
  __status: CaptureStatusEvent;
};

const mockNavigation = { navigate: jest.fn() };

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => effect(), [effect]);
    },
    useNavigation: () => mockNavigation,
  };
});

jest.mock('expo-constants', () => ({
  appOwnership: 'standalone',
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  };
});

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
    deleteAsync: async () => undefined,
  };
});

jest.mock('expo-nvc-capture', () => {
  const React = require('react');
  const { View } = require('react-native');
  const listeners = new Set<MockListener>();
  const native: { __status: MockStatus; [name: string]: unknown } = {
    __listeners: listeners,
    __nextCapture: null,
    __status: {
      isRecording: false,
      durationSec: 0,
      poseCount: 0,
      trackingState: 'normal',
      trackingReason: '',
      trackingReasonCode: '',
    },
    isSupported: () => true,
    resumeSessionIfNeeded: jest.fn(),
    getCameraPermissionStatus: () => 'granted',
    requestCameraPermission: jest.fn(async () => 'granted'),
    getStatus: () => ({ ...native.__status }),
    startRecording: jest.fn(async () => {
      native.__status = { ...native.__status, isRecording: true };
      for (const listener of listeners) {
        listener(native.__status);
      }
    }),
    stopRecording: jest.fn(async () => native.__nextCapture),
    addListener: jest.fn((_event: string, callback: MockListener) => {
      listeners.add(callback);
      return { remove: () => listeners.delete(callback) };
    }),
  };
  return {
    ExpoNvcCaptureView: () => React.createElement(View, { testID: 'ar-camera' }),
    ExpoNvcCaptureModule: native,
  };
});

const store = (FileSystem as typeof FileSystem & { __store: MemoryStore }).__store;
const native = ExpoNvcCaptureModule as NativeDouble;

const idle: CaptureStatusEvent = {
  isRecording: false,
  durationSec: 0,
  poseCount: 0,
  trackingState: 'normal',
  trackingReason: '',
  trackingReasonCode: '',
};

function emit(event: Partial<CaptureStatusEvent>): void {
  native.__status = { ...native.__status, ...event };
  const payload = { ...native.__status };
  for (const listener of native.__listeners) {
    listener(payload);
  }
}

function orbitPoses(durationSec: number) {
  const stepSec = 0.4;
  const steps = Math.round(durationSec / stepSec);
  const frames = [];
  for (let index = 0; index <= steps; index += 1) {
    const radians = (index * (360 / steps) * Math.PI) / 180;
    frames.push(
      makePoseFrame(
        index * stepSec,
        0.15 * Math.sin(radians),
        0.15 * Math.cos(radians),
        index * (360 / steps),
      ),
    );
  }
  return makePosesDocument(frames);
}

function seed(captureId: string, posesJson: string, durationSec: number): CaptureResult {
  const directory = `/documents/captures/${captureId}`;
  store.dirs.add(directory);
  store.files.set(`${directory}/video.mp4`, 'video');
  store.files.set(`${directory}/poses.json`, posesJson);
  const poses = JSON.parse(posesJson) as { frames: unknown[] };
  return {
    captureId,
    directory,
    videoPath: `${directory}/video.mp4`,
    posesPath: `${directory}/poses.json`,
    metadataPath: `${directory}/metadata.json`,
    durationSec,
    poseCount: poses.frames.length,
    depthFrameCount: 0,
    floorDetected: false,
  };
}

async function startRecording(): Promise<void> {
  await render(<ScanScreen />);
  const recordButton = await waitFor(() => {
    const button = screen.getByLabelText('Start or stop recording');
    expect(button.props.accessibilityState?.disabled).not.toBe(true);
    expect(native.__listeners.size).toBeGreaterThan(0);
    return button;
  });
  await fireEvent.press(recordButton);
  await waitFor(
    () => {
      expect(screen.getByText('Stop')).toBeTruthy();
    },
    { timeout: 4000 },
  );
}

beforeEach(() => {
  store.files.clear();
  store.dirs.clear();
  store.dirs.add('/documents');
  store.dirs.add('/documents/captures');
  store.dirs.add('/cache');
  store.files.set('/documents/onboarding_complete.json', '{}');
  store.files.set('/documents/capture_terms.json', JSON.stringify({ version: TERMS_VERSION }));
  native.__listeners.clear();
  native.__nextCapture = null;
  native.__status = { ...idle };
});

afterEach(async () => {
  await cleanup();
});

describe('capture journey', () => {
  jest.setTimeout(15000);

  it('stops a valid orbit at 30 seconds and shows a good capture', async () => {
    const poses = orbitPoses(30);
    native.__nextCapture = seed('capture_2026-10-06_145900', JSON.stringify(poses), 30);

    await startRecording();
    await act(async () => {
      emit({ isRecording: true, durationSec: 30, poseCount: poses.frames.length });
    });

    await waitFor(
      () => {
        expect(screen.getByText('Capture looks good')).toBeTruthy();
      },
      { timeout: 4000 },
    );
    expect(native.startRecording).toHaveBeenCalledTimes(1);
    expect(native.stopRecording).toHaveBeenCalledTimes(1);
  });

  it('asks to reshoot when the operator stops a take that is too short', async () => {
    const poses = makePosesDocument([makePoseFrame(0, 0, 0, 0), makePoseFrame(3, 0.01, 0, 5)]);
    native.__nextCapture = {
      ...seed('capture_2026-10-06_150000', JSON.stringify(poses), 3),
      durationSec: 3,
      poseCount: 2,
    };

    await startRecording();
    await act(async () => {
      emit({ isRecording: true, durationSec: 3, poseCount: 2 });
    });
    await fireEvent.press(screen.getByLabelText('Start or stop recording'));

    await waitFor(
      () => {
        expect(screen.getByText('Recapture needed')).toBeTruthy();
      },
      { timeout: 4000 },
    );
  });
});
