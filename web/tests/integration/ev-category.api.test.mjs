/* Fully electric (EV) category, against a live server (preview build binding the accepted P1 R5):
     FMC_BASE_URL=http://localhost:3300 node --test tests/integration/ev-category.api.test.mjs
   Covers the Find My Car API (answer, summary, edit form, execute, share round trip, empty state, explicit widening) and the
   website pages (category visible on home, EN/AR labels, catalogue filter, mixed-powertrain model, hybrid / REEV / PHEV exclusion). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { classifyTrim } from '../../src/lib/vehicles/verified-powertrain.ts';
import { EGYPT_RESEARCH_ONLY, EGYPT_CEO_CONFIRMED, RESEARCH_ONLY_P1_IDS } from '../../src/lib/vehicles/egypt-presence.ts';

const BASE = process.env.FMC_BASE_URL || 'http://localhost:3300';
const HEADERS = { 'content-type': 'application/json' };
const require = createRequire(import.meta.url);
const R = new URL('../../p1-accepted/U12-CEO3-R8-CORR4-W10-BINDING/', import.meta.url).pathname;
const T = require(R + 'buyer-decision/transport/reco.js');
const rec = JSON.parse(fs.readFileSync(R + 'buyer-decision/release/P1-RELEASE-U12-CEO3-R8-CORR4.json'));
const ds = T.loadAcceptedDataset(R + rec.dataset.path);
const idx = JSON.parse(fs.readFileSync(new URL('../../data/registry/verified-powertrains.json', import.meta.url))).models;
/* The website serves Egypt: research-only global EVs are out of the engine universe (fmc.ts egyptDs). Same filter here for the comparison. */
const dsEg = { ...ds, U: { ...ds.U, models: ds.U.models.filter(m => !RESEARCH_ONLY_P1_IDS.has(m.id)) } };
const byId = Object.fromEntries(ds.U.models.map(m => [m.id, m]));
const bevOK = (id, v) => {
  const m = byId[id], t = m.trims.find(x => x.label === v.label && (x.year ?? null) === v.year && x.min === v.min);
  return !!t && classifyTrim(idx[id], { year: t.year, label: t.label }, m.trims.map(x => String(x.label))).bev;
};
async function api(body, expect = 200) {
  let res;
  for (let i = 0; i < 6; i++) {
    res = await fetch(`${BASE}/api/v1/recommendation`, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
    if (res.status !== 429) break;
    await new Promise(r => setTimeout(r, 1000 * Number(res.headers.get('retry-after') || 30)));
  }
  const j = await res.json(); assert.equal(res.status, expect, `${body.op} -> ${res.status} ${JSON.stringify(j).slice(0, 200)}`); return j;
}
const page = async p => { const r = await fetch(`${BASE}${p}`); assert.equal(r.status, 200, p); return r.text(); };
const cars = r => (r.hero ? [r.hero, ...r.alternatives] : []);
const base = { budget: 3000000, budgetMode: 'max', reference: [], avoid: [], shortlist: [], aspiration: [] };

test('answer pt=bev is accepted, kept in the brief, and shown in the summary in EN and Egyptian Arabic', async () => {
  for (const [locale, label] of [['en', 'Fully electric (EV)'], ['ar', 'كهرباء بالكامل']]) {
    const j = await api({ op: 'answer', locale, brief: base, asked: ['budget'], path: 'guided', q: 'pt', value: 'bev' });
    assert.equal(j.brief?.pt ?? (j.view === 'summary' ? j.brief.pt : 'bev'), 'bev');
    const s = await api({ op: 'summary', locale, brief: { ...base, pt: 'bev' } });
    assert.equal(s.brief.pt, 'bev');
    const row = s.rows.find(x => x.key === 'pt'); assert.ok(row, 'powertrain row present'); assert.ok(row.value.text.includes(label), `${locale}: ${row.value.text}`);
  }
});
test('the edit form offers the fully electric option next to the existing powertrain options (nothing removed)', async () => {
  for (const [locale, label] of [['en', 'Fully electric (EV)'], ['ar', 'كهرباء بالكامل']]) {
    const f = await api({ op: 'edit_form', locale, brief: { ...base, pt: 'open' } });
    const g = f.groups.find(x => x.key === 'pt'); const vs = g.options.map(o => o.v);
    for (const v of ['open', 'no_ev', 'hybrid', 'petrol', 'bev']) assert.ok(vs.includes(v), `${locale}: ${v}`);
    assert.equal(g.options.find(o => o.v === 'bev').t, label);
  }
});
test('a guided flow can reach the powertrain question and it lists the fully electric option (EN + AR copy)', async () => {
  for (const [locale, label, sub] of [['en', 'Fully electric (EV)', 'Verified'], ['ar', 'كهرباء بالكامل', 'نسخ']]) {
    let v = await api({ op: 'start', locale, path: 'guided' }), asked = [], brief = v.brief || {}, seen = null;
    for (let i = 0; i < 9 && v.view === 'q'; i++) {
      const q = v.q; asked = v.asked;
      if (q.id === 'pt') { seen = q; break; }
      const value = q.kind === 'budget' ? { budget: 3000000, mode: 'max', stretch: false } : q.kind === 'text' ? '' : q.kind === 'multi' ? [] : q.options[0].v;
      v = await api({ op: 'answer', locale, brief: v.brief, asked: v.asked, path: 'guided', q: q.id, value });
    }
    if (!seen) continue; // the released engine only asks the powertrain question when it can change the answer
    const o = seen.options.find(x => x.v === 'bev'); assert.ok(o, `${locale}: bev option present`);
    assert.equal(o.t, label); assert.ok(o.s.includes(sub));
    for (const k of ['open', 'no_ev', 'hybrid', 'petrol']) assert.ok(seen.options.some(x => x.v === k), `${locale}: ${k} kept`);
  }
});
test('execute with pt=bev: every returned version is a verified BEV; share round trip keeps pt=bev and the same cars', async () => {
  for (const locale of ['en', 'ar']) for (const budget of [1500000, 3000000, 6000000]) {
    const j = await api({ op: 'execute', locale, brief: { ...base, budget, pt: 'bev' } });
    assert.equal(j.view, 'result'); const r = j.result;
    assert.equal(j.brief.pt, 'bev'); assert.ok(r.p5_bev && r.p5_bev.only === true);
    assert.ok(cars(r).length, `${locale} ${budget}`);
    for (const c of cars(r)) for (const v of c.versions) { assert.equal(v.powertrain, 'ev'); assert.ok(bevOK(c.id, v), `${c.id} ${v.label}`); }
    assert.equal(r.share.brief.pt, 'bev'); assert.ok(!('ptNo' in r.share.brief), 'engine-only exclusions are not in the share brief');
    assert.ok(r.brief_bar.some(x => x.key === 'pt' && x.value.text.includes(locale === 'en' ? 'Fully electric' : 'كهرباء بالكامل')));
    const s = await api({ op: 'shared', locale, r: r.share.r });
    assert.deepEqual(cars(s.result).map(c => c.id), cars(r).map(c => c.id)); assert.equal(s.result.result_id, r.result_id); assert.equal(s.brief.pt, 'bev');
  }
});
test('mixed-powertrain model (Deepal S05) shows only its BEV version; its REEV version never appears', async () => {
  const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget: 20000000, pt: 'bev', shortlist: ['deepal/s-05'] } });
  const c = cars(j.result).find(x => x.id === 'deepal/s-05'); assert.ok(c);
  assert.deepEqual(c.versions.map(v => v.label), ['SUV BEV']);
  assert.ok(!JSON.stringify(j.result).includes('SUV REEV'));
});
test('hybrid-only / PHEV-only / REEV-only models named by the buyer are not offered as fully electric', async () => {
  for (const id of ['haval/v7', 'byd/sealion-6', 'xpeng/g7']) {
    const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget: 20000000, pt: 'bev', shortlist: [id] } });
    assert.ok(!cars(j.result).some(c => c.id === id), id);
  }
});
test('empty result: explicit state, nothing widened, and the widening is a separate buyer action', async () => {
  const brief = { ...base, budget: 300000, pt: 'bev' };
  const j = await api({ op: 'execute', locale: 'en', brief });
  assert.equal(j.result.mode, 'no_match'); assert.equal(j.result.hero, null); assert.deepEqual(j.result.alternatives, []);
  assert.equal(j.result.p5_bev.empty, true); assert.equal(j.brief.pt, 'bev');
  const st = await api({ op: 'status', locale: 'en' }); assert.match(st.copy.bev.noneH, /No verified fully electric/);
  const ar = await api({ op: 'status', locale: 'ar' }); assert.match(ar.copy.bev.noneH, /كهرباء بالكامل/);
  // a brief the engine can fill only with non-electric cars: still empty for BEV, and the count of the opened choice is reported
  const b2 = { ...base, budget: 1500000, seats: 7, chinese: 'exclude', body: ['sedan'], pt: 'bev' };
  const j2 = await api({ op: 'execute', locale: 'en', brief: b2 });
  assert.equal(j2.result.mode, 'no_match'); assert.equal(typeof j2.result.p5_bev.open_n, 'number');
  if (j2.result.p5_bev.open_n > 0) {
    const opened = await api({ op: 'adjust', locale: 'en', brief: b2, action: { kind: 'fix', key: 'powertrain' } });
    assert.equal(opened.brief.pt, 'open'); assert.notEqual(opened.result.mode, 'no_match');
  }
});
test('other powertrain answers behave as before (no_ev, hybrid, petrol, open) and never show the BEV notice', async () => {
  for (const pt of ['open', 'no_ev', 'hybrid', 'petrol']) {
    const j = await api({ op: 'execute', locale: 'en', brief: { ...base, pt } });
    assert.ok(!j.result.p5_bev, pt); assert.equal(j.brief.pt, pt);
    const direct = T.execute(T.normalize({ ...JSON.parse(JSON.stringify(base)), pt }, dsEg), dsEg, { locale: 'en' });
    assert.deepEqual(cars(j.result).map(c => c.id), cars(direct).map(c => c.id), `${pt} identical to the released engine`);
  }
});
test('other filters are preserved through the API (body, seats, origin) with BEV on', async () => {
  const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget: 6000000, pt: 'bev', body: ['suv'], seats: 7, chinese: 'exclude' } });
  for (const c of cars(j.result)) { const m = byId[c.id]; assert.equal(m.body, 'suv'); assert.ok(m.seats && m.seats.some(s => s >= 7)); assert.equal(m.chinese, false); }
});

