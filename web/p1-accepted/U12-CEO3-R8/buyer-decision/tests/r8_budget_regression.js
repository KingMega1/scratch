// R6 bilingual (EN/AR) buyer-budget regression: what Find My Car returns for the models whose recommendation data changed in R6.
// node tests/r8_budget_regression.js <R5 dataset dir> <R6 dataset dir> [--write fixtures.json]
// For every brief, in EN and AR, it runs the released transport on R5 and on R6 and records the cars shown, their versions (label, price, powertrain)
// and the result mode. Asserts the R6 expectations; the R5 column is the "before" record. No engine change.
'use strict';
const fs = require('fs'), path = require('path');
const T = require(path.join(__dirname, '..', 'transport/reco.js')), E = T._internals.E;
const [d5, d6] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const W = process.argv.includes('--write') ? process.argv[process.argv.indexOf('--write') + 1] : null;
const ds5 = T.loadAcceptedDataset(d5), ds6 = T.loadAcceptedDataset(d6);
const DEF = { budget: { budget: 1500000, budgetMode: 'around' }, size: { sizePref: 'medium' }, pt: { pt: 'open' }, chinese: { chinese: 'open' }, usage: { usage: 'mixed' },
  priorities: { priorities: [] }, drive: { drive4: false }, attraction: { attraction: 'size' }, body: { body: ['suv'] }, seats: { seats: 5 } };
