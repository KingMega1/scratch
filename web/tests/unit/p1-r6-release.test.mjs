import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
// P1 R6 candidate (bound to P2 58d7148). Vendored and verifiable; no longer the selected binding (R8). No tolerated price-disagreement list.
const root = path.resolve('p1-accepted/U12-CEO3-R6/buyer-decision');
const rec = JSON.parse(fs.readFileSync(path.join(root, 'release/P1-RELEASE-U12-CEO3-R6.json')));
const PINNED = path.resolve('tests/fixtures/p2-pinned/58d7148/catalogue-serving.release.json');
const sha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
test('R6 record: bytes, versions, P2 input, immutable R5 untouched', () => {
  assert.equal(rec.p2_input.commit, '58d7148fd7c7317b597f1322b4191101b1b611f9');
  // R6's P2 input (58d7148) is verified from a pinned byte copy; the served export is now P2 7a9eb01 (R8).
  assert.equal(sha(PINNED), rec.p2_input.files['catalogue-serving.release.json']);
  for (const [k, f] of Object.entries(rec.files)) { const b = fs.readFileSync(path.resolve('p1-accepted/U12-CEO3-R6', f.path)); assert.equal(createHash('sha256').update(b).digest('hex'), f.sha256, k); assert.equal(b.length, f.bytes, k); }
  const T = createRequire(import.meta.url)(path.join(root, 'transport/reco.js'));
  assert.equal(T.ENGINE_VERSION, rec.engine_version); assert.equal(T.TRANSPORT_VERSION, 'T1.2-2026-11-03');
  assert.equal(T.loadAcceptedDataset(path.join(root, rec.dataset.path.replace('buyer-decision/', ''))).sha256, rec.dataset.content_sha256);
  assert.equal(T.ENGINE_VERSION, 'E6.2-2026-12-29');
  for (const f of ['app/brief.js', 'app/i18n.js', 'app/present.js', 'app/redact.js', 'transport/reco.js']) assert.equal(sha(path.join(root, f)), sha(path.resolve('p1-accepted/U12-CEO3-R5/buyer-decision', f)), 'parser/copy/transport byte-identical to R5: ' + f);
});
test('R6 parity: every P2-accepted price and explicit version powertrain equals the P1 view; negative controls (no tolerated list)', () => {
  const ds = path.join(root, 'datasets/U12-CEO3-R6-2026-12-29');
  const r = spawnSync(process.execPath, [path.join(root, 'tests/r6_parity.test.js'), ds, PINNED], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /1215\/1215/);
});
test('R6 E6.2: fully-electric brief lists only electric versions; control fails on E6.1', () => { const r = spawnSync(process.execPath, [path.join(root, 'tests/r6_ev_versions.test.js'), path.join(root, 'datasets/U12-CEO3-R6-2026-12-29')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout); });
test('R6 bilingual budget regression fixtures re-derive exactly', () => {
  const tmp = path.join(process.env.TMPDIR || '/tmp', 'r6fx.json');
  const r = spawnSync(process.execPath, [path.join(root, 'tests/r6_budget_regression.js'), path.resolve('p1-accepted/U12-CEO3-R5/buyer-decision/datasets/U12-CEO3-R5-2026-11-08'), path.join(root, 'datasets/U12-CEO3-R6-2026-12-29'), '--write', tmp], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout); assert.equal(fs.readFileSync(tmp, 'utf8'), fs.readFileSync(path.join(root, 'tests/fixtures/r6_budget_regression.fixtures.json'), 'utf8'));
});
for (const suite of ['buyer_scenarios', 'named_cars', 'ceo_failures']) test('R6 independent ' + suite, () => { const r = spawnSync(process.execPath, [path.join(root, 'tests', suite + '.test.js'), path.join(root, 'datasets/U12-CEO3-R6-2026-12-29')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout); });