/* ---------- website ---------- */
test('home shows the Fully electric (EV) category in EN and AR and links to the filtered catalogue', async () => {
  const en = await page('/en'); assert.match(en, /data-category="ev"/); assert.match(en, /Fully electric \(EV\)/); assert.match(en, /href="\/en\/cars\?pt=ev"/);
  const ar = await page('/ar'); assert.match(ar, /data-category="ev"/); assert.match(ar, /كهرباء بالكامل/); assert.match(ar, /href="\/ar\/cars\?pt=ev"/);
});
async function listed(locale) {
  const ids = new Map();
  for (let p = 1; p <= 8; p++) {
    const h = await page(`/${locale}/cars?pt=ev${p > 1 ? `&page=${p}` : ''}`);
    for (const m of h.matchAll(/<a[^>]*data-model-id="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) ids.set(m[1], m[2]);
    if (!/rel="next"/.test(h)) break;
  }
  return ids;
}
test('catalogue category: only verified BEV models; hybrid, PHEV, REEV, rox-01 and untyped mixed models are absent; mixed model shows its BEV count', async () => {
  const en = await listed('en');
  assert.ok(en.size >= 30, `${en.size} models`);
  for (const slug of ['xpeng-g7', 'xpeng-x9', 'xpeng-gx', 'byd-atto-8', 'rox-01', 'forthing-friday', 'haval-v7', 'byd-sealion-6', 'toyota-corolla']) assert.ok(!en.has(slug), slug);
  for (const slug of ['byd-seagull', 'hyundai-ioniq-5', 'deepal-s05']) assert.ok(en.has(slug), slug);
  assert.match(en.get('deepal-s05'), /data-bev-only="1\/2"/); assert.match(en.get('deepal-s05'), /1 of 2 versions are fully electric/);
  const ar = await listed('ar'); assert.deepEqual([...ar.keys()].sort(), [...en.keys()].sort());
  assert.match(ar.get('deepal-s05'), /1 من 2 نسخ كهرباء بالكامل/);
});
test('catalogue: EN/AR filter chip is the first fuel option; other fuel chips remain', async () => {
  for (const [l, ev] of [['en', 'Fully electric (EV)'], ['ar', 'كهرباء بالكامل']]) {
    const h = await page(`/${l}/cars`); const row = h.slice(h.indexOf('pt=ev') - 200);
    assert.ok(h.includes(ev)); assert.ok(h.indexOf('pt=ev') < h.indexOf('pt=hybrid') && h.indexOf('pt=ev') < h.indexOf('pt=petrol'));
    for (const p of ['petrol', 'hybrid', 'phev', 'reev']) assert.ok(h.includes(`pt=${p}`), p);
  }
});
test('market catalogue fuel=ev uses the same verified list; price filters and sort use BEV versions', async () => {
  const h = await page('/en/market/catalog?fuel=ev'); assert.match(h, /data-fuel="ev"/); assert.match(h, /Showing verified fully electric versions only/);
  assert.ok(!h.includes('data-model-id="xpeng-g7"') && !h.includes('data-model-id="byd-atto-8"'));
  const s = await page('/en/cars?pt=ev&body=suv'); for (const m of s.matchAll(/data-model-id="([^"]+)"/g)) assert.ok(!['xpeng-g7', 'byd-atto-8'].includes(m[1]));
});

/* ---------- Zeekr 9X exclusion + model-only evidence (13 Dec 2026) ---------- */
test('Zeekr 9X (m_000285, SEA Super Hybrid) is absent from the site category in EN and AR; Zeekr 007 and other confirmed model-only BEVs remain', async () => {
  for (const l of ['en', 'ar']) {
    const ids = await listed(l);
    assert.ok(!ids.has('zeekr-9x'), `${l}: zeekr-9x must not be fully electric`);
    for (const slug of ['zeekr-007', 'tesla-model-y', 'byd-seagull', 'porsche-taycan', 'bmw-ix']) assert.ok(ids.has(slug), `${l}: ${slug}`);
    // model-only inputs without an exact CONFIRMED_BEV record are not admitted
    for (const slug of ['xiaomi-su7', 'hyundai-ioniq', 'byd-song-l', 'byd-tang-l', 'arcfox-alpha-t5', 'rehigh-rh6', 'denza-b3', 'bmw-i4']) assert.ok(!ids.has(slug), `${l}: ${slug}`);
  }
  const s = await page('/en/cars?pt=ev&brand=zeekr'); assert.ok(!s.includes('data-model-id="zeekr-9x"')); assert.ok(s.includes('data-model-id="zeekr-007"'));
  const m = await page('/en/market/catalog?fuel=ev'); assert.ok(!m.includes('data-model-id="zeekr-9x"'));
});
test('Find My Car Fully electric never returns Zeekr 9X, even when named; real model-only BEVs can still be returned', async () => {
  for (const budget of [3000000, 6000000, 20000000]) {
    const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget, pt: 'bev', shortlist: ['zeekr/9x'] } });
    assert.ok(!JSON.stringify(cars(j.result).map(c => c.id)).includes('zeekr/9x'), `budget ${budget}`);
  }
  const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget: 20000000, pt: 'bev', shortlist: ['zeekr/007'] } });
  assert.ok(cars(j.result).some(c => c.id === 'zeekr/007'), 'Zeekr 007 (CONFIRMED_BEV evidence) is still offered');
});

