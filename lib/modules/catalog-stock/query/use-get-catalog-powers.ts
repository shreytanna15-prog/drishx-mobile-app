import { fetchCatalogPowers } from '@/lib/catalog-stock-api';
import { QUERY_REGISTRY } from '@/lib/constants/api-registry';
import { useApiQuery } from '@/lib/hooks/use-api-query';

export function useGetCatalogPowers(params: {
  q?: string;
  productId?: string;
  page?: number;
  limit?: number;
  /** Skip fetch until productId (or other gate) is ready — avoids unscoped catalog dumps. */
  enabled?: boolean;
}) {
  const { enabled = true, ...query } = params;
  return useApiQuery(
    QUERY_REGISTRY.getCatalogPowers,
    () => fetchCatalogPowers(query),
    [query.q, query.productId, query.page, query.limit, enabled],
    { enabled }
  );
}
