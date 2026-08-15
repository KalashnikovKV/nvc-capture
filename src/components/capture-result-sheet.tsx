import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/captures';
import type { SavedCapture } from '@/lib/captures';
import type { PreflightResult } from '@/lib/preflight';

interface CaptureResultSheetProps {
  visible: boolean;
  preflight: PreflightResult | null;
  capture: SavedCapture | null;
  buildCommand: string | null;
  onShare: () => void;
  onReshoot: () => void;
  onDismiss: () => void;
}

export function CaptureResultSheet({
  visible,
  preflight,
  capture,
  buildCommand,
  onShare,
  onReshoot,
  onDismiss,
}: CaptureResultSheetProps) {
  if (!preflight || !capture) {
    return null;
  }

  const success = preflight.ok;

  return (
    <Modal animationType="slide" transparent visible={visible}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.sheet} edges={['bottom']}>
          <View style={styles.handle} />

          <View style={[styles.statusBadge, success ? styles.statusSuccess : styles.statusWarn]}>
            <Text style={styles.statusEmoji}>{success ? '✅' : '⚠️'}</Text>
            <Text style={styles.statusTitle}>
              {success ? t('result.successTitle') : t('result.warnTitle')}
            </Text>
          </View>

          <Text style={styles.subtitle}>
            {success ? t('result.successSubtitle') : t('result.warnSubtitle')}
          </Text>

          <View style={styles.metaCard}>
            <Text style={styles.metaLine}>
              {t('result.metaLine', {
                duration: formatDuration(capture.durationSec),
                count: capture.poseCount,
              })}
            </Text>
            <Text style={styles.metaMuted}>
              {capture.depthFrameCount > 0
                ? t('result.lidar', { count: capture.depthFrameCount })
                : t('result.noLidar')}
              {' · '}
              {capture.floorDetected ? t('captures.floorFound') : t('captures.floorNotFound')}
            </Text>
          </View>

          {!success && preflight.issues.length > 0 ? (
            <ScrollView style={styles.issuesScroll} contentContainerStyle={styles.issuesContent}>
              <Text style={styles.issuesTitle}>{t('result.issuesTitle')}</Text>
              {preflight.issues.map((issue) => (
                <View key={issue.code} style={styles.issueRow}>
                  <Text style={styles.issueBullet}>•</Text>
                  <Text style={styles.issueText}>{issue.message}</Text>
                </View>
              ))}
            </ScrollView>
          ) : null}

          {buildCommand ? (
            <View style={styles.devBlock}>
              <Text style={styles.devLabel}>{t('result.devLabel')}</Text>
              <Text style={styles.devCommand} selectable>
                {buildCommand}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('result.shareAccessibility')}
              onPress={onShare}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
              <Text style={styles.primaryButtonText}>{t('result.share')}</Text>
            </Pressable>

            {!success ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('result.reshootAccessibility')}
                onPress={onReshoot}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}>
                <Text style={styles.secondaryButtonText}>{t('result.reshoot')}</Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('result.dismissAccessibility')}
              onPress={onDismiss}
              style={({ pressed }) => [styles.ghostButton, pressed && styles.buttonPressed]}>
              <Text style={styles.ghostButtonText}>
                {success ? t('result.done') : t('result.keepAnyway')}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: '#1A1D23',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignSelf: 'center',
    marginTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: 16,
    marginBottom: Spacing.two,
  },
  statusSuccess: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
  },
  statusWarn: {
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
  },
  statusEmoji: {
    fontSize: 28,
  },
  statusTitle: {
    color: WizardColors.textOnDark,
    fontSize: 22,
    fontWeight: '700',
    flex: 1,
  },
  subtitle: {
    color: WizardColors.textMutedOnDark,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: Spacing.three,
  },
  metaCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: Spacing.three,
    gap: 4,
    marginBottom: Spacing.three,
  },
  metaLine: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
  },
  metaMuted: {
    color: WizardColors.textMutedOnDark,
    fontSize: 14,
  },
  issuesScroll: {
    maxHeight: 140,
    marginBottom: Spacing.three,
  },
  issuesContent: {
    gap: Spacing.one,
  },
  issuesTitle: {
    color: WizardColors.warning,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: Spacing.one,
  },
  issueRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  issueBullet: {
    color: WizardColors.warning,
    fontSize: 14,
  },
  issueText: {
    color: WizardColors.textMutedOnDark,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  devBlock: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10,
    padding: Spacing.two,
    marginBottom: Spacing.three,
  },
  devLabel: {
    color: WizardColors.textMutedOnDark,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  devCommand: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  actions: {
    gap: Spacing.two,
  },
  primaryButton: {
    backgroundColor: WizardColors.accent,
    borderRadius: 14,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#00332C',
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: WizardColors.textOnDark,
    fontSize: 17,
    fontWeight: '600',
  },
  ghostButton: {
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  ghostButtonText: {
    color: WizardColors.textMutedOnDark,
    fontSize: 15,
    fontWeight: '500',
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
