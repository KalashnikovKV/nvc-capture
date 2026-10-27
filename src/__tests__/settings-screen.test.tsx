import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import { readSafetySquare, writeSafetySquare } from '@/lib/safety-square';

jest.mock('@/components/capture-tab-bar', () => ({
  CAPTURE_TAB_BAR_BODY: 64,
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  };
});

jest.mock('@/lib/safety-square', () => ({
  readSafetySquare: jest.fn(async () => false),
  writeSafetySquare: jest.fn(async () => undefined),
}));

const read = readSafetySquare as jest.Mock;
const write = writeSafetySquare as jest.Mock;

afterEach(async () => {
  await cleanup();
  jest.clearAllMocks();
});

describe('SettingsScreen', () => {
  it('shows the saved white-square switch', async () => {
    await render(<SettingsScreen />);

    expect(screen.getByText('Настройки')).toBeTruthy();
    expect(screen.getByText('Белый квадрат')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText('Белый квадрат под картой').props.value).toBe(false);
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('stores a change for the next capture', async () => {
    read.mockResolvedValue(true);
    await render(<SettingsScreen />);

    await fireEvent(screen.getByLabelText('Белый квадрат под картой'), 'valueChange', false);

    expect(write).toHaveBeenCalledWith(false);
  });
});
