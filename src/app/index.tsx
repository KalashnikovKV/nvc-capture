import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpoNvcCaptureView, ExpoNvcCaptureModule } from 'expo-nvc-capture';

import { CaptureResultSheet } from '@/components/capture-result-sheet';
import { CaptureWarningBanner } from '@/components/capture-warning-banner';
import { ThemedText } from '@/components/themed-text';
import { WizardProgress } from '@/components/wizard-progress';
import { Spacing, WizardColors } from '@/constants/theme';
import { saveCapture, shareCaptureBundle, type SavedCapture } from '@/lib/captures';
import { MAX_RECORDING_DURATION_SEC } from '@/lib/capture-zone';
import { getLiveCaptureWarning } from '@/lib/capture-hints';
import { runPreflight, type PreflightResult } from '@/lib/preflight';
import {
  getActiveWizardStep,
  getStepHint,
  getTrackingStatusLabel,
} from '@/lib/wizard-steps';
import { useCaptureSession } from '@/hooks/use-capture-session';

export default function CaptureScreen() {
  const { status, isReady, isSupported, error, setError, startRecording, stopRecording } =
    useCaptureSession(true);

  const [isSaving, setIsSaving] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [resultVisible, setResultVisible] = useState(false);
  const [lastCapture, setLastCapture] = useState<SavedCapture | null>(null);
  const [lastPreflight, setLastPreflight] = useState<PreflightResult | null>(null);
  const [buildCommand, setBuildCommand] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!isSupported) {
        return;
      }
      if (typeof ExpoNvcCaptureModule.resumeSessionIfNeeded === 'function') {
        ExpoNvcCaptureModule.resumeSessionIfNeeded();
      }
    }, [isSupported]),
  );

  const activeStep = getActiveWizardStep(status, isReviewing);
  const stepHint = getStepHint(activeStep, status);
  const trackingStatus = getTrackingStatusLabel(status.trackingState, status.trackingReason);
  const liveWarning = getLiveCaptureWarning(status);
  const isExpoGo = Constants.appOwnership === 'expo';

  const handleRecordPress = useCallback(async () => {
    if (!isReady || isSaving) {
      return;
    }

    try {
      if (!status.isRecording) {
        await startRecording();
        return;
      }

      setIsSaving(true);
      setIsReviewing(true);

      const capture = await stopRecording();
      const preflight = await runPreflight({
        videoPath: capture.videoPath,
        posesPath: capture.posesPath,
        durationSec: capture.durationSec,
        poseCount: capture.poseCount,
      });

      const saved = await saveCapture(capture, preflight.ok);
      const command = `nvc build ${capture.captureId}/video.mp4 --poses ${capture.captureId}/poses.json --metadata ${capture.captureId}/metadata.json --out ./map_artifact`;

      setLastCapture(saved);
      setLastPreflight(preflight);
      setBuildCommand(command);
      setResultVisible(true);
    } catch (captureError) {
      setIsReviewing(false);
      const message =
        captureError instanceof Error ? captureError.message : 'Съёмка не удалась.';
      setError(message);
      Alert.alert('Ошибка', message);
    } finally {
      setIsSaving(false);
    }
  }, [isReady, isSaving, setError, startRecording, status.isRecording, stopRecording]);

  const dismissResult = useCallback(() => {
    setResultVisible(false);
    setIsReviewing(false);
    setLastCapture(null);
    setLastPreflight(null);
    setBuildCommand(null);
  }, []);

  const handleShare = useCallback(() => {
    if (!lastCapture) {
      return;
    }
    void shareCaptureBundle(lastCapture).catch((shareError) => {
      Alert.alert(
        'Не удалось поделиться',
        shareError instanceof Error ? shareError.message : 'Попробуйте ещё раз.',
      );
    });
  }, [lastCapture]);

  const recordDisabled =
    !isSupported ||
    !isReady ||
    isSaving ||
    status.trackingState === 'notAvailable' ||
    (status.isRecording && status.durationSec >= MAX_RECORDING_DURATION_SEC);

  const recordLabel = status.isRecording ? 'Стоп' : 'Запись';

  return (
    <View style={styles.root}>
      {Platform.OS === 'web' || !isSupported ? (
        <View style={styles.placeholder}>
          <ThemedText type="subtitle">AR недоступен</ThemedText>
          <ThemedText style={styles.placeholderText}>
            Соберите development build и запустите на iPhone или Android с ARKit / ARCore.
          </ThemedText>
        </View>
      ) : (
        <ExpoNvcCaptureView collapsable={false} style={styles.camera} />
      )}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topPanel}>
          <View style={styles.headerRow}>
            <Text style={styles.appTitle}>Сканирование</Text>
            <View
              style={[
                styles.trackingPill,
                trackingStatus.tone === 'ok' && styles.trackingOk,
                trackingStatus.tone === 'warn' && styles.trackingWarn,
                trackingStatus.tone === 'error' && styles.trackingError,
              ]}>
              <View style={styles.trackingDot} />
              <Text style={styles.trackingText}>{trackingStatus.label}</Text>
            </View>
          </View>

          <View style={styles.wizardCard}>
            <WizardProgress activeStep={activeStep} />
            {stepHint ? <Text style={styles.stepHint}>{stepHint}</Text> : null}

            <CaptureWarningBanner warning={liveWarning} />

            {isExpoGo && Platform.OS !== 'web' ? (
              <Text style={styles.expoGoHint}>
                Expo Go не поддерживает AR-модуль. Соберите приложение: npx expo run:ios
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.spacer} />

        <View style={styles.footer}>
          {!isReady && isSupported ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={WizardColors.accent} />
              <Text style={styles.loadingText}>Запуск AR-камеры…</Text>
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {status.isRecording ? (
            <View style={styles.timerRow}>
              <Text style={styles.timerText}>{status.durationSec.toFixed(0)} сек</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={recordDisabled}
            onPress={handleRecordPress}
            style={({ pressed }) => [
              styles.recordButton,
              status.isRecording && styles.recordButtonActive,
              recordDisabled && styles.recordButtonDisabled,
              pressed && !recordDisabled && styles.recordButtonPressed,
            ]}>
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.recordButtonText}>{recordLabel}</Text>
            )}
          </Pressable>
        </View>
      </SafeAreaView>

      <CaptureResultSheet
        visible={resultVisible}
        preflight={lastPreflight}
        capture={lastCapture}
        buildCommand={buildCommand}
        onShare={handleShare}
        onReshoot={dismissResult}
        onDismiss={dismissResult}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    ...StyleSheet.absoluteFill,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  placeholderText: {
    textAlign: 'center',
    opacity: 0.8,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    padding: Spacing.three,
  },
  topPanel: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appTitle: {
    color: WizardColors.textOnDark,
    fontSize: 22,
    fontWeight: '700',
  },
  trackingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: WizardColors.overlayLight,
  },
  trackingOk: {
    backgroundColor: 'rgba(76, 175, 80, 0.25)',
  },
  trackingWarn: {
    backgroundColor: 'rgba(255, 152, 0, 0.25)',
  },
  trackingError: {
    backgroundColor: 'rgba(239, 83, 80, 0.25)',
  },
  trackingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: WizardColors.success,
  },
  trackingText: {
    color: WizardColors.textOnDark,
    fontSize: 13,
    fontWeight: '600',
  },
  wizardCard: {
    backgroundColor: WizardColors.overlay,
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  stepHint: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  expoGoHint: {
    color: '#ffcc80',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  spacer: {
    flex: 1,
  },
  footer: {
    gap: Spacing.two,
    alignItems: 'center',
    paddingBottom: Spacing.one,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  loadingText: {
    color: WizardColors.textOnDark,
    fontSize: 15,
  },
  errorText: {
    color: WizardColors.error,
    textAlign: 'center',
    fontSize: 14,
  },
  timerRow: {
    backgroundColor: WizardColors.overlayLight,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 20,
  },
  timerText: {
    color: WizardColors.accent,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  recordButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: WizardColors.recordIdle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  recordButtonActive: {
    backgroundColor: WizardColors.recordActive,
    borderRadius: 16,
    width: 88,
    height: 56,
  },
  recordButtonDisabled: {
    opacity: 0.45,
  },
  recordButtonPressed: {
    transform: [{ scale: 0.96 }],
  },
  recordButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
});
