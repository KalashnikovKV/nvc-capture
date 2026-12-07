import { act, cleanup, renderHook, waitFor } from '@testing-library/react-native';
import type { CaptureStatusEvent } from 'expo-nvc-capture';
import { Alert, Linking } from 'react-native';

import { getCameraPermissionStatus, requestCameraPermission } from '@/data/cameraPermissions';
import { discardCaptureRecording, finishCaptureRecording } from '@/data/captureFlow';
import { useScanScreen } from '@/data/hooks/useScanScreen';
import { buildMap } from '@/data/mapBuilds';
import { acceptTerms, hasAcceptedCurrentTerms } from '@/data/captureTerms';
import { hasCompletedOnboarding } from '@/data/onboarding';
import { haptics } from '@/utils/haptics';
import { setTabBarHidden } from '@/data/tabBarVisibility';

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
    trackingState: 'normal',
    zonePlaced: true,
  } as CaptureStatusEvent,
  isReady: true,
  isSupported: true,
  error: null as string | null,
  setError: jest.fn(),
  startRecording: jest.fn(),
  stopRecording: jest.fn(),
};

jest.mock('@/data/hooks/useCaptureSession', () => ({
  useCaptureSession: () => mockSession,
}));

jest.mock('@/data/cameraPermissions', () => ({
  getCameraPermissionStatus: jest.fn(async () => 'granted'),
  requestCameraPermission: jest.fn(async () => 'granted'),
  isCameraAccessAllowed: (status: string) => status === 'granted',
}));

jest.mock('@/data/onboarding', () => ({
  hasCompletedOnboarding: jest.fn(async () => true),
}));