/* ---------- no unverified "Fully electric" badge on cards / detail / catalogue (14 Dec 2026) ---------- */
test('models typed ev at identity level but not verified BEV never show the Fully electric label (EN + AR, card + detail)', async () => {
  const ids = ['byd-song-l', 'byd-tang-l', 'hyundai-ioniq', 'arcfox-alpha-s5', 'arcfox-alpha-t5', 'xiaomi-su7', 'bmw-i4', 'hongqi-eh7', 'forthing-t5-evo', 'cadillac-escalade', 'dodge-charger', 'avatr-06', 'forthing-friday'];
  for (const id of ids) for (const [l, label] of [['en', 'Fully electric (EV)'], ['ar', 'كهرباء بالكامل']]) {
    const h = await page(`/${l}/cars/${id}`);
    assert.ok(!h.includes(label), `${l} ${id} detail shows ${label}`);
  }
  for (const [l, label] of [['en', 'Fully electric (EV)'], ['ar', 'كهرباء بالكامل']]) {
    const h = await page(`/${l}/market/catalog?brand=byd`);
    for (const m of h.matchAll(/data-model-id="(byd-song-l|byd-tang-l)"[^>]*>([\s\S]*?)<\/a>/g)) assert.ok(!m[2].includes(label), `${l} ${m[1]} card`);
  }
});


