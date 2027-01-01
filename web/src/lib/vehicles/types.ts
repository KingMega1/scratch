/* Public (customer-facing) vehicle shape, adapted from the canonical carindex.p1.buyer_view/v2.
   Only this shape reaches the browser. Internal machinery (confidence grades, row refs, QA queues) stays server-side;
   customer-facing evidence (source name, date, link) is kept because every figure must carry it. */

/* 'ice' = combustion where the source does not say petrol or diesel (never shown as petrol by assumption). */
export type Powertrain = 'petrol' | 'diesel' | 'ice' | 'hybrid' | 'phev' | 'reev' | 'ev';

/* Brand V2 evidence states. 'checked' = official figure with a named, dated source (bracket allowed). */
export type PriceState = 'checked' | 'near' | 'conflict' | 'unknown';

export type AssetFlag = 'TEMP_UNVERIFIED' | 'PHOTO_NEEDS_ENRICHMENT' | 'EXACT_CAR_UNCONFIRMED' | 'WATERMARK_CROPPED';

export interface SourceRef { name: string; url: string | null; observedAt: string; effectiveDate: string | null }

/** Exact BMW Egypt GA price-list cohort; current grade year, effective date and powertrain are unknown. */
export interface GaPriceScope {
  edition: 'GA Edition'; priceScope: 'GA_EDITION_CBU_METALLIC_RETAIL'; assembly: 'CBU'; paint: 'Metallic';
  printedListDate: '2027-01-01'; modelYear: null; effectiveDate: null; gradePowertrain: null;
}
export interface OfficialPrice {
  state: PriceState;
  value: number | null;      // single figure (AGREED / SINGLE_SOURCE)
  min: number | null;        // NEAR_AGREEMENT range, or lowest conflicting value
  max: number | null;
  values: number[];          // CONFLICT: every disagreeing value, never averaged
  agreedBySources: number;   // count of sources giving the figure
  sources: SourceRef[];
  /* false = P2-accepted but not an official list price (P2 Tier B/C, or a never-official brand): labelled
     "Market price, not official" — the same rule P1 R4 applies (official == Tier A). Absent = official. */
  isOfficial?: boolean;
  publishedReference?: boolean; // exact P2 accepted dated non-official published reference
  sourceReportDate?: string; // exact reported distributor list date, not effective date
  gaScope?: GaPriceScope; // scoped printed list, never generic official/current grade inference
}

export interface PublicTrim {
  key: string;
  label: string;
  modelYear: number | null;
  official: OfficialPrice;
  market: { value: number; source: string; observedAt: string } | null; // separate series, never merged
}

export interface PriceChange { modelYear: number | null; trim: string; from: number; to: number; effectiveDate: string; source: string; url: string | null; kind: 'stated' | 'observed' }

export interface SpecValue { values: { value: string; sources: string[] }[]; multiple: boolean }

export interface ImageAttribution {
  title: string; author: string; authorUrl?: string; sourceUrl: string; license: string; licenseUrl: string; changes: { en: string; ar: string };
}
export interface PublicImage {
  src: string; credit: string | null; sourcePage: string | null; flags: AssetFlag[];
  alt?: { en?: string; ar?: string }; fit?: 'contain'; scope?: 'global_illustrative' | 'model_local'; attribution?: ImageAttribution; variantNote?: { en: string; ar: string };
}
export type ResultPhoto = { src: string; alt: string; credit?: string | null; sourcePage?: string | null; fit?: 'contain'; scope?: 'global_illustrative' | 'model_local'; attribution?: ImageAttribution; variantNote?: { en: string; ar: string } };

export type GapCode = 'SINGLE_SOURCE_MODEL' | 'FROM_PRICE_IN_CONFLICT' | 'REGISTRATION_UNLINKED' | 'PRICE_RULE_NOT_MET' | 'NO_OFFICIAL_PRICE' | 'UNRESOLVED_TRIMS_IN_PRICED_COHORT' | string;

