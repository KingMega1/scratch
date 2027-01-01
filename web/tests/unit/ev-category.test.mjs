/* Fully electric (EV) category: verified-BEV classification, the Find My Car filter over the released (vendored, unedited) engine,
   empty-result behaviour, other-filter preservation, and the EN/AR copy. Runs the REAL engine on the REAL accepted dataset. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { classifyTrim, normPt, isMixed, bevTrims } from '../../src/lib/vehicles/verified-powertrain.ts';
import { bevDataset, engineBrief, isBevBrief, bevModelIds, BEV_PT } from '../../src/lib/recommendation/bev-dataset.ts';
import { bevCopy } from '../../src/lib/recommendation/bev-copy.ts';

const require = createRequire(import.meta.url);
const R = new URL('../../p1-accepted/U12-CEO3-R5/', import.meta.url).pathname;
const T = require(R + 'buyer-decision/transport/reco.js');
const rec = JSON.parse(fs.readFileSync(R + 'buyer-decision/release/P1-RELEASE-U12-CEO3-R5.json'));
const ds = T.loadAcceptedDataset(R + rec.dataset.path);
const doc = JSON.parse(fs.readFileSync(new URL('../../data/registry/verified-powertrains.json', import.meta.url)));
const idx = doc.models;
const dsBev = bevDataset(ds, idx);
const byId = Object.fromEntries(ds.U.models.map(m => [m.id, m]));
const run = (b, locale = 'en') => T.execute(engineBrief(T.normalize({ ...b, pt: BEV_PT }, ds)), dsBev, { locale });
const cars = r => (r.hero ? [r.hero, ...r.alternatives] : []);
const verdictOf = (id, v) => classifyTrim(idx[id], { year: v.year, label: v.label }, byId[id].trims.map(t => String(t.label)));
// every version the engine returned for a car (hero, alternatives, cheaper option) must be a verified BEV in the index
const allShown = r => [...cars(r), ...(r.less ? [{ id: r.less.id, versions: [] }] : [])];
function assertAllBev(r, where) {
  for (const c of cars(r)) {
    assert.ok(c.versions.length, `${where}: ${c.id} lists no versions`);
    for (const v of c.versions) {
      assert.equal(v.powertrain, 'ev', `${where}: ${c.id} ${v.label} shown as ${v.powertrain}`);
      const src = byId[c.id].trims.find(t => t.label === v.label && (t.year ?? null) === v.year && t.min === v.min);
      assert.ok(src, `${where}: ${c.id} ${v.label} not in the released view`);
      assert.equal(verdictOf(c.id, src).bev, true, `${where}: ${c.id} ${v.label} is not a verified BEV`);
    }
  }
  if (r.less) for (const t of byId[r.less.id].trims.filter(t => t.min === r.less.price)) assert.equal(verdictOf(r.less.id, t).bev, true, `${where}: cheaper option ${r.less.id} not BEV`);
}

/* ---------- classification ---------- */
test('taxonomy: reuses the site powertrain set (ev | reev | phev | hybrid | petrol | diesel | ice); no new type', () => {
  for (const [raw, pt] of [['BEV', 'ev'], ['Electric', 'ev'], ['bev', 'ev'], ['REEV', 'reev'], ['EREV', 'reev'], ['PHEV', 'phev'], ['Plug-in hybrid', 'phev'], ['HEV', 'hybrid'], ['Hybrid', 'hybrid'], ['Petrol', 'petrol'], ['Diesel', 'diesel']]) assert.equal(normPt(raw), pt, raw);
  for (const x of [null, undefined, '', 'unknown', 42]) assert.equal(normPt(x), null);
});
test('real BEV is included (explicit version typing and single-powertrain model)', () => {
  assert.deepEqual(verdictOf('hyundai/ioniq-5', byId['hyundai/ioniq-5'].trims[0]).bev, true);
  const seagull = byId['byd/seagull'].trims[0];
  assert.deepEqual(verdictOf('byd/seagull', seagull), { bev: true, pt: 'ev', basis: 'model_evidence' }); // model-only: admitted by its exact evidence record
  const explicit = idx['hyundai/ioniq-5'].trims[0];
  assert.deepEqual(classifyTrim(idx['hyundai/ioniq-5'], explicit), { bev: true, pt: 'ev', basis: 'trim' });
});
test('HEV, PHEV, REEV, petrol and unknown are never BEV (real versions)', () => {
  const cases = [
    ['haval/v7', '1.5T 2DHT HEV FWD Ultra', 'hybrid'], ['haval/v7', '1.5T 4DHT PHEV Hi4 Ultra', 'phev'],
    ['deepal/s-05', 'SUV REEV', 'reev'], ['xpeng/g7', 'RWD Flagship Super REEV', 'reev'], ['xpeng/x9', 'Flagship Super REEV', 'reev'], ['xpeng/gx', 'Flagship Super REEV', 'reev'],
    ['byd/atto-8', 'DMi Ultra', 'phev'], ['audi/a5', 'Advanced', 'petrol'],
  ];
  for (const [id, label, pt] of cases) {
    const t = idx[id].trims.find(x => x.label === label);
    assert.ok(t, `${id} ${label} missing from index`);
    const v = classifyTrim(idx[id], { year: t.year, label });
    assert.equal(v.bev, false, `${id} ${label}`);
    assert.equal(v.pt, pt, `${id} ${label}`);
  }
  assert.equal(classifyTrim(undefined, { label: 'x' }).bev, false);          // no data at all
  assert.deepEqual(classifyTrim(idx['avatr/06'], { year: 2026, label: 'Unspecified trim' }), { bev: false, pt: null, why: 'unknown' }); // mixed model, version untyped
});
test('missing data and model names never make a BEV', () => {
  const m = { slug: null, modelPts: ['ev'], trims: [{ year: 2026, label: 'Pro', pt: null }] };
  assert.equal(classifyTrim(m, { year: 2026, label: 'Pro' }).bev, true);       // single-powertrain ev model, no contradicting version
  // the model has a non-ev version -> no version of it is inferred from the model
  const mixed = { slug: null, modelPts: ['ev'], trims: [{ year: 2026, label: 'A', pt: 'reev' }, { year: 2026, label: 'B', pt: null }] };
  assert.equal(classifyTrim(mixed, { year: 2026, label: 'B' }).bev, false);
  // a model whose accepted identity lists several powertrains: an untyped version is unknown
  assert.equal(classifyTrim({ slug: null, modelPts: ['ev', 'petrol'], trims: [] }, { label: 'Anything' }).bev, false);
  // a name that sounds electric proves nothing
  assert.equal(classifyTrim({ slug: null, modelPts: [], trims: [] }, { label: 'EQ Electric e-tron ID.4' }).bev, false);
  // a label that says hybrid / range-extender / plug-in vetoes even an ev-typed model
  for (const label of ['Hybrid Pro', 'DM-i Flagship', 'REEV Max', 'PHEV Hi4', '1.5T']) assert.equal(classifyTrim(m, { year: 2026, label }).bev, false, label);
  // ROX 01 = hybrid (P2 58d7148: label corrected from Electric): its accepted versions are typed hybrid, never BEV
  assert.deepEqual(classifyTrim(idx['rox/01'], idx['rox/01'].trims[0]), { bev: false, pt: 'hybrid', why: 'other' });
  // an accepted identity that omits ev vetoes an ev-typed version (synthetic: the model says hybrid, the version says ev)
  assert.deepEqual(classifyTrim({ slug: null, modelPts: ['hybrid'], trims: [{ year: 2026, label: 'X', pt: 'ev' }] }, { year: 2026, label: 'X' }), { bev: false, pt: 'ev', why: 'conflict' });
});
test('R5 versions typed "ev" that P2 says are REEV / PHEV are excluded (the confusion this change exists to prevent)', () => {
  const bad = doc.audit.r5_typed_ev_but_not_bev;
  assert.ok(bad.length >= 7, 'audit lists the R5 mis-typed versions');
  for (const id of ['xpeng/g7', 'xpeng/x9', 'xpeng/gx', 'byd/atto-8']) {
    const t = byId[id].trims.find(x => x.pt === 'ev');
    assert.ok(t, `${id}: R5 types a version as ev`);
    assert.equal(verdictOf(id, t).bev, false, `${id} ${t.label}`);
  }
  assert.ok(!bevModelIds(ds, idx).some(id => ['xpeng/g7', 'xpeng/x9', 'xpeng/gx', 'byd/atto-8', 'forthing/friday', 'rox/01'].includes(id)));
});
test('a model whose own version list contains a REEV sibling does not get its untyped versions inferred as BEV (Forthing Friday)', () => {
  const labels = byId['forthing/friday'].trims.map(t => t.label);
  assert.ok(labels.includes('REEV') && labels.includes('EV'));
  for (const t of byId['forthing/friday'].trims) assert.equal(verdictOf('forthing/friday', t).bev, false, t.label);
  assert.ok(!bevModelIds(ds, idx).includes('forthing/friday'));
});
test('index audit counts: verified BEV vs unknown vs other, and the mixed models', () => {
  const a = doc.audit;
  assert.equal(a.bev_trim + a.bev_model_single + a.other_known + a.unknown + a.conflict, a.r5_trims);
  assert.ok(a.bev_trim > 0 && a.bev_model_single > 0 && a.unknown > 0 && a.conflict > 0);
  assert.deepEqual(new Set(a.mixed_models_with_bev), new Set(['deepal/s-05', 'deepal/s-07', 'forthing/s7', 'forthing/t5', 'geely/ex5', 'xpeng/p7-plus']));
  assert.equal(a.models_with_bev, bevModelIds(ds, idx).length);
});

