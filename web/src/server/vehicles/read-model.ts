import 'server-only';
import snapshot from '@data/registry/universe.snapshot.json';
import crosswalk from '@data/registry/display-crosswalk.TEMP.json';
import serving from '@data/registry/catalogue-serving.release.json';
import media from '@data/registry/media-verified.json';
import displayMedia from '@data/registry/media-display-overlay.release.json';
import verifiedPt from '@data/registry/verified-powertrains.json';
import { classifyTrim, type PtIndex, type Pt } from '@/lib/vehicles/verified-powertrain';
import arabicNames from '@data/registry/arabic-names.p2.json';
import type { GaPriceScope, PublicOffer, P2Content, P2Fact, AssetFlag, BrandSummary, OfficialPrice, PriceChange, PriceState, Powertrain, PublicCar, PublicImage, PublicTrim, RegistryMeta, SpecValue } from '@/lib/vehicles/types';
import { isCeoConfirmedSlug, isResearchOnlySlug } from '@/lib/vehicles/egypt-presence';
import ceoOverrides from '../../../p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_price_overrides.json';
import ceoFacts from '../../../p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_fact_decisions.json';

/* Serving read model.
   Canonical: KingMega1/scratch vehicle-data/views/p1_suv_2m.json (carindex.p1.buyer_view/v2) at the commit pinned in
   data/registry/sync-manifest.json. GitHub accepted vehicle truth wins over any projection.
   S1 adapter: deterministic JSON projection (scripts/sync-vehicle-data.mjs). S2: Postgres read model, same interface.
   Read-only: nothing in the website writes vehicle truth. No value is averaged or imputed here. */

export interface VehicleReadModel {
  meta(): RegistryMeta;
  all(): PublicCar[];
  get(id: string): PublicCar | null;
  brands(): BrandSummary[];
  priceHistory(): { snapshots: string[]; latest: string; changes: Record<string, number> };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

const brandId = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SOURCE_NAME: Record<string, string> = { contactcars: 'ContactCars', egycar: 'EgyCar', hatla2ee: 'Hatla2ee' };
/* Customer-facing source names. P2 issuer/credit strings can carry internal provenance notes (who supplied a list, how it
   was transcribed); the named issuer is kept exactly, the internal annotation is not shown. Nothing is renamed or inferred. */
export function customerSource(s: string): string {
  // The exact official MANEAST / SOUEAST issuer string (P2 keeps it verbatim); shown without the internal provenance note.
  if (s.trim() === 'MANEAST / SOUEAST CEO-supplied list') return 'MANEAST / SOUEAST price list';
  return s
    .replace(/^CEO explicit price adjustment to\s+/i, '')
    .replace(/\s*;\s*CEO-supplied official list/gi, '')
    .replace(/\s*\((?:CEO-supplied[^)]*)\)/gi, '')
    .replace(/\s+as listed$/i, '')
    .replace(/\s*\/\s*official issuer$/i, '')
    .trim();
}
const srcName = (s: string) => SOURCE_NAME[s?.toLowerCase?.()] ?? customerSource(String(s ?? ''));
const PT: Record<string, Powertrain> = { ICE: 'ice', Hybrid: 'hybrid', HEV: 'hybrid', PHEV: 'phev', REEV: 'reev', BEV: 'ev' };

function official(o: Raw): OfficialPrice {
  const obs: Raw[] = o?.observations ?? [];
  const sources = obs.filter(x => x.value_status === 'OK' || x.value != null).map(x => ({
    name: x.source, url: x.url ?? null, observedAt: (x.observed_at || '').slice(0, 10), effectiveDate: x.source_effective_date ?? null,
  }));
  const base = { values: [] as number[], agreedBySources: (o?.sources ?? []).length, sources };
  switch (o?.status) {
    case 'AGREED':
    case 'SINGLE_SOURCE':
      return o.value != null ? { ...base, state: 'checked', value: o.value, min: null, max: null } : { ...base, state: 'unknown', value: null, min: null, max: null };
    case 'NEAR_AGREEMENT':
      return { ...base, state: 'near', value: null, min: o.value_min ?? null, max: o.value_max ?? null };
    case 'CONFLICT': {
      const values = [...new Set<number>((o.conflicting_values ?? []).filter((v: unknown) => typeof v === 'number'))].sort((a, b) => a - b);
      return { ...base, state: 'conflict', value: null, min: values[0] ?? null, max: values.at(-1) ?? null, values };
    }
    default:
      return { ...base, state: 'unknown', value: null, min: null, max: null };
  }
}

function trim(t: Raw, modelYear: number | null): PublicTrim {
  const m = (t.market_observations ?? []).find((x: Raw) => typeof x.value === 'number');
  return {
    key: t.trim_key, label: (t.labels?.[0] ?? t.trim_key) as string, modelYear,
    official: official(t.official),
    market: m ? { value: m.value, source: m.source, observedAt: (m.observed_at || '').slice(0, 10) } : null,
  };
}
const trimSort = (a: PublicTrim, b: PublicTrim) =>
  (a.official.value ?? a.official.min ?? Infinity) - (b.official.value ?? b.official.min ?? Infinity) || a.label.localeCompare(b.label);

function priceFrom(p: Raw): PublicCar['priceFrom'] {
  const f = p?.price_from;
  if (!f) return { state: 'unknown', value: null, min: null, max: null, sortValue: null, modelYear: null };
  if (f.status === 'RESOLVED') return { state: 'checked', value: f.value, min: null, max: null, sortValue: f.value, modelYear: f.model_year ?? null };
  if (f.status === 'RESOLVED_RANGE') return { state: 'near', value: null, min: f.value_min, max: f.value_max, sortValue: f.value_min, modelYear: f.model_year ?? null };
  if (f.status === 'CONFLICT') return { state: 'conflict', value: null, min: f.candidate_min ?? null, max: null, sortValue: f.candidate_min ?? null, modelYear: f.model_year ?? null };
  return { state: 'unknown', value: null, min: null, max: null, sortValue: null, modelYear: null };
}

function changes(m: Raw): PriceChange[] {
  const out: PriceChange[] = [];
  for (const c of m.price?.source_stated_changes?.changes ?? []) {
    if (typeof c.old_official !== 'number' || typeof c.new_official !== 'number') continue;
    out.push({ modelYear: c.model_year ?? null, trim: c.trim_label ?? c.trim_key, from: c.old_official, to: c.new_official, effectiveDate: c.effective_date, source: c.source, url: c.url ?? null, kind: 'stated' });
  }
  for (const co of m.price?.cohorts ?? []) for (const t of co.trims ?? []) for (const h of t.history ?? []) {
    if (h.change !== 'CHANGED' || h.price_type !== 'official') continue; // market moves are reported separately, never as official
    out.push({ modelYear: co.model_year ?? null, trim: t.labels?.[0] ?? t.trim_key, from: h.prev.value, to: h.latest.value, effectiveDate: (h.latest.observed_at || '').slice(0, 10), source: srcName(h.source), url: null, kind: 'observed' });
  }
  return out.sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || a.trim.localeCompare(b.trim));
}

const SPEC_KEYS = ['horsepower', 'torque', 'engine_capacity', 'transmission', 'drive_type', 'seats', 'trunk_capacity', 'fuel_consumption', 'length', 'wheelbase', 'battery_capacity', 'electric_range', 'warranty'];
function specs(m: Raw): Record<string, SpecValue> {
  const out: Record<string, SpecValue> = {};
  const attrs = m.specs?.attributes ?? {};
  for (const k of SPEC_KEYS) {
    const a = attrs[k];
    if (!a || a.status === 'MISSING' || !a.values?.length) continue;
    out[k] = { multiple: a.status === 'MULTIPLE_VALUES', values: a.values.map((v: Raw) => ({ value: String(v.value), sources: v.sources ?? [] })) };
  }
  return out;
}

/* P2 hero: existing local assets retain their shape. New global illustrative assets fail closed
   unless P2 supplies exact attribution, bilingual alt/changes, and accepted status. */
