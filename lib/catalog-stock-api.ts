import { BACKEND_BASE_URL } from '@/lib/api-config';
import { apiFetch } from '@/lib/api-request';
import type { Paginated } from '@/lib/types/api-client';

export type CatalogPower = {
  id: string; productId: string; variantId: string; skuCode: string; name: string;
  family: string; familyCode: string; base: string; coating: string | null;
  createdAt: string; sph: number; cyl: number;
  axis: number | null; addition: number | null; eye: string | null;
  price: number; available: number;
};

export type CatalogDeliveryService = {
  id: string; courierCompany: string; serviceName: string; isActive?: boolean;
};

export async function fetchCatalogPowers(params: {
  q?: string;
  productId?: string;
  family?: 'sv' | 'kt' | 'v2';
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'stock_first' | 'sph_asc';
  page?: number;
  limit?: number;
} = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.productId?.trim()) query.set('productId', params.productId.trim());
  if (params.family) query.set('family', params.family);
  if (params.sort) query.set('sort', params.sort);
  query.set('page', String(params.page ?? 1));
  query.set('limit', String(params.limit ?? 20));
  let res: Response;
  try {
    res = await apiFetch(`${BACKEND_BASE_URL}/api/catalog/powers?${query}`);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : 'Network request failed';
    throw new Error(`Cannot reach catalog at ${BACKEND_BASE_URL} (${detail})`);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (res.status === 404) {
      throw new Error(
        body.error ||
          'Catalog search is unavailable on this backend. Point the app at a current DrishX API (or redeploy).'
      );
    }
    throw new Error(body.error || `Could not load catalog stock (${res.status}).`);
  }
  return res.json() as Promise<Paginated<CatalogPower>>;
}

/** Collect a product's LIVE cells for the wholesale matrix; never use legacy lens IDs. */
export async function fetchWholesaleCatalogPowers(productId: string): Promise<CatalogPower[]> {
  const items: CatalogPower[] = [];
  for (let page = 1; page <= 40; page += 1) {
    const result = await fetchCatalogPowers({ productId, page, limit: 50 });
    items.push(...result.items);
    if (!result.hasMore) return items;
  }
  throw new Error('This product has too many powers to show at once. Narrow the catalog range.');
}

export async function fetchCatalogDeliveryServices(): Promise<CatalogDeliveryService[]> {
  const res = await apiFetch(`${BACKEND_BASE_URL}/api/delivery-services`);
  if (!res.ok) throw new Error('Could not load delivery services.');
  return res.json() as Promise<CatalogDeliveryService[]>;
}

export type CatalogOrderInput = {
  lensProductPowerId: string;
  quantity: number;
  deliveryServiceId: string;
  userId?: string;
  notes?: string;
};

export async function placeCatalogOrder(input: CatalogOrderInput): Promise<{ order: { id: string }; needsProcurement: boolean }> {
  // A live stock decision cannot be queued offline: the server must recheck availability.
  const res = await apiFetch(`${BACKEND_BASE_URL}/api/orders/catalog`, {
    method: 'POST',
    authenticated: true,
    body: JSON.stringify({ ...input, stockMode: 'LIVE' as const }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error || 'Could not place catalog order.');
  }
  return res.json();
}
