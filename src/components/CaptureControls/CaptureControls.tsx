import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { t } from '@/res';

import { styles } from './CaptureControls.styles';
import type { CaptureControlsProps } from './CaptureControls.types';

export function CaptureControls({
  isSaving,
  isRecording,
  error,
  recordDisabled,
  recordLabel,
  onRecordPress,
}: CaptureControlsProps) {
  return (
    <View style={styles.footer}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('scan.recordAccessibility')}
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
