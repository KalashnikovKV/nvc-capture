import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { approvePairing, inspectPairing } from '@/data/api';
import { ConnectScreen } from '@/screens';

const mockNavigation = { goBack: jest.fn() };

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
}));

type Scan = (result: { data: string; type: string }) => void;

const mockCamera: {
  permission: { granted: boolean; canAskAgain: boolean } | null;
  request: jest.Mock;
  onScan: Scan | undefined;
} = { permission: { granted: true, canAskAgain: true }, request: jest.fn(), onScan: undefined };

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    CameraView: (props: { onBarcodeScanned?: Scan; barcodeScannerSettings: unknown }) => {
      mockCamera.onScan = props.onBarcodeScanned;
      return React.createElement(View, { testID: 'qr-camera' });
    },
    useCameraPermissions: () => [mockCamera.permission, mockCamera.request],
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: React.ReactNode }) =>
      React.createElement(View, null, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@/data/api', () => ({
  serviceHost: jest.fn(() => 'maps.example.com'),
  inspectPairing: jest.fn(),
  approvePairing: jest.fn(),
}));

const inspect = inspectPairing as jest.Mock;
const approve = approvePairing as jest.Mock;
const QR = `nvcmaps://pair?s=${'a'.repeat(43)}`;
const WRONG = 'This code is wrong or has expired. Refresh the page on the computer and try again.';

function scan(data: string) {
  return act(async () => {
    mockCamera.onScan?.({ data, type: 'qr' });
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCamera.permission = { granted: true, canAskAgain: true };
  mockCamera.onScan = undefined;
  inspect.mockResolvedValue({ browser: 'Chrome on macOS', requested_at: new Date().toISOString() });
  approve.mockResolvedValue(undefined);
});

afterEach(async () => {
  await cleanup();
});

describe('ConnectScreen', () => {
  it('scans the QR code, shows who asks and connects only after the tap', async () => {
    await render(<ConnectScreen />);

    expect(screen.getByText('Use on a computer')).toBeTruthy();
    expect(
      screen.getByText('On your computer, open maps.example.com and scan the QR code shown there.'),
    ).toBeTruthy();
    expect(screen.getByTestId('qr-camera')).toBeTruthy();

    await scan(QR);

    await waitFor(() => expect(screen.getByText('Connect this computer?')).toBeTruthy());
    expect(inspect).toHaveBeenCalledWith({ qr: QR });
    expect(screen.getByText('Chrome on macOS')).toBeTruthy();
    expect(screen.getByText('Asked just now')).toBeTruthy();
    expect(
      screen.getByText(
        'Approve only a computer you are using right now. It will see every map from this phone.',
      ),
    ).toBeTruthy();
    expect(approve).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Connect'));

    await waitFor(() => expect(screen.getByText('Computer connected')).toBeTruthy());
    expect(approve).toHaveBeenCalledWith({ qr: QR });
    expect(
      screen.getByText(
        'Chrome on macOS now shows your maps. You can disconnect it in Settings.',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Done'));
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('checks a QR code once although the camera keeps reporting it', async () => {
    let answer: (request: unknown) => void = () => undefined;
    inspect.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await render(<ConnectScreen />);

    // The camera reports several times before the screen shows that a check is running.
    const report = mockCamera.onScan;
    await act(async () => {
      report?.({ data: QR, type: 'qr' });
      report?.({ data: QR, type: 'qr' });
      report?.({ data: QR, type: 'qr' });
    });
    expect(inspect).toHaveBeenCalledTimes(1);

    await act(async () => {
      answer({ browser: 'Chrome on macOS', requested_at: new Date().toISOString() });
    });
    await waitFor(() => expect(screen.getByText('Connect this computer?')).toBeTruthy());

    // A late report of the same code after it was found changes nothing.
    await act(async () => {
      report?.({ data: QR, type: 'qr' });
    });
    expect(inspect).toHaveBeenCalledTimes(1);
  });

  it('ignores other QR codes and does not repeat a failed check at once', async () => {
    inspect.mockRejectedValueOnce(new Error(WRONG));
    await render(<ConnectScreen />);

    await scan('https://example.com');
    expect(screen.getByText('This is not an NVC Maps sign-in QR code.')).toBeTruthy();
    await scan('https://example.com');
    expect(inspect).not.toHaveBeenCalled();

    await scan(QR);
    await waitFor(() => expect(screen.getByText(WRONG)).toBeTruthy());
    await scan(QR);
    expect(inspect).toHaveBeenCalledTimes(1);
  });

  it('takes the typed code instead and checks its shape first', async () => {
    await render(<ConnectScreen />);

    await fireEvent.press(screen.getByText('Enter the code instead'));
    const input = screen.getByLabelText('Code under the QR code');

    await fireEvent.changeText(input, 'kq7p-4xh');
    await fireEvent.press(screen.getByText('Continue'));
    expect(screen.getByText('The code has 8 letters and digits, like KQ7P-4XHM.')).toBeTruthy();
    expect(inspect).not.toHaveBeenCalled();

    await fireEvent.changeText(input, 'kq7p-4xhm');
    expect(screen.queryByText('The code has 8 letters and digits, like KQ7P-4XHM.')).toBeNull();
    await fireEvent(input, 'submitEditing');

    await waitFor(() => expect(screen.getByText('Connect this computer?')).toBeTruthy());
    expect(inspect).toHaveBeenCalledWith({ code: 'KQ7P4XHM' });
  });

  it('goes back to the scanner from the code and keeps errors of the approval visible', async () => {
    approve.mockRejectedValueOnce(new Error(WRONG));
    await render(<ConnectScreen />);

    await fireEvent.press(screen.getByText('Enter the code instead'));
    await fireEvent.press(screen.getByText('Scan the QR code instead'));
    expect(screen.getByTestId('qr-camera')).toBeTruthy();

    await scan(QR);
    await waitFor(() => expect(screen.getByText('Connect')).toBeTruthy());
    await fireEvent.press(screen.getByText('Connect'));

    await waitFor(() => expect(screen.getByText(WRONG)).toBeTruthy());
    expect(screen.getByText('Connect this computer?')).toBeTruthy();
  });

  it('asks for the camera, or sends to Settings when it may not ask again', async () => {
    mockCamera.permission = { granted: false, canAskAgain: true };
    const view = await render(<ConnectScreen />);

    expect(screen.getByText('Allow the camera to scan the QR code on your computer.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Allow camera'));
    expect(mockCamera.request).toHaveBeenCalledTimes(1);

    mockCamera.permission = { granted: false, canAskAgain: false };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await view.rerender(<ConnectScreen />);
    await fireEvent.press(screen.getByText('Open Settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);
    openSettings.mockRestore();
  });
});
