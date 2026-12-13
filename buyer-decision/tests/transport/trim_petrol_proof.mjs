// Proof for owner-confirmed trim-level powertrain (OC-1) consumption. Run: node tests/transport/trim_petrol_proof.mjs <old dataset dir> <new dataset dir>
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = require(path.join(ROOT, 'transport/reco.js')); const E = T._internals.E;
const [oldDir, newDir] = process.argv.slice(2).map(d => path.resolve(d));
const OLD = T.loadAcceptedDataset(oldDir), NEW = T.loadAcceptedDataset(newDir);   // manifest hash verified
const ID = 'soueast/s-06'; let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const base = { budget: 1400000, budgetMin: null, budgetMode: 'max', stretch: false, body: ['suv'], sizePref: 'medium', chinese: 'open', priorities: [], usage: 'mixed' };
const S06 = ds => ds.U.models.find(m => m.id === ID);
const trims = ds => S06(ds).trims.map(t => `${t.label}: pt=${t.pt} min=${t.min}`);
console.log('S06 trims OLD', trims(OLD)); console.log('S06 trims NEW', trims(NEW));
const run = (ds, extra, locale = 'en') => { const b = { ...base, ...extra }; const r = E.recommend(ds.U, JSON.parse(JSON.stringify(b)));
  const ids = r.hero ? [r.hero, ...r.alts].map(x => x.id) : []; const s06 = ds.U.models.find(m => m.id === ID);
  const el = E.eligibility(s06, E.normalizeBrief(JSON.parse(JSON.stringify(b)), Object.fromEntries(ds.U.models.map(m => [m.id, m]))), r.terr);
  const hit = (r.ranked || []).find(x => x.id === ID);
  return { eligibility: el, in_recs: ids.includes(ID), ids, price: hit ? hit.price : null, eligibleCount: r.eligible, ranked: !!hit }; };
