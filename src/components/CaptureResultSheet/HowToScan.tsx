import { Text, View } from 'react-native';

import { t } from '@/res';

import { styles } from './CaptureResultSheet.styles';
import type { HowToScanProps } from './CaptureResultSheet.types';

/** The picture of a good take: a square spot with a walking circle around it, and four steps. */
export function HowToScan({ colors }: HowToScanProps) {
  const steps = [t('result.howTo1'), t('result.howTo2'), t('result.howTo3'), t('result.howTo4')];

  return (
    <View
      style={[
        styles.howTo,
        { backgroundColor: colors.rowBackground, borderColor: colors.rowBorder },
      ]}>
      <Text accessibilityRole="header" style={[styles.howToTitle, { color: colors.title }]}>
        {t('result.howToTitle')}
      </Text>
      <View
        style={styles.picture}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('result.howToPicture')}>
        <View style={styles.orbit} />
        <View style={[styles.spot, { borderColor: colors.title }]} />
        <View style={styles.walker} />
        <Text style={styles.arrow}>↻</Text>
      </View>
      {steps.map((step, index) => (
        <View key={step} style={styles.howToRow}>
          <Text style={[styles.howToNumber, { color: colors.title }]}>{index + 1}</Text>
          <Text style={[styles.howToText, { color: colors.title }]}>{step}</Text>
        </View>
      ))}
    </View>
  );
}
