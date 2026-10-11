import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { CaptureCard } from '@/components/capture-card';
import type { SavedCapture } from '@/lib/captures';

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
});

describe('CaptureCard', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  it('shows the map title, date, stats, and the three actions', async () => {
    const onSend = jest.fn();
    const onOpenBrowser = jest.fn();
    const onDelete = jest.fn();

    await render(
      <CaptureCard
        capture={makeCapture()}
        onSend={onSend}
        onOpenBrowser={onOpenBrowser}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByText('Карта')).toBeTruthy();
    expect(screen.getByText('Готова')).toBeTruthy();
    expect(screen.getByText('6 октября, 14:59')).toBeTruthy();
    expect(screen.getByText('22 с · 186 кадров')).toBeTruthy();
    expect(screen.getByText('LiDAR · пол найден')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Отправить бандл'));
    await fireEvent.press(screen.getByLabelText('Открыть карты в браузере'));

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onOpenBrowser).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('describes a capture without lidar and without a floor', async () => {
    await render(
      <CaptureCard
        capture={makeCapture({ depthFrameCount: 0, floorDetected: false })}
        onSend={jest.fn()}
        onOpenBrowser={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText('Без LiDAR · пол не найден')).toBeTruthy();
  });

  it('asks before deleting and deletes only after confirmation', async () => {
    const onDelete = jest.fn();
    const capture = makeCapture();
    await render(
      <CaptureCard
        capture={capture}
        onSend={jest.fn()}
        onOpenBrowser={jest.fn()}
        onDelete={onDelete}
      />,
    );

    await fireEvent.press(screen.getByLabelText('Удалить карту'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Удалить карту',
      'Удалить «Карта»? Это нельзя отменить.',
      expect.any(Array),
    );
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as {
      text: string;
      onPress?: () => void;
    }[];
    buttons.find((button) => button.text === 'Удалить')?.onPress?.();

    expect(onDelete).toHaveBeenCalledWith(capture);
  });
});
