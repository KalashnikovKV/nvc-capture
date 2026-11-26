import * as Haptics from 'expo-haptics';

import { haptics } from '@/utils';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));

describe('haptics', () => {
  it('taps for a press and notifies success or a warning', () => {
    haptics.press();
    haptics.success();
    haptics.warning();

    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
    expect((Haptics.notificationAsync as jest.Mock).mock.calls).toEqual([['success'], ['warning']]);
  });

  it('stays silent on a device without haptics', async () => {
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error('not available'));

    expect(() => haptics.press()).not.toThrow();
    await Promise.resolve();
  });
});
