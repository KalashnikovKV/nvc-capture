import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { CAPTURE_TAB_BAR_BODY } from '@/components/capture-tab-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, WizardColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { readSafetySquare, writeSafetySquare } from '@/lib/safety-square';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [safetySquare, setSafetySquare] = useState(true);

  useEffect(() => {
    void readSafetySquare().then(setSafetySquare);
  }, []);

  const onChange = (enabled: boolean) => {
    setSafetySquare(enabled);
    void writeSafetySquare(enabled);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <View
          style={[
            styles.content,
            { paddingBottom: insets.bottom + CAPTURE_TAB_BAR_BODY + Spacing.four },
          ]}>
          <ThemedText type="title">{t('settings.title')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('settings.mapSection')}
          </ThemedText>
          <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.copy}>
              <ThemedText type="smallBold">{t('settings.safetySquare')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('settings.safetySquareHint')}
              </ThemedText>
            </View>
            <Switch
              accessibilityLabel={t('settings.safetySquareAccessibility')}
              value={safetySquare}
              onValueChange={onChange}
              trackColor={{ false: '#3F3F46', true: WizardColors.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  section: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  copy: {
    flex: 1,
    gap: Spacing.one,
  },
});
