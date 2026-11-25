import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

export const ButtonVariant = {
  /** Filled accent button: the main action of a screen or card. */
  Primary: 'primary',
  /** Outlined button for a second, safe action. */
  Secondary: 'secondary',
  /** Text only, for small actions such as Try again or Disconnect. */
  Text: 'text',
} as const;

export type ButtonVariant = (typeof ButtonVariant)[keyof typeof ButtonVariant];

export const ButtonSize = {
  Regular: 'regular',
  Compact: 'compact',
} as const;

export type ButtonSize = (typeof ButtonSize)[keyof typeof ButtonSize];

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Text and outline colour of secondary and text buttons; the theme text colour by default. */
  color?: string;
  /** The press is being answered: a spinner before the label, and no second press. */
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}
