import { classifyTrim, type PtIndex, type Verdict } from '../vehicles/verified-powertrain.ts';

/* Find My Car "Fully electric (EV)" filter (P5, 13 Dec 2026).
   The released P1 engine is vendored byte-for-byte and hash-verified, so it is not edited. It already has the hard-exclusion
   mechanism the filter needs (ptNo, per-version `pt`). This module only prepares its INPUT:
     - a derived dataset in which every version carries an explicit powertrain from the verified index
       (verified BEV -> 'ev'; anything else, including unknown -> 'hybrid', which the engine then excludes via ptNo),
       so the engine's "model has only one kind, so every version is that kind" fallback can never mark a version electric;
     - an engine brief with pt 'ev' (the released "prefers electric" scoring) and ptNo ['petrol','hybrid'].
   The buyer's brief keeps pt: 'bev' (inert in the released engine), so share links, edit and summary stay honest.
   Nothing is widened here: if no verified fully electric car fits, the engine's own no-match result is returned. */

export const BEV_PT = 'bev';
export const BEV_EXCLUDE = ['petrol', 'hybrid'] as const;

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface DsLike { U: { models: any[]; [k: string]: any }; [k: string]: any }

export function bevDataset<D extends DsLike>(ds: D, idx: PtIndex): D {
  const models = ds.U.models.map((m: any) => {
    // CORR4's exact GA Edition rows deliberately have null grade fuel. Preserve those rows
    // for P1's own exact GA validator and hard fuel exclusion, instead of replacing null
    // with 'hybrid' (which falsely makes the valid scoped price appear missing). No BEV
    // eligibility is conferred: the normalized engine brief still excludes unknown GA fuel.
    if (['bmw/x1','bmw/x2','mini/countryman'].includes(m.id) &&
        m.current_price_scope === 'GA_EDITION_CBU_METALLIC_RETAIL' &&
        (m.trims ?? []).length &&
        m.trims.every((t: any) => t.price_scope === m.current_price_scope && t.pt == null && t.source_powertrain == null && t.year == null)) {
      return m;
    }
    const im = idx[m.id];
    const labels = (m.trims ?? []).map((t: any) => String(t.label ?? ''));
    const trims = (m.trims ?? []).map((t: any) => {
      const v: Verdict = classifyTrim(im, { year: t.year, label: t.label }, labels);
      return v.bev ? { ...t, pt: 'ev', plugin: false } : { ...t, pt: 'hybrid', plugin: false, ptReal: v.pt, ptVerdict: v.why };
    });
    return { ...m, trims, powertrains: [...new Set(trims.map((t: any) => t.pt))] };
  });
  return { ...ds, U: { ...ds.U, models } };
}

export const isBevBrief = (b: any): boolean => !!b && b.pt === BEV_PT;

/* The brief handed to the engine. `nb` is the normalized buyer brief; it is not mutated. */
export function engineBrief(nb: Record<string, any>): Record<string, any> {
  return { ...nb, pt: 'ev', ptNo: [...new Set([...(nb.ptNo ?? []), ...BEV_EXCLUDE])] };
}

/* Models that have at least one verified BEV version in the latest model year the engine looks at (informational counts) */
export function bevModelIds(ds: DsLike, idx: PtIndex): string[] {
  return ds.U.models.filter((m: any) => {
    const labels = (m.trims ?? []).map((t: any) => String(t.label ?? ''));
    return m.u && (m.trims ?? []).some((t: any) => classifyTrim(idx[m.id], { year: t.year, label: t.label }, labels).bev);
  }).map((m: any) => m.id);
}