jest.mock('@/utils/haptics', () => ({
  haptics: { press: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));

jest.mock('@/data/captureTerms', () => ({
  hasAcceptedCurrentTerms: jest.fn(async () => true),
  acceptTerms: jest.fn(async () => undefined),
}));

jest.mock('@/data/safetySquare', () => ({
  readSafetySquare: jest.fn(async () => true),
  writeSafetySquare: jest.fn(async () => undefined),
}));

jest.mock('@/data/invisibleWalls', () => ({
  readInvisibleWalls: jest.fn(async () => false),
  writeInvisibleWalls: jest.fn(async () => undefined),
}));

jest.mock('@/data/captureFlow', () => ({
  finishCaptureRecording: jest.fn(),
  discardCaptureRecording: jest.fn(async () => undefined),
}));

jest.mock('@/data/mapBuilds', () => ({
  buildMap: jest.fn(async () => undefined),
}));

jest.mock('@/data/tabBarVisibility', () => ({
  setTabBarHidden: jest.fn(),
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

describe('useScanScreen', () => {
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

    const early = await renderHook(() => useScanScreen());
    expect(early.result.current.hint).toBe(
      'Walk slowly around the spot, 30–40 cm away, until dots cover every side.',
    );
    expect(early.result.current.recordLabel).toBe('Stop');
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

    const warned = await renderHook(() => useScanScreen());
    expect(warned.result.current.hint).toBe("Don't stand still — walk slowly around the spot");
  });

  it('keeps the record button disabled until AR is available', async () => {
    mockSession.status = {
      ...mockSession.status,
      trackingState: 'notAvailable',
      zonePlaced: false,
    };

    const { result } = await renderHook(() => useScanScreen());

    expect(result.current.recordDisabled).toBe(true);
    expect(result.current.recordLabel).toBe('Record');
    expect(result.current.hint).toMatch(/AR camera is starting/);
  });

  it('opens the result, then Build map sends it and shows My maps', async () => {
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
      capture: saved,
      preflight: { ok: true, issues: [] },
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useScanScreen());

    await act(async () => {
      await result.current.handleRecordPress();
    });

    await waitFor(() => {
      expect(result.current.resultVisible).toBe(true);
    });
    expect(result.current.lastCapture?.captureId).toBe(saved.captureId);
    // The hand feels Stop, then a capture that passed the check.
    expect(haptics.press).toHaveBeenCalledTimes(1);
    expect(haptics.success).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.handleBuildMap();
    });

    expect(result.current.resultVisible).toBe(false);
    expect(result.current.lastCapture).toBeNull();
    expect(buildMap).toHaveBeenCalledWith(saved);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('maps_screen');
  });

  it('closes a failed result without building anything', async () => {
    finishRecording.mockResolvedValue({
      capture: {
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
      preflight: { ok: false, issues: [{ code: 'orbit_too_small', message: 'Walk around' }] },
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useScanScreen());
    await act(async () => {
      await result.current.handleRecordPress();
    });
    await waitFor(() => {
      expect(result.current.resultVisible).toBe(true);
    });

    await act(async () => {
      result.current.dismissResult();
    });

    expect(buildMap).not.toHaveBeenCalled();
    expect(result.current.resultVisible).toBe(false);
  });

  it('does not build when there is no finished capture', async () => {
    const { result } = await renderHook(() => useScanScreen());

    await act(async () => {
      result.current.handleBuildMap();
    });

    expect(buildMap).not.toHaveBeenCalled();
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('hides the tabs while recording and shows them again afterwards', async () => {
    mockSession.status = { ...mockSession.status, isRecording: true };
    const recording = await renderHook(() => useScanScreen());
    expect(setTabBarHidden).toHaveBeenLastCalledWith(true);

    await recording.unmount();
    expect(setTabBarHidden).toHaveBeenLastCalledWith(false);
  });

  it('cancels a take: the files go, no result opens', async () => {
    mockSession.status = { ...mockSession.status, isRecording: true, durationSec: 6 };
    const { result } = await renderHook(() => useScanScreen());

    await act(async () => {
      await result.current.handleCancelRecording();
    });

    expect(discardCaptureRecording).toHaveBeenCalledWith(mockSession.stopRecording);
    expect(finishRecording).not.toHaveBeenCalled();
    expect(result.current.resultVisible).toBe(false);
    expect(result.current.isSaving).toBe(false);
  });

  it('ignores Cancel when nothing is recorded and reports a failed discard', async () => {
    const idle = await renderHook(() => useScanScreen());
    await act(async () => {
      await idle.result.current.handleCancelRecording();
    });
    expect(discardCaptureRecording).not.toHaveBeenCalled();
    await idle.unmount();

    mockSession.status = { ...mockSession.status, isRecording: true };
    (discardCaptureRecording as jest.Mock).mockRejectedValueOnce(new Error('busy'));
    const { result } = await renderHook(() => useScanScreen());
    await act(async () => {
      await result.current.handleCancelRecording();
    });
    expect(mockSession.setError).toHaveBeenCalledWith('busy');
  });

  it('starts a take and ignores a press while AR is not ready', async () => {
    mockSession.startRecording.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useScanScreen());

    await act(async () => {
      await result.current.handleRecordPress();
    });
    expect(mockSession.startRecording).toHaveBeenCalledTimes(1);
    // The map options of Settings go with the take: the square on, the walls turned off.
    expect(mockSession.startRecording).toHaveBeenCalledWith(true, false);
    expect(haptics.press).toHaveBeenCalledTimes(1);

    mockSession.isReady = false;
    const blocked = await renderHook(() => useScanScreen());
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

    const { result } = await renderHook(() => useScanScreen());

    expect(result.current.recordDisabled).toBe(true);
    expect(result.current.recordLabel).toBe('Stop');
  });

  it('shows an error and leaves the result closed when saving fails', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    finishRecording.mockRejectedValue(new Error('disk'));
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useScanScreen());
    await act(async () => {
      await result.current.handleRecordPress();
    });

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Something went wrong', 'disk');
    });
    expect(result.current.resultVisible).toBe(false);
    expect(mockSession.setError).toHaveBeenCalledWith('disk');
    expect(result.current.isSaving).toBe(false);
  });

  it('clears the finished take when the operator reshoots', async () => {
    finishRecording.mockResolvedValue({
      capture: {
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
      preflight: { ok: false, issues: [{ code: 'orbit_too_small', message: 'Walk around' }] },
    });
    mockSession.status = { ...mockSession.status, isRecording: true };

    const { result } = await renderHook(() => useScanScreen());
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

    const { result } = await renderHook(() => useScanScreen());

    await waitFor(() => {
      expect(result.current.onboardingVisible).toBe(true);
    });
  });

  it('asks for the capture terms after the introduction, once', async () => {
    (hasCompletedOnboarding as jest.Mock).mockResolvedValueOnce(false);
    (hasAcceptedCurrentTerms as jest.Mock).mockResolvedValueOnce(false);

    const { result } = await renderHook(() => useScanScreen());
    await waitFor(() => expect(result.current.onboardingVisible).toBe(true));
    expect(result.current.termsVisible).toBe(false);

    await act(async () => {
      result.current.handleOnboardingComplete();
    });
    await waitFor(() => expect(result.current.termsVisible).toBe(true));

    await act(async () => {
      result.current.handleTermsAccepted();
    });
    expect(result.current.termsVisible).toBe(false);
    expect(acceptTerms).toHaveBeenCalledTimes(1);
  });

  it('asks again for terms whose text changed, and closes them even if the answer is not saved', async () => {
    (hasAcceptedCurrentTerms as jest.Mock).mockResolvedValueOnce(false);
    (acceptTerms as jest.Mock).mockRejectedValueOnce(new Error('disk full'));

    const { result } = await renderHook(() => useScanScreen());
    await waitFor(() => expect(result.current.termsVisible).toBe(true));
    expect(result.current.onboardingVisible).toBe(false);

    await act(async () => {
      result.current.handleTermsAccepted();
    });
    expect(result.current.termsVisible).toBe(false);
  });

  it('sends the user to Settings once camera access was refused', async () => {
    // iOS asks only once: after "Don't Allow" the switch is in Settings.
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    (getCameraPermissionStatus as jest.Mock).mockResolvedValueOnce('denied');
    (requestCameraPermission as jest.Mock).mockResolvedValue('denied');

    const { result } = await renderHook(() => useScanScreen());

    await waitFor(() => {
      expect(result.current.cameraGranted).toBe(false);
    });
    expect(result.current.recordDisabled).toBe(true);
    expect(requestCameraPermission).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.openCameraSettings();
    });
    expect(openSettings).toHaveBeenCalledTimes(1);
    openSettings.mockRestore();
  });
});
