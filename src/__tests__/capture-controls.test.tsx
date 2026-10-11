import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureControls } from '@/components/capture-controls';

afterEach(async () => {
  await cleanup();
});

async function renderControls(overrides: Partial<ComponentProps<typeof CaptureControls>> = {}) {
  const onRecordPress = jest.fn();
  const view = await render(
    <CaptureControls
      isSaving={false}
      isRecording={false}
      durationSec={0}
      error={null}
      recordDisabled={false}
      recordLabel="Запись"
      onRecordPress={onRecordPress}
      {...overrides}
    />,
  );
  return { onRecordPress, ...view };
}

describe('CaptureControls', () => {
  it('starts a take from the round record button', async () => {
    const { onRecordPress } = await renderControls();

    expect(screen.queryByLabelText(/секунд/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Начать или остановить запись AR-съёмки'));

    expect(onRecordPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Запись')).toBeTruthy();
  });

  it('shows the elapsed time and the stop label while recording', async () => {
    await renderControls({
      isRecording: true,
      durationSec: 12.4,
      recordLabel: 'Стоп',
    });

    expect(screen.getByLabelText('12 секунд')).toBeTruthy();
    expect(screen.getByText('12 сек')).toBeTruthy();
    expect(screen.getByText('Стоп')).toBeTruthy();
  });

  it('does not start a take while the button is disabled', async () => {
    const { onRecordPress } = await renderControls({ recordDisabled: true });

    await fireEvent.press(screen.getByLabelText('Начать или остановить запись AR-съёмки'));

    expect(onRecordPress).not.toHaveBeenCalled();
  });

  it('shows a save spinner instead of the label', async () => {
    const view = await renderControls({ isSaving: true, recordDisabled: true });

    expect(view.queryByText('Запись')).toBeNull();
    expect(JSON.stringify(view.toJSON())).toContain('ActivityIndicator');
  });

  it('prints the session error above the button', async () => {
    await renderControls({ error: 'Не удалось сохранить запись' });

    expect(screen.getByText('Не удалось сохранить запись')).toBeTruthy();
  });
});
