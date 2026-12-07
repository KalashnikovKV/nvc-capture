import Constants from 'expo-constants';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ButtonVariant, ThemedText, ThemedView } from '@/components';
import { useSettingsScreen, useTheme } from '@/data/hooks';
import { CAPTURE_TAB_BAR_BODY, Spacing, t, WizardColors } from '@/res';

import { ComputerRow } from './ComputerRow';
import { styles } from './SettingsScreen.styles';

/** The Settings tab: connected computers, the safety square of new maps, and Privacy. */
export function SettingsScreen() {
  const settings = useSettingsScreen();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const groupStyle = [styles.group, { backgroundColor: theme.backgroundElement }];
  const version = Constants.expoConfig?.version;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + CAPTURE_TAB_BAR_BODY + Spacing.four },
          ]}>
          <ThemedText type="title" accessibilityRole="header">
            {t('settings.title')}
          </ThemedText>

          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('settings.computersSection')}
          </ThemedText>
          <View style={groupStyle}>
            {settings.computersError ? (
              <View style={styles.row}>
                <ThemedText style={[styles.copy, { color: theme.danger }]}>
                  {settings.computersError}
                </ThemedText>
                <Button
                  label={t('common.retry')}
                  variant={ButtonVariant.Text}
                  busy={settings.isLoadingComputers}
                  onPress={() => void settings.loadComputers()}
                />
              </View>
            ) : settings.computers === null && settings.isLoadingComputers ? (
              <ActivityIndicator style={styles.loading} />
            ) : settings.computers && settings.computers.length > 0 ? (
              settings.computers.map((computer) => (
                <ComputerRow
                  key={computer.id}
                  computer={computer}
                  isDisconnecting={settings.disconnectingId === computer.id}
                  onDisconnect={settings.handleDisconnect}
                />
              ))
            ) : (
              <View style={styles.row}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.computersEmpty')}
                </ThemedText>
              </View>
            )}
          </View>
          <Button label={t('settings.connectComputer')} onPress={settings.openConnect} />

          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('settings.mapSection')}
          </ThemedText>
          <View style={groupStyle}>
            <View style={styles.row}>
              <View style={styles.copy}>
                <ThemedText type="smallBold">{t('settings.safetySquare')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.safetySquareHint')}
                </ThemedText>
              </View>
              <Switch
                accessibilityLabel={t('settings.safetySquareAccessibility')}
                value={settings.safetySquare}
                onValueChange={settings.handleSafetySquareChange}
                trackColor={{ false: '#3F3F46', true: WizardColors.accent }}
                thumbColor="#fff"
              />
            </View>
            <View style={styles.row}>
              <View style={styles.copy}>
                <ThemedText type="smallBold">{t('settings.invisibleWalls')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.invisibleWallsHint')}
                </ThemedText>
              </View>
              <Switch
                accessibilityLabel={t('settings.invisibleWallsAccessibility')}
                value={settings.invisibleWalls}
                onValueChange={settings.handleInvisibleWallsChange}
                trackColor={{ false: '#3F3F46', true: WizardColors.accent }}
                thumbColor="#fff"
              />
            </View>
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('settings.aboutSection')}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.privacy')}
            accessibilityHint={t('settings.privacyHint')}
            onPress={settings.openPrivacy}
            style={({ pressed }) => [groupStyle, styles.row, pressed && styles.rowPressed]}>
            <View style={styles.copy}>
              <ThemedText type="smallBold">{t('settings.privacy')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('settings.privacyHint')}
              </ThemedText>
            </View>
            <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
          </Pressable>
          {version ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
              {t('settings.version', { version })}
            </ThemedText>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
