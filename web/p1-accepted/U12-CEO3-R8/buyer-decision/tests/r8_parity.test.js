// R6 parity and negative controls against the accepted P2 serving release. NO tolerated-disagreement list.
// node tests/r8_parity.test.js <R6 dataset dir> <P2 catalogue-serving.release.json>
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const T = require(path.join(ROOT, 'transport/reco.js')), E = T._internals.E;
const [dsdir, servPath] = process.argv.slice(2);
const ds = T.loadAcceptedDataset(dsdir), S = JSON.parse(fs.readFileSync(servPath, 'utf8'));
const by = Object.fromEntries(ds.U.models.map(m => [m.id, m]));
let n = 0; const bad = []; const ok = (c, msg) => { n++; if (!c) bad.push(msg); };
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const MAP = { petrol: ['petrol', false], gasoline: ['petrol', false], diesel: ['diesel', false], electric: ['ev', false], bev: ['ev', false], ev: ['ev', false], hybrid: ['hybrid', false], hev: ['hybrid', false], phev: ['hybrid', true], 'plug-in hybrid': ['hybrid', true], reev: ['hybrid', true], erev: ['hybrid', true] };
// 1. release gates (price, model year, version rows, official labels, holds, EN+AR rendered lists)
const g = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/gates/release_gates.js'), ROOT, dsdir, servPath], { encoding: 'utf8', maxBuffer: 1 << 26 });
const G = JSON.parse(g.stdout); ok(g.status === 0 && Object.values(G.failures).every(v => v === 0), 'release gates: ' + JSON.stringify(G.failures));
// 2. full price-set parity for EVERY P2-accepted model (all P2 version prices == all P1 version prices; no exceptions)
let accepted = 0, ptChecked = 0, ptExplicit = 0;
for (const e of [...S.entries, ...(S.market_additions || [])]) {
  const id = e.p1_id || e.identity, p = e.accepted && e.accepted.price; if (!p) continue; accepted++;
  const m = by[id]; ok(!!m && m.trims.length > 0, `${id}: accepted in P2 but no P1 price`); if (!m) continue;
  const a = [...new Set(p.trims && p.trims.length ? p.trims.map(t => t.price_egp) : [p.price_from])].sort((x, y) => x - y), b = [...new Set(m.trims.map(t => t.min))].sort((x, y) => x - y);
  ok(JSON.stringify(a) === JSON.stringify(b), `${id}: P2 ${a} vs P1 ${b}`);
  const cur = E.currentTrims(m); ok(cur.length && Math.min(...cur.map(t => t.min)) === p.price_from, `${id}: from-price ${cur.map(t => t.min)} vs P2 ${p.price_from}`);
  // 3. explicit P2 version powertrain == P1 version powertrain (matched on label + price)
  for (const t of p.trims || []) { const raw = String(t.powertrain || '').trim().toLowerCase(); if (!raw) continue; ptExplicit++;
    const x = m.trims.find(v => norm(v.label) === norm(t.label) && v.min === t.price_egp); const want = MAP[raw]; if (!x || !want) { ok(false, `${id}/${t.label}: cannot match P2 powertrain '${raw}'`); continue; }
    const plug = want[0] === 'hybrid' ? (want[1] || t.plug_in === true) : false; ptChecked++;
    ok(x.pt === want[0] && !!x.plugin === plug, `${id}/${t.label}: P1 ${x.pt}/${!!x.plugin} vs P2 ${raw}/${t.plug_in}`); }
}
ok(accepted === 276, `accepted P2 models = ${accepted}, expected 276`);
// 4. negative controls
const ALL = ds.U.models.flatMap(m => m.trims.map(t => ({ m, t })));
for (const { m, t } of ALL) if (/\b(REEV|EREV|PHEV|DM-?i|EM-?i|Hi4)\b/i.test(t.label || '')) ok(t.pt !== 'ev' && t.pt !== 'petrol' && t.pt !== 'diesel', `plug-in/hybrid label typed ${t.pt}: ${m.id}/${t.label}`);
for (const id of ['xpeng/g7', 'xpeng/x9', 'xpeng/gx']) { const m = by[id]; ok(m && !m.powertrains.includes('ev') && m.trims.every(t => t.pt === 'hybrid' && t.plugin === true), `${id}: REEV must be plug-in hybrid, never ev`); }
{ const m = by['xpeng/p7-plus']; ok(m.trims.find(t => /REEV/.test(t.label)).pt === 'hybrid' && m.trims.find(t => /REEV/.test(t.label)).plugin && m.trims.find(t => t.label === 'RWD Flagship EV').pt === 'ev', 'xpeng/p7-plus: EV version ev, REEV version plug-in hybrid'); }
{ const m = by['avatr/07']; ok(m && m.powertrains.join() === 'hybrid' && m.trims.length > 0 && m.trims.every(t => t.pt === 'hybrid' && t.plugin === true), 'avatr/07 REEV must be plug-in hybrid, never ev'); }
{ const m = by['byd/atto-8']; ok(m.powertrains.join() === 'hybrid' && m.trims.every(t => t.pt === 'hybrid' && t.plugin === true), 'byd/atto-8 DM-i must be a plug-in hybrid, never ev'); }
for (const id of ['rox/01', 'rox/adamas']) { const m = by[id]; ok(m.powertrains.join() === 'hybrid' && m.trims.every(t => t.pt === 'hybrid'), `${id}: ROX must be hybrid, never ev/BEV`); }
{ const m = by['rox/01']; ok(m.trims.filter(t => t.year == null).map(t => t.min).sort().join() === '3690000,3790000' && m.trims.filter(t => t.year === 2026).map(t => t.min).sort().join() === '3500000,3585000', 'rox/01: 3.69M/3.79M stay null-year, 3.5M/3.585M stay MY2026'); }
{ const m = by['rox/adamas']; ok(m.trims.every(t => t.year == null) && m.model_year == null, 'rox/adamas: no model year invented'); }
{ const m = by['soueast/s-06']; const hp = m.trims.find(t => t.label === 'Highline Plus 1.5L Turbo'); ok(hp && hp.min === 1390000 && hp.pt === 'petrol' && !hp.plugin, 's06 Highline Plus 1,390,000 petrol'); ok(m.trims.filter(t => t.pt === 'petrol').length === 3 && m.trims.filter(t => /PHEV/.test(t.label)).every(t => t.pt === 'hybrid' && t.plugin), 's06: 3 petrol + PHEV plug-in hybrid'); }
{ const m = by['honda/hr-v']; ok(m && m.trims.length === 0 && m.u === true, 'honda/hr-v: present, no price (dated introductory offer is not a list price)'); ok(!JSON.stringify(m).includes('1499000'), 'HR-V 1,499,000 offer is not on the honda/hr-v record'); }
for (const id of ['mg/4', 'mg/5', 'mg/7', 'mg/hs', 'mg/zs', 'mg/rx5']) ok(by[id].trims.every(t => t.official === true && t.year == null), `${id}: Mansour 17 Dec list is official, model year not invented`);
console.log(`r8 parity: ${n - bad.length}/${n} checks pass (${accepted} P2-accepted models, ${ptChecked}/${ptExplicit} explicit P2 version powertrains matched, no tolerated list)`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
