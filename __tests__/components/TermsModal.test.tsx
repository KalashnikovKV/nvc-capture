import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { TermsModal } from '@/components';

afterEach(async () => {
  await cleanup();
});

describe('TermsModal', () => {
  it('says who answers for the frame and agrees only with the box ticked', async () => {
    const onAccept = jest.fn();
    await render(<TermsModal visible onAccept={onAccept} />);

    expect(screen.getByText('Before you scan')).toBeTruthy();
    expect(
      screen.getByText(
        'Keep people, faces, documents, screens and anything private out of the frame.',
      ),
    ).toBeTruthy();
    const agree = screen.getByLabelText('Agree');
    const box = screen.getByLabelText('I answer for what is in my captures');
    expect(box.props.accessibilityState).toEqual({ checked: false });

    await fireEvent.press(agree);
    expect(onAccept).not.toHaveBeenCalled();

    await fireEvent.press(box);
    expect(box.props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(agree);
    expect(onAccept).toHaveBeenCalledTimes(1);

    await fireEvent.press(box);
    expect(box.props.accessibilityState).toEqual({ checked: false });
  });
});