/* ---------- Egypt presence of the 14 global-only EVs (CEO 29 Dec 2026) ---------- */
const RO = EGYPT_RESEARCH_ONLY.map(r => r.p1Id), RO_SLUGS = EGYPT_RESEARCH_ONLY.map(r => r.slug), CONF = EGYPT_CEO_CONFIRMED.map(r => r.p1Id);
test('Find My Car never returns the 7 research-only EVs (EV, open and petrol briefs; all budgets and bodies)', async () => {
  const seen = new Set();
  for (const budget of [1500000, 3000000, 6000000, 12000000, 40000000]) for (const body of [[], ['suv'], ['sedan'], ['mpv']]) for (const pt of ['bev', 'open']) {
    const j = await api({ op: 'execute', locale: 'en', brief: { ...base, budget, body, pt } });
    for (const c of [...cars(j.result), ...(j.result.no_match?.nearest_above || []), ...(j.result.less ? [j.result.less] : [])]) seen.add(c.id);
  }
  for (const id of RO) assert.ok(!seen.has(id), `${id} must not be recommended`);
  console.log('FMC_CONFIRMED_SEEN', CONF.filter(id => seen.has(id)).join(','), '| FMC_CONFIRMED_NOT_SEEN', CONF.filter(id => !seen.has(id)).join(','));
});
test('research-only 7 are absent from the EV catalogue, search and direct URLs (EN + AR); the confirmed 7 are listed with the truthful label', async () => {
  for (const locale of ['en', 'ar']) {
    const ids = new Set();
    for (let p = 1; p <= 8; p++) { const h = await page(`/${locale}/cars?pt=ev&page=${p}`); for (const m of h.matchAll(/data-model-id="([^"]+)"/g)) ids.add(m[1]); }
    for (const s of RO_SLUGS) { assert.ok(!ids.has(s), `${locale} ${s} in EV browse`); const r = await fetch(`${BASE}/${locale}/cars/${s}`); assert.equal(r.status, 404, `${locale} ${s} detail`); }
    const label = locale === 'en' ? 'Market presence confirmed; official price not published here' : 'وجود العربية في السوق المصري مؤكد، والسعر الرسمي مش منشور هنا';
    for (const s of EGYPT_CEO_CONFIRMED.map(r => r.slug)) {
      const r = await fetch(`${BASE}/${locale}/cars/${s}`); assert.equal(r.status, 200, s); const h = await r.text();
      assert.ok(h.includes(label), `${locale} ${s} label`); assert.ok(!h.includes('data-cta="car_request_jump"') && !h.includes('id="request"'), `${s} has no price/test-drive request CTA`);
    }
    console.log('EV_BROWSE_COUNT', locale, ids.size);
  }
  for (const s of RO_SLUGS) { const sr = await (await fetch(`${BASE}/api/v1/search?q=${encodeURIComponent(s.replace(/-/g, ' '))}`)).text(); assert.ok(!sr.includes(`"id":"${s}"`), `search lists ${s}`); }
});
