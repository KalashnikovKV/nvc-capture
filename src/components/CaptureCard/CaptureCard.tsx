import { ActionSheetIOS, Alert, Platform, Pressable, Text, View } from 'react-native';

import { CaptureStatusKind, formatCaptureDateLabel } from '@/data';
import { useColorScheme, useTheme } from '@/data/hooks';
import { t } from '@/res';
import { confirmAction } from '@/utils';

import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { TONE_COLORS } from './CaptureCard.constants';
import { styles } from './CaptureCard.styles';
import { StatusTone, type CaptureCardProps } from './CaptureCard.types';
import { describeStatus, isOnService, isSending } from './CaptureCard.utils';
import { CardAction } from './CardAction';

/** A capture in My maps: its date, what it holds, its build status and the next step. */
export function CaptureCard({
  capture,
  status,
  onBuild,
  onCancelSending,
  onUseOnComputer,
  onScanAgain,
  onShare,
  onDelete,
}: CaptureCardProps) {
  const isDark = useColorScheme() === 'dark';
  const theme = useTheme();
  const title = formatCaptureDateLabel(capture.captureId, capture.savedAt);
  const meta = t('maps.meta', {
    duration: Math.max(0, Math.round(capture.durationSec)),
    depth: capture.depthFrameCount ? t('maps.lidar') : t('maps.noLidar'),
    floor: capture.floorDetected ? t('maps.floorFound') : t('maps.floorNotFound'),
  });
  const { label, tone, hint } = describeStatus(status);
  const [badgeBackground, badgeText] = TONE_COLORS[tone][isDark ? 'dark' : 'light'];
  const isBusy = isSending(status);

  const confirmDelete = () => {
    confirmAction({
      title: t('maps.deleteTitle'),
      message: isOnService(status) ? t('maps.deleteMessageBuilt') : t('maps.deleteMessage'),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () => onDelete(capture),
    });
  };

  const openMoreActions = () => {
    const shareLabel = t('maps.share');
    const deleteLabel = t('maps.delete');
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title,
          options: [shareLabel, deleteLabel, t('common.cancel')],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
        },
        (index) => {
          if (index === 0) {
            onShare(capture);
          } else if (index === 1) {
            confirmDelete();
          }
        },
      );
      return;
    }
    Alert.alert(title, undefined, [
      { text: shareLabel, onPress: () => onShare(capture) },
      { text: deleteLabel, style: 'destructive', onPress: confirmDelete },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: isDark ? '#3A3D42' : '#D1D5DB' }]}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <ThemedText type="smallBold" style={styles.title}>
            {title}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.meta}>
            {meta}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('maps.more', { title })}
          disabled={isBusy}
          hitSlop={6}
          onPress={openMoreActions}
          style={({ pressed }) => [
            styles.moreButton,
            isBusy && styles.disabled,
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.moreText, { color: theme.text }]}>⋯</Text>
        </Pressable>
      </View>

      <View style={styles.statusRow} accessible accessibilityLabel={hint ? `${label}. ${hint}` : label}>
        <View style={[styles.statusBadge, { backgroundColor: badgeBackground }]}>
          <Text style={[styles.statusBadgeText, { color: badgeText }]}>{label}</Text>
        </View>
        {hint ? (
          <ThemedText
            themeColor="textSecondary"
            style={[styles.hint, tone === StatusTone.Error && { color: badgeText }]}>
            {hint}
          </ThemedText>
        ) : null}
      </View>

      {status.kind === CaptureStatusKind.Sending ? (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${status.progress}%` }]} />
        </View>
      ) : null}

      <CardAction
        status={status}
        title={title}
        onBuild={() => onBuild(capture)}
        onCancelSending={() => onCancelSending(capture)}
        onUseOnComputer={onUseOnComputer}
        onScanAgain={onScanAgain}
      />
    </ThemedView>
  );
}
