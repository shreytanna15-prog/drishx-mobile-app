import type { CatalogPower } from '@/lib/catalog-stock-api';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import type { FilterOption, LensItem, LensType } from '@/lib/types/lens';

const FAMILY_TYPES: Record<string, LensType> = {
  SV: 'Single Vision',
  KT: 'Kryptok',
  V2: 'Progressive',
};

export function catalogFamilyForFilter(filter: FilterOption): 'sv' | 'kt' | 'v2' | undefined {
  if (filter === 'Single Vision') return 'sv';
  if (filter === 'Kryptok') return 'kt';
  if (filter === 'Progressive') return 'v2';
  return undefined;
}

/** A stockable catalog leaf in the existing staff/search card UI. */
export function catalogPowerToLensItem(power: CatalogPower): LensItem | null {
  const lensType = FAMILY_TYPES[power.familyCode];
  if (!lensType) return null;
  return {
    id: power.id,
    lensProductPowerId: power.id,
    costPrice: null,
    price: power.price,
    sph: power.sph,
    cyl: power.cyl,
    axis: power.axis,
    add: power.addition,
    eye: power.eye ?? undefined,
    quantity: power.available,
    createdAt: power.createdAt,
    lensType,
    brand: power.base,
    item: power.name,
    coating: power.coating,
  };
}

/** Product heading for direct/search links where no storefront card is known. */
export function catalogPowerToShopProduct(power: CatalogPower): StorefrontShopProduct {
  const name = [power.base, power.coating].filter(Boolean).join(' · ') || power.name;
  return {
    id: power.productId,
    productId: power.productId,
    name,
    summary: name,
    baseCode: '',
    coating: power.coating,
    coatingName: power.coating,
    variantCount: 1,
    familyCode: power.familyCode,
    familyName: power.family,
    source: 'matched',
  };
}
