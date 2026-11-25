export interface MapsHeaderProps {
  hasCaptures: boolean;
  syncedAt: string | null;
  syncError: string | null;
  now: number;
  isRefreshing: boolean;
  onRetry: () => void;
  onUseOnComputer: () => void;
}

export interface MapsEmptyStateProps {
  onScan: () => void;
}
