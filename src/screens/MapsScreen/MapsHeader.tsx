import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';

import { Button, ButtonVariant, ThemedText } from '@/components';
import { useTheme } from '@/data/hooks';
import { t } from '@/res';
import { formatAgo } from '@/utils';

import { styles } from './MapsScreen.styles';
import type { MapsHeaderProps } from './MapsScreen.types';

/** Title, Use on a computer, and whether the build statuses are fresh. */
export function MapsHeader({
  hasCaptures,
  syncedAt,
  syncError,
  now,
  isRefreshing,
  onRetry,
  onUseOnComputer,
}: MapsHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <ThemedText type="title" accessibilityRole="header" style={styles.title}>
          {t('maps.title')}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('maps.useOnComputer')}
          onPress={onUseOnComputer}
          style={({ pressed }) => [
            styles.computerButton,
            { backgroundColor: theme.backgroundElement },
            pressed && styles.pressed,
          ]}>
          <SymbolView
            name={{ ios: 'desktopcomputer', android: 'computer' }}
            size={18}
            tintColor={theme.text}
            style={styles.computerIcon}
          />
          <Text style={[styles.computerText, { color: theme.text }]}>
            {t('maps.useOnComputer')}
          </Text>
        </Pressable>
      </View>
      {hasCaptures && syncError ? (
        <View
          accessibilityRole="alert"
          style={[
            styles.banner,
            { borderColor: theme.danger, backgroundColor: theme.backgroundElement },
          ]}>
          <ThemedText style={[styles.bannerText, { color: theme.danger }]}>{syncError}</ThemedText>
          <Button
            label={t('common.retry')}
            variant={ButtonVariant.Text}
            busy={isRefreshing}
            onPress={onRetry}
          />
        </View>
      ) : hasCaptures && syncedAt ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('maps.updated', { ago: formatAgo(syncedAt, new Date(now)) })}
        </ThemedText>
      ) : null}
    </View>
  );
}