const nonEmpty = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
function imageUrl(x: unknown): string | null {
  if (!nonEmpty(x)) return null;
  try { const u = new URL(x); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
// Exactly accepted private OEM brochure image receipts. An opaque source is not a public link.
const PRIVATE_OEM_HEROES: Readonly<Record<string, { modelId: string; sourceHash: string; ref: string; src: string }>> = {
  '2fd1b54106993d6c9b4eb29275179887fcdb492f9f0807fe0f576ab42ccf4920': { modelId: 'm_000066', sourceHash: '9ed9dd93fcc126945c9fa1b705569758e00da2ff812dc7fe85778902882862d4', ref: 'urn:carindexed:evidence:ci-p2-20270101-w10-image-066', src: '/media/p2/models/byd-m9/hero.webp' },
  '9a771fec5fce97db4d91196eb2cea6d4628815641f87c227efc7222703bfc322': { modelId: 'm_000115', sourceHash: '7aab100ac900bb7e3c672f717c1ef2041425e5e640b0e5d9f76e4cdabc7754cf', ref: 'urn:carindexed:evidence:ci-p2-20270101-w10-image-115', src: '/media/p2/models/exeed-lx/hero.webp' },
  '4c57291011a30d4db09c61daa1723d71e2567ba7edb36c9e2eb7d0b42af5f2bb': { modelId: 'm_000423', sourceHash: 'b6b4d49eb4a43a4632975d324941d6341e32e4da442afddbddc5c450cfc0ff5c', ref: 'urn:carindexed:evidence:ci-p2-20270101-w10-image-423', src: '/media/p2/models/jaecoo-j7/hero.webp' },
  '74c4bae082e67ddace808c21b921a73c5976b82c1f62f70be5bd874166810aac': { modelId: 'm_000041', sourceHash: 'bc444cf842c5588d6b5124c8c61da1f7c028ca473c1e97e7fc7c90cc6388817c', ref: 'urn:carindexed:evidence:ci-p2-20270101-w9-image-041', src: '/media/p2/models/avatr-07/hero.webp' },
  '2b7ce0d05c33282dbb40bca09475dae77260dba70cafeeb9a6a4ca024feabdcb': { modelId: 'm_000280', sourceHash: '17810117e983eaafff858a52101d12286623ddb881fe55de3b15821c850953c5', ref: 'urn:carindexed:evidence:ci-p2-20270101-w9-image-280', src: '/media/p2/models/xpeng-g7/hero.webp' },
  '2c9db2bc5631aad7f43b741c462a9635e2b3880c08cd758c26559303e4146707': { modelId: 'm_000401', sourceHash: '56d896cc62851654fb3bc139265b050de9fd1f76d136d6965e21f6e195f515ef', ref: 'urn:carindexed:evidence:ci-p2-20270101-w9-image-401', src: '/media/p2/models/xpeng-gx/hero.webp' },
};
function privateHeroReceipt(h: Raw) {
  const r = PRIVATE_OEM_HEROES[h?.meta?.served_file_sha256];
  return r && h.src === r.src && h.sha256 === r.sourceHash && h.source_url === r.ref && h.source_page === r.ref && h.image_url === r.ref ? r : null;
}
export function p2Hero(e: Raw): PublicImage | null {
  const h = e?.accepted?.hero_image ?? e?.hero_image;
  if (!h || typeof h.src !== 'string' || !/^\/media\/[\w./-]+\.(webp|png|jpe?g|avif)$/i.test(h.src) || h.src.includes('..')) return null;
  if (h.status != null && h.status !== 'ACCEPT') return null;
  if (h.flags != null && (!Array.isArray(h.flags) || h.flags.length)) return null;
  const out: PublicImage = { src: h.src, credit: (h.credit ?? h.issuer) ? customerSource(String(h.credit ?? h.issuer)) : null,
    sourcePage: imageUrl(h.source_url ?? h.source_page), flags: [] };
  const en = nonEmpty(h.meta?.alt_en) ? h.meta.alt_en : undefined, ar = nonEmpty(h.meta?.alt_ar) ? h.meta.alt_ar : undefined;
  if (en || ar) out.alt = { en, ar };
  if (h.fit === 'contain' || h.src === '/media/p2/models/chery-tiggo-7-pro/01.webp') out.fit = 'contain';
  if (h.scope != null && h.scope !== 'global_illustrative' && h.scope !== 'model_local') return null;
  if (h.scope === 'global_illustrative') {
    const a = h.attribution, sourceUrl = imageUrl(a?.source_url), licenseUrl = imageUrl(a?.license_url);
    if (h.status !== 'ACCEPT' || !en || !ar || !a || !sourceUrl || !licenseUrl ||
      sourceUrl !== out.sourcePage || !nonEmpty(h.rights_basis) ||
      !/^[a-f0-9]{64}$/i.test(h.sha256 ?? '') || !/^[a-f0-9]{64}$/i.test(h.meta?.served_file_sha256 ?? '') ||
      !nonEmpty(a.title) || !nonEmpty(a.author) || !nonEmpty(a.license) ||
      !nonEmpty(a.changes?.en) || !nonEmpty(a.changes?.ar)) return null;
    out.scope = 'global_illustrative'; out.fit = 'contain';
    out.attribution = { title: a.title, author: a.author, sourceUrl, license: a.license, licenseUrl, changes: { en: a.changes.en, ar: a.changes.ar } };
    // Duster source explicitly requests a creator link in addition to the original file and licence.
    if (a.author_url != null) { const authorUrl = imageUrl(a.author_url); if (!authorUrl) return null; out.attribution.authorUrl = authorUrl; }
    if (h.meta?.variant_note != null) {
      if (!nonEmpty(h.meta.variant_note.en) || !nonEmpty(h.meta.variant_note.ar)) return null;
      out.variantNote = { en: h.meta.variant_note.en, ar: h.meta.variant_note.ar };
    }
  } else if (h.scope === 'model_local') {
    // Exact website-only, local OEM model photo. Not a global illustration, not proof of trim or year.
    if (h.status !== 'ACCEPT' || h.rights_basis !== 'CEO_APPROVED_OEM_OFFICIAL' || !out.credit || (!out.sourcePage && !privateHeroReceipt(h)) || !en || !ar ||
      !/^[a-f0-9]{64}$/i.test(h.sha256 ?? '') || !/^[a-f0-9]{64}$/i.test(h.meta?.served_file_sha256 ?? '') ||
      h.meta?.model_year != null || h.meta?.trim != null) return null;
    if (h.meta?.variant_note != null) {
      if (!nonEmpty(h.meta.variant_note.en) || !nonEmpty(h.meta.variant_note.ar)) return null;
      out.variantNote = { en: h.meta.variant_note.en, ar: h.meta.variant_note.ar };
    }
    out.scope = 'model_local'; out.fit = 'contain';
  }
  return out;
}

/* P2 accepted price (RC2 accepted.price). Tier A = official Egypt OEM/importer source; Tier B = the same official EGP list
   price reported by >=2 independent sites (P2 rule PB-1). Shown as the official figure with every named source and its
   date; nothing is averaged, inferred or carried over from another model. */
const PRICE_GAPS = new Set(['NO_VERIFIED_PRICE', 'NO_ACCEPTED_PRICE', 'NO_OFFICIAL_PRICE', 'SINGLE_SOURCE_MODEL', 'FROM_PRICE_IN_CONFLICT', 'PRICE_RULE_NOT_MET', 'UNRESOLVED_TRIMS_IN_PRICED_COHORT']);
function issuerNames(issuer: string, brand: string): string[] {
  return issuer.split('+').map(x => x.trim()).filter(Boolean).map(x => (/_eg_web$/i.test(x) ? `${brand} Egypt` : srcName(x)));
}
/* Official vs market label, the rule the accepted P1 R5 release gate enforces (tools/gates/release_gates.js): a P2 price is
   official only when it is Tier A (official Egypt OEM/importer list) and the brand is not on the CEO never-official list. */
// Model display names decided by the CEO in the vendored P1 release (e.g. lexus/lx600 -> "LX"), so car pages and Find My Car
// name the model the same way. The identity, slug and P2 data are unchanged.
const DISPLAY_NAME = new Map(Object.entries((ceoFacts as { display_name?: Record<string, { model: string }> }).display_name ?? {}).map(([id, v]) => [id, v.model]));
const NEVER_OFFICIAL = new Set(Object.keys((ceoOverrides as { never_official_brands?: Record<string, string> }).never_official_brands ?? {}));
const isOfficialTier = (tier: unknown, brand: string) => tier === 'A' && !NEVER_OFFICIAL.has(brandId(brand));
function p2Official(price: number, issuer: string, evidence: string, asOf: string, eff: string | null, basis: string, brand: string, tier: unknown): OfficialPrice {
  // Private document links (e.g. a distributor list on Google Drive) are evidence for P2, not a page customers can open: name the issuer, no link.
  const urls = (evidence || '').split('|').map(u => u.trim()).filter(u => /^https?:\/\//.test(u) && !/drive\.google\.com/.test(u));
  const names = issuerNames(issuer, brand);
  const raw = issuer.split('+').map(x => x.trim().toLowerCase().replace(/_eg_web$/, '').replace(/[^a-z0-9]/g, ''));
  const sources = names.map((name, i) => ({ name, url: urls.find(u => raw[i] && u.toLowerCase().replace(/[^a-z0-9]/g, '').includes(raw[i])) ?? urls[0] ?? null,
    observedAt: asOf, effectiveDate: basis === 'SOURCE_STATED' ? eff : null }));
  return { state: 'checked', value: price, min: null, max: null, values: [], agreedBySources: names.length, sources, isOfficial: isOfficialTier(tier, brand) };
}
// These are the exact independently approved GA list rows, not an alias or a generic date-basis rule.
const GA_LIST_ROWS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  m_000059: { 'X1 sDrive18i - xLine': 2490000, 'X1 sDrive18i - M Sport': 2690000 },
  m_000060: { 'X2 sDrive18i - M Sport': 2790000 },
  m_000212: { 'C - Classic': 1990000, 'C - Favoured': 2290000, 'C - JCW': 2390000, 'JCW ALL4': 3990000 },
};
const GA_IDENTITIES: Readonly<Record<string, string>> = { m_000059: 'bmw/x1', m_000060: 'bmw/x2', m_000212: 'mini/countryman' };
const GA_SCOPE: GaPriceScope = { edition: 'GA Edition', priceScope: 'GA_EDITION_CBU_METALLIC_RETAIL', assembly: 'CBU', paint: 'Metallic', printedListDate: '2027-01-01', modelYear: null, effectiveDate: null, gradePowertrain: null };
export function exactGaScope(e: Raw): GaPriceScope | null {
  const p = e?.accepted?.price, id = e?.p2_model_id, rows = GA_LIST_ROWS[id];
  const pin = (v: Raw) => v?.edition === 'GA Edition' && v.price_scope === GA_SCOPE.priceScope &&
    v.tier === 'A' && v.model_year === null && v.effective_date === null &&
    v.date_basis === 'SOURCE_PRINTED_DATE' && v.as_of === GA_SCOPE.printedListDate &&
    v.printed_date === GA_SCOPE.printedListDate && v.issuer === 'BMW EGYPT' &&
    v.evidence_url === 'urn:carindexed:evidence:ci-p2-20270101-ga-edition-price-list' &&
    v.source_sha256 === '61dcf0e782e2a30806d482cfb940be713ca3d1389baee4ea960b9ac6e60f82bb' &&
    v.confirmation_status === 'P2_INDEPENDENT_ACCEPT_EXACT_PRICE_OBSERVATION';
  if (!rows || (e.p1_id ?? e.identity) !== GA_IDENTITIES[id] || !pin(p) ||
    p.price_from !== Math.min(...Object.values(rows)) || !Array.isArray(p.trims) ||
    p.trims.length !== Object.keys(rows).length || new Set(p.trims.map((v: Raw) => v.label)).size !== p.trims.length ||
    p.trims.some((v: Raw) => !pin(v) || rows[v.label] !== v.price_egp || v.powertrain != null ||
      v.source_printed_attributes?.assembly !== 'CBU' || v.source_printed_attributes?.paint !== 'Metallic')) return null;
  return { ...GA_SCOPE };
}
export function p2Price(e: Raw): { priceFrom: PublicCar['priceFrom']; trims: PublicTrim[]; otherCohorts: PublicCar['otherCohorts']; modelPrice: PublicCar['modelPrice']; asOf: string } | null {
  const p = e?.accepted?.price;
  const ga = exactGaScope(e);
  // A malformed GA-labelled cohort is unknown, never an excuse to fall back to an old current price.
  if ((GA_LIST_ROWS[e.p2_model_id] || p?.price_scope === GA_SCOPE.priceScope) && !ga) return { priceFrom: { state: 'unknown', value: null, min: null, max: null, sortValue: null, modelYear: null }, trims: [], otherCohorts: [], modelPrice: null, asOf: '' };
  if (!p || typeof p.price_from !== 'number' || p.price_from <= 0) return null;
  const publishedReference = (t: Raw) => (e.identity === 'mitsubishi/outlander-sport' || e.p1_id === 'mitsubishi/outlander-sport') &&
    (e.canonical_id ?? e.p2_model_id) === 'm_000394' && t.model_year === 2027 && t.tier === 'B' &&
    t.date_basis === 'OBSERVED' && t.as_of === '2026-12-31' && t.effective_date == null;
  const optraReport = (t: Raw) => e.p1_id === 'chevrolet/optra' && e.p2_model_id === 'm_000093' &&
    t.model_year === 2027 && t.tier === 'B' && t.date_basis === 'SOURCE_REPORT_DATE' &&
    t.as_of === '2026-12-30' && t.source_report_date === '2026-11-09' && t.effective_date == null &&
    ((t.price_id === '4a772c514529' && t.label === 'LS' && t.price_egp === 804900) ||
     (t.price_id === '7410a7f2e85f' && t.label === 'LT' && t.price_egp === 829900));
  const toTrim = (t: Raw): PublicTrim => ({ key: `${t.model_year ?? ''}-${t.label}`, label: String(t.label), modelYear: t.model_year ?? null,
    official: { ...p2Official(t.price_egp, t.issuer, t.evidence_url, t.as_of, t.effective_date ?? null, t.date_basis, e.brand, t.tier ?? p.tier), ...(publishedReference(t) || optraReport(t) ? { publishedReference: true } : {}), ...(optraReport(t) ? { sourceReportDate: t.source_report_date } : {}), ...(ga ? { gaScope: ga } : {}) }, market: null });
  const all: PublicTrim[] = (p.trims ?? []).filter((t: Raw) => typeof t.price_egp === 'number').map(toTrim);
  const years = [...new Set(all.map(t => t.modelYear))].sort((a, b) => (b ?? 0) - (a ?? 0));
  const latest = p.model_year ?? years[0] ?? null;
  // The starting figure carries the label of the version(s) at that price in the latest cohort (else the model-level tier).
  const atFrom = all.filter(t => t.modelYear === latest && t.official.value === p.price_from);
  const fromOfficial = atFrom.length ? atFrom.some(t => t.official.isOfficial) : isOfficialTier(p.tier, e.brand);
  return {
    priceFrom: { state: 'checked', value: p.price_from, min: null, max: null, sortValue: p.price_from, modelYear: p.model_year ?? null,
      isOfficial: fromOfficial, ...(atFrom.some(t => t.official.publishedReference) ? { publishedReference: true } : {}), ...(atFrom[0]?.official.sourceReportDate ? { sourceReportDate: atFrom[0].official.sourceReportDate } : {}), ...(ga ? { gaScope: ga } : {}) },
    trims: all.filter(t => t.modelYear === latest).sort(trimSort),
    otherCohorts: years.filter(y => y !== latest).map(y => ({ modelYear: y, trims: all.filter(t => t.modelYear === y).sort(trimSort) })),
    modelPrice: all.length ? null : p2Official(p.price_from, p.issuer, p.evidence_url, p.as_of, p.effective_date ?? null, p.date_basis, e.brand, p.tier),
    asOf: p.as_of,
  };
}

/* Customer spec keys shown from P2 accepted.specs (labels live in the dictionary). Anything else stays server-side. */
export const P2_SPEC_KEYS = ['power_hp', 'system_power_hp', 'system_power_kw', 'motor_power_hp', 'motor_power_kw', 'torque_nm', 'system_torque_nm', 'motor_torque_nm',
  'engine', 'engine_cc', 'engine_l', 'cylinders', 'transmission', 'drive', 'accel_0_100_s', 'top_speed_kmh', 'fuel_consumption_l100',
  'battery_kwh', 'ev_range_km', 'total_range_km', 'energy_consumption_kwh100', 'max_ac_kw', 'max_dc_kw',
  'length_mm', 'width_mm', 'height_mm', 'wheelbase_mm', 'ground_clearance_mm', 'kerb_weight_kg', 'seats', 'boot_l', 'boot_max_l', 'fuel_tank_l', 'wheels_in', 'airbags', 'cab', 'payload_kg', 'bed_volume_l', 'braked_towing_kg', 'battery_chemistry', 'dc_charge_time_30_80'] as const;
const firstUrl = (s: string, publicOnly = false) => (s || '').split('|').map(x => x.trim()).find(x => /^https?:\/\//.test(x) && (!publicOnly || !/^https?:\/\/(?:drive|docs)\.google\.com(?:\/|$)/i.test(x))) ?? null;
/* Applicability as the customer should read it: whole-model statements carry no qualifier; trim lists keep the trims. */
function scopeOf(a: string): string | null {
  const x = (a || '').trim();
  if (!x || /^model page$/i.test(x) || /^market trim pages:\s*model$/i.test(x)) return null;
  const m = x.match(/^market trim pages:\s*(.+)$/i);
  return (m ? m[1] : x).trim();
}
// Plain unit tokens are implied by the spec key (shown localised); only qualifiers such as "km WLTP combined" are kept.
const PLAIN_UNIT = new Set(['', 'mm', 'hp', 'l', 'nm', 'count', 'kg', 'cc', 'kw', 's', 'km/h', 'in', 'kwh', 'km']);
const normValue = (v: unknown) => { const t = String(v).trim(); return /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t; }; // "4,770" == "4770"
const W9_SOURCE = /^urn:carindexed:evidence:ci-p2-20270101-w9-\w+:p\d+:r\d+$/;
const W9_IDS = new Set(['m_000041','m_000064','m_000280','m_000401','m_000424','m_000425']);
const W10_SOURCE_PREFIX = "urn:carindexed:evidence:ci-p2-20270101-w10-";
// W10 exact independent display allowance: 10 pre-existing whitelist observations only.
const W10_SCOPED_ROWS = [
  {"model":"m_000066","key":"accel_0_100_s","applicability":"Source grade: DM-i Luxury; model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r18","unit":"s","value":"8.5"},
  {"model":"m_000066","key":"accel_0_100_s","applicability":"Source grade: DM-i Ultra; model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r15","unit":"s","value":"8.1"},
  {"model":"m_000066","key":"dc_charge_time_30_80","applicability":"Source grade: DM-i Ultra and Luxury (both columns); model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r10","unit":"min","value":"20"},
  {"model":"m_000066","key":"max_ac_kw","applicability":"Source grade: DM-i Ultra and Luxury (both columns); model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r9","unit":"kW","value":"7"},
  {"model":"m_000066","key":"max_dc_kw","applicability":"Source grade: DM-i Luxury; model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r17","unit":"kW","value":"73"},
  {"model":"m_000066","key":"max_dc_kw","applicability":"Source grade: DM-i Ultra; model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r14","unit":"kW","value":"41"},
  {"model":"m_000066","key":"top_speed_kmh","applicability":"Source grade: DM-i Ultra and Luxury (both columns); model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r12","unit":"km/h","value":"190"},
  {"model":"m_000066","key":"total_range_km","applicability":"Source grade: DM-i Ultra and Luxury (both columns); model year unstated; no price-grade join","issuer":"BYD Egypt","source":"urn:carindexed:evidence:ci-p2-20270101-w10-066:p5:r11","unit":"km, WLTP combined; literal plus retained","value":"1,000+"},
  {"model":"m_000226","key":"boot_l","applicability":"Source grade: Frontera 1.2T; 7-seat configuration; model year unstated; no price-grade join","issuer":"Al Mansour Automotive (Opel Egypt)","source":"urn:carindexed:evidence:ci-p2-20270101-w10-226:p10:r1","unit":"L with all 7 seats upright","value":"40"},
  {"model":"m_000226","key":"wheels_in","applicability":"Source grade: Frontera 1.2T 7-seater source equipment; model year unstated; no price-grade join","issuer":"Al Mansour Automotive (Opel Egypt)","source":"urn:carindexed:evidence:ci-p2-20270101-w10-226:p4:r2","unit":"in","value":"17"},
] as const;
const W10_IDS = new Set(['m_000066','m_000115','m_000226','m_000422','m_000423']);
const isW10Source = (modelId: string, x: Raw) => String(x?.source ?? '').startsWith(W10_SOURCE_PREFIX) || (W10_IDS.has(modelId) && typeof x?.applicability === 'string' && x.applicability.startsWith('Source grade: '));
export function exactW10ScopedSpec(modelId: string, key: string, x: Raw): boolean {
  return W10_SCOPED_ROWS.some(r => r.model === modelId && r.key === key && r.source === x.source &&
    r.value === x.value && r.unit === x.unit && r.applicability === x.applicability && r.issuer === x.issuer);
}

const fact = (x: Raw, brand: string, publicOnly = false, w9 = false, w10Exact = false): P2Fact => {
  const scoped = w10Exact || (w9 && W9_SOURCE.test(String(x.source ?? '')) && typeof x.applicability === 'string' &&
    (x.applicability.startsWith('Source grade: ') || x.applicability.startsWith('XPENG Egypt distributor warranty brochure;')));
  return { value: normValue(x.value), unit: /U11|conflict/i.test(x.unit ?? '') || PLAIN_UNIT.has(String(x.unit ?? '').trim().toLowerCase()) ? '' : String(x.unit ?? '').trim(),
    scope: scoped ? null : scopeOf(x.applicability), issuer: issuerNames(String(x.issuer ?? ''), brand).join(' + '),
    sourceUrl: scoped ? null : firstUrl(x.source, publicOnly), ...(scoped ? { sourceGradeScope: x.applicability } : {}) };
};
/* Dated offers (accepted.offers). Only entries that state is_list_price === false, an EGP amount and a valid_from date are served.
   They are display-only and never feed priceFrom, trims, sorting or price filters. */
export function p2Offers(e: Raw): PublicOffer[] {
  return ((e?.accepted?.offers ?? []) as Raw[]).filter(o => o && o.is_list_price === false && Number.isFinite(o.amount_egp) && o.amount_egp > 0 && /^\d{4}-\d{2}-\d{2}$/.test(o.valid_from ?? ''))
    .map(o => ({ id: String(o.offer_id), isListPrice: false as const, trim: o.trim ? String(o.trim) : null, modelYear: Number.isFinite(o.model_year) ? o.model_year : null, amount: o.amount_egp,
      validFrom: o.valid_from, validTo: /^\d{4}-\d{2}-\d{2}$/.test(o.valid_to ?? '') ? o.valid_to : null, limitedTime: o.limited_time === true,
      issuer: String(o.issuer ?? '') }));
}
/* A source grade that P2 states in a spec's applicability but that is NOT one of the priced/served versions of the model (exact allowlist).
   Its applicability must not read as binding any served version: the grade name moves out of "Applies to" into a separate "source grade, not a
   listed version" note. The value and the observation itself are kept; no drive fact or price is changed. Anything not listed here is untouched. */
export const UNLISTED_SOURCE_GRADES: Readonly<Record<string, readonly string[]>> = { 'nissan/qashqai': ['Qashqai Tekna Plus 4WD'] };
export function withUnlisted(f: P2Fact, names: readonly string[]): P2Fact {
  if (f.scope === null) return f;
  const toks = f.scope.split(/,\s*/), hit = toks.filter(t => names.includes(t));
  if (!hit.length) return f;
  const rest = toks.filter(t => !names.includes(t));
  return { ...f, scope: rest.length ? rest.join(', ') : null, unlisted: hit };
}
export function p2Content(e: Raw): P2Content | null {
  const a = e?.accepted ?? {};
  const modelId = e.canonical_id ?? e.p2_model_id;
  const w9 = W9_IDS.has(modelId);
  // Same value + unit from several sources is one fact (scopes and sources combined); different values stay separate.
  const merge = (fs: P2Fact[]): P2Fact[] => {
    const m = new Map<string, P2Fact>();
    for (const f of fs) {
      const k = `${f.value}|${f.unit}|${f.sourceGradeScope ?? ''}`, o = m.get(k);
      if (!o) { m.set(k, { ...f }); continue; }
      o.scope = o.scope === null || f.scope === null ? null : [...new Set([...o.scope.split(/,\s*/), ...f.scope.split(/,\s*/)])].join(', ');
      o.issuer = [...new Set([...o.issuer.split(' · '), f.issuer])].join(' · ');
    }
    return [...m.values()];
  };
  const specInput: Raw = { ...(a.specs ?? {}) };
  for (const [alias, key] of Object.entries({ electric_range_km: 'ev_range_km', dc_charge_kw: 'max_dc_kw', ac_charge_kw: 'max_ac_kw' })) {
    if (!specInput[key] && specInput[alias]) specInput[key] = specInput[alias];
  }
  const unlisted = UNLISTED_SOURCE_GRADES[String(e.p1_id ?? e.identity ?? '')];
  const PICKUP_KEYS = new Set<string>(['cab', 'payload_kg', 'bed_volume_l', 'braked_towing_kg', 'battery_chemistry', 'dc_charge_time_30_80']);
  const specKeys = (e.canonical_id ?? e.p2_model_id) === 'm_000429' && e.identity === 'soueast/s-06-dm' ? [...P2_SPEC_KEYS, 'range_cycle'] : P2_SPEC_KEYS;
  // Existing pickup-only keys remain unchanged. Allow only M9's exact reviewed scoped 20-minute
  // DC (30–80%) observation, not prior generic non-pickup facts or other W10 native-only keys.
  const eligibleRows = (k: string): Raw[] => {
    const rows = Array.isArray(specInput[k]) ? specInput[k] as Raw[] : [];
    return rows.filter(x => {
      const exact = exactW10ScopedSpec(modelId, k, x);
      if (isW10Source(modelId, x)) return exact;
      return e.body === 'pickup' || !PICKUP_KEYS.has(k);
    });
  };
  const specs = specKeys.flatMap(k => {
    const rows = eligibleRows(k);
    return rows.length ? [{ key: k as string, facts: merge(rows.map(x => fact(x, e.brand, e.body === 'pickup', w9, exactW10ScopedSpec(modelId, k, x)))).map(f => unlisted ? withUnlisted(f, unlisted) : f) }] : [];
  });
  const warranty: P2Content['warranty'] = [];
  for (const w of (a.warranty ?? []) as Raw[]) {
    // "6 years / 150000 km; battery 7 years / 150000 km" -> vehicle + battery entries, same source and scope
    for (const part of String(w.value).split(';').map(p => p.trim()).filter(Boolean)) {
      const battery = /^battery\b/i.test(part);
      warranty.push({ kind: battery ? 'battery' : 'vehicle', fact: { ...fact(w, e.brand, false, w9), value: part.replace(/^battery\s*/i, '') } });
    }
  }
  for (const w of (a.specs?.warranty_battery ?? []) as Raw[]) warranty.push({ kind: 'battery', fact: fact(w, e.brand, false, w9) });
  const gallery = ((a.gallery ?? []) as Raw[]).flatMap(g => {
    const img = p2Hero({ hero_image: { ...g, source_url: g.source_url ?? g.page } });
    return img ? [{ ...img, width: Number(g.width) || null, height: Number(g.height) || null, page: g.page ?? null }] : [];
  });
  // Drive links point at the CarIndex working archive (not public); only official public URLs reach customers.
  const brochures = ((a.brochures ?? []) as Raw[]).filter(b => /^https:\/\//.test(b.url ?? '') && !/drive\.google\.com/.test(b.url))
    .map(b => ({ title: String(b.title ?? ''), url: b.url, issuer: String(b.issuer ?? ''),
      scope: b.scope && !/^\s*(download|view|open)?\s*(the\s*)?brochure\s*$/i.test(b.scope) ? b.scope : null })); // link text is not a scope
  return specs.length || warranty.length || gallery.length || brochures.length ? { specs, warranty, gallery, brochures } : null;
}

/* P2 accepted brand logos (RC2 accepted.logo), same-origin files only. Keyed by the website brand id.
   White-on-transparent marks (made for dark backgrounds) may not be recoloured (Brand V2): they are shown unaltered on an
   ink tile instead (tests/unit/brand.test.mjs keeps this list exact against the files). */
export const LIGHT_ONLY_LOGOS = new Set(['/media/p2/brands/byd.png', '/media/p2/brands/nissan.png']);
export function p2Logos(entries: Raw[]): Record<string, { src: string; credit: string | null; onInk: boolean }> {
  const out: Record<string, { src: string; credit: string | null; onInk: boolean }> = {};
  for (const e of entries) {
    const l = e?.accepted?.logo, id = brandId(e.brand);
    if (out[id] || !l || typeof l.src !== 'string' || !/^\/media\/[\w./-]+\.(png|svg|webp)$/i.test(l.src) || l.src.includes('..')) continue;
    out[id] = { src: l.src, credit: l.credit ?? null, onInk: LIGHT_ONLY_LOGOS.has(l.src) };
  }
  return out;
}

function shape(m: Raw): PublicCar {
  const cohorts: Raw[] = m.price?.cohorts ?? [];
  const latestYear = m.price?.latest_priced_cohort ?? null;
  const latest = cohorts.find(c => c.model_year === latestYear) ?? null;
  const reg = m.registration;
  const cw = (crosswalk.map as Record<string, Raw>)[m.slug];
  // Images come only from the verified media registry (exact model, named source, usage basis). The TEMP display
  // crosswalk photos (TEMP_UNVERIFIED, not Egypt-market-checked) are no longer served.
  const vm = (media.entries as Raw[]).find(x => x.site_slug === m.slug);
  const image: PublicImage | null = vm ? { src: vm.src, credit: vm.credit ?? null, sourcePage: vm.source_url ?? null, flags: [] as AssetFlag[] } : null;
  const lastObserved = (m.freshness?.price_snapshots ?? []).filter((s: Raw) => s.model_observed).map((s: Raw) => s.observed_at).sort().at(-1) ?? null;
  return {
    id: m.slug,
    brand: { en: m.brand, ar: cw?.ar?.brand ?? null },
    model: { en: m.model, ar: cw?.ar?.model ?? null },
    inSlice: !!m.in_slice,
    priceFrom: priceFrom(m.price),
    trims: latest ? latest.trims.map((t: Raw) => trim(t, latest.model_year)).sort(trimSort) : [],
    otherCohorts: cohorts.filter(c => c !== latest).map(c => ({ modelYear: c.model_year ?? null, trims: (c.trims ?? []).map((t: Raw) => trim(t, c.model_year)).sort(trimSort) }))
      .filter(c => c.trims.length).sort((a, b) => (b.modelYear ?? 0) - (a.modelYear ?? 0)),
    changes: changes(m),
    specs: specs(m),
    powertrains: [...new Set(Object.keys(reg?.powertrain_mix_in_window ?? {}).map(k => PT[k]).filter(Boolean))],
    registrations: reg ? {
      inWindow: reg.registrations_in_window ?? null, rank: reg.rank_in_slice ?? null, ranked: reg.slice_models_ranked ?? null,
      share: reg.share_of_slice_registrations ?? null,
      yoy: reg.momentum?.yoy_suppressed_reason ? null : reg.momentum?.yoy_change ?? null, yoyCaveat: reg.momentum?.caveat ?? null,
      firstSeen: reg.first_seen_month ?? null,
      window: reg.window ? [reg.window.start, reg.window.end] : null, monthsMissing: reg.window?.months_missing ?? [],
      monthly: Object.entries(reg.monthly ?? {}).map(([month, count]) => ({ month, count: count as number })).sort((a, b) => a.month.localeCompare(b.month)),
    } : null,
    gaps: (m.gaps ?? []).map((g: Raw) => g.type ?? g.code ?? String(g)),
    conflicts: (m.conflicts ?? []).length,
    lastObserved,
    p2: null,
    image,
  };
}

/* P2 market additions (serving release market_additions): P2-accepted identities beyond the pinned U11 283 — new models
   (P2_ADDITION) and identity splits (P2_SPLIT). Browsable with their accepted fields only; they carry no P1 id until a P1
   release includes them, and never take S6 view data (p2_model_id is not joined). */
const knownAr = new Map<string, string | null>(serving.entries.map(e => [e.brand, e.ar.brand]));
// P2-accepted Arabic model names (registry/arabic_names.csv, vendored with its sha256): fill blanks only, never overwrite an approved name.
const P2_AR_MODEL: Record<string, string> = (arabicNames as { names?: Record<string, string> }).names ?? {};
const additions: Raw[] = (((serving as Raw).market_additions ?? []) as Raw[]).map(x => ({
  p1_id: null, p2_model_id: null, canonical_id: x.p2_model_id, id_status: x.universe, site_slug: x.site_slug, brand: x.brand, model: x.model,
  ar: { brand: knownAr.get(x.brand) ?? null, model: P2_AR_MODEL[x.identity] ?? null }, on_sale: true, body: x.body ?? null, powertrains: x.powertrains ?? [],
  registration: null, p2_evidence: false, evidence_state: x.universe, price_status: 'UNKNOWN', conflicts: [],
  missing_evidence: x.missing_evidence ?? [], accepted: x.accepted ?? {}, identity: x.identity, parent: x.parent ?? null,
}));
export const servingRows: Raw[] = [...(serving.entries as Raw[]), ...additions];
/* Same rule as the accepted P1 R5 builder: a version stored as petrol whose own P2 label says HEV/PHEV/Hybrid is typed
   from the label (e.g. Haval V7, Lexus LX700h, Kia Carnival HEV). Keeps the car page powertrain in line with Find My Car.
   Petrol is dropped only when every listed version is hybrid-labelled. P2 data is not changed. */
const HYBRID_LABEL = /\b(PHEV|HEV|hybrid)\b/i;
function typeFromVersionLabels(car: PublicCar, e: Raw): void {
  const labels = ((e?.accepted?.price?.trims ?? []) as Raw[]).map(t => String(t?.label ?? ''));
  const typed = labels.map(l => (/\bPHEV\b/i.test(l) ? 'phev' : HYBRID_LABEL.test(l) ? 'hybrid' : null));
  const hits = typed.filter((t): t is 'phev' | 'hybrid' => t !== null);
  if (!hits.length) return;
  const keep = hits.length === labels.length ? car.powertrains.filter(p => p !== 'petrol' && p !== 'ice') : car.powertrains;
  car.powertrains = [...new Set<Powertrain>([...keep, ...hits])];
}

/* Accepted scoped powertrain (P2 accepted.powertrains + powertrains_correction). Display rule: where the accepted entry carries BOTH
   an accepted.powertrains list AND a powertrains_correction record, the website shows the accepted scoped value, not the entry-level
   (rc1) mix or the S6 registration mix. A split child (e.g. toyota/corolla-hybrid) keeps its own entry and its own fuel.
   Applied ONLY to the exact allowlisted P2 models below; other models that carry the same pair are findings, not applied
   (CEO/P2 to confirm before they are added). Canonical vehicle data and trims are never touched. */
export const ACCEPTED_PT_ALLOWLIST: ReadonlySet<string> = new Set(['m_000261','m_000019']); // exact accepted petrol parent scopes: Corolla and S06
export function scopedPowertrains(e: Raw, allow: ReadonlySet<string> | null = ACCEPTED_PT_ALLOWLIST): Powertrain[] | null {
  const a = e?.accepted, accepted: unknown = a?.powertrains, corr = a?.powertrains_correction;
  if (!Array.isArray(accepted) || !accepted.length || !corr || typeof corr !== 'object' || !Array.isArray(corr.to)) return null;
  if (allow && !(typeof e.p2_model_id === 'string' && allow.has(e.p2_model_id))) return null;
  const pt: Record<string, Powertrain> = {petrol:'petrol', diesel:'diesel', hybrid:'hybrid', phev:'phev', reev:'reev', ev:'ev'};
  const out = [...new Set((accepted as string[]).map(p => pt[p]).filter(Boolean))];
  return out.length === accepted.length ? out : null; // any unknown value: leave the existing display untouched
}

/* Fully electric (BEV): one rule for the catalogue and Find My Car (lib/vehicles/verified-powertrain.ts). */
const PT_INDEX = (verifiedPt as unknown as { models: PtIndex }).models;
const trimYear = (t: PublicTrim) => t.modelYear;
function applyVerifiedPowertrain(car: PublicCar, key: string | null | undefined): void {
  const im = key ? PT_INDEX[key] : undefined;
  /* An 'ev' label is shown only for a verified BEV (car.bev). A model typed ev at identity level without verified BEV evidence
     (NEEDS_EVIDENCE / CONFLICT / no record) must not display 'Fully electric' on cards, detail or catalogue; the label is dropped, never replaced by a guess. */
  const hadEv = car.powertrains.includes('ev'); // typed ev at identity level BEFORE the unverified label is dropped
  const dropUnverifiedEv = () => { if (!car.bev) car.powertrains = car.powertrains.filter(p => p !== 'ev'); };
  if (!im) { car.bev = null; dropUnverifiedEv(); return; }
  const labels = [...car.trims, ...car.otherCohorts.flatMap(c => c.trims)].map(t => t.label);
  const bevTrims = car.trims.filter(t => classifyTrim(im, { year: trimYear(t), label: t.label }, labels).bev);
  const listed = car.trims.length + car.otherCohorts.reduce((n, c) => n + c.trims.length, 0);
  // no listed version: the model-level single-powertrain rule decides (same rule Find My Car applies to versions without their own typing)
  const modelLevel = listed === 0 && classifyTrim(im, { label: '' }).bev;
  car.bev = bevTrims.length || modelLevel ? { trims: bevTrims, total: car.trims.length, modelLevel } : null;
  // An exact exclusion (official evidence that the model is not a battery car) is shown as the powertrain the evidence names, never as electric.
  dropUnverifiedEv();
  if (im.excluded) { car.powertrains = [...new Set<Powertrain>([...car.powertrains.filter(p => p !== 'ev'), ...(im.excluded.as ? [im.excluded.as as Powertrain] : [])])]; return; }
  // A model typed 'ev' whose accepted versions are all another known powertrain (e.g. REEV) is shown as that powertrain, never as fully electric.
  const known = [...new Set(im.trims.map(t => t.pt).filter((p): p is Pt => !!p && p !== 'ev'))] as Powertrain[];
  if (!car.bev && hadEv && !car.powertrains.length && known.length && !im.trims.some(t => t.pt === 'ev')) { // only fills a label that would otherwise be blank
    car.powertrains = [...new Set<Powertrain>([...car.powertrains.filter(p => p !== 'ev'), ...known])];
  }
}
/* Copy of a car for the Fully electric (EV) category list: verified BEV versions only, price from those versions only. */
export function bevView(car: PublicCar): PublicCar {
  if (!car.bev) return car;
  const t = car.bev.trims;
  if (!t.length) return { ...car, powertrains: ['ev'], bevOnly: null };
  const vals = t.map(x => x.official.value ?? x.official.min).filter((v): v is number => typeof v === 'number');
  const lo = vals.length ? Math.min(...vals) : null;
  const at = lo == null ? undefined : t.find(x => (x.official.value ?? x.official.min) === lo);
  const priceFrom = lo == null ? { ...car.priceFrom, state: 'unknown' as PriceState, value: null, min: null, max: null, sortValue: null, isOfficial: undefined }
    : { state: 'checked' as PriceState, value: lo, min: null, max: null, sortValue: lo, modelYear: at?.modelYear ?? car.priceFrom.modelYear, isOfficial: at?.official.isOfficial };
  return { ...car, trims: t, otherCohorts: [], priceFrom, powertrains: ['ev'], bevOnly: { shown: t.length, total: car.trims.length } };
}

const verifiedLaunchDate = (e: Raw): string | null => {
  const d = e?.accepted?.egypt_launch_date;
  return typeof d === 'string' && /^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(d) ? d : null;
};

/* P5 display-only media overlay. Pinned P1/P2 serving release bytes are immutable.
   Each row binds the existing site slug and exact identity; it cannot change facts or replace a verified hero. */
const displayBySlug = new Map<string, Raw>((displayMedia.entries as Raw[]).map(e => [e.site_slug, e]));
export function displayImageRow(e: Raw): Raw | null {
  const row = displayBySlug.get(e.site_slug);
  if (!row || row.identity !== (e.p1_id ?? e.identity) || e.accepted?.hero_image || e.hero_image) return null;
  // Market additions intentionally keep p2_model_id null to avoid joining S6 data.
  // For an overlay with an explicit canonical model ID, bind that retained identity instead;
  // legacy null-ID overlays keep their previously accepted exact site_slug/identity guard.
  const overlayModelId = e.p2_model_id ?? (row.p2_model_id != null && e.p1_id === null ? e.canonical_id ?? null : null);
  if (row.p2_model_id !== overlayModelId) return null;
  const privateReceipt = privateHeroReceipt(row.hero);
  if (privateReceipt && privateReceipt.modelId !== overlayModelId) return null;

  if (!p2Hero({ hero_image: row.hero })) return null;
  if (row.hero.scope !== 'global_illustrative' && row.hero.scope !== 'model_local' && row.hero.scope != null) return null;
  // W1 exact Shark 6 only: additive gallery, never overwrite existing media or reuse on another identity.
  if (row.gallery != null) {
    if (row.site_slug !== 'byd-shark-6-dmo' || row.identity !== 'byd/shark-6-dmo' ||
        overlayModelId !== 'm_000432' || row.hero.scope !== 'global_illustrative' || row.remove_gallery_src != null ||
        !Array.isArray(row.gallery) || row.gallery.length !== 3 ||
        (e.accepted?.gallery ?? []).length !== 0 ||
        new Set([row.hero.src, ...row.gallery.map((g: Raw) => g.src)]).size !== 4 ||
        row.gallery.some((g: Raw) => g.scope !== 'global_illustrative' || !p2Hero({ hero_image: g }))) return null;
  }
  if (row.remove_gallery_src != null && (row.hero.scope != null ||
      row.remove_gallery_src !== row.hero.src || !(e.accepted?.gallery ?? []).some((g: Raw) =>
        g.src === row.hero.src && g.sha256 === row.hero.sha256 && g.meta?.served_file_sha256 === row.hero.meta?.served_file_sha256))) return null;
  return row;
}
// Exact gallery-only receipt: retain Sentra's current local hero and five pinned gallery images.
export function displayGalleryAppend(e: Raw): Raw[] {
  const row = (displayMedia.gallery_only_entries as Raw[] | undefined)?.find(x => x.site_slug === e.site_slug);
  if (!row || e.site_slug !== 'nissan-sentra' || e.p1_id !== 'nissan/sentra' || e.p2_model_id !== 'm_000221' ||
      row.identity !== e.p1_id || row.p2_model_id !== e.p2_model_id) return [];
  const h = e.accepted?.hero_image, existing = e.accepted?.gallery ?? [];
  if (!h || h.src !== row.existing_hero.src || h.meta?.served_file_sha256 !== row.existing_hero.served_sha256 ||
      existing.length !== 5 || row.existing_gallery.length !== existing.length ||
      existing.some((g: Raw, i: number) => g.src !== row.existing_gallery[i]?.src || g.meta?.served_file_sha256 !== row.existing_gallery[i]?.served_sha256) ||
      !Array.isArray(row.append) || row.append.length !== 1) return [];
  const g = row.append[0];
  if (g.src !== '/media/p2/models/nissan-sentra/rear-global.webp' || g.scope !== 'global_illustrative' ||
      g.meta?.served_file_sha256 !== '60e1e1f15eed15033a5b43a7d4cafdfc6604d5b4b7773f8ca658fe168fc1ef83' ||
      g.sha256 !== 'b25903c60660142edec925dc3ad04ed04c04cfdb220b7bc92440991e9477045e' || !p2Hero({ hero_image: g })) return [];
  return row.append;
}
export function applyImageGap(gaps: string[], hero: PublicImage): string[] {
  return hero.scope === 'global_illustrative' ? gaps : gaps.filter(g => g !== 'NO_VERIFIED_HERO_IMAGE');
}

class JsonSnapshotReadModel implements VehicleReadModel {
  private cars: PublicCar[];
  private byId: Map<string, PublicCar>;
  private brandList: BrandSummary[];
  constructor(private snap: { meta: RegistryMeta; view: Raw }) {
    const rawById = new Map<string, Raw>(snap.view.models.map((m: Raw) => [m.model_id, m]));
    this.cars = servingRows.map((e: Raw) => {
      const raw = e.p2_model_id ? rawById.get(e.p2_model_id) : null;
      const car = shape(raw ?? {
        slug: e.site_slug, brand: e.brand, model: e.model, in_slice: true,
        price: {}, specs: {}, registration: null, gaps: e.missing_evidence, conflicts: [],
      });
      car.brand.ar = e.ar.brand;
      car.model.ar = e.ar.model ?? (e.p1_id ? P2_AR_MODEL[e.p1_id] ?? null : null);
      const dn = e.p1_id ? DISPLAY_NAME.get(e.p1_id) : undefined;
      if (dn) car.model.en = dn;
      car.body = e.body;
      car.p1Id = e.p1_id;
      car.evidenceState = e.evidence_state;
      const display = displayImageRow(e);
      const hero = p2Hero(e as Raw) ?? (display ? p2Hero({ hero_image: display.hero }) : null);
      if (hero) { car.image = hero; car.gaps = applyImageGap(car.gaps, hero); } // global fallback does not satisfy local verified-photo gap
      const pp = p2Price(e as Raw);
      if (pp) {
        // P2-accepted price is canonical: it replaces the S6 view figure and clears price gaps that no longer apply.
        car.priceFrom = pp.priceFrom; car.trims = pp.trims; car.otherCohorts = pp.otherCohorts; car.modelPrice = pp.modelPrice; car.lastObserved = pp.asOf || null;
        if (GA_LIST_ROWS[e.p2_model_id]) car.changes = [];
        if (pp.priceFrom.state === 'checked') car.gaps = car.gaps.filter(g => !PRICE_GAPS.has(g));
        else car.gaps = [...new Set([...car.gaps, 'NO_ACCEPTED_PRICE'])];
      } else if (((e as Raw).accepted?.conflicts ?? []).length && car.priceFrom.state === 'unknown') {
        car.gaps = [...new Set([...car.gaps, 'FROM_PRICE_IN_CONFLICT'])]; // sources disagree: say so, show no number
      }
      car.p2 = p2Content(e as Raw);
      if (e.p2_model_id === 'm_000019' && e.p1_id === 'soueast/s-06' && scopedPowertrains(e)?.join(',') === 'petrol') {
        const exact: Record<string, SpecValue> = {};
        const keys: Record<string,string> = {power_hp:'horsepower',torque_nm:'torque',engine_cc:'engine_capacity',transmission:'transmission',drive:'drive_type',seats:'seats',boot_l:'trunk_capacity',length_mm:'length',wheelbase_mm:'wheelbase'};
        for (const spec of car.p2?.specs ?? []) if (keys[spec.key]) exact[keys[spec.key]] = {multiple:spec.facts.length>1,values:spec.facts.map(f=>({value:f.value,sources:[f.issuer]}))};
        car.specs = exact;
        car.changes = car.changes.filter(c => !/\b(?:DM(?:-i)?|Intelligent)\b/i.test(c.trim));
      }

      if (car.p2 && display?.remove_gallery_src) car.p2.gallery = car.p2.gallery.filter(g => g.src !== display.remove_gallery_src);
      if (car.p2 && display?.gallery) car.p2.gallery = [...car.p2.gallery, ...display.gallery.flatMap((g: Raw) => {
        const img = p2Hero({ hero_image: g });
        return img ? [{ ...img, width: Number(g.meta?.width) || null, height: Number(g.meta?.height) || null, page: null }] : [];
      })];
      if (car.p2) car.p2.gallery = [...car.p2.gallery, ...displayGalleryAppend(e).flatMap(g => {
        const img = p2Hero({ hero_image: g });
        return img ? [{ ...img, width: Number(g.meta?.width) || null, height: Number(g.meta?.height) || null, page: null }] : [];
      })];
      car.offers = p2Offers(e as Raw);
      // Display-only scoped month-precision EIM source; never touch priceFrom, trims, model year or ranking.
      const dated = e.accepted?.dated_distributor_price;
      if (e.p2_model_id === 'm_000012' && e.p1_id === 'renault/austral' && dated?.tier === 'A' &&
          dated.date_precision === 'month' && /^\d{4}-(0[1-9]|1[0-2])$/.test(dated.source_month ?? '') &&
          dated.model_year === null && dated.effective_date === null && dated.current_price_guaranteed === false &&
          Array.isArray(dated.grades) && dated.grades.length > 0 &&
          dated.grades.every((g: Raw) => typeof g.grade === 'string' && g.grade.length > 0 && Number.isFinite(g.price_egp) && g.price_egp > 0) &&
          new Set(dated.grades.map((g: Raw) => g.grade)).size === dated.grades.length) {
        car.datedDistributorPrice = { month: dated.source_month, issuer: 'EIM', grades: dated.grades.map((g: Raw) => ({ grade: g.grade, priceEgp: g.price_egp })) };
      }
      const h = e.accepted?.historical_price_observations, id = e.canonical_id ?? e.p2_model_id;
      const historic = (id === 'm_000433' && e.identity === 'chevrolet/s10-max') || (id === 'm_000435' && e.identity === 'riddara/rd6') || (id === 'm_000434' && e.identity === 'jac/t6');
      if (historic && e.body === 'pickup' && h?.current_price_guaranteed === false &&
          /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(h.source_date ?? '') && Number.isInteger(h.model_year)) {
        const rows: {grade: string; priceEgp: number}[] = id === 'm_000433' && Array.isArray(h.grades) ? h.grades.map((g: Raw) => ({grade: g.grade, priceEgp: g.price_egp}))
          : id === 'm_000435' && Array.isArray(h.variants) ? h.variants.map((g: Raw) => ({grade: `${g.grade} · ${g.battery_kwh} kWh · ${g.drive}`, priceEgp: g.price_egp}))
          : id === 'm_000434' && Number.isFinite(h.starting_price_egp) ? [{grade: '',priceEgp:h.starting_price_egp}] : [];
        if (rows.length && rows.every(g => typeof g.grade === 'string' && Number.isFinite(g.priceEgp) && g.priceEgp > 0) &&
            new Set(rows.map(g => g.grade)).size === rows.length) car.historicalPriceReference = { date: h.source_date, modelYear: h.model_year, grades: rows, startingOnly: id === 'm_000434', disagreement: id === 'm_000433' && !!h.conflicting_report, sourceUrls: (id === 'm_000433' ? h.primary_sources : id === 'm_000435' ? (h.source_urls ?? []).slice(0, 1) : [h.price_source]).filter((u: unknown) => typeof u === 'string' && /^https:\/\//.test(u) && !/drive\.google\.com/.test(u)) };
      }
      if (car.p2?.specs.length) car.gaps = car.gaps.filter(g => g !== 'NO_VERIFIED_SPECS' && g !== 'NO_ACCEPTED_SPECS');
      if (car.p2?.warranty.length) car.gaps = car.gaps.filter(g => g !== 'NO_VERIFIED_WARRANTY');
      if (raw) {
        // S6 registrations say only "ICE"; name the fuel only when the pinned U11 identity states it unambiguously.
        const fuels = ['petrol', 'diesel'].filter(f => (e.powertrains as string[]).includes(f)) as Powertrain[];
        if (fuels.length === 1) car.powertrains = car.powertrains.map(p => (p === 'ice' ? fuels[0] : p));
      }
      if (!raw) {
        // Facts explicitly attributed to the pinned U11 release. Prices/specs/images are never copied or inferred.
        const pt: Record<string, Powertrain> = {petrol:'petrol', diesel:'diesel', hybrid:'hybrid', phev:'phev', reev:'reev', ev:'ev'};
        car.powertrains = [...new Set((e.powertrains as string[]).map(p => pt[p]).filter(Boolean))];
        car.registrations = e.registration ? {
          inWindow:e.registration.last12, firstSeen:e.registration.first_month,
          window:e.registration.window as [string,string], rank:null, ranked:null, share:null,
          yoy:null, yoyCaveat:null, monthsMissing:[], monthly:[],
        } : null;
      }
      typeFromVersionLabels(car, e as Raw);
      const scoped = scopedPowertrains(e as Raw);
      if (scoped) car.powertrains = scoped;
      applyVerifiedPowertrain(car, (e as Raw).p1_id ?? (e as Raw).identity);
      car.launchDate = verifiedLaunchDate(e);
      car.marketPresence = isCeoConfirmedSlug(e.site_slug) ? 'ceo_confirmed' : null;
      return car;
    }).filter(c => !isResearchOnlySlug(c.id)); // research-only global EVs: records stay in the data, not in Egyptian browse/detail/compare
    this.byId = new Map(this.cars.map(c => [c.id, c]));
    const b = new Map<string, BrandSummary>();
    for (const c of this.cars) {
      const id = brandId(c.brand.en);
      const x = b.get(id) ?? { id, en: c.brand.en, ar: c.brand.ar, count: 0, registrations: 0 };
      x.count++; x.registrations += c.registrations?.inWindow ?? 0;
      b.set(id, x);
    }
    this.brandList = [...b.values()].sort((x, y) => y.registrations - x.registrations || x.en.localeCompare(y.en));
  }
  meta() { return { ...this.snap.meta, registry_version: serving.release_id,
    snapshot_id: serving.release_id + '@' + serving.identity_authority.commit.slice(0,12),
    models_total: servingRows.length }; }
  all() { return this.cars; }
  get(id: string) { return this.byId.get(id) ?? null; }
  brands() { return this.brandList; }
  priceHistory() { const h = this.snap.view.price_history; return { snapshots: h.snapshots, latest: h.latest, changes: h.changes }; }
}

let instance: VehicleReadModel | null = null;
export function vehicles(): VehicleReadModel {
  if (!instance) instance = new JsonSnapshotReadModel(snapshot as unknown as { meta: RegistryMeta; view: Raw });
  return instance;
}
// Temporary display-only ID bridge. Source remains the audited P5 crosswalk, not P1 semantics.
// U11 ids -> routes, plus P2 addition identities (the id form P1 candidates such as U12C2 use) for a future P1 binding.
const p1DisplaySlugs = new Map<string, string>([...serving.entries.map(row => [row.p1_id, row.site_slug] as [string, string]),
  ...additions.map(a => [a.identity, a.site_slug] as [string, string])]);
export const p1DisplaySlug = (p1Id: string): string | null => p1DisplaySlugs.get(p1Id) ?? null;
export const brandSlug = brandId;
export const brandLogos = p2Logos(servingRows);
export type { PriceState };
