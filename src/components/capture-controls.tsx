import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';

interface CaptureControlsProps {
  isReady: boolean;
  isSupported: boolean;
  isSaving: boolean;
  isRecording: boolean;
  durationSec: number;
  error: string | null;
  recordDisabled: boolean;
  recordLabel: string;
  onRecordPress: () => void;
}

export function CaptureControls({
  isReady,
  isSupported,
  isSaving,
  isRecording,
  durationSec,
  error,
  recordDisabled,
  recordLabel,
  onRecordPress,
}: CaptureControlsProps) {
  return (
    <View style={styles.footer}>
      {!isReady && isSupported ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={WizardColors.accent} />
          <Text style={styles.loadingText}>{t('capture.arStarting')}</Text>
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {isRecording ? (
        <View style={styles.timerRow} accessibilityLabel={`${durationSec.toFixed(0)} секунд`}>
          <Text style={styles.timerText}>{durationSec.toFixed(0)} {t('common.sec')}</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('capture.recordAccessibility')}
        disabled={recordDisabled}
        onPress={onRecordPress}
        style={({ pressed }) => [
          styles.recordButton,
          isRecording && styles.recordButtonActive,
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
  );
}

const styles = StyleSheet.create({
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
