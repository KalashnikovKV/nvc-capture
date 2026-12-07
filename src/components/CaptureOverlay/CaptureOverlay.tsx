import { Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TrackingTone } from '@/data';
import { t } from '@/res';

import { ThemedText } from '../ThemedText';
import { WizardProgress } from '../WizardProgress';
import { styles } from './CaptureOverlay.styles';
import type { CaptureOverlayProps } from './CaptureOverlay.types';
import { CoverageLegend } from './CoverageLegend';
import { RecordingProgress } from './RecordingProgress';

const PILL_STYLE = {
  [TrackingTone.Ok]: [styles.trackingOk, styles.trackingDotOk, styles.trackingTextOk],
  [TrackingTone.Warn]: [styles.trackingWarn, styles.trackingDotWarn, styles.trackingTextWarn],
  [TrackingTone.Error]: [styles.trackingError, styles.trackingDotError, styles.trackingTextError],
} as const;

/**
 * Over the camera: title or Cancel, the AR status, the steps or the progress line with what the
 * coverage dots mean, one hint.
 */
export function CaptureOverlay({
  activeStep,
  hint,
  trackingStatus,
  isExpoGo,
  isRecording = false,
  durationSec = 0,
  cancelDisabled = false,
  onCancel,
}: CaptureOverlayProps) {
  const [pillStyle, dotStyle, textStyle] = PILL_STYLE[trackingStatus.tone];

  return (
    <SafeAreaView style={styles.overlay} pointerEvents="box-none" edges={['top', 'left', 'right']}>
      <View style={styles.topPanel}>
        <View style={styles.headerRow}>
          {isRecording ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('scan.cancelAccessibility')}
              disabled={cancelDisabled}
              hitSlop={8}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelButton,
                cancelDisabled && styles.cancelDisabled,
                pressed && styles.cancelPressed,
              ]}>
              <Text style={styles.cancelText}>✕ {t('scan.cancel')}</Text>
            </Pressable>
          ) : (
            <ThemedText type="subtitle" style={styles.appTitle}>
              {t('scan.title')}
            </ThemedText>
          )}
          <View style={[styles.trackingPill, pillStyle]} accessibilityLabel={trackingStatus.label}>
            <View style={[styles.trackingDot, dotStyle]} />
            <Text style={[styles.trackingText, textStyle]}>{trackingStatus.label}</Text>
          </View>
        </View>

        {isRecording ? (
          <>
            <RecordingProgress durationSec={durationSec} />
            <CoverageLegend />
          </>
        ) : (
          <WizardProgress activeStep={activeStep} />
        )}
        {hint ? <Text style={styles.stepHint}>{hint}</Text> : null}

        {isExpoGo && Platform.OS !== 'web' ? (
          <Text style={styles.expoGoHint}>{t('scan.expoGoHint')}</Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
