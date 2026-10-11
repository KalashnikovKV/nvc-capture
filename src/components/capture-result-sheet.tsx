import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing, WizardColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import type { SavedCapture } from '@/lib/captures';
import type { PreflightResult } from '@/lib/preflight';

interface CaptureResultSheetProps {
  visible: boolean;
  preflight: PreflightResult | null;
  capture: SavedCapture | null;
  onSend: () => void;
  onOpenBrowser: () => void;
  onReshoot: () => void;
}

export function CaptureResultSheet({
  visible,
  preflight,
  capture,
  onSend,
  onOpenBrowser,
  onReshoot,
}: CaptureResultSheetProps) {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';

  if (!preflight || !capture) {
    return null;
  }

  const success = preflight.ok;
  const colors = dark ? darkColors : lightColors;
  const reason = preflight.issues.map((issue) => issue.message).join('\n\n');

  return (
    <Modal animationType="slide" presentationStyle="fullScreen" visible={visible}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
          <Text style={[styles.title, { color: colors.title }]}>
            {success ? t('result.successTitle') : t('result.warnTitle')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.subtitle }]}>
            {success ? t('result.successSubtitle') : t('result.warnSubtitle')}
          </Text>

          {success ? (
            <View style={styles.metrics}>
              <MetricRow
                label={t('result.duration')}
                value={t('result.durationValue', { count: Math.max(0, Math.round(capture.durationSec)) })}
                colors={colors}
              />
              <MetricRow
                label={t('result.poses')}
                value={String(capture.poseCount)}
                colors={colors}
              />
              <MetricRow
                label={t('result.depth')}
                value={
                  capture.depthFrameCount > 0
                    ? t('result.lidarValue', { count: capture.depthFrameCount })
                    : t('result.noLidarValue')
                }
                colors={colors}
                ok={capture.depthFrameCount > 0}
              />
              <MetricRow
                label={t('result.floor')}
                value={capture.floorDetected ? t('result.floorFound') : t('result.floorMissing')}
                colors={colors}
                ok={capture.floorDetected}
              />
            </View>
          ) : reason ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: colors.errorBoxBackground, borderColor: colors.errorBoxBorder },
              ]}>
              <Text style={[styles.errorText, { color: colors.errorBoxText }]}>{reason}</Text>
            </View>
          ) : null}

          <View style={styles.spacer} />

          <View style={styles.actions}>
            {success ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('result.sendAccessibility')}
                  onPress={onSend}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
                  <Text style={styles.primaryButtonText}>{t('result.send')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('result.openBrowserAccessibility')}
                  onPress={onOpenBrowser}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    { borderColor: colors.secondaryBorder },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.secondaryButtonText, { color: colors.secondaryText }]}>
                    {t('result.openBrowser')}
                  </Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('result.reshootAccessibility')}
                onPress={onReshoot}
                style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}>
                <Text style={styles.dangerButtonText}>{t('result.reshoot')}</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function MetricRow({
  label,
  value,
  colors,
  ok = true,
}: {
  label: string;
  value: string;
  colors: SheetColors;
  ok?: boolean;
}) {
  return (
    <View
      style={[
        styles.metricRow,
        { backgroundColor: colors.rowBackground, borderColor: colors.rowBorder },
      ]}>
      <Text style={[styles.metricLabel, { color: colors.rowLabel }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: ok ? colors.ok : colors.subtitle }]}>{value}</Text>
    </View>
  );
}

interface SheetColors {
  background: string;
  title: string;
  subtitle: string;
  rowBackground: string;
  rowBorder: string;
  rowLabel: string;
  ok: string;
  secondaryBorder: string;
  secondaryText: string;
  errorBoxBackground: string;
  errorBoxBorder: string;
  errorBoxText: string;
}

const darkColors: SheetColors = {
  background: '#0B0D10',
  title: '#FFFFFF',
  subtitle: 'rgba(255,255,255,0.72)',
  rowBackground: 'rgba(255,255,255,0.05)',
  rowBorder: 'rgba(255,255,255,0.08)',
  rowLabel: '#FFFFFF',
  ok: '#A7F3D0',
  secondaryBorder: 'rgba(255,255,255,0.2)',
  secondaryText: '#FFFFFF',
  errorBoxBackground: 'rgba(239,83,80,0.12)',
  errorBoxBorder: 'rgba(239,83,80,0.35)',
  errorBoxText: '#FECACA',
};

const lightColors: SheetColors = {
  background: '#FFFFFF',
  title: '#111827',
  subtitle: '#60646C',
  rowBackground: '#F4F5F7',
  rowBorder: '#E5E7EB',
  rowLabel: '#111827',
  ok: '#047857',
  secondaryBorder: '#D1D5DB',
  secondaryText: '#111827',
  errorBoxBackground: '#FEF2F2',
  errorBoxBorder: '#FECACA',
  errorBoxText: '#991B1B',
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  metrics: {
    gap: 10,
    marginTop: Spacing.two,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 15,
    flex: 1,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  errorBox: {
    marginTop: Spacing.two,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 16,
    lineHeight: 22,
  },
  spacer: {
    flexGrow: 1,
    minHeight: Spacing.four,
  },
  actions: {
    gap: 10,
  },
  primaryButton: {
    backgroundColor: WizardColors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#042F2E',
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 17,
    fontWeight: '700',
  },
  dangerButton: {
    backgroundColor: WizardColors.error,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dangerButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
