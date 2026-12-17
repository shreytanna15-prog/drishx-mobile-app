import { useApiQuery } from '@/lib/hooks/use-api-query';
import { fetchProductPowerPicker } from '../api';

export function useGetProductPowerPicker(productId: string, enabled = true) {
  return useApiQuery(
    'getProductPowerPicker',
    () => fetchProductPowerPicker(productId),
    [productId],
    { enabled: enabled && Boolean(productId) }
  );
}
