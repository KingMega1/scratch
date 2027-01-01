import 'server-only';
import type { Powertrain, PublicCar } from '@/lib/vehicles/types';
import { bevView, brandSlug, vehicles } from './read-model';

export interface CarQuery { body?: string; brand?: string; min?: number; max?: number; pt?: Powertrain; sort?: 'popular' | 'price_asc' | 'price_desc' | 'newest'; page?: number }
export const PAGE_SIZE = 24;
export const PTS: Powertrain[] = ['petrol', 'diesel', 'hybrid', 'phev', 'reev', 'ev', 'ice'];
/* Legacy ?pt=ice links keep working: they match every combustion model. */
/* 'ev' = fully electric (BEV): only models with a verified BEV version (c.bev). A model typed ev, hybrid, plug-in or range-extender without one is not in it. */
const ptMatch = (c: PublicCar, pt: Powertrain) => pt === 'ev' ? !!c.bev : pt === 'ice' ? c.powertrains.some(p => p === 'ice' || p === 'petrol' || p === 'diesel') : c.powertrains.includes(pt);
const int = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 1e9 ? Math.round(n) : undefined; };

/* Parse untrusted query params into a closed set of values (server-side validation). */
export function parseCarQuery(sp: Record<string, string | string[] | undefined>): CarQuery {
  const one = (k: string) => { const v = sp[k]; return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined; };
  const pt = one('pt') as Powertrain; const sort = one('sort'); const brand = one('brand'); const body = one('body');
  return {
    body: body && ['suv', 'sedan', 'hatch', 'wagon', 'mpv', 'pickup'].includes(body) ? body : undefined,
    brand: brand && /^[a-z0-9-]{1,40}$/.test(brand) ? brand : undefined,
    min: int(one('min')), max: int(one('max')),
    pt: PTS.includes(pt) ? pt : undefined,
    // ?official=1 (the removed "Official prices only" chip) is ignored, so old links still open the full list.
    sort: sort === 'price_asc' || sort === 'price_desc' || sort === 'newest' ? sort : 'popular',
    page: Math.max(1, Math.min(100, int(one('page')) || 1)),
  };
}

/* Newest (CEO 5 Nov): verified Egypt-market launch date first (newest first), then the confirmed (P2-accepted) model year,
   then cars with neither. Ties fall back to the default order, so the sequence is stable across pages. Sorting runs on
   the filtered list before pagination. Price refresh / observation dates are never used. */
const launchKey = (c: PublicCar) => (c.launchDate ? c.launchDate.slice(0, 7) : null);
function newest(a: PublicCar, b: PublicCar): number {
  const ra = launchKey(a) ? 0 : a.priceFrom.modelYear != null ? 1 : 2, rb = launchKey(b) ? 0 : b.priceFrom.modelYear != null ? 1 : 2;
  if (ra !== rb) return ra - rb;
  if (ra === 0) return launchKey(b)!.localeCompare(launchKey(a)!);
  if (ra === 1) return b.priceFrom.modelYear! - a.priceFrom.modelYear!;
  return 0;
}

/* Price filters use the lowest figure the sources give (priceFrom.sortValue). Unknown prices are excluded from price filters. */
export function queryCars(q: CarQuery): { items: PublicCar[]; total: number; pages: number } {
  // Fully electric: price filters, sorting and display all use the verified BEV versions only (a mixed model's hybrid trim never sets its price).
  let list = (q.pt === 'ev' ? vehicles().all().filter(c => c.bev).map(bevView) : vehicles().all()).filter(c => {
    const p = c.priceFrom.sortValue;
    return (!q.body || c.body === q.body) && (!q.brand || brandSlug(c.brand.en) === q.brand) && (!q.pt || ptMatch(c, q.pt)) &&
      (q.min == null || (p != null && p >= q.min)) && (q.max == null || (p != null && p <= q.max));
  });
  const reg = (c: PublicCar) => c.registrations?.inWindow ?? -1;
  const p = (c: PublicCar) => c.priceFrom.sortValue ?? Number.MAX_SAFE_INTEGER;
  const popular = (a: PublicCar, b: PublicCar) => reg(b) - reg(a) || a.id.localeCompare(b.id);
  list = [...list].sort(q.sort === 'price_asc' ? (a, b) => p(a) - p(b) || a.id.localeCompare(b.id)
    : q.sort === 'price_desc' ? (a, b) => (b.priceFrom.sortValue ?? -1) - (a.priceFrom.sortValue ?? -1) || a.id.localeCompare(b.id)
    : q.sort === 'newest' ? (a, b) => newest(a, b) || popular(a, b)
    : popular);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(q.page || 1, pages);
  return { items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: list.length, pages };
}

/* Nearest-price models for side-by-side comparison. Presentation helper, not a recommendation. */
export function alternatives(car: PublicCar, n = 3): PublicCar[] {
  const base = car.priceFrom.sortValue;
  if (base == null) return [];
  return vehicles().all().filter(c => c.id !== car.id && c.priceFrom.sortValue != null)
    .sort((a, b) => Math.abs(a.priceFrom.sortValue! - base) - Math.abs(b.priceFrom.sortValue! - base) || a.id.localeCompare(b.id)).slice(0, n);
}
