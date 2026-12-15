import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOfflineSync } from '@/lib/offline-sync';

/**
 * Top padding for screen content under the root OfflineStatusBanner.
 * Banner already consumes the status-bar inset when visible — don't double it.
 */
export function useTopContentInset(): number {
  const insets = useSafeAreaInsets();
  const { isOnline, pendingCount, isSyncing, lastSyncError } = useOfflineSync();
  const bannerVisible =
    !isOnline || pendingCount > 0 || isSyncing || Boolean(lastSyncError);
  return bannerVisible ? 0 : insets.top;
}
