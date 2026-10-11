import { openBrowserAsync } from 'expo-web-browser';
import { Alert, Linking, Platform } from 'react-native';

import { openMapsInBrowser } from '@/lib/open-maps-browser';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
}));

const openBrowser = openBrowserAsync as jest.Mock;

describe('openMapsInBrowser', () => {
  const previousUrl = process.env.EXPO_PUBLIC_NVC_BROWSER_URL;
  const previousOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.EXPO_PUBLIC_NVC_BROWSER_URL;
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => previousOs });
  });

  afterAll(() => {
    if (previousUrl == null) {
      delete process.env.EXPO_PUBLIC_NVC_BROWSER_URL;
    } else {
      process.env.EXPO_PUBLIC_NVC_BROWSER_URL = previousUrl;
    }
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => previousOs });
  });

  it('tells the operator when the server address is missing', () => {
    openMapsInBrowser();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Открыть в браузере',
      'Адрес сервера ещё не записан в приложении.',
    );
    expect(openBrowser).not.toHaveBeenCalled();
    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it('treats a blank address as missing', () => {
    process.env.EXPO_PUBLIC_NVC_BROWSER_URL = '   ';

    openMapsInBrowser();

    expect(Alert.alert).toHaveBeenCalled();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('opens a trimmed address in the in-app browser on a phone', () => {
    process.env.EXPO_PUBLIC_NVC_BROWSER_URL = '  https://maps.example/jobs  ';

    openMapsInBrowser();

    expect(openBrowser).toHaveBeenCalledWith('https://maps.example/jobs');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('opens the address with Linking on web', () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });
    process.env.EXPO_PUBLIC_NVC_BROWSER_URL = 'https://maps.example/jobs';

    openMapsInBrowser();

    expect(Linking.openURL).toHaveBeenCalledWith('https://maps.example/jobs');
    expect(openBrowser).not.toHaveBeenCalled();
  });
});
