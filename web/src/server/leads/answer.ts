import 'server-only';
import { vehicles } from '@/server/vehicles/read-model';
import { siteSlugFor } from '@/server/recommendation/fmc';
import { carNameText } from '@/components/car';
import brochures from '@data/registry/brochure-serving.release.json';
import type { Locale } from '@/lib/i18n/config';

/* Instant answer shown right after a buyer request is saved: what the site already holds for that car
   (starting price with its official/market label, official brochure link, car page). Built only from the
   published read model, never generated text, so it can say nothing the car page does not already say. */
export type LeadAnswer = {
  label: string;
  href: string | null;
  price: { kind: 'official' | 'market' | 'range' | 'none'; value: number | null; min: number | null; max: number | null; modelYear: number | null };
  brochure: { url: string; issuer: string | null } | null;
};

const https = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//.test(u);

export function leadAnswer(carId: string, label: string, locale: Locale): LeadAnswer | null {
  const v = vehicles();
  // Car pages send the site slug; Find My Car sends a P1 id, mapped only through the same name-checked bridge its result links use.
  const slug = v.get(carId) ? carId : siteSlugFor(carId, locale);
  const car = slug ? v.get(slug) : null;
  if (!car) return null;
  const f = car.priceFrom;
  const price: LeadAnswer['price'] =
    f.state === 'checked' && f.value != null ? { kind: f.isOfficial === false ? 'market' : 'official', value: f.value, min: null, max: null, modelYear: f.modelYear }
    : f.state === 'near' && f.min != null ? { kind: 'range', value: null, min: f.min, max: f.max, modelYear: f.modelYear }
    : { kind: 'none', value: null, min: null, max: null, modelYear: null };
  const p2b = car.p2?.brochures.find(b => https(b.url));
  const p1Id = car.p1Id ?? carId;
  const legacy = (brochures.entries as { p1_id: string; url: string; issuer?: string }[]).find(b => b.p1_id === p1Id && https(b.url));
  const brochure = p2b ? { url: p2b.url, issuer: p2b.issuer || null } : legacy ? { url: legacy.url, issuer: legacy.issuer ?? null } : null;
  return { label: carNameText(car, locale) || label, href: `/${locale}/cars/${car.id}`, price, brochure };
}
