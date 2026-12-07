import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Constants from 'expo-constants';
import { ExpoNvcCaptureModule } from 'expo-nvc-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

import {
  acceptTerms,
  buildMap,
  CameraPermission,
  discardCaptureRecording,
  finishCaptureRecording,
  getActiveWizardStep,
  getCameraPermissionStatus,
  getLiveCaptureWarning,
  getStepHint,
  getTrackingStatusLabel,
  hasAcceptedCurrentTerms,
  hasCompletedOnboarding,
  isCameraAccessAllowed,
  readInvisibleWalls,
  readSafetySquare,
  requestCameraPermission,
  setTabBarHidden,
  type CameraPermissionStatus,
  type PreflightResult,
  type SavedCapture,
} from '@/data';
import { ScreenName, type AppNavigationProp } from '@/navigation/types';
import { MAX_RECORDING_DURATION_SEC, t } from '@/res';
import { errorMessage, haptics } from '@/utils';

import type { ScanScreenState } from './types';
import { useCaptureSession } from './useCaptureSession';

export function useScanScreen(): ScanScreenState {
  const navigation = useNavigation<AppNavigationProp>();
  const finishRecordingRef = useRef<(() => Promise<void>) | null>(null);
  const isFinishingRef = useRef(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [resultVisible, setResultVisible] = useState(false);
  const [lastCapture, setLastCapture] = useState<SavedCapture | null>(null);
  const [lastPreflight, setLastPreflight] = useState<PreflightResult | null>(null);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<CameraPermissionStatus>(
    CameraPermission.Unavailable,
  );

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
    haptics.press();

    try {
      const result = await finishCaptureRecording(stopRecording);
      setLastCapture(result.capture);
      setLastPreflight(result.preflight);
      setResultVisible(true);
      (result.preflight.ok ? haptics.success : haptics.warning)();
    } catch (captureError) {
      setIsReviewing(false);
      const message = errorMessage(captureError, t('scan.captureFailed'));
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

  // No tabs while a take is recorded or saved: the only ways out are Stop and Cancel.
  const tabsHidden = status.isRecording || isSaving;
  useEffect(() => {
    setTabBarHidden(tabsHidden);
  }, [tabsHidden]);
  useEffect(() => () => setTabBarHidden(false), []);

  const handleCancelRecording = useCallback(async () => {
    if (isFinishingRef.current || !status.isRecording) {
      return;
    }

    isFinishingRef.current = true;
    setIsSaving(true);
    try {
      await discardCaptureRecording(stopRecording);
    } catch (captureError) {
      setError(errorMessage(captureError, t('scan.captureFailed')));
    } finally {
      isFinishingRef.current = false;
      setIsSaving(false);
    }
  }, [setError, status.isRecording, stopRecording]);

  // On first launch the introduction comes first, then the capture terms; the terms come again
  // when their text changes.
  const askForTerms = useCallback(() => {
    void hasAcceptedCurrentTerms().then((accepted) => {
      if (!accepted) {
        setTermsVisible(true);
      }
    });
  }, []);

  useEffect(() => {
    void hasCompletedOnboarding().then((completed) => {
      if (completed) {
        askForTerms();
      } else {
        setOnboardingVisible(true);
      }
    });
  }, [askForTerms]);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    void (async () => {
      const current = await getCameraPermissionStatus();
      if (current === CameraPermission.Granted) {
        setCameraPermission(CameraPermission.Granted);
        return;
      }
      setCameraPermission(await requestCameraPermission());
    })();
  }, [isSupported]);

  useFocusEffect(
    useCallback(() => {
      if (isSupported && cameraGranted) {
        ExpoNvcCaptureModule.resumeSessionIfNeeded?.();
      }
    }, [cameraGranted, isSupported]),
  );

  const handleRecordPress = useCallback(async () => {
    if (!isReady || isSaving || !cameraGranted) {
      return;
    }

    try {
      if (!status.isRecording) {
        await startRecording(await readSafetySquare(), await readInvisibleWalls());
        haptics.press();
        return;
      }
      await finishRecording();
    } catch (captureError) {
      const message = errorMessage(captureError, t('scan.captureFailed'));
      setError(message);
      Alert.alert(t('common.error'), message);
    }
  }, [
    cameraGranted,
    finishRecording,
    isReady,
    isSaving,
    setError,
    startRecording,
    status.isRecording,
  ]);

  const dismissResult = useCallback(() => {
    setResultVisible(false);
    setIsReviewing(false);
    setLastCapture(null);
    setLastPreflight(null);
  }, []);

  const handleBuildMap = useCallback(() => {
    if (!lastCapture) {
      return;
    }
    const capture = lastCapture;
    dismissResult();
    void buildMap(capture);
    navigation.navigate(ScreenName.Maps);
  }, [dismissResult, lastCapture, navigation]);

  // The app asked for the camera on the first launch; after a "Don't Allow" iOS does not ask again,
  // and the switch is in Settings. Changing it there restarts the app, which then checks again.
  const openCameraSettings = useCallback(() => {
    void Linking.openSettings();
  }, []);

  const handleOnboardingComplete = useCallback(() => {
    setOnboardingVisible(false);
    askForTerms();
  }, [askForTerms]);

  // If the answer cannot be saved, the terms close now and are asked for again next launch.
  const handleTermsAccepted = useCallback(() => {
    setTermsVisible(false);
    void acceptTerms().catch(() => undefined);
  }, []);

  const activeStep = getActiveWizardStep(status, isReviewing);
  const liveWarning = getLiveCaptureWarning(status);

  return {
    status,
    isSupported,
    cameraGranted,
    error,
    isSaving,
    resultVisible,
    lastCapture,
    lastPreflight,
    onboardingVisible,
    termsVisible,
    activeStep,
    hint: liveWarning?.message || getStepHint(activeStep, status),
    trackingStatus: getTrackingStatusLabel(status.trackingState, status.trackingReasonCode),
    tabsHidden,
    isExpoGo: Constants.appOwnership === 'expo',
    recordDisabled:
      !isSupported ||
      !cameraGranted ||
      !isReady ||
      isSaving ||
      status.trackingState === 'notAvailable' ||
      (status.isRecording && status.durationSec >= MAX_RECORDING_DURATION_SEC),
    recordLabel: status.isRecording ? t('scan.stop') : t('scan.record'),
    handleRecordPress,
    handleCancelRecording,
    handleBuildMap,
    dismissResult,
    openCameraSettings,
    handleOnboardingComplete,
    handleTermsAccepted,
  };
}
