import { act, cleanup, renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { useCaptureScreen } from '@/hooks/use-capture-screen';
import {
  getCameraPermissionStatus,
  requestCameraPermission,
} from '@/lib/camera-permissions';
import { finishCaptureRecording } from '@/lib/capture-flow';
import { hasCompletedOnboarding } from '@/lib/onboarding';
import { confirmAndShareCapture } from '@/lib/share-capture';
import { openMapsInBrowser } from '@/lib/open-maps-browser';

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useFocusEffect: (effect: () => void) => {
      React.useEffect(() => {
        effect();
      }, [effect]);
    },
  };
});

jest.mock('expo-constants', () => ({
  appOwnership: 'standalone',
}));

jest.mock('expo-nvc-capture', () => ({
  ExpoNvcCaptureModule: {
    isSupported: () => true,
    resumeSessionIfNeeded: jest.fn(),
  },
}));

const mockSession = {
  status: {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal' as const,
    zonePlaced: true,
  },
  isReady: true,
  isSupported: true,
  error: null as string | null,
  setError: jest.fn(),
  startRecording: jest.fn(),
  stopRecording: jest.fn(),
};

jest.mock('@/hooks/use-capture-session', () => ({
  useCaptureSession: () => mockSession,
}));

jest.mock('@/lib/camera-permissions', () => ({
  getCameraPermissionStatus: jest.fn(async () => 'granted'),
  requestCameraPermission: jest.fn(async () => 'granted'),
  isCameraAccessAllowed: (status: string) => status === 'granted',
}));

jest.mock('@/lib/onboarding', () => ({
  hasCompletedOnboarding: jest.fn(async () => true),
}));

jest.mock('@/lib/safety-square', () => ({
  readSafetySquare: jest.fn(async () => true),
  writeSafetySquare: jest.fn(async () => undefined),
}));

jest.mock('@/lib/capture-flow', () => ({
  finishCaptureRecording: jest.fn(),
}));

jest.mock('@/lib/capture-repository', () => ({
  captureRepository: {
    shareCaptureBundle: jest.fn(),
  },
}));

jest.mock('@/lib/share-capture', () => ({
  confirmAndShareCapture: jest.fn(),
}));

jest.mock('@/lib/open-maps-browser', () => ({
  openMapsInBrowser: jest.fn(),
}));

const finishRecording = finishCaptureRecording as jest.Mock;

function resetSession() {
  mockSession.status = {
    isRecording: false,
    durationSec: 0,
    poseCount: 0,
    trackingState: 'normal',
    zonePlaced: true,
  };
  mockSession.isReady = true;
  mockSession.isSupported = true;
  mockSession.error = null;
}

afterEach(async () => {
  await cleanup();
});

