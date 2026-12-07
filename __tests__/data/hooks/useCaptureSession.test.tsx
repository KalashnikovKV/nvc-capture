import { act, cleanup, renderHook } from '@testing-library/react-native';

import { useCaptureSession } from '@/data/hooks';
import { ExpoNvcCaptureModule, type CaptureStatusEvent } from 'expo-nvc-capture';

type Listener = (event: CaptureStatusEvent) => void;

type NativeDouble = typeof ExpoNvcCaptureModule & {
  __listeners: Set<Listener>;
};

jest.mock('expo-nvc-capture', () => {
  const listeners = new Set<Listener>();
  return {
    ExpoNvcCaptureModule: {
      __listeners: listeners,
      isSupported: jest.fn(() => true),
      resumeSessionIfNeeded: jest.fn(),
      getStatus: jest.fn(() => ({
        isRecording: false,
        durationSec: 0,
        poseCount: 0,
        trackingState: 'notAvailable',
        trackingReason: 'Initializing',
        trackingReasonCode: 'initializing',
      })),
      startRecording: jest.fn(async () => undefined),
      stopRecording: jest.fn(async () => ({ captureId: 'capture_2026-10-06_145900' })),
      addListener: jest.fn((_event: string, callback: Listener) => {
        listeners.add(callback);
        return {
          remove: () => {
            listeners.delete(callback);
          },
        };
      }),
    },
  };
});

const native = ExpoNvcCaptureModule as NativeDouble;

function emit(event: CaptureStatusEvent): void {
  for (const listener of native.__listeners) {
    listener(event);
  }
}

const idle: CaptureStatusEvent = {
  isRecording: false,
  durationSec: 0,
  poseCount: 0,
  trackingState: 'notAvailable',
  trackingReason: 'Initializing',
  trackingReasonCode: 'initializing',
};

afterEach(async () => {
  await cleanup();
  native.__listeners.clear();
  jest.clearAllMocks();
  (native.isSupported as jest.Mock).mockReturnValue(true);
  (native.getStatus as jest.Mock).mockReturnValue(idle);
});

describe('useCaptureSession', () => {
  it('stays idle when the phone has no AR session', async () => {
    (native.isSupported as jest.Mock).mockReturnValue(false);

    const { result } = await renderHook(() => useCaptureSession());

    expect(result.current.isSupported).toBe(false);
    expect(result.current.isReady).toBe(false);
    expect(native.addListener).not.toHaveBeenCalled();
  });

  it('drops the session when the screen disables it', async () => {
    const { result } = await renderHook(() => useCaptureSession({ enabled: false }));

    expect(result.current.isReady).toBe(false);
    expect(native.addListener).not.toHaveBeenCalled();
  });

  it('becomes ready after tracking leaves the unavailable state', async () => {
    const { result } = await renderHook(() => useCaptureSession());

    await act(async () => {
      emit({
        ...idle,
        trackingState: 'normal',
        trackingReasonCode: '',
        trackingReason: '',
      });
    });

    expect(result.current.isReady).toBe(true);
    expect(result.current.status.trackingState).toBe('normal');
  });

  it('clears the previous error when recording starts and stops', async () => {
    const { result } = await renderHook(() => useCaptureSession());

    await act(async () => {
      result.current.setError('Camera busy');
    });
    await act(async () => {
      await result.current.startRecording();
    });

    expect(result.current.error).toBeNull();
    expect(native.startRecording).toHaveBeenCalledTimes(1);
    // Both map options are on unless the scan screen says otherwise.
    expect(native.startRecording).toHaveBeenCalledWith(true, true);

    await act(async () => {
      result.current.setError('Failure');
      await result.current.stopRecording();
    });

    expect(result.current.error).toBeNull();
    expect(native.stopRecording).toHaveBeenCalledTimes(1);
  });

  it('asks to stop once when the recording reaches 30 seconds', async () => {
    const onAutoStop = jest.fn();
    await renderHook(() => useCaptureSession({ onAutoStop }));

    await act(async () => {
      emit({ ...idle, isRecording: true, durationSec: 29, trackingState: 'normal' });
    });
    expect(onAutoStop).not.toHaveBeenCalled();

    await act(async () => {
      emit({ ...idle, isRecording: true, durationSec: 30, trackingState: 'normal' });
    });
    await act(async () => {
      emit({ ...idle, isRecording: true, durationSec: 31, trackingState: 'normal' });
    });

    expect(onAutoStop).toHaveBeenCalledTimes(1);

    await act(async () => {
      emit({ ...idle, isRecording: false, durationSec: 0, trackingState: 'normal' });
    });
    await act(async () => {
      emit({ ...idle, isRecording: true, durationSec: 30, trackingState: 'normal' });
    });

    expect(onAutoStop).toHaveBeenCalledTimes(2);
  });

  it('removes the status listener when the screen unmounts', async () => {
    const { unmount } = await renderHook(() => useCaptureSession());

    expect(native.__listeners.size).toBe(1);
    await act(async () => {
      await unmount();
    });
    expect(native.__listeners.size).toBe(0);
  });
});
