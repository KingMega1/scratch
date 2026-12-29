// Exact rebuild + parity check for P1 R6. Usage (from this buyer-decision dir):
//   node tools/rebuild_r8.mjs <dir with the six P2 input files from data commit 58d7148>
// Verifies the P2 input hashes against the release record, rebuilds the dataset TWICE (byte-identical), compares with the committed
// dataset hashes, then runs the R6 parity test and the release gates. Exit 1 on any mismatch. Rewrites the dataset in place (git diff must stay clean).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import cp from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rec = JSON.parse(fs.readFileSync(path.join(ROOT, 'release/P1-RELEASE-U12-CEO3-R8.json'), 'utf8'));
const p2 = process.argv[2]; if (!p2) { console.error('usage: rebuild_r8.mjs <p2 input dir>'); process.exit(2); }
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
for (const [f, h] of Object.entries(rec.p2_input.files)) say(sha(path.join(p2, f)) === h, `P2 input ${f} sha256 ${h.slice(0, 12)}`);
const ds = path.join(ROOT, 'datasets', rec.universe_version), runs = [];
for (let i = 1; i <= 2; i++) {
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/build_u12.mjs'), p2, rec.p2_input.commit], { env: { ...process.env, CI_VERSION: rec.universe_version }, encoding: 'utf8' });
  say(r.status === 0, `build ${i} exit ${r.status}`);
  runs.push({ view: sha(path.join(ds, 'recommendation_view.json')), manifest: sha(path.join(ds, 'manifest.json')) });
}
say(runs[0].view === runs[1].view && runs[0].manifest === runs[1].manifest, 'rebuild twice: identical view and manifest');
say(runs[0].view === rec.dataset.file_sha256, `view file sha256 == record (${runs[0].view.slice(0, 12)})`);
say(runs[0].manifest === rec.dataset.manifest_sha256, `manifest sha256 == record (${runs[0].manifest.slice(0, 12)})`);
const T = (await import('node:module')).createRequire(import.meta.url)(path.join(ROOT, 'transport/reco.js'));
say(T.loadAcceptedDataset(ds).sha256 === rec.dataset.content_sha256, `content sha256 == record (${rec.dataset.content_sha256.slice(0, 12)})`);
const par = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests/r8_parity.test.js'), ds, path.join(p2, 'catalogue-serving.release.json')], { encoding: 'utf8' });
console.log(par.stdout.trim()); say(par.status === 0, 'R6 parity + negative controls');
process.exit(bad ? 1 : 0);
