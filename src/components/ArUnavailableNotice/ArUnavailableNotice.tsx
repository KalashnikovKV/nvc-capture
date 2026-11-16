import { View } from 'react-native';

import { t } from '@/res';

import { ThemedText } from '../ThemedText';
import { styles } from './ArUnavailableNotice.styles';

/** Shown instead of the camera when the phone or the build cannot run the AR module. */
export function ArUnavailableNotice() {
  return (
    <View style={styles.container}>
      <ThemedText type="subtitle">{t('scan.arUnavailable')}</ThemedText>
      <ThemedText style={styles.hint}>{t('scan.arUnavailableHint')}</ThemedText>
    </View>
  );
}
