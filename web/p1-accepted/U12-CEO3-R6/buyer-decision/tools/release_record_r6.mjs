// Writes release/P1-RELEASE-U12-CEO3-R6.json from the files in this directory (hashes of what is committed). node tools/release_record_r6.mjs <p2 input dir> <p1 source commit or "p5-vendored">
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [p2, note] = process.argv.slice(2); const VER = 'U12-CEO3-R6-2026-12-29';
const h = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), at = f => ({ path: `buyer-decision/${f}`, sha256: h(path.join(ROOT, f)), bytes: fs.statSync(path.join(ROOT, f)).size });
const T = require(path.join(ROOT, 'transport/reco.js')), ds = T.loadAcceptedDataset(path.join(ROOT, 'datasets', VER));
const S = JSON.parse(fs.readFileSync(path.join(p2, 'catalogue-serving.release.json'), 'utf8'));
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets', VER, 'R6-GATES.json'), 'utf8')), A = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets', VER, 'P2-PRICE-AGREEMENT.json'), 'utf8'));
const rec = {
  record: 'P1-RELEASE-U12-CEO3-R6', status: 'CANDIDATE (not accepted: needs the release authority)', created: '2026-12-29', owner: 'P1', task: 'P1-R6-20261229',
  supersedes_for_binding: 'P1-RELEASE-U12-CEO3-R5 (R5 stays vendored, immutable, byte-unchanged)', repo: 'KingMega1/scratch',
  engine_version: T.ENGINE_VERSION, transport_version: T.TRANSPORT_VERSION, schema: T.SCHEMA, engine_unchanged_from_R5: true,
  universe_version: VER,
  dataset: { id: `${VER}/recommendation_view`, path: `buyer-decision/datasets/${VER}`, file_sha256: h(path.join(ROOT, 'datasets', VER, 'recommendation_view.json')), manifest_sha256: h(path.join(ROOT, 'datasets', VER, 'manifest.json')), content_sha256: ds.sha256, identities: JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets', VER, 'manifest.json'), 'utf8')).identities, models_in_universe: ds.U.meta.models_in_universe },
  p2_input: { commit: '58d7148fd7c7317b597f1322b4191101b1b611f9', branch: 'claude/carindex-buyer-vehicle-data-97yinp', release_id: S.release_id, revision: S.revision,
    files: Object.fromEntries(['catalogue-serving.release.json', 'market_universe.json', 'registration_models.csv', 'u11_models.csv', 'arabic_names.csv', 'u11_prices.csv'].map(f => [f, h(path.join(p2, f))])),
    paths_in_p2: { 'catalogue-serving.release.json': 'vehicle-data/views/', 'market_universe.json': 'vehicle-data/config/', 'registration_models.csv': 'vehicle-data/inputs/', 'u11_models.csv': 'vehicle-data/registry/', 'arabic_names.csv': 'vehicle-data/registry/', 'u11_prices.csv': 'vehicle-data/registry/' } },
  builder: { path: 'buyer-decision/tools/build_u12.mjs', base_commit: 'a3fe98fab4cda8137d29507035fa405910338fc8 (R5 builder; reproduced R5 view byte-identically from 723748d: 649bc8e5...)', sha256: h(path.join(ROOT, 'tools/build_u12.mjs')),
    r6_changes: ['P2 per-version powertrain/plug_in (accepted.price.trims[]) is applied to the P1 version (reversible CI_P2_VERSION_PT=0)', 'u11_prices.csv rows of kind=offer (dated introductory offers) never become a price (CI_SKIP_OFFERS=0 reverts)', 'a version label naming REEV/EREV/PHEV/DM-i/EM-i/Hi4 that P2 did not type is never served as fully electric (CI_LABEL_PLUGIN_EV=0 reverts)'] },
  price_agreement: { check: 'vehicle-data/scripts/check_p1_price_agreement.py + tools/gates/release_gates.js + tests/r6_parity.test.js', p2_accepted_models: A.p2_accepted_models_in_p1, disagreements: A.disagree, tolerated_list: 'NONE', gates: G.failures },
  files: { engine: at('app/engine.js'), parser: at('app/brief.js'), copy_i18n: at('app/i18n.js'), presentation_extracted: at('app/present.js'), browser_app: at('app/app.js'), redaction: at('app/redact.js'), tracking: at('app/track.js'), transport: at('transport/reco.js'), schema: at('transport/ci.reco.v1.schema.json'), dataset_manifest: at(`datasets/${VER}/manifest.json`), dataset_view: at(`datasets/${VER}/recommendation_view.json`) },
  open_items: ['ceo_failures 134/135: "ev: non-electric version shown" (deepal/s-05 now typed REEV + BEV; engine E6.1 shows every in-budget version of a model that has any EV version to a fully-electric buyer). Not weakened; needs a P1 engine/CEO decision.', 'lexus/lx600 LX600 versions: P2 gives no per-version powertrain (R5 inferred petrol from a single-powertrain model); R6 leaves it unknown', 'browser-vs-transport equivalence not run (no Playwright in this environment)'],
  production_deployment: 'none by P1', note,
};
fs.mkdirSync(path.join(ROOT, 'release'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'release/P1-RELEASE-U12-CEO3-R6.json'), JSON.stringify(rec, null, 1) + '\n'); console.log('record written', rec.dataset.file_sha256.slice(0, 12), rec.dataset.content_sha256.slice(0, 12));
