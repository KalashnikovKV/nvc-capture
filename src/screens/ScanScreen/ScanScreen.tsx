import { ExpoNvcCaptureView } from 'expo-nvc-capture';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ArUnavailableNotice,
  CameraPermissionNotice,
  CaptureControls,
  CaptureOverlay,
  CaptureResultSheet,
  OnboardingModal,
  TermsModal,
} from '@/components';
import { useScanScreen } from '@/data/hooks';
import { CAPTURE_TAB_BAR_BODY, Spacing } from '@/res';

import { styles } from './ScanScreen.styles';

/** The Scan tab: the AR camera with the steps, the record button and the result of a take. */
export function ScanScreen() {
  const scan = useScanScreen();
  const insets = useSafeAreaInsets();

  const isNative = Platform.OS !== 'web';
  const showCamera = isNative && scan.isSupported && scan.cameraGranted;
  const showPermissionNotice = isNative && scan.isSupported && !scan.cameraGranted;
  // The tabs are hidden while recording, so the button moves down into their place.
  const controlsBottom = scan.tabsHidden
    ? insets.bottom + Spacing.four
    : insets.bottom + CAPTURE_TAB_BAR_BODY + Spacing.two;

  return (
    <View style={styles.root}>
      {showCamera ? (
        <ExpoNvcCaptureView collapsable={false} style={styles.camera} />
      ) : showPermissionNotice ? (
        <CameraPermissionNotice onOpenSettings={scan.openCameraSettings} />
      ) : (
        <ArUnavailableNotice />
      )}

      <CaptureOverlay
        activeStep={scan.activeStep}
        hint={scan.hint}
        trackingStatus={scan.trackingStatus}
        isExpoGo={scan.isExpoGo}
        isRecording={scan.status.isRecording}
        durationSec={scan.status.durationSec}
        cancelDisabled={scan.isSaving}
        onCancel={() => void scan.handleCancelRecording()}
      />

      <View style={[styles.controlsHost, { bottom: controlsBottom }]} pointerEvents="box-none">
        <CaptureControls
          isSaving={scan.isSaving}
          isRecording={scan.status.isRecording}
          error={scan.error}
          recordDisabled={scan.recordDisabled}
          recordLabel={scan.recordLabel}
          onRecordPress={() => void scan.handleRecordPress()}
        />
      </View>

      <CaptureResultSheet
        visible={scan.resultVisible}
        preflight={scan.lastPreflight}
        capture={scan.lastCapture}
        onBuild={scan.handleBuildMap}
        onClose={scan.dismissResult}
        onReshoot={scan.dismissResult}
      />

      <OnboardingModal
        visible={scan.onboardingVisible}
        onComplete={scan.handleOnboardingComplete}
      />

      <TermsModal visible={scan.termsVisible} onAccept={scan.handleTermsAccepted} />
    </View>
  );
}
