import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
// P1 R8 candidate (bound to P2 7a9eb01). NOT yet wired into src/server/p1/release.ts: P5 binds it after acceptance. No tolerated price-disagreement list.
const root = path.resolve('p1-accepted/U12-CEO3-R8/buyer-decision');
const rec = JSON.parse(fs.readFileSync(path.join(root, 'release/P1-RELEASE-U12-CEO3-R8.json')));
const sha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
test('R8 record: bytes, versions, P2 input, immutable R5 untouched', (t) => {
  assert.equal(rec.p2_input.commit, '7a9eb01c0806bb78beb7ddbf5d370fc30cdd9bf0');
  for (const [k, f] of Object.entries(rec.files)) { const b = fs.readFileSync(path.resolve('p1-accepted/U12-CEO3-R8', f.path)); assert.equal(createHash('sha256').update(b).digest('hex'), f.sha256, k); assert.equal(b.length, f.bytes, k); }
  const T = createRequire(import.meta.url)(path.join(root, 'transport/reco.js'));
  assert.equal(T.ENGINE_VERSION, rec.engine_version); assert.equal(T.TRANSPORT_VERSION, 'T1.2-2026-11-03');
  assert.equal(T.loadAcceptedDataset(path.join(root, rec.dataset.path.replace('buyer-decision/', ''))).sha256, rec.dataset.content_sha256);
  assert.equal(T.ENGINE_VERSION, 'E6.2-2026-12-29');
  if (sha('data/registry/catalogue-serving.release.json') !== rec.p2_input.files['catalogue-serving.release.json']) t.diagnostic('web/data not yet rebound to P2 7a9eb01; P5 must rebind data and R8 in one change');
  for (const f of ['app/brief.js', 'app/i18n.js', 'app/present.js', 'app/redact.js', 'transport/reco.js']) assert.equal(sha(path.join(root, f)), sha(path.resolve('p1-accepted/U12-CEO3-R5/buyer-decision', f)), 'parser/copy/transport byte-identical to R5: ' + f);
});
test('R8 parity: every P2-accepted price and explicit version powertrain equals the P1 view; negative controls (no tolerated list)', (t) => {
  if (sha('data/registry/catalogue-serving.release.json') !== rec.p2_input.files['catalogue-serving.release.json']) return t.skip('web/data not rebound to 7a9eb01');
  const ds = path.join(root, 'datasets/U12-CEO3-R8-2026-12-29');
  const r = spawnSync(process.execPath, [path.join(root, 'tests/r8_parity.test.js'), ds, path.resolve('data/registry/catalogue-serving.release.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /1221\/1221/);
});
test('R8 E6.2: fully-electric brief lists only electric versions; control fails on E6.1', () => { const r = spawnSync(process.execPath, [path.join(root, 'tests/r8_ev_versions.test.js'), path.join(root, 'datasets/U12-CEO3-R8-2026-12-29')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout); });
test('R8 bilingual budget regression fixtures re-derive exactly', () => {
  const tmp = path.join(process.env.TMPDIR || '/tmp', 'r6fx.json');
  const r = spawnSync(process.execPath, [path.join(root, 'tests/r8_budget_regression.js'), path.resolve('p1-accepted/U12-CEO3-R5/buyer-decision/datasets/U12-CEO3-R5-2026-11-08'), path.join(root, 'datasets/U12-CEO3-R8-2026-12-29'), '--write', tmp], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout); assert.equal(fs.readFileSync(tmp, 'utf8'), fs.readFileSync(path.join(root, 'tests/fixtures/r8_budget_regression.fixtures.json'), 'utf8'));
});
for (const suite of ['buyer_scenarios', 'named_cars', 'ceo_failures']) test('R8 independent ' + suite, () => { const r = spawnSync(process.execPath, [path.join(root, 'tests', suite + '.test.js'), path.join(root, 'datasets/U12-CEO3-R8-2026-12-29')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout); });
