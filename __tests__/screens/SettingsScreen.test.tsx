import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { disconnectComputer, listComputers } from '@/data/api';
import { readInvisibleWalls, writeInvisibleWalls } from '@/data/invisibleWalls';
import { readSafetySquare, writeSafetySquare } from '@/data/safetySquare';
import { SettingsScreen } from '@/screens';

const mockNavigation = { navigate: jest.fn() };

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => effect(), [effect]);
    },
    useNavigation: () => mockNavigation,
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  };
});

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' } },
}));

jest.mock('@/data/safetySquare', () => ({
  readSafetySquare: jest.fn(async () => false),
  writeSafetySquare: jest.fn(async () => undefined),
}));

jest.mock('@/data/invisibleWalls', () => ({
  readInvisibleWalls: jest.fn(async () => true),
  writeInvisibleWalls: jest.fn(async () => undefined),
}));

jest.mock('@/data/api', () => ({
  listComputers: jest.fn(),
  disconnectComputer: jest.fn(),
}));

const read = readSafetySquare as jest.Mock;
const write = writeSafetySquare as jest.Mock;
const list = listComputers as jest.Mock;
const disconnect = disconnectComputer as jest.Mock;

type AlertButtons = { text?: string; onPress?: () => void }[];

beforeEach(() => {
  list.mockResolvedValue([]);
});

afterEach(async () => {
  await cleanup();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe('SettingsScreen', () => {
  it('shows the saved safety-square switch', async () => {
    await render(<SettingsScreen />);

    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.getByText('NVC Maps 1.0.0')).toBeTruthy();
    expect(screen.getByText('Safety square')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText('Safety square under the map').props.value).toBe(false);
    });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('stores a change for the next capture', async () => {
    read.mockResolvedValue(true);
    await render(<SettingsScreen />);

    await fireEvent(screen.getByLabelText('Safety square under the map'), 'valueChange', false);

    expect(write).toHaveBeenCalledWith(false);
  });

  it('shows the switch as the next capture will use it when it cannot be saved', async () => {
    read.mockResolvedValue(true);
    write.mockRejectedValueOnce(new Error('disk full'));
    await render(<SettingsScreen />);
    const toggle = () => screen.getByLabelText('Safety square under the map');
    await waitFor(() => expect(toggle().props.value).toBe(true));

    await fireEvent(toggle(), 'valueChange', false);

    await waitFor(() => expect(toggle().props.value).toBe(true));
  });

  it('stores the invisible walls switch for the next capture, and shows it as kept', async () => {
    await render(<SettingsScreen />);
    const toggle = () => screen.getByLabelText('Invisible walls on the edges of the map');
    expect(screen.getByText('Invisible walls')).toBeTruthy();
    await waitFor(() => expect(toggle().props.value).toBe(true));

    await fireEvent(toggle(), 'valueChange', false);
    expect(writeInvisibleWalls).toHaveBeenCalledWith(false);
    await waitFor(() => expect(toggle().props.value).toBe(false));

    (writeInvisibleWalls as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    await fireEvent(toggle(), 'valueChange', true);
    // Not saved: the switch shows what the next capture will really use.
    await waitFor(() => expect(toggle().props.value).toBe(false));
    expect(readInvisibleWalls).toHaveBeenCalledTimes(1);
  });

  it('explains a failed disconnect', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    list.mockResolvedValue([
      {
        id: 7,
        browser: 'Chrome on macOS',
        connected_at: new Date().toISOString(),
        expires_at: 'x',
      },
    ]);
    disconnect.mockRejectedValue(new Error("Can't reach the service."));
    await render(<SettingsScreen />);
    await waitFor(() => expect(screen.getByText('Chrome on macOS')).toBeTruthy());

    await fireEvent.press(screen.getByLabelText('Disconnect Chrome on macOS'));
    (alert.mock.calls[0][2] as AlertButtons).find((b) => b.text === 'Disconnect')?.onPress?.();

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Something went wrong', "Can't reach the service."),
    );
  });

  it('says when no computer is connected and offers to connect one', async () => {
    await render(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText('No computers are connected.')).toBeTruthy());
    await fireEvent.press(screen.getByText('Connect a computer'));

    expect(mockNavigation.navigate).toHaveBeenCalledWith('connect_screen');

    await fireEvent.press(screen.getByLabelText('Privacy'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('privacy_screen');
  });

  it('spins Disconnect while the computer is signed out', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    list.mockResolvedValue([
      {
        id: 7,
        browser: 'Chrome on macOS',
        connected_at: new Date().toISOString(),
        expires_at: 'x',
      },
    ]);
    let answer = () => {};
    disconnect.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)));
    await render(<SettingsScreen />);
    const button = await screen.findByLabelText('Disconnect Chrome on macOS');

    await fireEvent.press(button);
    (alert.mock.calls[0][2] as AlertButtons).find((b) => b.text === 'Disconnect')?.onPress?.();

    await waitFor(() => expect(button.props.accessibilityState.busy).toBe(true));
    list.mockResolvedValue([]);
    answer();
    await waitFor(() => expect(screen.getByText('No computers are connected.')).toBeTruthy());
  });

  it('lists connected computers and disconnects one after asking', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    list.mockResolvedValue([
      {
        id: 7,
        browser: 'Chrome on macOS',
        connected_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        expires_at: '2026-11-22T12:00:00Z',
      },
      {
        id: 8,
        browser: null,
        connected_at: new Date().toISOString(),
        expires_at: '2026-11-22T12:00:00Z',
      },
    ]);
    disconnect.mockResolvedValue(undefined);

    await render(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText('Chrome on macOS')).toBeTruthy());
    expect(screen.getByText('Connected 2 h ago')).toBeTruthy();
    expect(screen.getByText('A browser')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Disconnect Chrome on macOS'));
    const [title, message, buttons] = alert.mock.calls[0];
    expect(title).toBe('Disconnect Chrome on macOS?');
    expect(message).toBe('It will be signed out and will no longer see your maps.');
    expect(disconnect).not.toHaveBeenCalled();

    (buttons as AlertButtons).find((button) => button.text === 'Disconnect')?.onPress?.();
    await waitFor(() => expect(disconnect).toHaveBeenCalledWith(7));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('explains a failed list and loads it again on request', async () => {
    list.mockRejectedValueOnce(
      new Error('The service address is not set in this build of the app.'),
    );

    await render(<SettingsScreen />);

    await waitFor(() =>
      expect(
        screen.getByText('The service address is not set in this build of the app.'),
      ).toBeTruthy(),
    );
    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('No computers are connected.')).toBeTruthy());
  });
});
