/** Pure SPH/CYL snap helpers (mirrors admin-backend product-sku-group-snap). */

const EPS = 1e-6;

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < EPS;
}

export function normalizePowerStep(value: number, step = 0.25): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}

export function snapCylForSph(currentCyl: number, legalCyls: number[]): number {
  if (legalCyls.length === 0) return 0;
  if (legalCyls.some((c) => near(c, currentCyl))) {
    return normalizePowerStep(currentCyl);
  }
  let best = legalCyls[0]!;
  let bestAbs = Math.abs(best);
  for (const c of legalCyls) {
    const a = Math.abs(c);
    if (a > bestAbs + EPS) {
      best = c;
      bestAbs = a;
    }
  }
  return normalizePowerStep(best);
}
