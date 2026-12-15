import type { CatalogPower } from '@/lib/catalog-stock-api';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import type { LensItem, LensType } from '@/lib/types/lens';

const CUTOVER_FAMILY_CODES = new Set(['SV', 'KT', 'V2']);

export function isStorefrontCutoverFamily(familyCode: string | null | undefined): boolean {
  const code = familyCode?.trim().toUpperCase() ?? '';
  return CUTOVER_FAMILY_CODES.has(code);
}

export function storefrontFamilyToLensType(familyCode: string): LensType {
  switch (familyCode.trim().toUpperCase()) {
    case 'KT':
      return 'Kryptok';
    case 'V2':
      return 'Progressive';
    default:
      return 'Single Vision';
  }
}

export function catalogPowerToLensItem(
  power: CatalogPower,
  product: StorefrontShopProduct
): LensItem {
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
    createdAt: new Date().toISOString(),
    lensType: storefrontFamilyToLensType(product.familyCode),
    brand: product.name,
    item: power.name,
    coating: product.coatingName || product.coating,
  };
}

export function formatCatalogPowerLabel(power: CatalogPower): string {
  const parts = [`SPH ${power.sph.toFixed(2)}`, `CYL ${power.cyl.toFixed(2)}`];
  if (power.axis != null) parts.push(`Axis ${power.axis}`);
  if (power.addition != null) parts.push(`ADD ${power.addition}`);
  if (power.eye) parts.push(power.eye);
  return parts.join(' · ');
}
