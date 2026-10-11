import { openBrowserAsync } from 'expo-web-browser';
import { Alert, Linking, Platform } from 'react-native';

import { t } from '@/i18n';

export function openMapsInBrowser(): void {
  const url = process.env.EXPO_PUBLIC_NVC_BROWSER_URL?.trim();
  if (!url) {
    Alert.alert(t('result.openBrowser'), t('result.browserUnavailable'));
    return;
  }

  if (Platform.OS === 'web') {
    void Linking.openURL(url);
    return;
  }

  void openBrowserAsync(url);
}
