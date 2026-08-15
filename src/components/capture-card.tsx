import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, WizardColors } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDuration, type SavedCapture } from '@/lib/captures';

interface CaptureCardProps {
  capture: SavedCapture;
  onShare: (capture: SavedCapture) => void;
  onDelete: (capture: SavedCapture) => void;
}

export function formatCaptureTitle(capture: SavedCapture): string {
  const match = capture.captureId.match(/^capture_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (!match) {
    return capture.captureId;
  }
  const [, year, month, day, hour, minute] = match;
  return t('captures.mapTitle', { date: `${day}.${month}.${year}, ${hour}:${minute}` });
}

export function CaptureCard({ capture, onShare, onDelete }: CaptureCardProps) {
  const title = formatCaptureTitle(capture);

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleBlock}>
          <ThemedText type="smallBold">{title}</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.cardMeta}>
            {formatDuration(capture.durationSec)} · {capture.poseCount} {t('common.frames')}
          </ThemedText>
        </View>
        <View
          style={[
            styles.statusBadge,
            capture.preflightOk ? styles.statusOk : styles.statusWarn,
          ]}>
          <Text
            style={[
              styles.statusBadgeText,
              capture.preflightOk ? styles.statusOkText : styles.statusWarnText,
            ]}>
            {capture.preflightOk ? t('captures.ready') : t('captures.reshoot')}
          </Text>
        </View>
      </View>

      <ThemedText themeColor="textSecondary" style={styles.cardMetaLine}>
        {capture.depthFrameCount
          ? t('captures.lidarFrames', { count: capture.depthFrameCount })
          : t('captures.noLidar')}{' '}
        · {capture.floorDetected ? t('captures.floorFound') : t('captures.floorNotFound')}
      </ThemedText>

      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('captures.shareAccessibility')}
          onPress={() => onShare(capture)}
          style={({ pressed }) => [styles.shareButton, pressed && styles.buttonPressed]}>
          <ThemedText type="smallBold" style={styles.shareButtonText}>
            {t('captures.share')}
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('captures.deleteAccessibility')}
          onPress={() => {
            Alert.alert(t('captures.deleteTitle'), t('captures.deleteMessage', { title }), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => onDelete(capture),
              },
            ]);
          }}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.buttonPressed]}>
          <ThemedText type="smallBold" style={styles.deleteButtonText}>
            {t('captures.delete')}
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    borderRadius: 16,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  cardTitleBlock: {
    flex: 1,
    gap: Spacing.one,
  },
  cardMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  cardMetaLine: {
    fontSize: 14,
    lineHeight: 20,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusOk: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
  },
  statusWarn: {
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusOkText: {
    color: WizardColors.success,
  },
  statusWarnText: {
    color: WizardColors.warning,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  shareButton: {
    backgroundColor: WizardColors.accent,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 10,
    flex: 1,
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#00332C',
  },
  deleteButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 83, 80, 0.12)',
  },
  deleteButtonText: {
    color: WizardColors.error,
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
