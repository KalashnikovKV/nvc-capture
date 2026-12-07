import { Text, View } from 'react-native';

import { CoverageColors, t } from '@/res';

import { styles } from './CaptureOverlay.styles';

const ITEMS = [
  [CoverageColors.little, 'coverage.little'],
  [CoverageColors.more, 'coverage.more'],
  [CoverageColors.enough, 'coverage.enough'],
] as const;

/** Under the progress line of a take: what the colours of the coverage dots mean. */
export function CoverageLegend() {
  return (
    <View style={styles.legendRow} accessible accessibilityLabel={t('coverage.accessibility')}>
      {ITEMS.map(([colour, label]) => (
        <View key={label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colour }]} />
          <Text style={styles.legendText}>{t(label)}</Text>
        </View>
      ))}
      <Text style={styles.legendText}>{t('coverage.none')}</Text>
    </View>
  );
}