function run(text, ds, answers = {}) {
  const locale = /[؀-ۿ]/.test(text) ? 'ar' : 'en';
  let b = T.understand(text, ds, { locale }); const asked = [];
  for (let q, g = 0; (q = T.nextQuestion(b, asked, ds)) && g < 12; g++) { asked.push(q); b = T.mergeAnswer(b, answers[q] || DEF[q] || {}, ds); }
  b = T.normalize(b, ds);
  const o = T.execute(b, ds, { locale, asOf: '2026-12-29' }), by = Object.fromEntries(ds.U.models.map(m => [m.id, m]));
  const cars = [o.hero, ...(o.alternatives || [])].filter(Boolean);
  return { mode: o.mode, parsed: { pt: b.pt, ptNo: b.ptNo || [], budget: b.budget, budgetMin: b.budgetMin || null, budgetMode: b.budgetMode },
    cars: cars.map(c => ({ id: c.id, versions: (c.versions || []).map(v => `${v.label}=${v.min}${v.year ? '/MY' + v.year : ''}/${v.powertrain}${v.official ? '' : '/market'}`) })), spend_less: o.spend_less ? o.spend_less.id : null,
    named: (o.named || o.unknown_price || null) && JSON.stringify(o.named || o.unknown_price).slice(0, 160) };
}
// each: id, EN text, AR text, answers, expectations on R6 (fn returns [ok, why])
const has = (r, id) => r.cars.some(c => c.id === id);
const ver = (r, id) => (r.cars.find(c => c.id === id) || { versions: [] }).versions.join(' | ');
const A_EV = { pt: { pt: 'open' }, body: { body: ['hatch', 'suv', 'sedan'] } };
const BRIEFS = [
  { id: 'mg4-890k', en: 'MG 4 electric, budget 900k', ar: 'إم جي 4 كهرباء بميزانية 900 ألف', ans: { body: { body: ['hatch'] } },
    r6: r => [!/=1200000|=1400000/.test(JSON.stringify(r.cars.filter(c => c.id === 'mg/4'))) && /Urban Comfort=890000/.test(JSON.stringify(r)), 'MG4 shown at P2 Mansour 890,000, never 1,200,000/1,400,000'] },
  { id: 'mg4-974k', en: 'MG 4 electric, max 1M', ar: 'إم جي 4 كهرباء بحد أقصى مليون', ans: { body: { body: ['hatch', 'suv'] } },
    r6: r => [!/Standard=1200000|Luxury=1400000/.test(JSON.stringify(r.cars)), 'no stale MG4 1.2M/1.4M price shown'] },
  { id: 'mg4-1.3m', en: 'MG 4 electric, budget 1.3M', ar: 'إم جي 4 كهرباء بميزانية 1.3 مليون', ans: { body: { body: ['hatch'] } },
    r6: r => [!/=1200000|=1400000/.test(JSON.stringify(r.cars.filter(c => c.id === 'mg/4'))), 'MG4 never priced 1.2M/1.4M at 1.3M budget'] },
  { id: 'rox-01-3.6m', en: 'ROX 01, budget 3.6M', ar: 'ROX 01 بميزانية 3.6 مليون', ans: {},
    r6: r => [/rox\/01/.test(JSON.stringify(r.cars.map(c => c.id))) && !/=3690000|=3790000/.test(JSON.stringify(r.cars.filter(c => c.id === 'rox/01'))) && !/rox\/01.*\/ev/.test(JSON.stringify(r.cars)), 'ROX 01 shown from the MY2026 versions only (3.5M/3.585M); null-year 3.69M/3.79M observations not promoted; hybrid, never ev'] },
  { id: 'rox-named', en: 'ROX Adamas, budget 4.3M', ar: 'روكس أداماس بميزانية 4.3 مليون', ans: {},
    r6: r => [!/=3750000|=3850000/.test(JSON.stringify(r)), 'named ROX Adamas not at stale prices'] },
  { id: 's06-petrol-1.39m', en: 'petrol SUV around 1.39M, Soueast S06', ar: 'سيارة بنزين ساوايست إس 06 في حدود 1.39 مليون', ans: { pt: { pt: 'petrol' }, body: { body: ['suv'] } },
    r6: r => [has(r, 'soueast/s-06') ? /Highline Plus 1\.5L Turbo=1390000\/MY2027\/petrol/.test(ver(r, 'soueast/s-06')) && !/PHEV/.test(ver(r, 'soueast/s-06')) : true, 'S06 petrol brief: Highline Plus 1.39M typed petrol, PHEV never listed'] },
  { id: 's06-nohybrid', en: 'SUV around 1.4M, no hybrid', ar: 'عربية عالية في حدود 1.4 مليون مش هايبرد', ans: { pt: { pt: 'petrol' }, body: { body: ['suv'] } },
    r6: r => [!/PHEV|\/plugin|\/hybrid/.test(JSON.stringify(r.cars.filter(c => c.id === 'soueast/s-06'))), 'no hybrid/PHEV S06 version for a petrol-only buyer'] },
  { id: 'hrv-named', en: 'Honda HR-V, budget 1.5M', ar: 'هوندا HR-V بميزانية 1.5 مليون', ans: {},
    r6: r => [!has(r, 'honda/hr-v') && !/1499000/.test(JSON.stringify(r)), 'HR-V never recommended or priced (dated introductory offer is not a list price)'] },
  { id: 'ev-1.5m', en: 'fully electric SUV around 2M', ar: 'عربية كهربا بالكامل في حدود 2 مليون', ans: { body: { body: ['suv'] } },
    r6: r => [!/xpeng\/(g7|x9|gx)|byd\/atto-8/.test(JSON.stringify(r.cars.map(c => c.id))) , 'fully electric: no REEV (G7/X9/GX) or DM-i (ATTO 8) car'] },
  { id: 'no-ev-atto8', en: 'BYD ATTO 8, budget 2.9M, not electric', ar: 'بي واي دي أتو 8 بميزانية 2.9 مليون مش كهربا', ans: { pt: { pt: 'no_ev' }, body: { body: ['suv'] } },
    r6: r => [has(r, 'byd/atto-8') && /DMi Ultra=2899900\/MY2027\/(hybrid|plugin)/.test(ver(r, 'byd/atto-8')), 'BYD ATTO 8 DM-i is eligible for a not-electric buyer (R5 mislabelled it ev)'] },
  { id: 'xpeng-x9-reev', en: 'XPENG X9, budget 3.7M, not electric', ar: 'إكس بينج X9 بميزانية 3.7 مليون مش كهربا', ans: { pt: { pt: 'no_ev' }, body: { body: ['suv'] } },
    r6: r => [has(r, 'xpeng/x9') && /Flagship Super REEV=3649000\/\w*\/plugin/.test(ver(r, 'xpeng/x9').replace('MY','/').replace(/\/\//g,'/')) || has(r, 'xpeng/x9') && /plugin/.test(ver(r, 'xpeng/x9')), 'XPENG X9 REEV is a plug-in hybrid, eligible for a not-electric buyer, never ev'] },
  { id: 'avatr07-fully-electric', en: 'fully electric SUV around 2.5M', ar: 'عربية كهربا بالكامل في حدود 2.5 مليون', ans: { body: { body: ['suv'] } },
    r6: r => [!has(r, 'avatr/07'), 'AVATR 07 (REEV) never returned to a fully-electric brief'] },
  { id: 'avatr07-not-electric', en: 'AVATR 07, budget 2.5M, not electric', ar: 'AVATR 07 بميزانية 2.5 مليون مش كهربا', ans: { pt: { pt: 'no_ev' }, body: { body: ['suv'] } },
    r6: r => [has(r, 'avatr/07') && /RWD Luxury=2290000\/MY2027\/(plugin|hybrid)/.test(ver(r, 'avatr/07')), 'AVATR 07 REEV eligible for a not-electric brief, typed plug-in hybrid, never ev'] },
];
const out = []; let fails = 0, n = 0;
for (const B of BRIEFS) for (const lang of ['en', 'ar']) {
  const text = B[lang];
  const before = run(text, ds5, B.ans), after = run(text, ds6, B.ans);
  const [ok, why] = B.r6(after); n++; if (!ok) { fails++; console.log(`FAIL ${B.id} ${lang}: ${why}\n  after=${JSON.stringify(after.cars)}`); }
  out.push({ id: B.id, lang, text, expect: why, pass: ok, before, after });
}
if (W) fs.writeFileSync(W, JSON.stringify({ r5: path.basename(d5), r6: path.basename(d6), asOf: '2026-12-29', note: 'before = R5 dataset, after = R6 dataset; same released engine/transport; Browse and detail are served by P5 straight from P2 58d7148 and are not part of this file.', cases: out }, null, 1) + '\n');
console.log(`r8 budget regression: ${n - fails}/${n} expectations pass (${BRIEFS.length} briefs x EN/AR)`); process.exit(fails ? 1 : 0);
