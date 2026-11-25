import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { Button, ThemedText } from '@/components';
import { t, WizardColors } from '@/res';

import { styles } from './MapsScreen.styles';
import type { MapsEmptyStateProps } from './MapsScreen.types';

export function MapsEmptyState({ onScan }: MapsEmptyStateProps) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <SymbolView
          name={{ ios: 'map', android: 'map' }}
          size={40}
          tintColor={WizardColors.accent}
        />
      </View>
      <ThemedText type="subtitle" style={styles.emptyTitle}>
        {t('maps.emptyTitle')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.emptyHint}>
        {t('maps.emptyHint')}
      </ThemedText>
      <Button label={t('maps.emptyAction')} onPress={onScan} />
    </View>
  );
}
