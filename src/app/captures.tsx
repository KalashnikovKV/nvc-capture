import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { CaptureCard } from '@/components/capture-card';
import { CAPTURE_TAB_BAR_BODY } from '@/components/capture-tab-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCapturesScreen } from '@/hooks/use-captures-screen';
import { t } from '@/i18n';

export default function CapturesScreen() {
  const { captures, isRefreshing, loadCaptures, handleSend, handleOpenBrowser, handleDelete } =
    useCapturesScreen();
  const insets = useSafeAreaInsets();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <FlatList
          data={captures}
          keyExtractor={(item) => item.captureId}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={loadCaptures} />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + CAPTURE_TAB_BAR_BODY + Spacing.four },
            captures.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle} />
              <ThemedText style={styles.emptyTitle}>{t('captures.emptyTitle')}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.emptyHint}>
                {t('captures.emptyHint')}
              </ThemedText>
            </View>
          }
          renderItem={({ item }) => (
            <CaptureCard
              capture={item}
              onSend={handleSend}
              onOpenBrowser={handleOpenBrowser}
              onDelete={handleDelete}
            />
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
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: Spacing.two,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  emptyIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(0, 191, 165, 0.12)',
    marginBottom: Spacing.one,
  },
  emptyTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 300,
  },
});
