// E6.2 control: a fully-electric brief lists only fully electric versions. Fails on the E6.1 engine (the same file with the two E6.2 lines removed).
// node tests/r6_ev_versions.test.js <R6 dataset dir>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const T = require(path.join(ROOT, 'transport/reco.js')), ds = T.loadAcceptedDataset(process.argv[2]);
const src = fs.readFileSync(path.join(ROOT, 'app/engine.js'), 'utf8');
let fixed = 0; const mut = src.split('\n').map(l => (/^\s*(if \(b\.pt === 'ev' && (tr|okTr)\.some)/.test(l) ? (fixed++, '') : l)).join('\n');
const tmp = path.join(os.tmpdir(), 'engine_e61_mut.js'); fs.writeFileSync(tmp, mut);
const by = Object.fromEntries(ds.U.models.map(m => [m.id, m]));
function scan(E) { let shown = 0, bad = []; const mixed = new Set();
  for (const body of [['suv'], ['sedan'], ['hatch'], ['suv', 'sedan', 'hatch', 'mpv']]) for (let B = 800000; B <= 6000000; B += 200000) {
    let b = T.understand('fully electric car', ds, { locale: 'en' });
    b = T.normalize(T.mergeAnswer(b, { budget: B, budgetMode: 'around', body, sizePref: 'medium', chinese: 'open', usage: 'mixed', priorities: [], drive4: false, attraction: 'size', seats: 5, pt: 'ev' }, ds), ds);
    if (b.pt !== 'ev') continue; const r = E.recommend(ds.U, b);
    for (const c of [r.hero, ...(r.alts || []), ...(r.shortlist || [])].filter(Boolean)) { const m = by[c.id]; if (!m || !new Set(m.trims.map(t => t.pt)).has('ev') || new Set(m.trims.map(t => t.pt)).size < 2) continue; mixed.add(c.id);
      for (const v of c.fit || []) { shown++; if (v.pt !== 'ev') bad.push(`${c.id}/${v.label}:${v.pt}`); } } }
  return { shown, bad: [...new Set(bad)], mixed: [...mixed] }; }
const real = scan(T._internals.E);
const old = scan(require(tmp));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
ok(fixed === 2, 'E6.2 lines located in engine (found ' + fixed + ')');
ok(real.shown > 0 && real.bad.length === 0, 'E6.2: non-electric version listed to a fully-electric buyer: ' + real.bad);
ok(old.bad.length > 0, 'negative control: the E6.1 engine must list a non-electric version (found none, control is not discriminating)');
console.log(`r6 ev versions: ${3 - fails}/3 checks pass; E6.2 ${real.shown} fit versions on ${real.mixed.length} mixed models, 0 non-ev; E6.1 control leaks: ${old.bad.slice(0, 4).join(', ')}`);
process.exit(fails ? 1 : 0);
