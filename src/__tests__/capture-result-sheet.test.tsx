import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureResultSheet } from '@/components/capture-result-sheet';
import type { SavedCapture } from '@/lib/captures';
import type { PreflightResult } from '@/lib/preflight';

function makeCapture(overrides: Partial<SavedCapture> = {}): SavedCapture {
  return {
    captureId: 'capture_2026-10-06_145900',
    directory: '/documents/captures/capture_2026-10-06_145900',
    videoPath: '/documents/captures/capture_2026-10-06_145900/video.mp4',
    posesPath: '/documents/captures/capture_2026-10-06_145900/poses.json',
    metadataPath: '/documents/captures/capture_2026-10-06_145900/metadata.json',
    durationSec: 22.4,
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

describe('CaptureResultSheet', () => {
  it('renders nothing until a capture and a preflight result exist', async () => {
    await render(
      <CaptureResultSheet
        visible
        preflight={null}
        capture={null}
        onSend={jest.fn()}
        onOpenBrowser={jest.fn()}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.queryByText('Карта готова')).toBeNull();
    expect(screen.queryByText('Лучше переснять')).toBeNull();
  });

  it('shows the ready metrics and the two server actions', async () => {
    const onSend = jest.fn();
    const onOpenBrowser = jest.fn();
    const preflight: PreflightResult = { ok: true, issues: [] };

    await render(
      <CaptureResultSheet
        visible
        preflight={preflight}
        capture={makeCapture()}
        onSend={onSend}
        onOpenBrowser={onOpenBrowser}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.getByText('Карта готова')).toBeTruthy();
    expect(screen.getByText('Длительность')).toBeTruthy();
    expect(screen.getByText('22 с')).toBeTruthy();
    expect(screen.getByText('Кадры позы')).toBeTruthy();
    expect(screen.getByText('186')).toBeTruthy();
    expect(screen.getByText('LiDAR · 186')).toBeTruthy();
    expect(screen.getByText('найден')).toBeTruthy();
    expect(screen.queryByText('Переснять')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Отправить бандл'));
    await fireEvent.press(screen.getByLabelText('Открыть карты в браузере'));

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onOpenBrowser).toHaveBeenCalledTimes(1);
  });

  it('shows missing depth and floor as plain values on a successful check', async () => {
    await render(
      <CaptureResultSheet
        visible
        preflight={{ ok: true, issues: [] }}
        capture={makeCapture({ depthFrameCount: 0, floorDetected: false })}
        onSend={jest.fn()}
        onOpenBrowser={jest.fn()}
        onReshoot={jest.fn()}
      />,
    );

    expect(screen.getByText('нет')).toBeTruthy();
    expect(screen.getByText('не найден')).toBeTruthy();
  });

  it('shows one reason and only the reshoot action when the take failed', async () => {
    const onReshoot = jest.fn();
    const preflight: PreflightResult = {
      ok: false,
      issues: [
        { code: 'orbit_too_small', message: 'Нужен обход зоны: пройдите вокруг участка' },
        { code: 'zone_too_large', message: 'Зона слишком большая — снимите участок около 80×80 см' },
      ],
    };

    await render(
      <CaptureResultSheet
        visible
        preflight={preflight}
        capture={makeCapture({ preflightOk: false })}
        onSend={jest.fn()}
        onOpenBrowser={jest.fn()}
        onReshoot={onReshoot}
      />,
    );

    expect(screen.getByText('Лучше переснять')).toBeTruthy();
    expect(screen.getByText('Запись не годится для сборки карты.')).toBeTruthy();
    expect(
      screen.getByText(
        'Нужен обход зоны: пройдите вокруг участка\n\nЗона слишком большая — снимите участок около 80×80 см',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Отправить бандл')).toBeNull();
    expect(screen.queryByText('Длительность')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Переснять участок'));
    expect(onReshoot).toHaveBeenCalledTimes(1);
  });
});
