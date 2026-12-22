/**
 * Mobile client for the new catalog/storefront APIs.
 * Single source of truth for shop + staff lens listing, facets, related
 * products and replacement power ranges. No legacy fallback.
 */
import { BACKEND_BASE_URL } from '@/lib/api-config';
import { apiFetch } from '@/lib/api-request';
import type { LensItem, SelectableRange } from '@/lib/types/lens';

export type PowerShapeFilter = 'sph' | 'cyl' | 'compound';
export type CatalogScope = 'public' | 'staff';

export type CatalogPowerDto = {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  family: string;
  familyCode: string;
  base: string;
  coating: string | null;
  sph: number;
  cyl: number;
  axis?: number | null;
  addition?: number | null;
  eye?: string | null;
  price: number;
  createdAt: string;
  /** Public rows */
  available?: number;
  /** Staff rows */
  quantity?: number;
  blockedQty?: number;
  costPrice?: number;
  isActive?: boolean;
  lensType?: string;
  item?: string | null;
  index?: number | null;
  crossPower?: number | null;
  legacyLensId?: string | null;
};

export type CatalogPowerPage = {
  items: LensItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
};

export type CatalogFacets = {
  coatings: string[];
  powerShapes: PowerShapeFilter[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function mapCatalogPowerToLensItem(row: CatalogPowerDto): LensItem {
  const family = row.familyCode;
  const lensType =
    family === 'KT' ? 'Kryptok' : family === 'V2' ? 'Progressive' : 'Single Vision';
  return {
    id: row.id,
    costPrice: row.costPrice ?? null,
    price: row.price,
    sph: row.sph,
    cyl: row.cyl,
    crossPower:
      row.crossPower ?? (family === 'SV' ? round2(row.sph + row.cyl) : null),
    axis: row.axis ?? null,
    add: row.addition ?? null,
    eye: row.eye ?? undefined,
    quantity: row.quantity ?? row.available ?? 0,
    createdAt: row.createdAt,
    lensType,
    brand: null,
    item: row.item ?? row.base,
    coating: row.coating,
    index: row.index ?? null,
    selectableRange: null,
    imageUrl: null,
    lensProductPowerId: row.id,
  };
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

function errorMessage(body: Record<string, unknown>, status: number, fallback: string): string {
  return typeof body.error === 'string' && body.error ? body.error : `${fallback} (${status})`;
}

/** Coating + power-shape chips. */
export async function fetchCatalogFacets(input: {
  type: string;
  scope?: CatalogScope;
}): Promise<CatalogFacets> {
  const scope = input.scope ?? 'public';
  const params = new URLSearchParams();
  if (input.type && input.type !== 'all') params.set('family', input.type);
  const path =
    scope === 'staff' ? '/api/staff/catalog/powers/facets' : '/api/catalog/facets';
  const res = await apiFetch(`${BACKEND_BASE_URL}${path}?${params.toString()}`, {
    authenticated: scope === 'staff',
  });
  const body = await readJson(res);
  if (!res.ok) throw new Error(errorMessage(body, res.status, 'Failed to load filters'));
  return {
    coatings: Array.isArray(body.coatings) ? (body.coatings as string[]) : [],
    powerShapes: Array.isArray(body.powerShapes)
      ? (body.powerShapes as PowerShapeFilter[])
      : [],
  };
}

/** Paginated power list (public shop or staff inventory/stock intake). */
export async function fetchCatalogPowersPage(input: {
  scope?: CatalogScope;
  page: number;
  limit: number;
  type: string;
  search?: string;
  coating?: string;
  powerShape?: PowerShapeFilter;
  sort?: string;
}): Promise<CatalogPowerPage> {
  const scope = input.scope ?? 'public';
  const params = new URLSearchParams({
    page: String(input.page),
    limit: String(input.limit),
  });
  const search = input.search?.trim();
  if (search) params.set(scope === 'staff' ? 'search' : 'q', search);
  if (input.type && input.type !== 'all') {
    params.set(scope === 'staff' ? 'type' : 'family', input.type);
  }
  if (input.coating?.trim()) params.set('coating', input.coating.trim());
  if (input.powerShape) params.set('powerShape', input.powerShape);
  if (scope === 'public' && input.sort) params.set('sort', input.sort);

  const path = scope === 'staff' ? '/api/staff/catalog/powers' : '/api/catalog/powers';
  const res = await apiFetch(`${BACKEND_BASE_URL}${path}?${params.toString()}`, {
    authenticated: scope === 'staff',
  });
  const body = await readJson(res);
  if (!res.ok) throw new Error(errorMessage(body, res.status, 'Failed to load products'));

  const rows = Array.isArray(body.items) ? (body.items as CatalogPowerDto[]) : [];
  return {
    items: rows.map(mapCatalogPowerToLensItem),
    total: Number(body.total) || 0,
    page: Number(body.page) || input.page,
    limit: Number(body.limit) || input.limit,
    hasMore: Boolean(body.hasMore),
  };
}

/** Related powers of the same product (detail carousel). Legacy id accepted. */
export async function fetchRelatedCatalogLenses(
  lensId: string,
  lensType?: string
): Promise<LensItem[]> {
  const params = new URLSearchParams({ lensId });
  if (lensType) params.set('lensType', lensType);
  const res = await apiFetch(
    `${BACKEND_BASE_URL}/api/catalog/powers/related?${params.toString()}`
  );
  const body = await readJson(res);
  if (!res.ok) throw new Error(errorMessage(body, res.status, 'Failed to load related products'));
  const rows = Array.isArray(body.items) ? (body.items as CatalogPowerDto[]) : [];
  return rows.map(mapCatalogPowerToLensItem);
}

function toAxisRange(options: number[]) {
  return {
    min: options[0] ?? 0,
    max: options[options.length - 1] ?? 0,
    options,
  };
}

/**
 * Replacement-power options for an order line, from the catalog power range.
 * Returns null when the lens is not mapped to the catalog.
 */
export async function fetchReplacementRange(input: {
  lensId: string;
  lensType?: string;
  orderId?: string;
}): Promise<SelectableRange | null> {
  const params = new URLSearchParams({ lensId: input.lensId });
  if (input.lensType) params.set('lensType', input.lensType);
  if (input.orderId) params.set('orderId', input.orderId);
  const res = await apiFetch(
    `${BACKEND_BASE_URL}/api/staff/catalog/powers/selectable-range?${params.toString()}`,
    { authenticated: true }
  );
  if (res.status === 404) return null;
  const body = await readJson(res);
  if (!res.ok) throw new Error(errorMessage(body, res.status, 'Failed to load power range'));

  const sph = Array.isArray(body.sph) ? (body.sph as number[]) : [];
  if (sph.length === 0) return null;
  const cyl = Array.isArray(body.cyl) ? (body.cyl as number[]) : [];
  return {
    sph: toAxisRange(sph),
    cyl: cyl.length ? toAxisRange(cyl) : null,
  };
}
