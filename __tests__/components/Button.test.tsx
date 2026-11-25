import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, ButtonSize, ButtonVariant } from '@/components';

afterEach(async () => {
  await cleanup();
});

describe('Button', () => {
  it('reads its label to screen readers unless given a fuller one', async () => {
    const onPress = jest.fn();
    await render(<Button label="Build map" onPress={onPress} />);

    await fireEvent.press(screen.getByLabelText('Build map'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await render(
      <Button
        label="Close"
        accessibilityLabel="Close and keep the capture in My maps"
        variant={ButtonVariant.Secondary}
        size={ButtonSize.Compact}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByLabelText('Close and keep the capture in My maps')).toBeTruthy();
  });

  it('does nothing while disabled and says so', async () => {
    const onPress = jest.fn();
    await render(
      <Button label="Connect" variant={ButtonVariant.Text} disabled onPress={onPress} />,
    );

    const button = screen.getByLabelText('Connect');
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('spins and takes no second press while its press is answered, in full colour', async () => {
    const onPress = jest.fn();
    await render(<Button label="Approve" busy onPress={onPress} />);

    const button = screen.getByLabelText('Approve');
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(JSON.stringify(screen.toJSON())).toContain('"type":"ActivityIndicator"');
    expect(StyleSheet.flatten(button.props.style).opacity).toBeUndefined();
  });
});
