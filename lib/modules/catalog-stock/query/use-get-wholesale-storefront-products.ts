import { QUERY_REGISTRY } from '@/lib/constants/api-registry';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { fetchStorefrontProducts } from '@/lib/lenses-api';

export function useGetWholesaleStorefrontProducts(cardId: string) {
  return useApiQuery(
    QUERY_REGISTRY.getWholesaleStorefrontProducts,
    () => fetchStorefrontProducts(cardId),
    [cardId],
    { enabled: Boolean(cardId) }
  );
}
