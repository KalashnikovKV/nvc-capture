import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import App from '@/App';

// The screens have their own tests; here they are stand-ins that can navigate.
jest.mock('@/screens', () => {
  const React = require('react');
  const { Pressable, Text: Label } = require('react-native');
  const { useNavigation } = require('@react-navigation/native');
  const screen = (name: string) =>
    function Screen() {
      const navigation = useNavigation();
      return React.createElement(
        Pressable,
        { onPress: () => navigation.navigate('connect_screen') },
        React.createElement(Label, null, `${name} screen`),
      );
    };
  return {
    ScanScreen: screen('Scan'),
    MapsScreen: screen('Maps'),
    SettingsScreen: screen('Settings'),
    ConnectScreen: () => React.createElement(Label, null, 'Connect screen'),
    PrivacyScreen: () => React.createElement(Label, null, 'Privacy screen'),
  };
});

jest.mock('@/components/AnimatedSplashOverlay', () => ({ AnimatedSplashOverlay: () => null }));

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

afterEach(async () => {
  await cleanup();
});

describe('App navigation', () => {
  it('opens on Scan, switches tabs and opens Use on a computer over them', async () => {
    await render(<App />);

    expect(await screen.findByText('Scan screen')).toBeTruthy();
    expect(screen.getByLabelText('My maps')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('My maps'));
    expect(await screen.findByText('Maps screen')).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByText('Maps screen'));
    });
    expect(await screen.findByText('Connect screen')).toBeTruthy();
  });
});
