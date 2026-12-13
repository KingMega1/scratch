/* Verified powertrain per version (P5 EV category, 13 Dec 2026).
   One rule set for the website catalogue AND Find My Car, so the two can never disagree about what "fully electric" means.
   Taxonomy is the existing one (types.ts Powertrain: petrol | diesel | ice | hybrid | phev | reev | ev); nothing new is added.

   A version counts as fully electric (BEV, 'ev') ONLY when P2-accepted data says so:
     basis 'trim'          : the version's own accepted powertrain is ev/bev/electric (VP-1 / CEO intake / per-version typing)
                             and the model's accepted identity does not contradict it (a model identity that lists powertrains
                             without ev, e.g. ROX 01 = hybrid, makes the version 'conflict', never BEV).
     basis 'model_single'  : the version has no accepted powertrain of its own, the model's accepted identity lists exactly one
                             powertrain (ev), NO accepted version of that model is anything else, and the label carries no
                             hybrid / range-extender / plug-in marker. This is the same single-powertrain rule P2 canonical.py
                             already uses; it is never applied to a model that has any non-ev version.
   basis 'model_evidence': MODEL-ONLY inputs (the model has no accepted version at all) are admitted ONLY with an exact evidence
                           record (data/registry/bev-model-evidence.json, embedded in the index by the build script): status CONFIRMED_BEV
                           and at least one evidence URL. No record, NEEDS_EVIDENCE or CONFLICT = not BEV (fail-closed). A model name,
                           'ev' typing of the model identity, or price availability is never evidence.
   Exact exclusions (index.excluded, from the same evidence file) override every basis: an excluded model is never BEV.
   Everything else is never BEV: a known non-ev powertrain is excluded as that powertrain; an unknown one is excluded as
   'unknown'; a label that contradicts the data is excluded as 'conflict'. Missing data and model names never make a BEV. */

export type Pt = 'ev' | 'reev' | 'phev' | 'hybrid' | 'petrol' | 'diesel' | 'ice';
export type Basis = 'trim' | 'model_single' | 'model_evidence';
export interface IndexTrim { year: number | null; label: string; pt: Pt | null }
export type EvidenceStatus = 'CONFIRMED_BEV' | 'NEEDS_EVIDENCE' | 'CONFLICT';
export interface BevEvidence { status: EvidenceStatus; urls: string[] }
export interface BevExclusion { reason: string; url: string; as?: Pt }
export interface IndexModel { slug: string | null; modelPts: Pt[]; trims: IndexTrim[]; /* every version label either dataset (P2 serving, P1 view) lists for the model */ siblings?: string[];
  /* exact per-model evidence for model-only admission (bev-model-evidence.json) and exact exclusions; both fail closed when absent */
  bevEvidence?: BevEvidence; excluded?: BevExclusion }
export type PtIndex = Record<string, IndexModel>;
export type Verdict =
  | { bev: true; pt: 'ev'; basis: Basis }
  | { bev: false; pt: Pt | null; why: 'other' | 'unknown' | 'conflict' };

const MAP: Record<string, Pt> = {
  ev: 'ev', bev: 'ev', electric: 'ev', 'fully electric': 'ev',
  reev: 'reev', erev: 'reev', 'range extended': 'reev', 'range-extended electric': 'reev',
  phev: 'phev', 'plug-in hybrid': 'phev', 'plug in hybrid': 'phev',
  hybrid: 'hybrid', hev: 'hybrid', mhev: 'hybrid',
  petrol: 'petrol', gasoline: 'petrol', diesel: 'diesel', ice: 'ice',
};
export function normPt(raw: unknown): Pt | null {
  if (typeof raw !== 'string') return null;
  return MAP[raw.trim().toLowerCase()] ?? null;
}
export const labelKey = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
/* A label that says the version is not a plain battery car. Used only to veto the model_single basis. */
const NOT_PLAIN_BEV = /\b(reev|erev|phev|hev|mhev|hybrid|dm-?i|dm-?p|range[ -]?extend\w*|plug-?in|e-?power|petrol|diesel|tfsi|tsi|\d\.\d\s?t?)\b/i;

/* `siblings`: labels of every version listed for the same model by the caller (e.g. the engine's own version list). A sibling that says
   hybrid / range-extender / plug-in proves the model is mixed, so the single-powertrain basis is not applied to its untyped versions. */
export function classifyTrim(m: IndexModel | undefined, trim: { year?: number | null; label?: string | null }, siblings: string[] = []): Verdict {
  if (!m) return { bev: false, pt: null, why: 'unknown' };
  if (m.excluded) return { bev: false, pt: m.excluded.as ?? null, why: 'conflict' }; // exact, evidence-cited exclusion (e.g. zeekr/9x = SEA Super Hybrid)
  const k = labelKey(trim.label), y = trim.year ?? null;
  const exact = m.trims.filter(t => labelKey(t.label) === k && (t.year === y || t.year == null || y == null));
  const known = [...new Set(exact.map(t => t.pt).filter((p): p is Pt => !!p))];
  if (known.length === 1) {
    if (known[0] === 'ev') {
      // contradicted by the version's own label, or by the model's accepted identity (which lists powertrains and omits ev): not verified
      if (NOT_PLAIN_BEV.test(String(trim.label ?? '')) || (m.modelPts.length > 0 && !m.modelPts.includes('ev'))) return { bev: false, pt: 'ev', why: 'conflict' };
      return { bev: true, pt: 'ev', basis: 'trim' };
    }
    return { bev: false, pt: known[0], why: 'other' };
  }
  if (known.length > 1) return { bev: false, pt: null, why: 'conflict' }; // the same version typed two ways: never BEV
  // no accepted powertrain of its own
  const anyOther = m.trims.some(t => t.pt && t.pt !== 'ev') || [...siblings, ...(m.siblings ?? [])].some(l => NOT_PLAIN_BEV.test(String(l ?? '')));
  if (m.modelPts.length === 1 && m.modelPts[0] === 'ev' && !anyOther) {
    if (m.trims.length === 0) { // model-only input: the model identity alone proves nothing, exact evidence is required
      const ev = m.bevEvidence;
      if (!(ev && ev.status === 'CONFIRMED_BEV' && ev.urls.length > 0)) return { bev: false, pt: null, why: ev?.status === 'CONFLICT' ? 'conflict' : 'unknown' };
      return NOT_PLAIN_BEV.test(String(trim.label ?? '')) ? { bev: false, pt: null, why: 'conflict' } : { bev: true, pt: 'ev', basis: 'model_evidence' };
    }
    return NOT_PLAIN_BEV.test(String(trim.label ?? '')) ? { bev: false, pt: null, why: 'conflict' } : { bev: true, pt: 'ev', basis: 'model_single' };
  }
  return { bev: false, pt: null, why: 'unknown' };
}

/* Model level: a model is in the fully electric category only when at least one of its listed versions is verified BEV. */
export function bevTrims<T extends { year?: number | null; label?: string | null }>(m: IndexModel | undefined, trims: T[]): T[] {
  const labels = trims.map(t => String(t.label ?? ''));
  return trims.filter(t => classifyTrim(m, t, labels).bev);
}
/* A model with verified BEV versions AND other powertrains in the index (hybrid, plug-in, range-extender, petrol) */
export function isMixed(m: IndexModel | undefined): boolean {
  if (!m) return false;
  const s = new Set<Pt>([...m.modelPts, ...m.trims.map(t => t.pt).filter((p): p is Pt => !!p)]);
  return s.size > 1;
}
