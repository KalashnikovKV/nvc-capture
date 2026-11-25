import { FlatList, RefreshControl } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { CaptureCard, ThemedView } from '@/components';
import { CaptureStatusKind } from '@/data';
import { useMapsScreen } from '@/data/hooks';
import { CAPTURE_TAB_BAR_BODY, Spacing } from '@/res';

import { MapsEmptyState } from './MapsEmptyState';
import { MapsHeader } from './MapsHeader';
import { styles } from './MapsScreen.styles';

/** The My maps tab: captures on this phone with the build status of each map. */
export function MapsScreen() {
  const maps = useMapsScreen();
  const insets = useSafeAreaInsets();
  const hasCaptures = maps.captures.length > 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <FlatList
          data={maps.captures}
          keyExtractor={(capture) => capture.captureId}
          refreshControl={
            <RefreshControl refreshing={maps.isRefreshing} onRefresh={() => void maps.refresh()} />
          }
          ListHeaderComponent={
            <MapsHeader
              hasCaptures={hasCaptures}
              syncedAt={maps.syncedAt}
              syncError={maps.syncError}
              now={maps.now}
              isRefreshing={maps.isRefreshing}
              onRetry={() => void maps.refresh()}
              onUseOnComputer={maps.openConnect}
            />
          }
          ListEmptyComponent={<MapsEmptyState onScan={maps.handleScan} />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + CAPTURE_TAB_BAR_BODY + Spacing.four },
            !hasCaptures && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <CaptureCard
              capture={item}
              status={maps.statuses[item.captureId] ?? { kind: CaptureStatusKind.NotSent }}
              onBuild={maps.handleBuild}
              onCancelSending={maps.handleCancelSending}
              onUseOnComputer={maps.openConnect}
              onScanAgain={maps.handleScan}
              isWorking={maps.workingCaptureIds.has(item.captureId)}
              onShare={maps.handleShare}
              onDelete={maps.handleDelete}
              onDeleteFromService={maps.handleDeleteFromService}
            />
          )}
        />
      </SafeAreaView>
    </ThemedView>
  );
}