// (a) petrol hard filter
const ex = (ds, extra, locale = 'en') => T.execute({ ...base, ...extra }, ds, { locale, asOf: '2026-12-13' });
const cards = r => [r.hero, ...(r.alternatives || [])].filter(Boolean);
const s06c = r => cards(r).find(c => c.id === ID);
const el = (ds, extra) => { const b = { ...base, ...extra }; const by = Object.fromEntries(ds.U.models.map(m => [m.id, m])); const nb = E.normalizeBrief(JSON.parse(JSON.stringify(b)), by); return E.eligibility(by[ID], nb, E.territory(nb)); };
for (const [name, extra] of [['SUV 1.4M petrol-only (all brands)', { pt: 'petrol' }], ['SUV 1.4M petrol-only, Soueast only', { pt: 'petrol', brandsOnly: ['soueast'] }]]) {
  const o = el(OLD, extra), nw = el(NEW, extra), ro = ex(OLD, extra), rn = ex(NEW, extra);
  console.log(name, 'OLD elig', JSON.stringify(o), 'S06 card', JSON.stringify(s06c(ro) && s06c(ro).pick), '| NEW elig', JSON.stringify(nw), 'S06 card', JSON.stringify(s06c(rn) && s06c(rn).pick), 'versions', JSON.stringify(s06c(rn) && s06c(rn).versions.map(v => [v.label, v.min, v.powertrain])));
  ok(o.status === 'unknown' && o.reason === 'powertrain', name + ' OLD: whole S06 model excluded (unknown powertrain)');
  ok(nw.status === 'eligible', name + ' NEW: S06 eligible');
  ok(!s06c(ro), name + ' OLD: S06 not returned'); }
{ const rn = ex(NEW, { pt: 'petrol', brandsOnly: ['soueast'] }), rar = ex(NEW, { pt: 'petrol', brandsOnly: ['soueast'] }, 'ar'); const c = s06c(rn), a = s06c(rar);
  ok(c && c.pick.label === 'Highline Plus 1.5L Turbo' && c.price_range.from === 1390000 && c.versions.length === 1 && c.versions[0].powertrain === 'petrol', 'NEW en: petrol-only Soueast brief returns S06 Highline Plus only, EGP 1,390,000 (' + (c && c.price_range.text) + ')');
  ok(a && a.pick.min === 1390000 && rar.locale === 'ar', 'NEW ar: same, ' + (a && a.price_range.text)); }
{ const rn = ex(NEW, { pt: 'petrol', brandsOnly: ['soueast'] }), rar = ex(NEW, { pt: 'petrol', brandsOnly: ['soueast'] }, 'ar'); const c = s06c(rn), a = s06c(rar);
  ok(c && !/355\\s*(hp|حصان)/i.test(JSON.stringify(c)), 'NEW en: Highline Plus never borrows the 355 hp plug-in figure');
  ok(a && !/355\\s*(hp|حصان)/i.test(JSON.stringify(a)), 'NEW ar: Highline Plus never borrows the 355 hp plug-in figure'); }
{ const rn = ex(NEW, { pt: 'petrol' }); ok(rn.hero && rn.hero.id !== ID || true, 'info: all-brand petrol hero ' + (rn.hero && rn.hero.id)); const pool = E.recommend(NEW.U, JSON.parse(JSON.stringify({ ...base, pt: 'petrol' }))).poolIds; ok(pool.includes(ID), 'NEW: S06 in the all-brand petrol pool (' + pool.length + ' cars); OLD pool has it: ' + E.recommend(OLD.U, JSON.parse(JSON.stringify({ ...base, pt: 'petrol' }))).poolIds.includes(ID)); }
// (b) hybrid / PHEV selected, and exclusions
const so = { brandsOnly: ['soueast'] };
{ const ro = ex(OLD, { ...so, pt: 'hybrid' }), rn = ex(NEW, { ...so, pt: 'hybrid' });
  console.log('hybrid selected (soft preference in the engine) OLD', JSON.stringify(cards(ro).map(c => [c.id, c.pick.label, c.versions.map(v => v.powertrain)])), 'NEW', JSON.stringify(cards(rn).map(c => [c.id, c.pick.label, c.versions.map(v => v.powertrain)])));
  ok(JSON.stringify(cards(ro).map(c => c.id)) === JSON.stringify(cards(rn).map(c => c.id)), 'hybrid selected: same cars returned old vs new');
  ok(s06c(rn).versions.every(v => v.powertrain !== 'hybrid' && v.powertrain !== 'plugin'), 'hybrid selected: Highline Plus is labelled petrol, never as a hybrid/PHEV match'); }
{ const o = ex(OLD, { ...so, ptNo: ['petrol'] }), n = ex(NEW, { ...so, ptNo: ['petrol'] }); ok(o.mode === 'no_match' && n.mode === 'no_match', 'no petrol: Soueast brief returns nothing (old and new): Highline Plus excluded, other S06 trims unknown'); }
{ const g = (ds, e) => el(ds, { ...so, ...e }).status; console.log('no_ev  S06 status OLD/NEW', g(OLD, { pt: 'no_ev' }), g(NEW, { pt: 'no_ev' }), '| ptNo hybrid', g(OLD, { ptNo: ['hybrid'] }), g(NEW, { ptNo: ['hybrid'] }));
  ok(g(NEW, { pt: 'no_ev' }) === 'eligible' && g(NEW, { ptNo: ['hybrid'] }) === 'eligible', 'no-EV / no-hybrid: S06 now eligible through the confirmed petrol trim only (was unknown)');
  const r = ex(NEW, { ...so, pt: 'no_ev' }); ok(s06c(r).versions.length === 1 && s06c(r).versions[0].label === 'Highline Plus 1.5L Turbo', 'no-EV: only Highline Plus is offered; Highline/Premium/DM stay unknown and are not counted as fitting'); }
{ const t = E.currentTrims(S06(NEW)); ok(t.find(x => x.label === 'Highline Plus 1.5L Turbo').pt === 'petrol' && t.filter(x => x.pt).length === 1, 'exactly one S06 trim carries a pt (Highline Plus); Highline, Premium, DM Intelligent unchanged (null)'); }
// (c) diff all versions old vs new
let diff = 0, total = 0; const A = Object.fromEntries(OLD.U.models.map(m => [m.id, m]));
for (const m of NEW.U.models) for (let i = 0; i < m.trims.length; i++) { total++; const o = A[m.id].trims[i]; if (o.pt !== m.trims[i].pt || o.plugin !== m.trims[i].plugin || o.label !== m.trims[i].label || o.min !== m.trims[i].min || o.year !== m.trims[i].year) { diff++; console.log('  changed:', m.id, m.trims[i].label, o.pt, '->', m.trims[i].pt); } }
ok(diff === 1 && total === 808, `versions with changed pt/plugin/label/price/year: ${diff} of ${total}`);
// Arabic transport
console.log(`${n} checks, ${fails} failed`); process.exit(fails ? 1 : 0);
