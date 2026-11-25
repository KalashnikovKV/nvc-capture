import { ActivityIndicator, Pressable, Text } from 'react-native';

import { useTheme } from '@/data/hooks';

import { styles } from './Button.styles';
import { ButtonSize, ButtonVariant, type ButtonProps } from './Button.types';

export function Button({
  label,
  variant = ButtonVariant.Primary,
  size = ButtonSize.Regular,
  color,
  disabled,
  busy = false,
  style,
  accessibilityLabel,
  ...pressableProps
}: ButtonProps) {
  const theme = useTheme();
  const tint = color ?? theme.text;
  // A busy button keeps its colour: it is working, not unavailable.
  const isDimmed = Boolean(disabled) && !busy;
  const isDisabled = Boolean(disabled) || busy;
  const isCompact = size === ButtonSize.Compact;
  const labelColor = variant === ButtonVariant.Primary ? styles.labelPrimary.color : tint;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isCompact ? styles.compact : styles.regular,
        variant === ButtonVariant.Primary && styles.primary,
        variant === ButtonVariant.Secondary && [styles.secondary, { borderColor: tint }],
        variant === ButtonVariant.Text && styles.text,
        isDimmed && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
      {...pressableProps}>
      {busy ? <ActivityIndicator size="small" color={labelColor} style={styles.spinner} /> : null}
      <Text
        style={[
          styles.label,
          isCompact ? styles.labelCompact : styles.labelRegular,
          { color: labelColor },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}
