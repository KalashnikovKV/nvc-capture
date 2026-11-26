import { ScrollView, View } from 'react-native';

import { ThemedText, ThemedView } from '@/components';
import { usePrivacyScreen } from '@/data/hooks';
import { MAP_ZONE_LABEL, t, TERMS_VERSION, type TranslationKey } from '@/res';

import { styles } from './PrivacyScreen.styles';

const SECTIONS: [TranslationKey, TranslationKey][] = [
  ['privacy.sendTitle', 'privacy.send'],
  ['privacy.frameTitle', 'privacy.frame'],
  ['privacy.recognisedTitle', 'privacy.recognised'],
  ['privacy.keptTitle', 'privacy.kept'],
  ['privacy.deleteTitle', 'privacy.delete'],
];

/** What the service keeps, for how long, who answers for the frame, and how to delete it. */
export function PrivacyScreen() {
  const { acceptedVersion } = usePrivacyScreen();

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {SECTIONS.map(([title, body]) => (
          <View key={title} style={styles.section}>
            <ThemedText type="smallBold" accessibilityRole="header">
              {t(title)}
            </ThemedText>
            <ThemedText>{t(body, { zone: MAP_ZONE_LABEL })}</ThemedText>
          </View>
        ))}
        <ThemedText type="small" themeColor="textSecondary">
          {acceptedVersion
            ? t('privacy.accepted', { version: acceptedVersion })
            : t('privacy.notAccepted', { version: TERMS_VERSION })}
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}
