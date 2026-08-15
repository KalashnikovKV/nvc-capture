import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, WizardColors } from '@/constants/theme';
import {
  deleteCapture,
  formatDuration,
  listCaptures,
  shareCaptureBundle,
  type SavedCapture,
} from '@/lib/captures';

function formatCaptureTitle(capture: SavedCapture): string {
  const match = capture.captureId.match(/^capture_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (!match) {
    return capture.captureId;
  }
  const [, year, month, day, hour, minute] = match;
  return `Карта · ${day}.${month}.${year}, ${hour}:${minute}`;
}

export default function CapturesScreen() {
  const [captures, setCaptures] = useState<SavedCapture[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadCaptures = useCallback(async () => {
    setIsRefreshing(true);
    try {
      setCaptures(await listCaptures());
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCaptures();
    }, [loadCaptures]),
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" style={styles.pageTitle}>
          Мои карты
        </ThemedText>
        <ThemedText style={styles.subtitle}>
          Здесь хранятся ваши съёмки. Отправьте bundle на Mac для построения 3D-карты.
        </ThemedText>

        <FlatList
          data={captures}
          keyExtractor={(item) => item.captureId}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={loadCaptures} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <ThemedView style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🗺️</Text>
              <ThemedText type="smallBold">Пока нет карт</ThemedText>
              <ThemedText style={styles.subtitle}>
                Перейдите на вкладку «Сканировать», снимите участок и вернитесь сюда.
              </ThemedText>
            </ThemedView>
          }
          renderItem={({ item }) => (
            <ThemedView style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleBlock}>
                  <ThemedText type="smallBold">{formatCaptureTitle(item)}</ThemedText>
                  <ThemedText style={styles.cardMeta}>
                    {formatDuration(item.durationSec)} · {item.poseCount} кадров
                  </ThemedText>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    item.preflightOk ? styles.statusOk : styles.statusWarn,
                  ]}>
                  <Text
                    style={[
                      styles.statusBadgeText,
                      item.preflightOk ? styles.statusOkText : styles.statusWarnText,
                    ]}>
                    {item.preflightOk ? 'Готова' : 'Переснять'}
                  </Text>
                </View>
              </View>

              <ThemedText style={styles.subtitle}>
                {item.depthFrameCount
                  ? `LiDAR · ${item.depthFrameCount} кадров глубины`
                  : 'Без LiDAR'}{' '}
                · {item.floorDetected ? 'пол найден' : 'пол не найден'}
              </ThemedText>

              <View style={styles.cardActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void shareCaptureBundle(item).catch((shareError) => {
                      Alert.alert(
                        'Не удалось поделиться',
                        shareError instanceof Error
                          ? shareError.message
                          : 'Попробуйте ещё раз.',
                      );
                    });
                  }}
                  style={({ pressed }) => [styles.shareButton, pressed && styles.buttonPressed]}>
                  <ThemedText type="smallBold" style={styles.shareButtonText}>
                    Поделиться
                  </ThemedText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Alert.alert(
                      'Удалить карту',
                      `Удалить «${formatCaptureTitle(item)}»? Это нельзя отменить.`,
                      [
                        { text: 'Отмена', style: 'cancel' },
                        {
                          text: 'Удалить',
                          style: 'destructive',
                          onPress: () => {
                            void deleteCapture(item.captureId)
                              .then(() => loadCaptures())
                              .catch((deleteError) => {
                                Alert.alert(
                                  'Ошибка',
                                  deleteError instanceof Error
                                    ? deleteError.message
                                    : 'Не удалось удалить.',
                                );
                              });
                          },
                        },
                      ],
                    );
                  }}
                  style={({ pressed }) => [styles.deleteButton, pressed && styles.buttonPressed]}>
                  <ThemedText type="smallBold" style={styles.deleteButtonText}>
                    Удалить
                  </ThemedText>
                </Pressable>
              </View>
            </ThemedView>
          )}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 40,
  },
  subtitle: {
    opacity: 0.75,
  },
  listContent: {
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  emptyState: {
    padding: Spacing.five,
    gap: Spacing.two,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 48,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  cardTitleBlock: {
    flex: 1,
    gap: 2,
  },
  cardMeta: {
    opacity: 0.65,
    fontSize: 13,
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
