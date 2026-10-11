import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';

interface CaptureControlsProps {
  isSaving: boolean;
  isRecording: boolean;
  durationSec: number;
  error: string | null;
  recordDisabled: boolean;
  recordLabel: string;
  onRecordPress: () => void;
}

export function CaptureControls({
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
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {isRecording ? (
        <View style={styles.timerRow} accessibilityLabel={`${durationSec.toFixed(0)} секунд`}>
          <Text style={styles.timerText}>
            {durationSec.toFixed(0)} {t('common.sec')}
          </Text>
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
  errorText: {
    color: WizardColors.error,
    textAlign: 'center',
    fontSize: 14,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  timerRow: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 20,
  },
  timerText: {
    color: '#5EEAD4',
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
    backgroundColor: '#7F1D1D',
  },
  recordButtonDisabled: {
    opacity: 0.55,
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
