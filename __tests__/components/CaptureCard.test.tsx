import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ActionSheetIOS, Alert, Platform } from 'react-native';

import { CaptureCard } from '@/components';
import type { CaptureStatus, SavedCapture } from '@/data';

function makeCapture(overrides: Partial<SavedCapture> = {}): SavedCapture {
  return {
    captureId: 'capture_2026-10-06_145900',
    directory: '/documents/captures/capture_2026-10-06_145900',
    videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
    posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
    metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
    durationSec: 22,
    poseCount: 186,
    depthFrameCount: 186,
    floorDetected: true,
    preflightOk: true,
    savedAt: '2026-10-06T11:59:00.000Z',
    ...overrides,
  };
}

afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
});

function renderCard(status: CaptureStatus, capture = makeCapture()) {
  const handlers = {
    onBuild: jest.fn(),
    onCancelSending: jest.fn(),
    onUseOnComputer: jest.fn(),
    onScanAgain: jest.fn(),
    onShare: jest.fn(),
    onDelete: jest.fn(),
    onDeleteFromService: jest.fn(),
  };
  return render(<CaptureCard capture={capture} status={status} {...handlers} />).then(
    () => handlers,
  );
}

type AlertButtons = { text?: string; onPress?: () => void }[];

describe('CaptureCard', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  it('names the capture by its date and offers Build map before sending', async () => {
    const handlers = await renderCard({ kind: 'not-sent' });

    expect(screen.getByText('6 Oct, 14:59')).toBeTruthy();
    expect(screen.getByText('22 s · LiDAR · floor found')).toBeTruthy();
    expect(screen.getByText('Not sent')).toBeTruthy();
    expect(screen.getByText('Build a map from this capture.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Build a map from the capture of 6 Oct, 14:59'));
    expect(handlers.onBuild).toHaveBeenCalledTimes(1);
  });

  it('shows the sending share and lets the user stop it', async () => {
    const handlers = await renderCard({ kind: 'sending', progress: 45 });

    expect(screen.getByText('Sending 45%')).toBeTruthy();
    expect(screen.getByLabelText('More actions for 6 Oct, 14:59')).toBeDisabled();
    await fireEvent.press(screen.getByText('Stop sending'));
    expect(handlers.onCancelSending).toHaveBeenCalledTimes(1);
  });

  it('explains a failed send and retries', async () => {
    const handlers = await renderCard({
      kind: 'send-failed',
      message: "Can't reach the service. Check the internet connection and try again.",
    });

    expect(screen.getByText('Not sent')).toBeTruthy();
    expect(
      screen.getByText("Can't reach the service. Check the internet connection and try again."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(handlers.onBuild).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ kind: 'preparing' } as CaptureStatus, 'Preparing…', null],
    [
      { kind: 'queued', jobId: 'job_000000000001' } as CaptureStatus,
      'Queued',
      'Waiting for the build to start.',
    ],
    [
      { kind: 'running', jobId: 'job_000000000001' } as CaptureStatus,
      'Building',
      'The service is building the map.',
    ],
    [{ kind: 'unknown', jobId: 'job_000000000001' } as CaptureStatus, 'Status unknown', null],
  ])('shows %j without an action button', async (status, label, hint) => {
    await renderCard(status);

    expect(screen.getByText(label)).toBeTruthy();
    if (hint) {
      expect(screen.getByText(hint)).toBeTruthy();
    }
    expect(screen.queryByText('Build map')).toBeNull();
    expect(screen.queryByText('Try again')).toBeNull();
  });

  it('sends a ready map to the computer and a failed one back to scanning', async () => {
    const ready = await renderCard({ kind: 'success', jobId: 'job_000000000001' });
    expect(screen.getByText('Ready')).toBeTruthy();
    await fireEvent.press(screen.getByText('Use on a computer'));
    expect(ready.onUseOnComputer).toHaveBeenCalledTimes(1);
    await cleanup();

    const failed = await renderCard({
      kind: 'fail',
      jobId: 'job_000000000002',
      reason: 'The camera poses are damaged or do not match the video. Scan the place again.',
    });
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(
      screen.getByText(
        'The camera poses are damaged or do not match the video. Scan the place again.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Scan again'));
    expect(failed.onScanAgain).toHaveBeenCalledTimes(1);
  });

  it('offers to build again when the service no longer has the map', async () => {
    const handlers = await renderCard(
      { kind: 'gone', jobId: 'job_000000000001' },
      makeCapture({ depthFrameCount: 0, floorDetected: false }),
    );

    expect(screen.getByText('Not on the service')).toBeTruthy();
    expect(screen.getByText('22 s · No LiDAR · floor not found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Build map'));
    expect(handlers.onBuild).toHaveBeenCalledTimes(1);
  });

  it('keeps Share, Delete from service and Delete in the ⋯ menu; both deletes ask', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    const sheet = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => undefined);
    try {
      const handlers = await renderCard({ kind: 'success', jobId: 'job_000000000001' });

      await fireEvent.press(screen.getByLabelText('More actions for 6 Oct, 14:59'));
      const [options, choose] = sheet.mock.calls[0];
      expect(options.options).toEqual([
        'Share capture file',
        'Delete from service',
        'Delete capture',
        'Cancel',
      ]);
      expect(options.destructiveButtonIndex).toEqual([1, 2]);
      expect(options.cancelButtonIndex).toBe(3);

      choose(0);
      expect(handlers.onShare).toHaveBeenCalledTimes(1);

      choose(1);
      const alert = Alert.alert as jest.Mock;
      const [fromService, serviceMessage, serviceButtons] = alert.mock.calls[0];
      expect(fromService).toBe('Delete the map from the service?');
      expect(serviceMessage).toBe(
        'The map, its capture and every file are deleted from the service and from your ' +
          'computers. The capture stays on this phone. This cannot be undone.',
      );
      expect(handlers.onDeleteFromService).not.toHaveBeenCalled();
      (serviceButtons as AlertButtons).find((button) => button.text === 'Delete')?.onPress?.();
      expect(handlers.onDeleteFromService).toHaveBeenCalledWith(
        expect.objectContaining({ captureId: 'capture_2026-10-06_145900' }),
        'job_000000000001',
      );

      choose(2);
      const [title, message, buttons] = (Alert.alert as jest.Mock).mock.calls[1];
      expect(title).toBe('Delete this capture?');
      expect(message).toBe(
        'It will be removed from this phone. The map built from it stays on the service; to ' +
          'remove it there, choose Delete from service.',
      );
      expect(handlers.onDelete).not.toHaveBeenCalled();
      (buttons as AlertButtons).find((button) => button.text === 'Delete')?.onPress?.();
      expect(handlers.onDelete).toHaveBeenCalledTimes(1);

      choose(3);
      expect(Alert.alert).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
    }
  });

  it.each<CaptureStatus>([
    { kind: 'running', jobId: 'job_000000000001' },
    { kind: 'not-sent' },
    { kind: 'gone', jobId: 'job_000000000001' },
    { kind: 'unknown', jobId: 'job_000000000001' },
  ])('does not offer Delete from service for a %j map', async (status) => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    const sheet = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => undefined);
    try {
      await renderCard(status);
      await fireEvent.press(screen.getByLabelText('More actions for 6 Oct, 14:59'));
      expect(sheet.mock.calls[0][0].options).toEqual([
        'Share capture file',
        'Delete capture',
        'Cancel',
      ]);
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
    }
  });

  it('spins in place of ⋯ while a delete or a share file is made, and waits', async () => {
    const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions');
    await render(
      <CaptureCard
        capture={makeCapture()}
        status={{ kind: 'success', jobId: 'job_000000000001' }}
        isWorking
        onBuild={jest.fn()}
        onCancelSending={jest.fn()}
        onUseOnComputer={jest.fn()}
        onScanAgain={jest.fn()}
        onShare={jest.fn()}
        onDelete={jest.fn()}
        onDeleteFromService={jest.fn()}
      />,
    );

    const more = screen.getByLabelText('More actions for 6 Oct, 14:59');
    expect(more.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(screen.queryByText('⋯')).toBeNull();
    await fireEvent.press(more);
    expect(sheet).not.toHaveBeenCalled();
  });

  it('uses an alert as the ⋯ menu on Android', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    try {
      const handlers = await renderCard({ kind: 'not-sent' });

      await fireEvent.press(screen.getByLabelText('More actions for 6 Oct, 14:59'));
      const [title, , buttons] = (Alert.alert as jest.Mock).mock.calls[0];
      expect(title).toBe('6 Oct, 14:59');
      (buttons as AlertButtons).find((button) => button.text === 'Share capture file')?.onPress?.();
      expect(handlers.onShare).toHaveBeenCalledTimes(1);

      (buttons as AlertButtons).find((button) => button.text === 'Delete capture')?.onPress?.();
      const [, message] = (Alert.alert as jest.Mock).mock.calls[1];
      expect(message).toBe('It will be removed from this phone. This cannot be undone.');
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
    }
  });
});
