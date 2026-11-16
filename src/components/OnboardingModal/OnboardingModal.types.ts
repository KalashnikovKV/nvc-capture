export interface OnboardingModalProps {
  visible: boolean;
  onComplete: () => void;
}

export interface OnboardingSlide {
  emoji: string;
  title: string;
  body: string;
}
