import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { ExpoNvcCaptureModule } from 'expo-nvc-capture';

import { t } from '@/i18n';
import { useCaptureSession } from '@/hooks/use-capture-session';
import {
  getCameraPermissionStatus,
  isCameraAccessAllowed,
  requestCameraPermission,
  type CameraPermissionStatus,
} from '@/lib/camera-permissions';
import { finishCaptureRecording } from '@/lib/capture-flow';
import { captureRepository, type SavedCapture } from '@/lib/capture-repository';
import { getLiveCaptureWarning } from '@/lib/capture-hints';
import { MAX_RECORDING_DURATION_SEC } from '@/lib/capture-zone';
import { hasCompletedOnboarding } from '@/lib/onboarding';
import { readSafetySquare } from '@/lib/safety-square';
import type { PreflightResult } from '@/lib/preflight';
import { openMapsInBrowser } from '@/lib/open-maps-browser';
import { confirmAndShareCapture } from '@/lib/share-capture';
import { getActiveWizardStep, getStepHint, getTrackingStatusLabel } from '@/lib/wizard-steps';

export function useCaptureScreen() {
  const finishRecordingRef = useRef<(() => Promise<void>) | null>(null);
  const isFinishingRef = useRef(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [resultVisible, setResultVisible] = useState(false);
  const [lastCapture, setLastCapture] = useState<SavedCapture | null>(null);
  const [lastPreflight, setLastPreflight] = useState<PreflightResult | null>(null);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<CameraPermissionStatus>('unavailable');

  const cameraGranted = isCameraAccessAllowed(cameraPermission);

  const { status, isReady, isSupported, error, setError, startRecording, stopRecording } =
    useCaptureSession({
      enabled: cameraGranted,
      onAutoStop: () => finishRecordingRef.current?.(),
    });

  const finishRecording = useCallback(async () => {
    if (isFinishingRef.current || isSaving || !status.isRecording) {
      return;
    }

    isFinishingRef.current = true;
    setIsSaving(true);
    setIsReviewing(true);

    try {
      const result = await finishCaptureRecording(stopRecording);
      setLastCapture(result.saved);
      setLastPreflight(result.preflight);
      setResultVisible(true);
    } catch (captureError) {
      setIsReviewing(false);
      const message =
        captureError instanceof Error ? captureError.message : t('capture.captureFailed');
      setError(message);
      Alert.alert(t('common.error'), message);
    } finally {
      isFinishingRef.current = false;
      setIsSaving(false);
    }
  }, [isSaving, setError, status.isRecording, stopRecording]);

  useEffect(() => {
    finishRecordingRef.current = finishRecording;
  }, [finishRecording]);

  useEffect(() => {
    void hasCompletedOnboarding().then((completed) => {
      if (!completed) {
        setOnboardingVisible(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    void (async () => {
      const current = await getCameraPermissionStatus();
      if (current === 'granted') {
        setCameraPermission('granted');
        return;
      }

      const requested = await requestCameraPermission();
      setCameraPermission(requested);
    })();
  }, [isSupported]);

  useFocusEffect(
    useCallback(() => {
      if (!isSupported || !cameraGranted) {
        return;
      }
      ExpoNvcCaptureModule.resumeSessionIfNeeded?.();
    }, [cameraGranted, isSupported]),
  );

  const handleRecordPress = useCallback(async () => {
    if (!isReady || isSaving || !cameraGranted) {
      return;
    }

    try {
      if (!status.isRecording) {
        await startRecording(await readSafetySquare());
        return;
      }

      await finishRecording();
    } catch (captureError) {
      const message =
        captureError instanceof Error ? captureError.message : t('capture.captureFailed');
      setError(message);
      Alert.alert(t('common.error'), message);
    }
  }, [cameraGranted, finishRecording, isReady, isSaving, setError, startRecording, status.isRecording]);

  const dismissResult = useCallback(() => {
    setResultVisible(false);
    setIsReviewing(false);
    setLastCapture(null);
    setLastPreflight(null);
  }, []);

  const handleSendBundle = useCallback(() => {
    if (!lastCapture) {
      return;
    }

    const capture = lastCapture;
    dismissResult();
    confirmAndShareCapture(capture, (entry) => captureRepository.shareCaptureBundle(entry));
  }, [dismissResult, lastCapture]);

  const handleOpenBrowser = useCallback(() => {
    dismissResult();
    openMapsInBrowser();
  }, [dismissResult]);

  const handleRequestCameraPermission = useCallback(() => {
    void requestCameraPermission().then(setCameraPermission);
  }, []);

  const activeStep = getActiveWizardStep(status, isReviewing);
  const stepHint = getStepHint(activeStep, status);
  const trackingStatus = getTrackingStatusLabel(
    status.trackingState,
    status.trackingReasonCode,
    status.trackingReason,
  );
  const liveWarning = getLiveCaptureWarning(status);
  const hint = liveWarning?.message || stepHint;
  const isExpoGo = Constants.appOwnership === 'expo';

  const recordDisabled =
    !isSupported ||
    !cameraGranted ||
    !isReady ||
    isSaving ||
    status.trackingState === 'notAvailable' ||
    (status.isRecording && status.durationSec >= MAX_RECORDING_DURATION_SEC);

  const recordLabel = status.isRecording ? t('capture.stop') : t('capture.record');

  return {
    status,
    isReady,
    isSupported,
    cameraPermission,
    cameraGranted,
    error,
    isSaving,
    resultVisible,
    lastCapture,
    lastPreflight,
    onboardingVisible,
    activeStep,
    hint,
    trackingStatus,
    isExpoGo,
    recordDisabled,
    recordLabel,
    handleRecordPress,
    dismissResult,
    handleSendBundle,
    handleOpenBrowser,
    handleRequestCameraPermission,
    setOnboardingVisible,
  };
}
