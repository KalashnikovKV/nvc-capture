// Мёртвый код: файл никуда не импортируется. Оставлен комментарием, не удалён.
/*
import { StyleSheet, Text, View } from 'react-native';

import { Spacing, WizardColors } from '@/constants/theme';
import type { CaptureWarning } from '@/lib/capture-hints';

interface CaptureWarningBannerProps {
  warning: CaptureWarning | null;
}

export function CaptureWarningBanner({ warning }: CaptureWarningBannerProps) {
  if (!warning) {
    return null;
  }

  return (
    <View
      style={[
        styles.banner,
        warning.tone === 'info' && styles.bannerInfo,
        warning.tone === 'warn' && styles.bannerWarn,
        warning.tone === 'error' && styles.bannerError,
      ]}>
      <Text style={styles.icon}>
        {warning.tone === 'error' ? '🛑' : warning.tone === 'warn' ? '⚠️' : '💡'}
      </Text>
      <Text style={styles.message}>{warning.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  bannerInfo: {
    backgroundColor: 'rgba(0, 191, 165, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0, 191, 165, 0.45)',
  },
  bannerWarn: {
    backgroundColor: 'rgba(255, 152, 0, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 0, 0.5)',
  },
  bannerError: {
    backgroundColor: 'rgba(239, 83, 80, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(239, 83, 80, 0.55)',
  },
  icon: {
    fontSize: 18,
  },
  message: {
    flex: 1,
    color: WizardColors.textOnDark,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
});

*/
