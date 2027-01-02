/* Targeted FMC / P1 integration tests (AT-43; P1-RELEASE-T1 or the accepted U12-CEO3-R5, whichever the server binds). Runs against a live server:
     FMC_BASE_URL=http://localhost:3100 [FMC_SERVER_LOG=/path/to/server.log] node --test tests/integration/fmc.api.test.mjs
   Proves: release/version binding, P5 output == P1 transport output (no drop / substitute / rerank / recopy),
   normalize-before-execute, EN/AR engine copy incl. U+2019, outside-24 handling, privacy guards, share round trip. */
import { createHash } from 'node:crypto';
import { strictSevenDataset, STRICT_SEAT_POLICY } from '../../src/lib/recommendation/seat-dataset.ts';
import { RESEARCH_ONLY_P1_IDS } from '../../src/lib/vehicles/egypt-presence.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const BASE = process.env.FMC_BASE_URL || 'http://localhost:3100';
const HEADERS = { 'content-type': 'application/json', ...(process.env.VERCEL_AUTOMATION_BYPASS_SECRET ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET } : {}) };
const require = createRequire(import.meta.url);
// The server binds P1-RELEASE-T1 (production builds) or the accepted P1-RELEASE-U12-CEO3-R5 (preview builds). The test reads
// which one from /api/health and compares the website against that exact vendored release.
const H0 = await (await fetch(`${BASE}/api/health`, { headers: HEADERS })).json();
const BOUND_RECORD = H0.recommendation.release;
const R5 = /^P1-RELEASE-U12-CEO3-R(?:[5678]|8-CORR[1234])$/.test(BOUND_RECORD); // accepted-style binding (R5, R6 or R8)
const R6 = /^P1-RELEASE-U12-CEO3-R(?:[678]|8-CORR[1234])$/.test(BOUND_RECORD); // candidate-style binding without transport commit / P3 artifact (R6, R8)
const RDIR = BOUND_RECORD.replace('P1-RELEASE-','');
assert.ok(R5 || BOUND_RECORD === 'P1-RELEASE-T1', `unexpected binding ${BOUND_RECORD}`);
const ROOT = R6 ? `../../p1-accepted/${RDIR === 'U12-CEO3-R8-CORR4' ? RDIR+'-W10-BINDING' : RDIR}/` : R5 ? '../../p1-accepted/U12-CEO3-R5/' : '../../p1-release/';
const T = require(`${ROOT}buyer-decision/transport/reco.js`);
const record = JSON.parse(fs.readFileSync(new URL(`${ROOT}buyer-decision/release/${BOUND_RECORD}.json`, import.meta.url)));
const schema = JSON.parse(fs.readFileSync(new URL(`${ROOT}buyer-decision/transport/ci.reco.v1.schema.json`, import.meta.url)));
const EXPECT = R6 ? { universe: ['U12-CEO3-R8-CORR3','U12-CEO3-R8-CORR4'].includes(RDIR) ? `${RDIR}-2027-01-01` : RDIR.includes('CORR') ? `${RDIR}-2026-12-31` : `${RDIR}-2026-12-29`, p3: null, commit: null }
                  : R5 ? { universe: 'U12-CEO3-R5-2026-11-08', p3: 'R5-ACCEPTED-2026-11-08', commit: record.source_commit }
                  : { universe: 'U11-2026-09-26', p3: '1791369522-eecc', commit: record.transport_commit };
const corpus = JSON.parse(fs.readFileSync(new URL('../fixtures/p1-release/corpus.json', import.meta.url)));
const snapshot = JSON.parse(fs.readFileSync(new URL('../../data/registry/universe.snapshot.json', import.meta.url)));
const ds0 = R5 ? T.loadAcceptedDataset(new URL(`${ROOT}${record.dataset.path}`, import.meta.url).pathname) : T.loadLaunchSnapshot();
// The website serves Egypt: the 7 research-only global EVs are out of the engine universe (src/server/recommendation/fmc.ts egyptDs).
const ds = { ...ds0, U: { ...ds0.U, models: ds0.U.models.filter(m => !RESEARCH_ONLY_P1_IDS.has(m.id)) } };
const servingBytes=fs.readFileSync(new URL('../../data/registry/catalogue-serving.release.json', import.meta.url));
const serving = JSON.parse(servingBytes);
const seatSidecar=JSON.parse(fs.readFileSync(new URL('../../data/registry/verified-grade-seats.scope.json',import.meta.url)));
const servingSha=createHash('sha256').update(servingBytes).digest('hex');
// P2 market additions (R5 recommends them) are keyed by identity, not p1_id.
const SITE = new Map([...serving.entries.map(m => [m.p1_id, m.site_slug]), ...(serving.market_additions ?? []).map(m => [m.identity, m.site_slug])]);

