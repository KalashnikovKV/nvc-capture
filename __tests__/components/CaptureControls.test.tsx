import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureControls } from '@/components';

afterEach(async () => {
  await cleanup();
});

async function renderControls(overrides: Partial<ComponentProps<typeof CaptureControls>> = {}) {
  const onRecordPress = jest.fn();
  const view = await render(
    <CaptureControls
      isSaving={false}
      isRecording={false}
      error={null}
      recordDisabled={false}
      recordLabel="Record"
      onRecordPress={onRecordPress}
      {...overrides}
    />,
  );
  return { onRecordPress, ...view };
}

describe('CaptureControls', () => {
  it('starts a take from the round record button', async () => {
    const { onRecordPress } = await renderControls();

    await fireEvent.press(screen.getByLabelText('Start or stop recording'));

    expect(onRecordPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Record')).toBeTruthy();
  });

  it('shows the stop label while recording; the time is on the progress line', async () => {
    await renderControls({ isRecording: true, recordLabel: 'Stop' });

    expect(screen.getByText('Stop')).toBeTruthy();
    expect(screen.queryByText(/ s$/)).toBeNull();
  });

  it('does not start a take while the button is disabled', async () => {
    const { onRecordPress } = await renderControls({ recordDisabled: true });

    await fireEvent.press(screen.getByLabelText('Start or stop recording'));

    expect(onRecordPress).not.toHaveBeenCalled();
  });

  it('shows a save spinner instead of the label', async () => {
    const view = await renderControls({ isSaving: true, recordDisabled: true });

    expect(view.queryByText('Record')).toBeNull();
    expect(JSON.stringify(view.toJSON())).toContain('ActivityIndicator');
  });

  it('prints the session error above the button', async () => {
    await renderControls({ error: 'Could not save the take' });

    expect(screen.getByText('Could not save the take')).toBeTruthy();
  });
});