/* P2-accepted customer content (catalogue serving release `accepted`). Values are shown as accepted; never inferred. */
export interface P2Fact { value: string; unit: string; scope: string | null; issuer: string; sourceUrl: string | null; unlisted?: string[] /* source grades that are not listed versions of the model */; sourceGradeScope?: string /* exact W9 brochure scope, not a priced-grade join */ }
export interface P2GalleryImage extends PublicImage { width: number | null; height: number | null; page: string | null }
export interface P2Brochure { title: string; url: string; issuer: string; scope: string | null }
export interface P2Content {
  specs: { key: string; facts: P2Fact[] }[];       // known customer spec keys only, release order
  warranty: { kind: 'vehicle' | 'battery'; fact: P2Fact }[];
  gallery: P2GalleryImage[];
  brochures: P2Brochure[];                          // publicly reachable official links only
}

/* A dated, labelled offer (P2 accepted.offers). Never a list price: it does not feed priceFrom, sorting or price filters. */
export interface PublicOffer {
  id: string; isListPrice: false; trim: string | null; modelYear: number | null; amount: number;
  validFrom: string; validTo: string | null; limitedTime: boolean; issuer: string;
}
export interface PublicCar {
  p1Id?: string;
  body?: string | null;
  evidenceState?: string;
  id: string;                // URL slug from the view (identity PROVISIONAL upstream: D3/D4)
  brand: { en: string; ar: string | null };
  model: { en: string; ar: string | null };
  inSlice: boolean;
  priceFrom: {
    state: PriceState;       // checked | near (range) | conflict | unknown
    value: number | null; min: number | null; max: number | null;
    sortValue: number | null; // for ordering/filtering only; never displayed as a price
    modelYear: number | null;
    isOfficial?: boolean;     // see OfficialPrice.isOfficial
    publishedReference?: boolean;
    sourceReportDate?: string;
    gaScope?: GaPriceScope;
  };
  /* Verified Egypt-market launch date (P2 accepted.egypt_launch_date, YYYY-MM or YYYY-MM-DD). Null until P2 serves one;
     used only to order "Newest". Price refresh dates never stand in for it. */
  launchDate?: string | null;
  trims: PublicTrim[];       // latest priced model-year cohort
  otherCohorts: { modelYear: number | null; trims: PublicTrim[] }[];
  modelPrice?: OfficialPrice | null; // P2-accepted model-level starting price when no per-version prices are accepted
  changes: PriceChange[];
  specs: Record<string, SpecValue>;
  powertrains: Powertrain[]; // from registrations actually recorded
  /* Verified fully electric (BEV) versions (lib/vehicles/verified-powertrain.ts). Present only when at least one listed version is
     verified BEV, or the model has no listed version and is a single-powertrain ev model. Never inferred from a name or from missing data. */
  bev?: { trims: PublicTrim[]; total: number; modelLevel: boolean } | null;
  /* Set on the copy used by the Fully electric (EV) category list: only the verified BEV versions are shown. */
  bevOnly?: { shown: number; total: number } | null;
  /* 'ceo_confirmed': the CEO confirmed Egypt market presence (lib/vehicles/egypt-presence.ts). Never implies importer availability, price or specs. */
  marketPresence?: 'ceo_confirmed' | null;
  offers?: PublicOffer[];
  historicalPriceReference?: { date: string; modelYear: number; grades: { grade: string; priceEgp: number }[]; startingOnly: boolean; disagreement?: boolean; sourceUrls: string[] };
  datedDistributorPrice?: { month: string; issuer: string; grades: { grade: string; priceEgp: number }[] };
  registrations: {
    inWindow: number | null; rank: number | null; ranked: number | null; share: number | null;
    yoy: number | null; yoyCaveat: string | null; firstSeen: string | null;
    window: [string, string] | null; monthsMissing: string[];
    monthly: { month: string; count: number }[];
  } | null;
  gaps: GapCode[];
  conflicts: number;
  lastObserved: string | null;
  p2: P2Content | null;
  image: PublicImage | null;
}

export interface RegistryMeta {
  schema: string;
  registry_version: string;
  snapshot_id: string;
  generated_as_of: string;
  models_total: number;
  models_in_slice: number;
  source: { repo: string; branch: string; commit: string; root: string; path: string; sha256: string };
}

export interface BrandSummary { id: string; en: string; ar: string | null; count: number; registrations: number }
