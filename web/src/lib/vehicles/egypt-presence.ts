/* Egyptian-market presence of the global-only EV models (CEO decision, 29 Dec 2026). An explicit, named list: no heuristic.
   Both lists are display/recommendation scope only. Research records, evidence and the P2 serving data are never edited or removed.
   - EGYPT_RESEARCH_ONLY: kept out of Egyptian Browse (category, catalogue, search, sitemap, home, market), out of the car detail,
     Compare and API lookups, and out of Find My Car recommendations, until Egypt presence is confirmed.
   - EGYPT_CEO_CONFIRMED: shown in Browse/EV and eligible for Find My Car only when the existing verified-BEV rule and the FMC
     inputs are valid. The basis is the CEO's confirmation of market presence. It is NOT official importer availability, price or specs. */
export interface PresenceRule { slug: string; p1Id: string; reason: string }

const REASON_RESEARCH = 'research-only: Egypt presence not confirmed';
const REASON_CEO = 'CEO-confirmed Egypt market presence (29 Dec 2026); not official importer availability, price or specs';

export const EGYPT_RESEARCH_ONLY: readonly PresenceRule[] = [
  { slug: 'bmw-i3-sedan', p1Id: 'bmw/i3-sedan', reason: REASON_RESEARCH },
  { slug: 'bmw-i5', p1Id: 'bmw/i5', reason: REASON_RESEARCH },
  { slug: 'bmw-ix3-neue-klasse', p1Id: 'bmw/ix3-neue-klasse', reason: REASON_RESEARCH },
  { slug: 'byd-seal', p1Id: 'byd/seal', reason: REASON_RESEARCH },
  { slug: 'fiat-e-ulysse', p1Id: 'fiat/e-ulysse', reason: REASON_RESEARCH },
  { slug: 'gmc-hummer-ev', p1Id: 'gmc/hummer-ev', reason: REASON_RESEARCH },
  { slug: 'nissan-n7', p1Id: 'nissan/n7', reason: REASON_RESEARCH },
];

export const EGYPT_CEO_CONFIRMED: readonly PresenceRule[] = [
  { slug: 'cadillac-lyriq', p1Id: 'cadillac/lyriq', reason: REASON_CEO },
  { slug: 'cadillac-optiq', p1Id: 'cadillac/optiq', reason: REASON_CEO },
  { slug: 'genesis-electrified-g80', p1Id: 'genesis/electrified-g80', reason: REASON_CEO },
  { slug: 'lotus-emeya', p1Id: 'lotus/emeya', reason: REASON_CEO },
  { slug: 'porsche-taycan', p1Id: 'porsche/taycan', reason: REASON_CEO },
  { slug: 'rolls-royce-spectre', p1Id: 'rolls-royce/spectre', reason: REASON_CEO },
  { slug: 'zeekr-007', p1Id: 'zeekr/007', reason: REASON_CEO },
];

const slugs = (l: readonly PresenceRule[]) => new Set(l.map(r => r.slug));
const ids = (l: readonly PresenceRule[]) => new Set(l.map(r => r.p1Id));
export const RESEARCH_ONLY_SLUGS: ReadonlySet<string> = slugs(EGYPT_RESEARCH_ONLY);
export const RESEARCH_ONLY_P1_IDS: ReadonlySet<string> = ids(EGYPT_RESEARCH_ONLY);
export const CEO_CONFIRMED_SLUGS: ReadonlySet<string> = slugs(EGYPT_CEO_CONFIRMED);
export const isResearchOnlySlug = (s: string | null | undefined) => !!s && RESEARCH_ONLY_SLUGS.has(s);
export const isCeoConfirmedSlug = (s: string | null | undefined) => !!s && CEO_CONFIRMED_SLUGS.has(s);
