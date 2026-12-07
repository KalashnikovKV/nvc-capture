import { t } from '@/res';

import type { OnboardingSlide } from './OnboardingModal.types';

export const SLIDES: OnboardingSlide[] = [
  { emoji: '📐', title: t('onboarding.slide1Title'), body: t('onboarding.slide1Body') },
  { emoji: '🔄', title: t('onboarding.slide2Title'), body: t('onboarding.slide2Body') },
  { emoji: '🟢', title: t('onboarding.coverageTitle'), body: t('onboarding.coverageBody') },
  { emoji: '🗺️', title: t('onboarding.slide3Title'), body: t('onboarding.slide3Body') },
];
