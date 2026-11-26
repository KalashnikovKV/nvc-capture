import { cleanup, render, screen } from '@testing-library/react-native';

import { acceptedTermsVersion } from '@/data/captureTerms';
import { PrivacyScreen } from '@/screens';

jest.mock('@/data/captureTerms', () => ({ acceptedTermsVersion: jest.fn(async () => null) }));

afterEach(async () => {
  await cleanup();
});

describe('PrivacyScreen', () => {
  it('says what is kept, for how long and how to delete it', async () => {
    (acceptedTermsVersion as jest.Mock).mockResolvedValueOnce('2026-11-26');
    await render(<PrivacyScreen />);

    for (const title of [
      'What you send',
      'What is in the frame is up to you',
      'How you are recognised',
      'Where and for how long',
      'How to delete',
    ]) {
      expect(screen.getByText(title)).toBeTruthy();
    }
    expect(screen.getByText(/a spot of 80×80 cm/)).toBeTruthy();
    expect(screen.getByText(/My maps → ⋯ → Delete from service/)).toBeTruthy();
    expect(await screen.findByText('You accepted the capture terms of 2026-11-26.')).toBeTruthy();
  });

  it('says when the terms were not accepted on this phone yet', async () => {
    await render(<PrivacyScreen />);

    expect(
      await screen.findByText(/The capture terms of .* have not been accepted on this phone yet\./),
    ).toBeTruthy();
  });
});
