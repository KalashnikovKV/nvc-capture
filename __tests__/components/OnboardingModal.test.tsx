import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions, FlatList } from 'react-native';

import { OnboardingModal } from '@/components/OnboardingModal';
import { markOnboardingComplete } from '@/data/onboarding';
import { t } from '@/res';

jest.mock('@/data/onboarding', () => ({ markOnboardingComplete: jest.fn(async () => undefined) }));

const markComplete = markOnboardingComplete as jest.Mock;

// The slides scroll natively; the test renderer has no layout to scroll with.
const scrollToIndex = jest
  .spyOn(FlatList.prototype, 'scrollToIndex')
  .mockImplementation(() => undefined);

afterEach(async () => {
  await cleanup();
  jest.clearAllMocks();
});

const nextButton = () => screen.getByLabelText(t('onboarding.nextAccessibility'));

describe('OnboardingModal', () => {
  it('goes through the four slides and starts', async () => {
    const onComplete = jest.fn();
    await render(<OnboardingModal visible onComplete={onComplete} />);
    expect(screen.getByText(t('onboarding.slide1Title'))).toBeOnTheScreen();
    expect(screen.getByText(t('onboarding.next'))).toBeOnTheScreen();

    await fireEvent.press(nextButton());
    await fireEvent.press(nextButton());
    // The third slide says what the coverage dots mean.
    expect(screen.getByText(t('onboarding.coverageTitle'))).toBeOnTheScreen();
    await fireEvent.press(nextButton());

    expect(scrollToIndex.mock.calls.map(([params]) => params.index)).toEqual([1, 2, 3]);
    expect(screen.getByText(t('onboarding.start'))).toBeOnTheScreen();
    expect(onComplete).not.toHaveBeenCalled();

    await fireEvent.press(nextButton());
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(markComplete).toHaveBeenCalledTimes(1);
  });

  it('follows a swipe to the last slide', async () => {
    await render(<OnboardingModal visible onComplete={jest.fn()} />);
    const width = Dimensions.get('window').width;
    // The event goes up from a slide to the list that pages them.
    const swipeTo = (page: number) =>
      fireEvent(screen.getByText(t('onboarding.slide1Title')), 'momentumScrollEnd', {
        nativeEvent: { contentOffset: { x: width * page, y: 0 } },
      });

    await swipeTo(0);
    expect(screen.getByText(t('onboarding.next'))).toBeOnTheScreen();
    await swipeTo(3);
    expect(screen.getByText(t('onboarding.start'))).toBeOnTheScreen();
  });

  it('can be skipped, and closes even when it cannot remember that', async () => {
    markComplete.mockRejectedValueOnce(new Error('disk full'));
    const onComplete = jest.fn();
    await render(<OnboardingModal visible onComplete={onComplete} />);

    await fireEvent.press(screen.getByLabelText(t('onboarding.skipAccessibility')));

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  });
});
