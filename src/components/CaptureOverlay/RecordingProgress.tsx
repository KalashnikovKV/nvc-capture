import { Text, View } from 'react-native';

import { MAX_RECORDING_DURATION_SEC, RECOMMENDED_DURATION_MIN_SEC, t } from '@/res';

import { styles } from './CaptureOverlay.styles';
import type { RecordingProgressProps } from './CaptureOverlay.types';

const MINIMUM_MARK =
  `${(RECOMMENDED_DURATION_MIN_SEC / MAX_RECORDING_DURATION_SEC) * 100}%` as const;

/** The one progress line of a take: time against the 30 s limit, with the 10 s minimum marked. */
export function RecordingProgress({ durationSec }: RecordingProgressProps) {
  const elapsedSec = Math.max(0, Math.floor(durationSec));
  const share = Math.min(1, durationSec / MAX_RECORDING_DURATION_SEC);
  const isLongEnough = durationSec >= RECOMMENDED_DURATION_MIN_SEC;
  const label = t('scan.progressAccessibility', {
    elapsed: elapsedSec,
    min: RECOMMENDED_DURATION_MIN_SEC,
    max: MAX_RECORDING_DURATION_SEC,
  });

  return (
    <View
      style={styles.progressRow}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: MAX_RECORDING_DURATION_SEC, now: elapsedSec }}>
      <View style={styles.recDot} />
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${share * 100}%` },
            isLongEnough && styles.progressFillEnough,
          ]}
        />
        <View style={[styles.progressTick, { left: MINIMUM_MARK }]} />
      </View>
      <Text style={styles.progressText}>
        {t('scan.progress', { elapsed: elapsedSec, max: MAX_RECORDING_DURATION_SEC })}
      </Text>
    </View>
  );
}
