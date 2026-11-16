import { Pressable, Text } from 'react-native';

import { useTheme } from '@/data/hooks';

import { styles } from './Button.styles';
import { ButtonSize, ButtonVariant, type ButtonProps } from './Button.types';

export function Button({
  label,
  variant = ButtonVariant.Primary,
  size = ButtonSize.Regular,
  color,
  disabled,
  style,
  accessibilityLabel,
  ...pressableProps
}: ButtonProps) {
  const theme = useTheme();
  const tint = color ?? theme.text;
  const isDisabled = Boolean(disabled);
  const isCompact = size === ButtonSize.Compact;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        isCompact ? styles.compact : styles.regular,
        variant === ButtonVariant.Primary && styles.primary,
        variant === ButtonVariant.Secondary && [styles.secondary, { borderColor: tint }],
        variant === ButtonVariant.Text && styles.text,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
      {...pressableProps}>
      <Text
        style={[
          styles.label,
          isCompact ? styles.labelCompact : styles.labelRegular,
          variant === ButtonVariant.Primary ? styles.labelPrimary : { color: tint },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}
