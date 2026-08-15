import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpoNvcCaptureView } from 'expo-nvc-capture';

import { CaptureControls } from '@/components/capture-controls';
import { CaptureOverlay, CapturePlaceholder } from '@/components/capture-overlay';
import { CaptureResultSheet } from '@/components/capture-result-sheet';
import { OnboardingModal } from '@/components/onboarding-modal';
import { ThemedText } from '@/components/themed-text';
import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';
import { useCaptureScreen } from '@/hooks/use-capture-screen';

export default function CaptureScreen() {
  const screen = useCaptureScreen();

  const showCamera = Platform.OS !== 'web' && screen.isSupported && screen.cameraGranted;
  const showPermissionPrompt =
    Platform.OS !== 'web' && screen.isSupported && !screen.cameraGranted;

  return (
    <View style={styles.root}>
      {showCamera ? (
        <ExpoNvcCaptureView collapsable={false} style={styles.camera} />
      ) : showPermissionPrompt ? (
        <CameraPermissionPlaceholder onRequest={screen.handleRequestCameraPermission} />
      ) : (
        <CapturePlaceholder />
      )}

      <CaptureOverlay
        activeStep={screen.activeStep}
        stepHint={screen.stepHint}
        trackingStatus={screen.trackingStatus}
        liveWarning={screen.liveWarning}
        recordingChecklist={screen.recordingChecklist}
        isExpoGo={screen.isExpoGo}
        status={screen.status}
        isSupported={screen.isSupported}
      />

      <SafeAreaView style={styles.controlsHost} pointerEvents="box-none">
        <CaptureControls
          isReady={screen.isReady}
          isSupported={screen.isSupported}
          isSaving={screen.isSaving}
          isRecording={screen.status.isRecording}
          durationSec={screen.status.durationSec}
          error={screen.error}
          recordDisabled={screen.recordDisabled}
          recordLabel={screen.recordLabel}
          onRecordPress={screen.handleRecordPress}
        />
      </SafeAreaView>

      <CaptureResultSheet
        visible={screen.resultVisible}
        preflight={screen.lastPreflight}
        capture={screen.lastCapture}
        buildCommand={screen.buildCommand}
        onShare={screen.handleShare}
        onReshoot={screen.dismissResult}
        onDismiss={screen.dismissResult}
      />

      <OnboardingModal
        visible={screen.onboardingVisible}
        onComplete={() => screen.setOnboardingVisible(false)}
      />
    </View>
  );
}

function CameraPermissionPlaceholder({ onRequest }: { onRequest: () => void }) {
  return (
    <View style={styles.permissionPlaceholder}>
      <ThemedText type="subtitle" style={styles.permissionTitle}>
        {t('capture.cameraPermissionTitle')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.permissionHint}>
        {t('capture.cameraPermissionHint')}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('capture.cameraPermissionAction')}
        onPress={onRequest}
        style={({ pressed }) => [styles.permissionButton, pressed && styles.permissionButtonPressed]}>
        <ThemedText type="smallBold" style={styles.permissionButtonText}>
          {t('capture.cameraPermissionAction')}
        </ThemedText>
      </Pressable>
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
  controlsHost: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    bottom: Spacing.three,
  },
  permissionPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
    backgroundColor: '#0D1117',
  },
  permissionTitle: {
    color: WizardColors.textOnDark,
    textAlign: 'center',
  },
  permissionHint: {
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 22,
  },
  permissionButton: {
    backgroundColor: WizardColors.accent,
    borderRadius: 14,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    marginTop: Spacing.two,
  },
  permissionButtonPressed: {
    opacity: 0.85,
  },
  permissionButtonText: {
    color: '#00332C',
  },
});
