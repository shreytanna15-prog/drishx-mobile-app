import { Redirect } from 'expo-router';

/** PHASE-C: customer catalog stock sidecar (NON_LIVE place) removed — use storefront buy. */
export default function CatalogStockShopScreen() {
  return <Redirect href="/(tabs)/shop" />;
}