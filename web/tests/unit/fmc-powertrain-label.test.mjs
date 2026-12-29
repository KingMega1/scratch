import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(file) { const mod = { exports: {} }; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { module: mod, exports: mod.exports, structuredClone, RegExp }, { filename: file }); return mod.exports; }
const G = load('src/server/recommendation/powertrain-label-guard.ts');
const J = x => JSON.stringify(x); // the guard runs in a vm context: compare structurally, not by prototype
const R = path.resolve('p1-accepted/U12-CEO3-R8/buyer-decision/');
const T = require(path.join(R, 'transport/reco.js')), ds = T.loadAcceptedDataset(path.join(R, 'datasets/U12-CEO3-R8-2026-12-29'));
const idx = JSON.parse(fs.readFileSync('data/registry/verified-powertrains.json', 'utf8')).models;
const run = (ids, locale, budget = 9000000) => T.execute(T.normalize({ budget, budgetMode: 'max', shortlist: ids, reference: [], avoid: [], aspiration: [] }, ds), ds, { locale });
const carsOf = r => [r.hero, ...(r.alternatives ?? [])].filter(Boolean);
const PLUGIN = /Plug-in|plug-in|PHEV|بالشحن|قابل للشحن|range.?extend|مدى ممتد/i;
const reevOnly = ds.U.models.filter(m => m.trims.some(t => t.plugin) && G.isVerifiedReev(idx[m.id])).map(m => m.id);

test('the verified-REEV class is exactly the P2 all-reev models that P1 flags plug-in', () => {
  for (const id of ['dfsk/e5', 'dfsk/e5-plus', 'avatr/07']) assert.ok(reevOnly.includes(id), id);
  for (const id of ['byd/m9', 'jaecoo/j7-phev', 'jaecoo/j8-phev', 'soueast/s-06', 'deepal/s-05', 'xpeng/p7-plus', 'haval/v7']) assert.ok(!reevOnly.includes(id), id + ' is not all-REEV');
  console.log('REEV_CLASS', reevOnly.join(','));
});
for (const locale of ['en', 'ar']) {
  test(locale + ': every verified-REEV model shows REEV and never plug-in/PHEV/range-extender copy (positive control: the raw P1 result has the plug-in label)', () => {
    let checked = 0;
    for (const id of reevOnly) {
      const raw = run([id], locale);
      if (!carsOf(raw).some(c => c.id === id)) continue;
      assert.match(JSON.stringify(raw), /Plug-in hybrid|هايبرد بالشحن/, id + ' raw result carries the P1 plug-in label (control)');
      const g = G.guardPowertrainLabel(raw, idx);
      const own = carsOf(g).filter(c => G.isVerifiedReev(idx[c.id]));
      const txt = JSON.stringify(own.map(c => [c.html, c.card, c.versions]));
      assert.ok(own.length && /<dt>(Powertrain|الموتور)<\/dt><dd>REEV<\/dd>/.test(own.map(c => c.html.specs).join('')), id + ' spec row says REEV');
      assert.ok(!PLUGIN.test(txt), id + ' no plug-in copy in own card: ' + (txt.match(PLUGIN) || [])[0]);
      assert.ok(carsOf(g).every(c => !G.isVerifiedReev(idx[c.id]) || (c.versions ?? []).every(v => v.powertrain !== 'plugin')), id + ' versions field');
      // nothing else moves
      assert.equal(g.result_id, raw.result_id); assert.equal(J(carsOf(g).map(c => c.id)), J(carsOf(raw).map(c => c.id))); assert.equal(g.mode, raw.mode);
      assert.equal(J(carsOf(g).map(c => c.versions.map(v => [v.label, v.min]))), J(carsOf(raw).map(c => c.versions.map(v => [v.label, v.min]))));
      checked++;
    }
    assert.ok(checked >= 3, 'at least DFSK E5, E5 Plus and AVATR 07 were exercised, got ' + checked);
  });
  test(locale + ': comparison table changes only the REEV cars\' own cells; PHEV and mixed cars keep their label (negative controls)', () => {
    const raw = run(['dfsk/e5', 'byd/m9', 'jaecoo/j7-phev'], locale);
    const g = G.guardPowertrainLabel(raw, idx), cs = carsOf(raw);
    const cell = (html, i) => { const row = html.match(/<tr><th scope="row">(?:Powertrain|الموتور)<\/th>(.*?)<\/tr>/s)[1]; return [...row.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(m => m[1])[i]; };
    cs.forEach((c, i) => {
      const before = cell(raw.compare_html, i), after = cell(g.compare_html, i);
      if (G.isVerifiedReev(idx[c.id])) assert.equal(after, 'REEV', c.id); else { assert.equal(after, before, c.id + ' untouched'); assert.match(after, /Plug-in hybrid|هايبرد بالشحن/); }
    });
    for (const c of carsOf(g)) if (!G.isVerifiedReev(idx[c.id])) assert.equal(J(c), J(carsOf(raw).find(x => x.id === c.id)), c.id + ' card untouched');
  });
}
test('mixed (reev + ev) and unverified models are never relabelled; wrong-shape input is a no-op', () => {
  const html = '<dl><div><dt>Powertrain</dt><dd>Plug-in hybrid</dd></div></dl>';
  const r = { hero: { id: 'x/mixed', html: { specs: html, detail: html }, versions: [{ powertrain: 'plugin' }] }, alternatives: [], compare_html: '' };
  for (const trims of [[{ pt: 'reev' }, { pt: 'ev' }], [{ pt: 'reev' }, { pt: 'phev' }], [{ pt: null }], []]) assert.equal(J(G.guardPowertrainLabel(r, { 'x/mixed': { trims } })), J(r));
  assert.equal(J(G.guardPowertrainLabel(r, {})), J(r));
  const ok = G.guardPowertrainLabel(r, { 'x/mixed': { trims: [{ pt: 'reev' }, { pt: 'reev' }] } });
  assert.match(ok.hero.html.specs, /<dd>REEV<\/dd>/); assert.equal(ok.hero.versions[0].powertrain, 'reev');
  // only a whole-value match is replaced: a combined value is left as released
  const combo = { hero: { id: 'x/a', html: { specs: '<dt>Powertrain</dt><dd>Hybrid, Plug-in hybrid</dd>' } }, alternatives: [] };
  assert.equal(J(G.guardPowertrainLabel(combo, { 'x/a': { trims: [{ pt: 'reev' }] } })), J(combo));
  assert.equal(JSON.stringify(r).includes('Plug-in hybrid'), true, 'input is not mutated');
});
test('source: the label guard is applied to every FMC result after the power guard', () => {
  const s = fs.readFileSync('src/server/recommendation/fmc.ts', 'utf8');
  assert.match(s, /result: labelGuarded\(guardPower\(r, ds\.U\.models\)\)/);
  assert.match(s, /selectedBinding\(\)\.record === 'P1-RELEASE-U12-CEO3-R5' \? r : guardPowertrainLabel\(r, PT_INDEX\)/);
});