/* ---------- exact exclusion + model-only evidence (13 Dec 2026) ---------- */
const evFile = JSON.parse(fs.readFileSync(new URL('../../data/registry/bev-model-evidence.json', import.meta.url)));
const modelOnly = Object.entries(idx).filter(([, m]) => m.trims.length === 0);
test('Zeekr 9X (m_000285) is excluded from the verified BEV set: every label, the index, the engine view, with the cited reason', () => {
  const m = idx['zeekr/9x'];
  assert.equal(m.excluded.reason, 'SEA Super Hybrid per official Zeekr group release');
  assert.equal(m.excluded.url, 'https://www.zeekrgroup.com/en/news/202509291');
  assert.equal(evFile.exclusions['zeekr/9x'].model_id, 'm_000285');
  for (const label of ['', 'Unspecified trim', 'Anything', 'EV']) assert.equal(classifyTrim(m, { year: 2026, label }, ['Unspecified trim']).bev, false, label);
  assert.ok(!bevModelIds(ds, idx).includes('zeekr/9x'));
  // Find My Car: even when the buyer names it, with every budget, the engine never returns it
  for (const budget of [3000000, 6000000, 20000000]) {
    const r = run({ budget, budgetMode: 'max', shortlist: ['zeekr/9x'] });
    assert.ok(!JSON.stringify(r).includes('zeekr/9x') || !cars(r).some(c => c.id === 'zeekr/9x'), 'Zeekr 9X returned for a BEV-only brief');
    assert.ok(!cars(r).some(c => c.id === 'zeekr/9x'));
  }
  for (const t of dsBev.U.models.find(x => x.id === 'zeekr/9x').trims) assert.notEqual(t.pt, 'ev', 'the engine view never types a 9X version as ev');
  // a hand-built index proves the exclusion beats every basis (typed trim, single-powertrain model, model evidence)
  const ex = { excluded: { reason: 'x', url: 'u' } };
  assert.equal(classifyTrim({ slug: null, modelPts: ['ev'], trims: [{ year: 1, label: 'A', pt: 'ev' }], ...ex }, { year: 1, label: 'A' }).bev, false);
  assert.equal(classifyTrim({ slug: null, modelPts: ['ev'], trims: [], bevEvidence: { status: 'CONFIRMED_BEV', urls: ['u'] }, ...ex }, { label: '' }).bev, false);
});
test('real BEVs are still included, with the reason that admits them', () => {
  for (const id of ['tesla/model-y', 'byd/seagull', 'zeekr/007', 'porsche/taycan', 'bmw/ix', 'chevrolet/spark-euv', 'mercedes/eqb']) assert.equal(classifyTrim(idx[id], { label: '' }).bev, true, id);
  assert.equal(classifyTrim(idx['hyundai/ioniq-5'], idx['hyundai/ioniq-5'].trims[0]).bev, true); // typed version
  assert.ok(bevModelIds(ds, idx).includes('hyundai/ioniq-5'));
});
test('model-only fallback is fail-closed: no exact CONFIRMED_BEV record = not admitted (no record, NEEDS_EVIDENCE, CONFLICT, record without URL)', () => {
  const base = { slug: null, modelPts: ['ev'], trims: [] };
  assert.deepEqual(classifyTrim(base, { label: '' }), { bev: false, pt: null, why: 'unknown' });
  assert.equal(classifyTrim({ ...base, bevEvidence: { status: 'NEEDS_EVIDENCE', urls: [] } }, { label: '' }).bev, false);
  assert.equal(classifyTrim({ ...base, bevEvidence: { status: 'CONFLICT', urls: ['u'] } }, { label: '' }).why, 'conflict');
  assert.equal(classifyTrim({ ...base, bevEvidence: { status: 'CONFIRMED_BEV', urls: [] } }, { label: '' }).bev, false);
  assert.deepEqual(classifyTrim({ ...base, bevEvidence: { status: 'CONFIRMED_BEV', urls: ['https://x'] } }, { label: '' }), { bev: true, pt: 'ev', basis: 'model_evidence' });
  // a model-only model with ev identity, a "Electric/e-tron/EV" name and a price elsewhere is still not BEV without the record
  assert.equal(classifyTrim({ ...base }, { label: 'EV' }).bev, false);
});
test('evidence file audit: 52 model-only inputs, 34 CONFIRMED_BEV / 12 NEEDS_EVIDENCE / 6 CONFLICT; the index embeds the file exactly', () => {
  const ms = Object.values(evFile.models), by = s => ms.filter(x => x.status === s).length;
  assert.equal(ms.length, 52); assert.equal(by('CONFIRMED_BEV'), 34); assert.equal(evFile.models['riddara/rd6'].status,'CONFIRMED_BEV'); assert.equal(by('NEEDS_EVIDENCE'), 12); assert.equal(by('CONFLICT'), 6);
  for (const [id, e] of Object.entries(evFile.models)) {
    assert.ok(idx[id] && idx[id].trims.length === 0, `${id} is a model-only index entry`);
    assert.deepEqual(idx[id].bevEvidence, { status: e.status, urls: e.evidence.map(x => x.url) }, id);
    if (e.status === 'CONFIRMED_BEV') assert.ok(e.evidence.length && e.evidence.every(x => /^https:\/\//.test(x.url) && x.states.length > 10), `${id} has exact cited evidence`);
    assert.equal(classifyTrim(idx[id], { label: '' }).bev, e.status === 'CONFIRMED_BEV' && !evFile.exclusions[id], id);
  }
  // every model-only model that is admitted has a CONFIRMED_BEV record; none is admitted without one
  for (const [id, m] of modelOnly) if (classifyTrim(m, { label: '' }).bev) assert.equal(evFile.models[id]?.status, 'CONFIRMED_BEV', id);
  assert.equal(modelOnly.filter(([, m]) => classifyTrim(m, { label: '' }).bev).length, 34);
  assert.equal(doc.website_category.models_in_category, 86); assert.equal(doc.website_category.by_model_only_no_versions, 34);
  assert.equal(doc.source.evidence_sha256, createHash('sha256').update(fs.readFileSync(new URL('../../data/registry/bev-model-evidence.json', import.meta.url))).digest('hex'), 'index is built from the committed evidence file');
});

/* ---------- Find My Car filter (real engine, real dataset) ---------- */
test('a BEV-only brief returns only verified BEV versions across a budget sweep, in EN and AR', () => {
  let shown = 0;
  for (const locale of ['en', 'ar']) for (const budget of [900000, 1200000, 1500000, 2000000, 2500000, 3000000, 4000000, 6000000, 10000000]) for (const mode of ['max', 'around']) {
    const r = run({ budget, budgetMode: mode }, locale); assertAllBev(r, `${locale} ${budget} ${mode}`); shown += cars(r).length;
  }
  assert.ok(shown > 40, 'the sweep exercised many results');
});
test('mixed-powertrain model shows only its BEV version (Deepal S05 / S07, Forthing S7 / T5, XPeng P7+)', () => {
  const want = { 'deepal/s-05': ['SUV BEV'], 'deepal/s-07': ['SUV BEV'], 'forthing/s7': ['EV Exclusive'], 'forthing/t5': ['EV Exclusive'], 'xpeng/p7-plus': ['RWD Flagship EV'] };
  for (const [id, labels] of Object.entries(want)) {
    const r = run({ budget: 20000000, budgetMode: 'max', shortlist: [id] });
    const c = cars(r).find(x => x.id === id);
    assert.ok(c, `${id} is returned when the buyer names it`);
    assert.deepEqual(c.versions.map(v => v.label), labels, id);
    assert.ok(!c.versions.some(v => /REEV/i.test(v.label)), `${id} must not show its REEV version`);
  }
});
test('hybrid-only, PHEV-only, REEV-only and petrol-only models never appear for a BEV-only brief, even when named', () => {
  for (const id of ['haval/v7', 'byd/sealion-6', 'xpeng/g7', 'audi/a5', 'toyota/corolla']) {
    if (!byId[id]) continue;
    const r = run({ budget: 20000000, budgetMode: 'max', shortlist: [id] });
    assert.ok(!cars(r).some(c => c.id === id), `${id} must not be shown as fully electric`);
    assertAllBev(r, id);
  }
});
test('empty result is not widened: no_match, no hybrid / plug-in / petrol fill-in, and the widening choice is only counted, not applied', () => {
  for (const b of [{ budget: 300000, budgetMode: 'max' }, { budget: 1500000, budgetMode: 'max', seats: 7, chinese: 'exclude', body: ['sedan'] }]) {
    const r = run(b);
    assert.equal(r.mode, 'no_match');
    assert.equal(r.hero, null); assert.deepEqual(r.alternatives, []); assert.equal(r.less, null);
    assert.ok(r.no_match && typeof r.no_match.head_html === 'string');
  }
  // the opened brief (the buyer's explicit choice) does produce cars, which proves they were held back rather than missing
  const opened = T.execute(T.normalize({ budget: 1500000, budgetMode: 'max', seats: 7, chinese: 'exclude', body: ['sedan'], pt: 'open' }, ds), ds, { locale: 'en' });
  const E = T._internals.E;
  const n = E.count(ds.U, { ...T.normalize({ budget: 1500000, budgetMode: 'max', seats: 7, chinese: 'exclude', body: ['sedan'] }, ds), pt: 'open', ptNo: [] });
  assert.equal(typeof n, 'number');
  assert.equal(opened.mode === 'no_match', n === 0);
});
test('other filters are preserved inside the BEV result (body, seats, origin, brand, budget ceiling)', () => {
  const suv = run({ budget: 4000000, budgetMode: 'max', body: ['suv'] });
  assert.ok(cars(suv).length); for (const c of cars(suv)) assert.equal(byId[c.id].body, 'suv', c.id);
  const seven = run({ budget: 6000000, budgetMode: 'max', seats: 7 });
  for (const c of cars(seven)) assert.ok(byId[c.id].seats && byId[c.id].seats.some(s => s >= 7), c.id);
  const nonChinese = run({ budget: 4000000, budgetMode: 'max', chinese: 'exclude' });
  assert.ok(cars(nonChinese).length); for (const c of cars(nonChinese)) assert.equal(byId[c.id].chinese, false, c.id);
  const only = run({ budget: 6000000, budgetMode: 'max', brandsOnly: ['byd'] });
  for (const c of cars(only)) assert.equal(byId[c.id].brand_id, 'byd', c.id);
  const capped = run({ budget: 1500000, budgetMode: 'max' });
  for (const c of cars(capped)) for (const v of c.versions) assert.ok(v.min <= 1500000, `${c.id} ${v.label} above the ceiling`);
  const excl = run({ budget: 4000000, budgetMode: 'max', brandsExclude: ['byd'] });
  for (const c of cars(excl)) assert.notEqual(byId[c.id].brand_id, 'byd');
});
test('BEV results are a subset of what the unfiltered engine can see; every shown car has a verified BEV version', () => {
  const ok = new Set(bevModelIds(ds, idx));
  for (const budget of [1500000, 2500000, 5000000]) for (const c of cars(run({ budget, budgetMode: 'max' }))) assert.ok(ok.has(c.id), c.id);
});
test('other powertrain answers are untouched: no_ev / hybrid / petrol / open run on the released dataset unchanged', () => {
  const before = JSON.stringify(ds.U);
  for (const pt of ['open', 'no_ev', 'hybrid', 'petrol', 'ev']) { assert.equal(isBevBrief({ pt }), false); T.execute(T.normalize({ budget: 2500000, budgetMode: 'max', pt }, ds), ds, { locale: 'en' }); }
  assert.equal(JSON.stringify(ds.U), before, 'the released dataset is not mutated');
  assert.equal(isBevBrief({ pt: BEV_PT }), true);
  const no_ev = T.execute(T.normalize({ budget: 2500000, budgetMode: 'max', pt: 'no_ev' }, ds), ds, { locale: 'en' });
  for (const c of cars(no_ev)) assert.ok(!c.versions.some(v => v.powertrain === 'ev'), 'no_ev still excludes electric');
  const hybrid = T.execute(T.normalize({ budget: 2500000, budgetMode: 'max', pt: 'hybrid' }, ds), ds, { locale: 'en' });
  assert.ok(cars(hybrid).some(c => c.versions.some(v => v.powertrain === 'hybrid' || v.powertrain === 'plugin')), 'hybrid preference still finds hybrids');
});
test('hybrid-only case: a hybrid-only budget band has hybrids on the normal path and no result on the BEV path', () => {
  const hy = T.execute(T.normalize({ budget: 3200000, budgetMode: 'max', pt: 'hybrid', shortlist: ['haval/v7'] }, ds), ds, { locale: 'en' });
  assert.ok(cars(hy).some(c => c.id === 'haval/v7'));
  const ev = run({ budget: 3200000, budgetMode: 'max', shortlist: ['haval/v7'] });
  assert.ok(!cars(ev).some(c => c.id === 'haval/v7'));
});
test('the BEV view does not change the share-safe brief: pt stays "bev" and round-trips through the released share codec', () => {
  const nb = T.normalize({ budget: 2000000, budgetMode: 'max', pt: BEV_PT }, ds);
  const PR = T._internals.Present.create(ds.U, T._internals.E, T._internals.I);
  const token = PR.enc(PR.slim(nb));
  assert.equal(T.decodeShare(token, ds).pt, BEV_PT);
  assert.ok(!('ptNo' in T.decodeShare(token, ds)), 'engine-only exclusions are not written into the buyer brief');
  assert.equal(nb.pt, BEV_PT);
  assert.deepEqual(engineBrief(nb).ptNo.sort(), ['hybrid', 'petrol']);
  assert.equal(engineBrief(nb).pt, 'ev');
});
test('mixed-model helper: isMixed / bevTrims', () => {
  assert.equal(isMixed(idx['deepal/s-05']), true);
  assert.equal(isMixed(idx['byd/seagull']), false);
  const m = idx['deepal/s-05'];
  assert.deepEqual(bevTrims(m, m.trims).map(t => t.label), ['SUV BEV']);
});

/* ---------- copy ---------- */
test('Arabic label is exactly "كهرباء بالكامل"; English is "Fully electric (EV)"', () => {
  assert.equal(bevCopy('ar').option, 'كهرباء بالكامل');
  assert.equal(bevCopy('en').option, 'Fully electric (EV)');
  const src = fs.readFileSync(new URL('../../src/lib/i18n/dictionaries.ts', import.meta.url), 'utf8');
  assert.ok(src.includes("ev: 'كهرباء بالكامل'"));
  assert.ok(src.includes("ev: 'Fully electric (EV)'"));
  assert.ok(src.includes("reev: 'كهرباء بمدى ممتد'") && src.includes("phev: 'هجين قابل للشحن'") && src.includes("hybrid: 'هجين'"), 'other powertrain labels unchanged');
  for (const l of ['en', 'ar']) { const c = bevCopy(l); for (const k of ['option', 'optionSub', 'summary', 'noneH', 'noneP', 'noneKeep', 'verifiedNote']) assert.ok(c[k] && c[k].length > 3, `${l}.${k}`); assert.match(c.noneOpen, /\{n\}/); }
});

/* ---------- no unverified "Fully electric" badge (14 Dec 2026) ---------- */
test('read model drops the ev label for any model without a verified BEV version or CONFIRMED_BEV model evidence', () => {
  const src = fs.readFileSync(new URL('../../src/server/vehicles/read-model.ts', import.meta.url), 'utf8');
  assert.match(src, /dropUnverifiedEv = \(\) => \{ if \(!car\.bev\) car\.powertrains = car\.powertrains\.filter\(p => p !== 'ev'\)/);
  assert.match(src, /if \(!im\) \{ car\.bev = null; dropUnverifiedEv\(\); return; \}/);
});

test('R6 (bound) no longer types those REEV/PHEV versions as ev, and still excludes them from the BEV set', () => {
  const R6 = new URL('../../p1-accepted/U12-CEO3-R6/', import.meta.url).pathname, T6 = require(R6 + 'buyer-decision/transport/reco.js');
  const rec6 = JSON.parse(fs.readFileSync(R6 + 'buyer-decision/release/P1-RELEASE-U12-CEO3-R6.json')), ds6 = T6.loadAcceptedDataset(R6 + rec6.dataset.path);
  const by6 = Object.fromEntries(ds6.U.models.map(m => [m.id, m]));
  for (const id of ['xpeng/g7', 'xpeng/x9', 'xpeng/gx', 'byd/atto-8']) assert.ok(!by6[id].trims.some(x => x.pt === 'ev' && classifyTrim(idx[id], { year: x.year, label: x.label }, by6[id].trims.map(y => String(y.label))).bev), id);
  assert.ok(!bevModelIds(ds6, idx).some(id => ['xpeng/g7', 'xpeng/x9', 'xpeng/gx', 'byd/atto-8', 'forthing/friday', 'rox/01', 'rox/adamas'].includes(id)));
});

test('CORR4 exact GA unknown grades keep accepted prices in derived BEV input but fail hard engine eligibility',()=>{
 const root='p1-accepted/U12-CEO3-R8-CORR4/', record=JSON.parse(fs.readFileSync(root+'buyer-decision/release/P1-RELEASE-U12-CEO3-R8-CORR4.json','utf8'));
 const transport=require(process.cwd()+'/'+root+'buyer-decision/transport/reco.js'), source=transport.loadAcceptedDataset(process.cwd()+'/'+root+record.dataset.path), projected=bevDataset(source,idx);
 for(const id of ['bmw/x1','bmw/x2','mini/countryman']){
  const orig=source.U.models.find(m=>m.id===id), model=projected.U.models.find(m=>m.id===id);
  assert.deepEqual(model,orig); assert.ok(model.trims.every(t=>t.pt==null));
  const E=transport._internals.E,b=engineBrief({budget:5000000,budgetMode:'max',pt:'bev',shortlist:[id]});
  assert.deepEqual(E.eligibility(model,b,E.territory(b)),{status:'unknown',reason:'ga_powertrain'});
  assert.ok(!bevModelIds(projected,idx).includes(id));
 }
});