describe('useCaptureScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetSession();
  });

  it('uses the step hint until a live warning replaces it', async () => {
    mockSession.status = {
      ...mockSession.status,
      isRecording: true,
      durationSec: 2,
      trackingState: 'normal',
    };

    const early = await renderHook(() => useCaptureScreen());
    expect(early.result.current.hint).toBe('Медленно обойдите зону по кругу, покажите все углы.');
    expect(early.result.current.recordLabel).toBe('Стоп');
    await early.unmount();

    mockSession.status = {
      ...mockSession.status,
      isRecording: true,
      durationSec: 8,
      trackingState: 'normal',
      zone: {
        pathLengthM: 0.01,
        horizontalSpanXM: 0.2,
        horizontalSpanZM: 0.2,
        maxHorizontalSpanM: 0.2,
        yawCoverageDeg: 10,
      },
    } as typeof mockSession.status;

    const warned = await renderHook(() => useCaptureScreen());
    expect(warned.result.current.hint).toBe(
      'Не стойте на месте — медленно обойдите круг вокруг зоны',
    );
  });

  it('keeps the record button disabled until AR is available', async () => {
    mockSession.status = {
      ...mockSession.status,
      trackingState: 'notAvailable',
      zonePlaced: false,
    };

    const { result } = await renderHook(() => useCaptureScreen());

    expect(result.current.recordDisabled).toBe(true);
    expect(result.current.recordLabel).toBe('Запись');
    expect(result.current.hint).toMatch(/AR-камера запускается/);
  });

  it('opens the result and then sends the saved bundle', async () => {
    const saved = {
      captureId: 'capture_2026-10-06_145900',
      directory: '/documents/captures/capture_2026-10-06_145900',
      videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
      posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
      metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
      durationSec: 22,
      poseCount: 186,
      depthFrameCount: 186,
      floorDetected: true,
      preflightOk: true,
      savedAt: '2026-10-06T11:59:00.000Z',
    };
    finishRecording.mockResolvedValue({
      saved,
      preflight: { ok: true, issues: [] },
      buildCommand: 'nvc build',
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useCaptureScreen());

    await act(async () => {
      await result.current.handleRecordPress();
    });

    await waitFor(() => {
      expect(result.current.resultVisible).toBe(true);
    });
    expect(result.current.lastCapture?.captureId).toBe(saved.captureId);

    await act(async () => {
      result.current.handleSendBundle();
    });

    expect(result.current.resultVisible).toBe(false);
    expect(result.current.lastCapture).toBeNull();
    expect(confirmAndShareCapture).toHaveBeenCalledWith(saved, expect.any(Function));
  });

  it('closes the result before opening the browser', async () => {
    finishRecording.mockResolvedValue({
      saved: {
        captureId: 'capture_2026-10-06_145900',
        directory: '/tmp',
        videoPath: '/tmp/video.mp4',
        posesPath: '/tmp/poses.json',
        metadataPath: '/tmp/metadata.json',
        durationSec: 22,
        poseCount: 10,
        depthFrameCount: 0,
        floorDetected: false,
        preflightOk: false,
        savedAt: '2026-10-06T11:59:00.000Z',
      },
      preflight: { ok: false, issues: [{ code: 'orbit_too_small', message: 'обойдите' }] },
      buildCommand: 'nvc build',
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useCaptureScreen());
    await act(async () => {
      await result.current.handleRecordPress();
    });
    await waitFor(() => {
      expect(result.current.resultVisible).toBe(true);
    });

    await act(async () => {
      result.current.handleOpenBrowser();
    });

    expect(openMapsInBrowser).toHaveBeenCalled();
    expect(result.current.resultVisible).toBe(false);
  });

  it('does not send when there is no finished capture', async () => {
    const { result } = await renderHook(() => useCaptureScreen());

    await act(async () => {
      result.current.handleSendBundle();
    });

    expect(confirmAndShareCapture).not.toHaveBeenCalled();
  });

  it('starts a take and ignores a press while AR is not ready', async () => {
    mockSession.startRecording.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useCaptureScreen());

    await act(async () => {
      await result.current.handleRecordPress();
    });
    expect(mockSession.startRecording).toHaveBeenCalledTimes(1);

    mockSession.isReady = false;
    const blocked = await renderHook(() => useCaptureScreen());
    await act(async () => {
      await blocked.result.current.handleRecordPress();
    });
    expect(mockSession.startRecording).toHaveBeenCalledTimes(1);
    expect(blocked.result.current.recordDisabled).toBe(true);
  });

  it('keeps the record button disabled once the take reaches 30 seconds', async () => {
    mockSession.status = {
      ...mockSession.status,
      isRecording: true,
      durationSec: 30,
    };

    const { result } = await renderHook(() => useCaptureScreen());

    expect(result.current.recordDisabled).toBe(true);
    expect(result.current.recordLabel).toBe('Стоп');
  });

  it('shows an error and leaves the result closed when saving fails', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    finishRecording.mockRejectedValue(new Error('disk'));
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useCaptureScreen());
    await act(async () => {
      await result.current.handleRecordPress();
    });

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Ошибка', 'disk');
    });
    expect(result.current.resultVisible).toBe(false);
    expect(mockSession.setError).toHaveBeenCalledWith('disk');
    expect(result.current.isSaving).toBe(false);
  });

  it('clears the finished take when the operator reshoots', async () => {
    finishRecording.mockResolvedValue({
      saved: {
        captureId: 'capture_2026-10-06_145900',
        directory: '/tmp',
        videoPath: '/tmp/video.mp4',
        posesPath: '/tmp/poses.json',
        metadataPath: '/tmp/metadata.json',
        durationSec: 22,
        poseCount: 10,
        depthFrameCount: 0,
        floorDetected: false,
        preflightOk: false,
        savedAt: '2026-10-06T11:59:00.000Z',
      },
      preflight: { ok: false, issues: [{ code: 'orbit_too_small', message: 'обойдите' }] },
      buildCommand: 'nvc build',
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useCaptureScreen());
    await act(async () => {
      await result.current.handleRecordPress();
    });
    await waitFor(() => {
      expect(result.current.resultVisible).toBe(true);
    });

    await act(async () => {
      result.current.dismissResult();
    });

    expect(result.current.resultVisible).toBe(false);
    expect(result.current.lastCapture).toBeNull();
    expect(result.current.lastPreflight).toBeNull();
  });

  it('opens onboarding until the operator has finished it', async () => {
    (hasCompletedOnboarding as jest.Mock).mockResolvedValueOnce(false);

    const { result } = await renderHook(() => useCaptureScreen());

    await waitFor(() => {
      expect(result.current.onboardingVisible).toBe(true);
    });
  });

  it('asks for the camera again when access was not granted', async () => {
    (getCameraPermissionStatus as jest.Mock).mockResolvedValueOnce('denied');
    (requestCameraPermission as jest.Mock).mockResolvedValue('denied');

    const { result } = await renderHook(() => useCaptureScreen());

    await waitFor(() => {
      expect(result.current.cameraPermission).toBe('denied');
    });
    expect(result.current.cameraGranted).toBe(false);
    expect(result.current.recordDisabled).toBe(true);

    (requestCameraPermission as jest.Mock).mockResolvedValueOnce('granted');
    await act(async () => {
      result.current.handleRequestCameraPermission();
    });
    await waitFor(() => {
      expect(result.current.cameraGranted).toBe(true);
    });
  });
});
