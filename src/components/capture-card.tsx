import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, WizardColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { formatCaptureDateLabel, type SavedCapture } from '@/lib/captures';

interface CaptureCardProps {
  capture: SavedCapture;
  onSend: (capture: SavedCapture) => void;
  onOpenBrowser: () => void;
  onDelete: (capture: SavedCapture) => void;
}

export function CaptureCard({ capture, onSend, onOpenBrowser, onDelete }: CaptureCardProps) {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  const floor = capture.floorDetected ? t('captures.floorFound') : t('captures.floorNotFound');
  const dateLabel = formatCaptureDateLabel(capture.captureId, capture.savedAt);

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: dark ? '#2E3135' : '#E5E7EB' }]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" style={styles.title}>
          {t('captures.mapTitle')}
        </ThemedText>
        <View style={styles.statusBadge}>
          <Text style={styles.statusBadgeText}>{t('captures.ready')}</Text>
        </View>
      </View>

      <ThemedText themeColor="textSecondary" style={styles.meta}>
        {dateLabel}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.meta}>
        {t('captures.stats', {
          duration: Math.max(0, Math.round(capture.durationSec)),
          count: capture.poseCount,
        })}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.meta}>
        {capture.depthFrameCount
          ? t('captures.lidarLine', { floor })
          : t('captures.noLidarLine', { floor })}
      </ThemedText>

      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('captures.sendAccessibility')}
          onPress={() => onSend(capture)}
          style={({ pressed }) => [styles.sendButton, pressed && styles.buttonPressed]}>
          <Text style={styles.sendButtonText}>{t('captures.send')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('captures.deleteAccessibility')}
          onPress={() => {
            Alert.alert(t('captures.deleteTitle'), t('captures.deleteMessage', { title: t('captures.mapTitle') }), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => onDelete(capture),
              },
            ]);
          }}
          style={({ pressed }) => [
            styles.deleteButton,
            {
              backgroundColor: dark ? '#2E3135' : '#FFFFFF',
              borderColor: dark ? '#3A3D42' : '#E5E7EB',
            },
            pressed && styles.buttonPressed,
          ]}>
          <Text style={[styles.deleteButtonText, { color: dark ? '#FFFFFF' : '#111827' }]}>
            {t('captures.delete')}
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('captures.openBrowserAccessibility')}
        onPress={onOpenBrowser}
        style={({ pressed }) => [styles.browserButton, pressed && styles.buttonPressed]}>
        <Text style={styles.sendButtonText}>{t('captures.openBrowser')}</Text>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.two,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  sendButton: {
    backgroundColor: WizardColors.accent,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  sendButtonText: {
    color: '#042F2E',
    fontSize: 15,
    fontWeight: '700',
  },
  deleteButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  browserButton: {
    backgroundColor: WizardColors.accent,
    borderRadius: 8,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
