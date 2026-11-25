import { Text, View } from 'react-native';

import { styles } from './CaptureResultSheet.styles';
import type { MetricRowProps } from './CaptureResultSheet.types';

export function MetricRow({ label, value, colors, ok = true }: MetricRowProps) {
  return (
    <View
      style={[
        styles.metricRow,
        { backgroundColor: colors.rowBackground, borderColor: colors.rowBorder },
      ]}>
      <Text style={[styles.metricLabel, { color: colors.title }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: ok ? colors.ok : colors.subtitle }]}>{value}</Text>
    </View>
  );
}
