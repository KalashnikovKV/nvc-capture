import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { WizardProgress } from '@/components/wizard-progress';
import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';
import type { WizardStepId } from '@/lib/wizard-steps';

interface CaptureOverlayProps {
  activeStep: WizardStepId;
  hint: string;
  trackingStatus: { label: string; tone: 'ok' | 'warn' | 'error' };
  isExpoGo: boolean;
}

export function CaptureOverlay({
  activeStep,
  hint,
  trackingStatus,
  isExpoGo,
}: CaptureOverlayProps) {
  return (
    <SafeAreaView style={styles.overlay} pointerEvents="box-none" edges={['top', 'left', 'right']}>
      <View style={styles.topPanel}>
        <View style={styles.headerRow}>
          <ThemedText type="subtitle" style={styles.appTitle}>
            {t('capture.title')}
          </ThemedText>
          <View
            style={[
              styles.trackingPill,
              trackingStatus.tone === 'ok' && styles.trackingOk,
              trackingStatus.tone === 'warn' && styles.trackingWarn,
              trackingStatus.tone === 'error' && styles.trackingError,
            ]}
            accessibilityLabel={trackingStatus.label}>
            <View
              style={[
                styles.trackingDot,
                trackingStatus.tone === 'ok' && styles.trackingDotOk,
                trackingStatus.tone === 'warn' && styles.trackingDotWarn,
                trackingStatus.tone === 'error' && styles.trackingDotError,
              ]}
            />
            <Text
              style={[
                styles.trackingText,
                trackingStatus.tone === 'ok' && styles.trackingTextOk,
                trackingStatus.tone === 'warn' && styles.trackingTextWarn,
                trackingStatus.tone === 'error' && styles.trackingTextError,
              ]}>
              {trackingStatus.label}
            </Text>
          </View>
        </View>

        <WizardProgress activeStep={activeStep} />
        {hint ? <Text style={styles.stepHint}>{hint}</Text> : null}

        {isExpoGo && Platform.OS !== 'web' ? (
          <Text style={styles.expoGoHint}>{t('capture.expoGoHint')}</Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function CapturePlaceholder() {
  return (
    <View style={styles.placeholder}>
      <ThemedText type="subtitle">{t('capture.arUnavailable')}</ThemedText>
      <ThemedText style={styles.placeholderText}>{t('capture.arUnavailableHint')}</ThemedText>
    </View>
  );
}

const textShadow = {
  textShadowColor: 'rgba(0,0,0,0.65)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
} as const;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: 20,
    paddingTop: Spacing.two,
  },
  topPanel: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  appTitle: {
    color: WizardColors.textOnDark,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    ...textShadow,
  },
  trackingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
  },
  trackingOk: {
    backgroundColor: 'rgba(6, 78, 59, 0.85)',
  },
  trackingWarn: {
    backgroundColor: 'rgba(120, 53, 15, 0.85)',
  },
  trackingError: {
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
  },
  trackingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FECACA',
  },
  trackingDotOk: {
    backgroundColor: '#A7F3D0',
  },
  trackingDotWarn: {
    backgroundColor: '#FFEDD5',
  },
  trackingDotError: {
    backgroundColor: '#FECACA',
  },
  trackingText: {
    color: '#FECACA',
    fontSize: 13,
    fontWeight: '700',
  },
  trackingTextOk: {
    color: '#A7F3D0',
  },
  trackingTextWarn: {
    color: '#FFEDD5',
  },
  trackingTextError: {
    color: '#FECACA',
  },
  stepHint: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    ...textShadow,
  },
  expoGoHint: {
    color: '#FFCC80',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    ...textShadow,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  placeholderText: {
    textAlign: 'center',
    opacity: 0.8,
  },
});