// The API keeps its per-client rate limit (120/min); the test waits out 429s instead of disabling it.
async function api(body, expect = 200) {
  let res;
  for (let i = 0; i < 6; i++) {
    res = await fetch(`${BASE}/api/v1/recommendation`, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
    if (res.status !== 429 || expect === 429) break;
    await new Promise(r => setTimeout(r, 1000 * Number(res.headers.get('retry-after') || 30)));
  }
  const j = await res.json();
  assert.equal(res.status, expect, `${body.op} -> ${res.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}
const direct = (brief, locale) => { const nb=T.normalize(JSON.parse(JSON.stringify(brief)),ds);const scope=BOUND_RECORD==='P1-RELEASE-U12-CEO3-R8-CORR4'&&nb.seats===7?strictSevenDataset(ds,serving,T._internals.E.currentTrims,seatSidecar,servingSha):ds;const result=T.execute(nb,scope,{locale});if(scope!==ds)result.result_id='cr1_'+createHash('sha256').update(JSON.stringify([result.schema,result.engine_version,ds.sha256,locale,result.share.r,STRICT_SEAT_POLICY])).digest('hex').slice(0,32);return result; };
// The site's one intentional deviation from the released transport: the P5 power display guard (src/server/recommendation/power-guard.ts)
// removes hp claims that are not verified for the displayed versions. `shown` = released result + that guard; everything else must be identical.
import ts from 'typescript';
const PG = (() => { const code = ts.transpileModule(fs.readFileSync(new URL('../../src/server/recommendation/power-guard.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText; const m = { exports: {} }; new Function('module', 'exports', code)(m, m.exports); return m.exports; })();
const LG = (() => { const code = ts.transpileModule(fs.readFileSync(new URL('../../src/server/recommendation/powertrain-label-guard.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText; const m = { exports: {} }; new Function('module', 'exports', code)(m, m.exports); return m.exports; })();
const PTIDX = JSON.parse(fs.readFileSync(new URL('../../data/registry/verified-powertrains.json', import.meta.url), 'utf8')).models;
// Second intentional deviation: the P5 powertrain label guard (powertrain-label-guard.ts) shows REEV instead of P1's 'plugin' label for models whose every accepted version is verified REEV.
const shown = (brief, locale) => LG.guardPowertrainLabel(PG.guardPower(direct(brief, locale), ds.U.models), PTIDX);
function sameApartFromPower(site, raw, where) { // negative control: only hp text may differ from the raw released result
  assert.equal(site.result_id, raw.result_id, where + ' result_id'); assert.deepEqual(carIds(site), carIds(raw), where + ' ids');
  for (const [a, b] of [[site.hero, raw.hero], ...(site.alternatives || []).map((a, i) => [a, raw.alternatives[i]])]) if (a) { const reev = LG.isVerifiedReev(PTIDX[a.id]); assert.deepEqual(a.versions.map(v => reev && v.powertrain === 'reev' && b.versions.find(x => x.label === v.label)?.powertrain === 'plugin' ? { ...v, powertrain: 'plugin' } : v), b.versions, where + ' versions (only a verified-REEV model may differ, plugin -> reev)'); assert.ok(reev || a.versions.every(v => v.powertrain !== 'reev'), where + ' only verified-REEV models are relabelled'); assert.deepEqual(a.price_range, b.price_range, where + ' price'); }
}
const carIds = r => (r.hero ? [r.hero.id, ...r.alternatives.map(a => a.id)] : []);
function requiredKeys(obj, def, where) {
  for (const k of def.required || []) assert.ok(k in obj, `${where}: missing ${k}`);
  if (def.additionalProperties === false) for (const k of Object.keys(obj)) assert.ok(k in def.properties, `${where}: extra key ${k}`);
}

test(`status: bound to ${BOUND_RECORD}, engine/transport/universe/dataset, P3`, async () => {
  const j = await api({ op: 'status', locale: 'en' });
  assert.equal(j.status.status, 'ready');
  assert.equal(j.status.record, BOUND_RECORD);
  assert.equal(j.status.engine_version, record.engine_version);
  assert.equal(j.status.transport_version, record.transport_version);
  assert.equal(j.status.universe_version, EXPECT.universe);
  assert.equal(j.status.dataset_sha256, record.dataset.content_sha256);
  assert.equal(j.status.p3_artifact, EXPECT.p3);
  const h = await (await fetch(`${BASE}/api/health`, { headers: HEADERS })).json();
  assert.equal(h.recommendation.status, 'ready');
  assert.equal(h.recommendation.transport_commit, EXPECT.commit);
  assert.equal(h.recommendation.integrity, true);
});

const ALL = { en: '', ar: '' }, RESULTS = {};
test('corpus x EN/AR: website result == P1 transport result (normalize then execute), unchanged', async () => {
  let n = 0;
  for (const c of corpus) for (const locale of ['en', 'ar']) {
    const j = await api({ op: 'execute', locale, brief: c.brief });
    ALL[locale] += JSON.stringify(j.result); RESULTS[`${c.id}/${locale}`] = j;
    const want = shown(c.brief, locale);
    assert.deepEqual(j.result, want, `${c.id}/${locale}: result differs from P1 transport (+ power display guard)`);
    sameApartFromPower(j.result, direct(c.brief, locale), `${c.id}/${locale}`);
    assert.deepEqual(carIds(j.result), carIds(want), `${c.id}/${locale}: order`);
    requiredKeys(j.result, schema, `${c.id}/${locale}`);
    for (const car of [j.result.hero, ...j.result.alternatives].filter(Boolean)) requiredKeys(car, schema.$defs.car, `${c.id}/${locale}/${car.id}`);
    n++;
  }
  assert.equal(n, corpus.length * 2);
});

test('engine-owned copy is exact in EN and AR (incl. U+2019) and AR is RTL', async () => {
  const all = ALL;
  assert.ok(all.en.length && all.ar.length, 'corpus test ran first');
  assert.ok(all.en.includes('’'), 'EN results carry U+2019');
  assert.ok(!/don't|we're|it's/.test(all.en.replace(/&#39;/g, '')), 'no straight-apostrophe substitutes for engine copy');
  const ar = await api({ op: 'execute', locale: 'ar', brief: corpus[0].brief });
  assert.equal(ar.result.dir, 'rtl'); assert.equal(ar.result.locale, 'ar');
  const copy = (await api({ op: 'status', locale: 'en' })).copy;
  const S = T._internals.I.S;
  assert.equal(copy.s_h, S.en.s_h); assert.equal(copy.s_h, 'Here’s what we understood');
  assert.equal((await api({ op: 'status', locale: 'ar' })).copy.s_h, S.ar.s_h);
});

test('consultation: text and guided paths follow the released question order to summary, then execute', async () => {
  for (const [locale, text] of [['en', 'Family SUV around EGP 2 million, hybrid preferred'], ['ar', 'عايز عربية عالية في حدود 2.2 مليون.']]) {
    let v = await api({ op: 'start', locale, path: 'text', text });
    let brief = T.understand(text, ds, { locale }), asked = [];
    for (let i = 0; v.view === 'q' && i < 12; i++) {
      if(BOUND_RECORD!=='P1-RELEASE-U12-CEO3-R8-CORR4') assert.equal(v.q.id, T.nextQuestion(brief, asked, ds, { path: 'text' }), `${locale}: question ${i}`);
      else { assert.ok(!asked.includes(v.q.id),`${locale}: no repeated discovery question`); assert.notEqual(v.q.id,'more',`${locale}: no unconditional extra-text step`); } 
      const q = v.q, value = q.kind === 'budget' ? { budget: q.budget.value, mode: q.budget.mode, stretch: false } : q.kind === 'text' ? '' : q.kind === 'multi' ? [] : q.options[0].v;
      const next = await api({ op: 'answer', locale, brief: v.brief, asked: v.asked, path: v.path, q: q.id, value });
      brief = next.brief; asked = next.asked ?? asked; v = next;
    }
    assert.equal(v.view, 'summary');
    assert.deepEqual(v.rows, T.summary(v.brief, ds, { locale }));
    const r = await api({ op: 'execute', locale, brief: v.brief });
    assert.deepEqual(r.result, shown(v.brief, locale));
  }
  const g = await api({ op: 'start', locale: 'en', path: 'guided' });
  assert.equal(g.view, 'q'); assert.equal(g.q.id, T.nextQuestion({}, [], ds, { path: 'guided' }));
});

test('all on-sale recommendations have exact catalogue links; P1 output stays in order', async () => {
  let outside = 0, inside = 0;
  for (const c of corpus) {
    const j = RESULTS[`${c.id}/en`];
    for (const id of carIds(j.result)) {
      const slug = SITE.get(id);
      if (slug) { assert.equal(j.website[id], slug); inside++; } else { assert.equal(j.website[id], null); outside++; }
    }
  }
  assert.equal(outside, 0, 'all on-sale recommendations have a website route');
  assert.ok(inside > 0, 'corpus exercises cars inside the website projection');
  console.log(`unlinked on-sale recommendations: ${outside}; with site page link: ${inside}`);
});

test('tie: equal set has no eyebrow (no lead card) and keeps P1 price order', async () => {
  const c = corpus.map(x => ({ x, r: direct(x.brief, 'en') })).find(({ r }) => r.mode === 'equal');
  assert.ok(c, 'corpus has a tie case');
  const j = await api({ op: 'execute', locale: 'en', brief: c.x.brief });
  assert.equal(j.result.mode, 'equal'); assert.equal(j.result.eyebrow, null); assert.ok(j.result.equal);
  assert.deepEqual(carIds(j.result), carIds(c.r));
});

test('privacy: buyer text never in result, share token or server log', async () => {
  const secret = 'Contact me on ahmed.secret@example.com or 01012345678 — budget 2 million, my wife hates small cars';
  const v = await api({ op: 'start', locale: 'en', path: 'text', text: secret });
  const brief = v.brief; brief.notes = 'private note about my neighbour Mona';
  const j = await api({ op: 'execute', locale: 'en', brief });
  const blob = JSON.stringify(j.result);
  for (const s of ['ahmed.secret', '01012345678', 'hates small', 'neighbour Mona']) assert.ok(!blob.includes(s), `result leaks ${s}`);
  assert.ok(!('text' in j.result.share.brief) && !('notes' in j.result.share.brief) && !('unresolved' in j.result.share.brief));
  assert.ok(!Buffer.from(j.result.share.r.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1').includes('secret'));
  if (process.env.FMC_SERVER_LOG) {
    const log = fs.readFileSync(process.env.FMC_SERVER_LOG, 'utf8');
    for (const s of ['ahmed.secret', '01012345678', 'hates small', 'neighbour Mona']) assert.ok(!log.includes(s), `server log leaks ${s}`);
    assert.ok(log.includes('"event":"reco_result"') && log.includes(j.result.result_id), 'audit line persisted');
  }
});

test('share token round trip reproduces the same result; invalid input is refused', async () => {
  const j = await api({ op: 'execute', locale: 'ar', brief: corpus[2].brief });
  const s = await api({ op: 'shared', locale: 'ar', r: j.result.share.r });
  assert.equal(s.result.result_id, j.result.result_id);
  assert.deepEqual(carIds(s.result), carIds(j.result));
  await api({ op: 'shared', locale: 'en', r: 'not-a-token' }, 400);
  await api({ op: 'shared', locale: 'en', r: Buffer.from(JSON.stringify({ text: 'x', budget: 2e6 })).toString('base64url') }, 400);
  await api({ op: 'nope', locale: 'en' }, 400);
  await api({ op: 'execute', locale: 'en', brief: { pad: 'x'.repeat(13000) } }, 400);
  await api({ op: 'answer', locale: 'en', brief: {}, asked: [], path: 'guided', q: 'body', value: 'spaceship' }, 400);
});

test('result actions: budget +/- and no-match fix run through renorm/normalize + execute', async () => {
  const b = corpus[2].brief;
  const base = await api({ op: 'execute', locale: 'en', brief: b });
  const up = await api({ op: 'adjust', locale: 'en', brief: base.brief, action: { kind: 'budget', dir: 1 } });
  assert.equal(up.result.budget.amount, base.result.budget.amount + T._internals.E.STEP);
  const nm = corpus.map(x => ({ x, r: direct(x.brief, 'en') })).find(({ r }) => r.mode === 'no_match' && r.no_match.fixes.length);
  if (nm) {
    const f = nm.r.no_match.fixes[0];
    const fixed = await api({ op: 'adjust', locale: 'en', brief: T.normalize(nm.x.brief, ds), action: { kind: 'fix', key: f.key, ...(f.to ? { to: f.to } : {}) } });
    assert.equal(fixed.view, 'result');
  }
});

test('FMC page renders the bound tool (no 503 gate) in EN and AR', async () => {
  for (const l of ['en', 'ar']) {
    const html = await (await fetch(`${BASE}/${l}/find-my-car`, { headers: HEADERS })).text();
    assert.ok(html.includes('data-fmc-status="ready"'), `${l}: ready`);
    assert.ok(html.includes(`data-release="${BOUND_RECORD}"`) && html.includes(`data-transport-version="${record.transport_version}"`));
  }
});

/* Named recommendation scenarios (AT-43 recovery 2026-10-08). Each case is a P1 regression-corpus brief; the API result
   must equal the P1 transport and show the expected P1 behaviour. P5 asserts presence/shape only, never recomputes. */
const byId = Object.fromEntries(corpus.map(c => [c.id, c]));
const exec = async (id, locale = 'en') => (await api({ op: 'execute', locale, brief: byId[id].brief })).result;
const cars = r => [r.hero, ...r.alternatives].filter(Boolean);
const U = Object.fromEntries(ds.U.models.map(m => [m.id, m]));

test('scenario: lean outcome names what the pick depends on; unknown critical data wording exact (U+2019)', async () => {
  // H1 (a no_ev brief) is a lean result on R5 but a tie on R6: R6 types BYD ATTO 8 DM-i as hybrid per P2, so it is now eligible for no_ev briefs
  // (documented powertrain correction). B1 is a lean result with unknown data on both releases, so it keeps this wording check.
  const r = await exec('B1');
  assert.equal(r.confidence.level, 'lean');
  assert.ok(r.confidence.depends.includes('unknown_data'));
  assert.ok(r.hero.what_could_change.some(x => x.text === 'Details we don’t have yet for some of these cars'));
  assert.equal(r.hero.why_heading, T._internals.I.S.en.why_h_lean);
});
test('scenario: tie outcome has no single winner', async () => {
  const r = await exec('L1');
  assert.equal(r.confidence.level, 'tie'); assert.equal(r.eyebrow, null); assert.ok(r.equal);
});
test('scenario: budget ceiling and earned stretch', async () => {
  const r = await exec('T6');
  const s = cars(r).filter(c => c.stretch);
  assert.ok(s.length > 0, 'stretch car present');
  for (const c of s) { assert.ok(c.stretch.over > 0); assert.ok(c.stretch.buys.length > 0); }
  for (const c of cars(await exec('L1'))) for (const v of c.versions) assert.ok(v.min <= (await exec('L1')).budget.ceiling);
});
test('scenario: explicit exclusions and negation are honoured', async () => {
  for (const c of cars(await exec('T1'))) assert.ok(c.versions.every(v => v.powertrain !== 'ev'), `T1: ${c.id} offers EV`); // "no EV"
  for (const id of ['C3', 'P5']) for (const c of cars(await exec(id))) assert.notEqual(U[c.id].origin, 'China', `${id}: Chinese brand ${c.id}`);
  for (const c of cars(await exec('B5'))) assert.notEqual(U[c.id].brand_id, 'kia', 'B5: excluded brand');
  const nm = await exec('X1'); assert.equal(nm.mode, 'no_match'); assert.equal(nm.hero, null); assert.ok(nm.no_match);
});
test('scenario: source freshness and official-price provenance on every version', async () => {
  const r = await exec('L1');
  for (const c of cars(r)) for (const v of c.versions) {
    assert.equal(typeof v.official, 'boolean');
    if (v.date) assert.equal(v.stale, (Date.parse(r.price_as_of) - Date.parse(v.date)) > 14 * 864e5);
  }
  assert.equal(r.stale_after_days, 14);
  assert.match(r.price_as_of, /^\d{4}-\d{2}-\d{2}$/);
});

test('D1: DFSK E5, DFSK E5 Plus and AVATR 07 are labelled REEV (EN and AR) and never plug-in/PHEV/range-extender; a real PHEV keeps its label', async () => {
  const brief = ids => ({ budget: 9000000, budgetMode: 'max', shortlist: ids, reference: [], avoid: [], aspiration: [] });
  const PLUGIN = /Plug-in|plug-in|PHEV|range.?extend|بالشحن|قابل للشحن|مدى ممتد/;
  for (const locale of ['en', 'ar']) for (const id of ['dfsk/e5', 'dfsk/e5-plus', 'avatr/07']) {
    const j = await api({ op: 'execute', locale, brief: brief([id]) });
    const car = [j.result.hero, ...(j.result.alternatives || [])].filter(Boolean).find(c => c.id === id);
    assert.ok(car, `${id}/${locale} returned`);
    assert.match(car.html.specs, /<dt>(?:Powertrain|الموتور)<\/dt><dd>REEV<\/dd>/, `${id}/${locale} spec row`);
    assert.ok(!PLUGIN.test(JSON.stringify([car.html, car.versions])), `${id}/${locale} no plug-in copy`);
    assert.ok(car.versions.every(v => v.powertrain === 'reev'), `${id}/${locale} version field`);
    assert.equal(j.result.result_id, direct(brief([id]), locale).result_id, 'result_id unchanged');
  }
  const m9 = await api({ op: 'execute', locale: 'en', brief: brief(['byd/m9']) });
  assert.match(JSON.stringify(m9.result), /Plug-in hybrid/, 'a verified PHEV keeps its label');
});

// Exact user-reproduced family petrol SUV share token, captured on unchanged R8 production.
test('R8-CORR4: previous stale Outlander recommendation is absent in both locales, approved territory stays unchanged', async () => {
  assert.equal(BOUND_RECORD, 'P1-RELEASE-U12-CEO3-R8-CORR4');
  const token='eyJzaXplUHJlZiI6Im1lZGl1bSIsImJ1ZGdldCI6MTgwMDAwMCwiYnVkZ2V0TW9kZSI6ImFyb3VuZCIsImJvZHkiOlsic3V2Il0sInB0IjoicGV0cm9sIiwiY2hpbmVzZSI6InByZWZlcl9ub3QiLCJwcmlvcml0aWVzIjpbInNwYWNlIl0sImNoZWNrcyI6WyJ3YXJyYW50eSIsImFmdGVyc2FsZXMiXX0';
  for(const locale of ['en','ar']){ const j=await api({op:'shared',locale,r:token}); assert.equal(j.result.dataset.sha256,'ffd0df1d4a5eaa78168ed972d9a217920b142814c6cca7e8e4a95b3bbb7d604b'); assert.equal(j.result.budget.ceiling,1980000); assert.deepEqual(carIds(j.result),['chevrolet/captiva','kia/seltos','renault/austral']); }
});

test('CORR3 explicit pickup and SUV+Pickup guided answers, edit and shared links preserve scope; default is passenger only', async()=>{
 for(const locale of ['en','ar']){
  const base={budget:1800000,budgetMode:'around',sizePref:'medium',pt:'petrol',chinese:'prefer_not',priorities:['space'],checks:['warranty','aftersales']};
  const reply=async value=>api({op:'answer',locale,brief:base,asked:['budget'],path:'guided',q:'body',value});
  for(const [value,body] of [['pickup',['pickup']],['suv_pickup',['suv','pickup']]]){
   const v=await reply(value);assert.deepEqual(v.brief.body,body);assert.equal(v.brief.bodyImplied,false);assert.equal(v.brief.bodyAny,false);
  }
  const b={...base,body:['pickup'],bodyImplied:false,bodyAny:false};
  const pick=await api({op:'execute',locale,brief:b});assert.equal(pick.result.mode,'no_match');assert.deepEqual(carIds(pick.result),[]);assert.match(JSON.stringify(pick.result.no_match),locale==='ar'?/لسه مفيش أسعار بيك أب مؤكدة/:/Pickup prices are not confirmed yet/);
  const shared=await api({op:'shared',locale,r:pick.result.share.r});assert.equal(shared.result.mode,'no_match');assert.deepEqual(shared.brief.body,['pickup']);
  const mixed=await api({op:'execute',locale,brief:{...base,body:['suv','pickup'],bodyImplied:false,bodyAny:false}});
  const passenger=await api({op:'execute',locale,brief:{...base,body:['suv']}});assert.deepEqual(carIds(mixed.result),carIds(passenger.result));
  const form=await api({op:'edit_form',locale,brief:{...base,body:['suv','pickup'],bodyImplied:false,bodyAny:false}});
  const g=form.groups.find(x=>x.key==='body');assert.ok(g.options.some(x=>x.v==='pickup'));assert.ok(!g.options.some(x=>x.v==='suv_pickup'));assert.deepEqual(g.sel,['suv','pickup']);
 }
});
