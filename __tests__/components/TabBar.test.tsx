import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { TabBar } from '@/components';
import { setTabBarHidden } from '@/data';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
}));

function tabBarProps(index: number) {
  const routes = [
    { key: 'scan-key', name: 'scan_screen', params: undefined },
    { key: 'maps-key', name: 'maps_screen', params: undefined },
    { key: 'settings-key', name: 'settings_screen', params: undefined },
  ];
  const titles: Record<string, string> = {
    'scan-key': 'Scan',
    'maps-key': 'My maps',
    'settings-key': 'Settings',
  };
  const navigation = {
    emit: jest.fn(() => ({ defaultPrevented: false })),
    navigate: jest.fn(),
  };
  const props = {
    state: { index, routes },
    descriptors: Object.fromEntries(
      routes.map((route) => [route.key, { options: { title: titles[route.key] } }]),
    ),
    navigation,
    insets: { top: 0, bottom: 34, left: 0, right: 0 },
  } as unknown as BottomTabBarProps;
  return { props, navigation };
}

afterEach(async () => {
  await cleanup();
  setTabBarHidden(false);
});

describe('TabBar', () => {
  it('names every tab and marks the open one', async () => {
    const { props } = tabBarProps(1);
    await render(<TabBar {...props} />);

    expect(screen.getByLabelText('Scan')).toBeTruthy();
    expect(screen.getByLabelText('My maps').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Settings').props.accessibilityState).toEqual({ selected: false });
  });

  it('opens another tab and leaves the open one alone', async () => {
    const { props, navigation } = tabBarProps(0);
    await render(<TabBar {...props} />);

    await fireEvent.press(screen.getByLabelText('Settings'));
    expect(navigation.navigate).toHaveBeenCalledWith('settings_screen', undefined);

    await fireEvent.press(screen.getByLabelText('Scan'));
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
    expect(navigation.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tabPress', target: 'scan-key' }),
    );
  });

  it('disappears while a take is recorded', async () => {
    const { props } = tabBarProps(0);
    await render(<TabBar {...props} />);

    await act(async () => {
      setTabBarHidden(true);
    });
    expect(screen.queryByLabelText('Scan')).toBeNull();
  });
});
