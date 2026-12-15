import type { CatalogPower } from '@/lib/catalog-stock-api';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import { catalogPowerToLensItem } from '@/lib/storefront-buy';

export function catalogWholesaleCellKey(power: Pick<CatalogPower, 'sph' | 'cyl'>): string {
  return `${power.sph.toFixed(2)}:${power.cyl.toFixed(2)}`;
}

/** Only explicitly selected, priced and available catalog leaves enter wholesale cart. */
export function buildCatalogWholesaleLines(
  powers: CatalogPower[],
  pairsByPowerId: Record<string, string>,
  product: StorefrontShopProduct
) {
  const lines: {
    item: ReturnType<typeof catalogPowerToLensItem>;
    quantity: number;
    cartLineKey: string;
    lineType: 'WHOLESALE';
  }[] = [];
  for (const power of powers) {
    const raw = pairsByPowerId[power.id]?.trim() ?? '';
    if (!raw) continue;
    const pairs = Number(raw);
    if (!Number.isFinite(pairs) || pairs < 0 || Math.round(pairs * 2) !== pairs * 2) {
      throw new Error(`Enter a valid half-pair quantity for SPH ${power.sph} / CYL ${power.cyl}.`);
    }
    const quantity = Math.round(pairs * 2);
    if (!quantity) continue;
    if (quantity > power.available) {
      throw new Error(`Only ${power.available / 2} pair(s) available for SPH ${power.sph} / CYL ${power.cyl}.`);
    }
    lines.push({
      item: catalogPowerToLensItem(power, product),
      quantity,
      cartLineKey: `wholesale:power:${power.id}`,
      lineType: 'WHOLESALE',
    });
  }
  if (!lines.length) throw new Error('Enter a quantity in at least one available power cell.');
  return lines;
}
