import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { CaptureStatusEvent } from 'expo-nvc-capture';

import { CaptureChecklist } from '@/components/capture-checklist';
import { CaptureWarningBanner } from '@/components/capture-warning-banner';
import { ThemedText } from '@/components/themed-text';
import { WizardProgress } from '@/components/wizard-progress';
import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';
import type { CaptureWarning } from '@/lib/capture-hints';
import type { WizardStepId } from '@/lib/wizard-steps';

interface CaptureOverlayProps {
  activeStep: WizardStepId;
  stepHint: string;
  trackingStatus: { label: string; tone: 'ok' | 'warn' | 'error' };
  liveWarning: CaptureWarning | null;
  recordingChecklist: { id: string; label: string; done: boolean; hint?: string }[];
  isExpoGo: boolean;
  status: CaptureStatusEvent;
  isSupported: boolean;
}

export function CaptureOverlay({
  activeStep,
  stepHint,
  trackingStatus,
  liveWarning,
  recordingChecklist,
  isExpoGo,
  status,
  isSupported,
}: CaptureOverlayProps) {
  return (
    <SafeAreaView style={styles.overlay} pointerEvents="box-none">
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
            <View style={styles.trackingDot} />
            <Text style={styles.trackingText}>{trackingStatus.label}</Text>
          </View>
        </View>

        <View style={styles.wizardCard}>
          <WizardProgress activeStep={activeStep} />
          {stepHint ? <Text style={styles.stepHint}>{stepHint}</Text> : null}

          <CaptureWarningBanner warning={liveWarning} />

          {status.isRecording ? (
            <CaptureChecklist items={recordingChecklist} compact />
          ) : null}

          {isExpoGo && Platform.OS !== 'web' ? (
            <Text style={styles.expoGoHint}>{t('capture.expoGoHint')}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.spacer} />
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

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    padding: Spacing.three,
  },
  topPanel: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appTitle: {
    color: WizardColors.textOnDark,
    fontSize: 22,
    fontWeight: '700',
  },
  trackingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: WizardColors.overlayLight,
  },
  trackingOk: {
    backgroundColor: 'rgba(76, 175, 80, 0.25)',
  },
  trackingWarn: {
    backgroundColor: 'rgba(255, 152, 0, 0.25)',
  },
  trackingError: {
    backgroundColor: 'rgba(239, 83, 80, 0.25)',
  },
  trackingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: WizardColors.success,
  },
  trackingText: {
    color: WizardColors.textOnDark,
    fontSize: 13,
    fontWeight: '600',
  },
  wizardCard: {
    backgroundColor: WizardColors.overlay,
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  stepHint: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  expoGoHint: {
    color: '#ffcc80',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  spacer: {
    flex: 1,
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
