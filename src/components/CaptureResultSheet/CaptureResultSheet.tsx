import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/data/hooks';
import { t } from '@/res';

import { Button, ButtonVariant } from '../Button';
import { DARK_SHEET_COLORS, LIGHT_SHEET_COLORS } from './CaptureResultSheet.constants';
import { styles } from './CaptureResultSheet.styles';
import type { CaptureResultSheetProps } from './CaptureResultSheet.types';
import { HowToScan } from './HowToScan';
import { MetricRow } from './MetricRow';

/** After a take: Build map for a good capture, or why to scan again and how. */
export function CaptureResultSheet({
  visible,
  preflight,
  capture,
  onBuild,
  onClose,
  onReshoot,
}: CaptureResultSheetProps) {
  const colors = useColorScheme() === 'dark' ? DARK_SHEET_COLORS : LIGHT_SHEET_COLORS;

  if (!preflight || !capture) {
    return null;
  }

  const isGood = preflight.ok;
  const dismiss = isGood ? onClose : onReshoot;

  return (
    // A page sheet closes with a swipe down as well as with Close.
    <Modal
      animationType="slide"
      presentationStyle="pageSheet"
      allowSwipeDismissal
      visible={visible}
      onRequestClose={dismiss}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.grabber} accessible={false}>
          <View style={[styles.grabberBar, { backgroundColor: colors.rowBorder }]} />
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.title }]}>
              {isGood ? t('result.successTitle') : t('result.warnTitle')}
            </Text>
            <Button
              label={t('common.close')}
              accessibilityLabel={
                isGood ? t('result.closeAccessibility') : t('result.reshootAccessibility')
              }
              variant={ButtonVariant.Text}
              color={colors.subtitle}
              hitSlop={8}
              onPress={dismiss}
            />
          </View>
          <Text style={[styles.subtitle, { color: colors.subtitle }]}>
            {isGood ? t('result.successSubtitle') : t('result.warnSubtitle')}
          </Text>

          {isGood ? (
            <View style={styles.metrics}>
              <MetricRow
                label={t('result.duration')}
                value={t('result.durationValue', {
                  count: Math.max(0, Math.round(capture.durationSec)),
                })}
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
          ) : (
            <>
              {preflight.issues.length > 0 ? (
                <View
                  style={[
                    styles.errorBox,
                    {
                      backgroundColor: colors.errorBoxBackground,
                      borderColor: colors.errorBoxBorder,
                    },
                  ]}>
                  {preflight.issues.map((issue) => (
                    <Text
                      key={issue.code}
                      style={[styles.errorText, { color: colors.errorBoxText }]}>
                      {issue.message}
                    </Text>
                  ))}
                </View>
              ) : null}
              <HowToScan colors={colors} />
            </>
          )}

          <View style={styles.spacer} />

          <View style={styles.actions}>
            {isGood ? (
              <>
                <Button
                  label={t('result.build')}
                  accessibilityLabel={t('result.buildAccessibility')}
                  onPress={onBuild}
                />
                <Button
                  label={t('result.close')}
                  accessibilityLabel={t('result.closeAccessibility')}
                  variant={ButtonVariant.Secondary}
                  color={colors.secondaryText}
                  onPress={onClose}
                />
              </>
            ) : (
              <Button
                label={t('result.reshoot')}
                accessibilityLabel={t('result.reshootAccessibility')}
                onPress={onReshoot}
              />
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
