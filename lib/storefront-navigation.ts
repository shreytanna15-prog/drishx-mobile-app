import type { StorefrontShopProduct } from '@/lib/lenses-api';
import type { WholesaleCategoryId } from '@/lib/wholesale-navigation';

export function storefrontProductBuyParams(
  product: StorefrontShopProduct,
  category: WholesaleCategoryId,
  cardId: string
) {
  return {
    productId: product.productId,
    cardId,
    category,
  } as const;
}