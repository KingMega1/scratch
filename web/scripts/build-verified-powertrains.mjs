#!/usr/bin/env node
/* Deterministic: canonical P2 serving release (vehicle-data/views/catalogue-serving.release.json) -> data/registry/verified-powertrains.json.
   Reads accepted per-version powertrain (price.trims[].powertrain, which already carries VP-1 version_powertrains_20261108) and the
   model's accepted identity powertrains. Writes nothing upstream. Same input bytes => same output bytes.
   Run:  node scripts/build-verified-powertrains.mjs [path/to/catalogue-serving.release.json] */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normPt, classifyTrim, isMixed, labelKey } from '../src/lib/vehicles/verified-powertrain.ts';

const src = resolve(process.argv[2] || '../vehicle-data/views/catalogue-serving.release.json');
const vp1 = resolve('../vehicle-data/registry/version_powertrains_20261108.csv');
const r5 = resolve('p1-accepted/U12-CEO3-R5/buyer-decision/datasets/U12-CEO3-R5-2026-11-08/recommendation_view.json');
const evPath = resolve('data/registry/bev-model-evidence.json');
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const serving = JSON.parse(readFileSync(src, 'utf8'));
const models = {};
for (const e of [...serving.entries, ...(serving.market_additions ?? [])]) {
  const key = e.p1_id ?? e.identity;
  const trims = (e.accepted?.price?.trims ?? []).map(t => ({ year: t.model_year ?? null, label: String(t.label ?? ''), pt: normPt(t.powertrain) }));
  const scoped = ['m_000261','m_000019'].includes(e.p2_model_id) && Array.isArray(e.accepted?.powertrains) && Array.isArray(e.accepted?.powertrains_correction?.to);
  const modelPts = [...new Set((scoped ? e.accepted.powertrains : e.powertrains ?? []).map(normPt).filter(Boolean))];
  if (!trims.length && !modelPts.length) continue;
  models[key] = { slug: e.site_slug ?? null, modelPts, trims };
}
// exact per-model BEV evidence + exact exclusions (data/registry/bev-model-evidence.json); embedded so the runtime rule is one pure function over the index
const evidence = JSON.parse(readFileSync(evPath, 'utf8'));
for (const [k, e] of Object.entries(evidence.models)) if (models[k]) models[k].bevEvidence = { status: e.status, urls: e.evidence.map(x => x.url) };
for (const [k, x] of Object.entries(evidence.exclusions ?? {})) { if (!models[k]) throw new Error('exclusion for unknown model ' + k); models[k].excluded = { reason: x.reason, url: x.url, ...(x.as ? { as: x.as } : {}) }; }
// audit against the P1 R5 recommendation view (the engine's own version list)
const view = JSON.parse(readFileSync(r5, 'utf8'));
// siblings: every version label either dataset lists for the model, so the site and Find My Car see the same mixed models
for (const m of view.models) if (models[m.id]) models[m.id].siblings = [...new Set([...(models[m.id].trims.map(t => t.label)), ...(m.trims ?? []).map(t => String(t.label ?? ''))])].sort();
for (const k of Object.keys(models)) models[k].siblings ??= [...new Set(models[k].trims.map(t => t.label))].sort();
const a = { r5_trims: 0, bev_trim: 0, bev_model_single: 0, other_known: 0, unknown: 0, conflict: 0, r5_typed_ev_but_not_bev: [], models_with_bev: 0, mixed_models_with_bev: [] };
for (const m of view.models) {
  const idx = models[m.id];
  const cur = new Set();
  const labels = (m.trims ?? []).map(t => String(t.label ?? ''));
  for (const t of m.trims ?? []) {
    a.r5_trims++;
    const v = classifyTrim(idx, { year: t.year, label: t.label }, labels);
    if (v.bev) { a[v.basis === 'trim' ? 'bev_trim' : 'bev_model_single']++; cur.add(m.id); }
    else a[v.why === 'other' ? 'other_known' : v.why]++;
    if (t.pt === 'ev' && !v.bev) a.r5_typed_ev_but_not_bev.push(`${m.id} | ${t.label} | ${t.year ?? '-'} | verdict ${v.why}${v.pt ? ':' + v.pt : ''}`);
  }
  if (cur.size) { a.models_with_bev++; if (isMixed(idx)) a.mixed_models_with_bev.push(m.id); }
}
// website category membership, by basis (what the catalogue filter lists)
const site = { models_in_category: 0, by_trim: 0, by_model_single_version: 0, by_model_only_no_versions: 0, model_only_blocked_no_evidence: [], ev_typed_models_excluded: [] };
for (const e of [...serving.entries, ...(serving.market_additions ?? [])]) {
  const key = e.p1_id ?? e.identity, idx = models[key]; if (!idx) continue;
  const listed = (e.accepted?.price?.trims ?? []);
  const vs = listed.map(t => classifyTrim(idx, { year: t.model_year ?? null, label: String(t.label ?? '') }));
  const any = vs.find(v => v.bev), modelLevel = !listed.length && classifyTrim(idx, { label: '' }).bev;
  if (any || modelLevel) { site.models_in_category++; if (modelLevel) site.by_model_only_no_versions++; else if (any.basis === 'trim') site.by_trim++; else site.by_model_single_version++; }
  else if ((e.powertrains ?? []).includes('ev')) { site.ev_typed_models_excluded.push(key); if (!listed.length && !idx.excluded) site.model_only_blocked_no_evidence.push(key); }
}
const out = {
  schema: 'carindex.verified_powertrains/v1',
  source: { serving_path: 'vehicle-data/views/catalogue-serving.release.json', serving_sha256: sha(src), evidence_path: 'data/registry/bev-model-evidence.json', evidence_sha256: sha(evPath), serving_release_id: serving.release_id, serving_revision: serving.revision,
            vp1_csv: 'vehicle-data/registry/version_powertrains_20261108.csv', vp1_sha256: sha(vp1), audited_against: 'p1-accepted/U12-CEO3-R5 recommendation_view.json' },
  rule: 'bev only when the version (basis trim) or a single-powertrain ev model with no non-ev version (basis model_single) is accepted as ev, or a model with NO accepted version has an exact CONFIRMED_BEV evidence record (basis model_evidence); exact exclusions override; unknown/conflict/no-evidence are never bev',
  audit: a,
  website_category: site,
  models,
};
writeFileSync(resolve('data/registry/verified-powertrains.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ website_category: { ...site, ev_typed_models_excluded: site.ev_typed_models_excluded.length, model_only_blocked_no_evidence: site.model_only_blocked_no_evidence.length }, ...a, r5_typed_ev_but_not_bev: a.r5_typed_ev_but_not_bev.length, mixed_models_with_bev: a.mixed_models_with_bev }, null, 1));
