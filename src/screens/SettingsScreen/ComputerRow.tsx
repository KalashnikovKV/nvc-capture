import { View } from 'react-native';

import { Button, ButtonVariant, ThemedText } from '@/components';
import { useTheme } from '@/data/hooks';
import { t } from '@/res';
import { formatAgo } from '@/utils';

import { styles } from './SettingsScreen.styles';
import type { ComputerRowProps } from './SettingsScreen.types';

/** A browser signed in to this phone's maps, with a way to sign it out. */
export function ComputerRow({ computer, isDisconnecting, onDisconnect }: ComputerRowProps) {
  const theme = useTheme();
  const browser = computer.browser ?? t('settings.unknownBrowser');

  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <ThemedText type="smallBold">{browser}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.computerConnected', { ago: formatAgo(computer.connected_at) })}
        </ThemedText>
      </View>
      <Button
        label={t('settings.disconnect')}
        accessibilityLabel={t('settings.disconnectAccessibility', { browser })}
        variant={ButtonVariant.Text}
        color={theme.danger}
        busy={isDisconnecting}
        onPress={() => onDisconnect(computer)}
      />
    </View>
  );
}
