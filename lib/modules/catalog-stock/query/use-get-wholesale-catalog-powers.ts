import { fetchWholesaleCatalogPowers } from '@/lib/catalog-stock-api';
import { QUERY_REGISTRY } from '@/lib/constants/api-registry';
import { useApiQuery } from '@/lib/hooks/use-api-query';

export function useGetWholesaleCatalogPowers(productId: string) {
  return useApiQuery(
    QUERY_REGISTRY.getWholesaleCatalogPowers,
    () => fetchWholesaleCatalogPowers(productId),
    [productId],
    { enabled: Boolean(productId) }
  );
}
