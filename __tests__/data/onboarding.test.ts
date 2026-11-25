import * as FileSystem from 'expo-file-system/legacy';

import { hasCompletedOnboarding, markOnboardingComplete } from '@/data/onboarding';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/documents/',
  writeAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(),
}));

const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;

describe('onboarding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns false when flag file is missing', async () => {
    getInfoAsync.mockResolvedValue({ exists: false });
    await expect(hasCompletedOnboarding()).resolves.toBe(false);
  });

  it('returns true when flag file exists', async () => {
    getInfoAsync.mockResolvedValue({ exists: true });
    await expect(hasCompletedOnboarding()).resolves.toBe(true);
  });

  it('shows the introduction again when the flag cannot be checked', async () => {
    getInfoAsync.mockRejectedValue(new Error('disk unavailable'));
    await expect(hasCompletedOnboarding()).resolves.toBe(false);
  });

  it('writes completion flag', async () => {
    writeAsStringAsync.mockResolvedValue(undefined);
    await markOnboardingComplete();
    expect(writeAsStringAsync).toHaveBeenCalledWith(
      '/documents/onboarding_complete.json',
      expect.stringContaining('completedAt'),
    );
  });
});
