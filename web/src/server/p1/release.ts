import 'server-only';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/* P1 release binding — record P1-RELEASE-T1 (P1-TRANSPORT-01), per buyer-decision/transport/P5-INTEGRATION.md §5.
   The vendored files under web/p1-release/ are byte-identical to the release (scripts/vendor-p1-release.mjs).
   On first use: verify the release record itself, then every file's sha256/bytes against it, then the transport's
   ENGINE/TRANSPORT versions, then the dataset's universe and content hash. Any failure => FMC is refused (no fallback). */

// P1-RELEASE-T1: the production binding until 5 Nov 2026. Kept vendored and tested (explicit binding argument only).
export const BOUND = {
  record: 'P1-RELEASE-T1',
  record_commit: '090edb4680a8a228d8b1fe8043b4700dfca248ee',
  record_sha256: '012e5c4bd0fed5582bae54688daf9c39a125f3823d50f8dacc49b25ba5f9a209',
  transport_commit: '49b73a5379735d59ba74c65425f48b02ddf18ca7',
  engine_version: 'E6-2026-09-28',
  transport_version: 'T1-2026-10-07',
  schema: 'ci.reco.v1',
  // P1's authoritative recommendation universe (283 models on sale, 393 in the view). Not the website browse projection.
  universe_version: 'U11-2026-09-26',
  dataset_id: 'U11-2026-09-26/recommendation_view',
  dataset_content_sha256: '5348da5721f049d3befb1e6c8159ecdf0bfd8ed273916da95ee158ba804934e2',
  // P3 Version 7 — approved with the P1 final semantic gate (BLOCKER: PASS, P1 SEMANTIC RELEASE: YES).
  p3_artifact: '1791369522-eecc',
} as const;

/* P1-RELEASE-U12-CEO3-R5 — ACCEPTED by the CEO (release authority) 2026-11-08, record commit a3fe98f (source ba2120d).
   Built on P2 723748d (release P2-CEO-CONFIRMED-20261102-R1, revision cddfe91b3287, serving sha256 02139f41…), which is
   exactly the serving release P5 serves alongside it. Selected in every build. Production (carindexed.com) still runs the
   R4 deployment (P5 f386e95, P1 R4 22c5fe3 + P2 3b4b5ef) until a separate production GO deploys this pair.
   P1-RELEASE-T1 stays vendored and tested but is not selectable at runtime. Never follows a moving P1 branch. */
export const ACCEPTED_R5 = {
  record: 'P1-RELEASE-U12-CEO3-R5',
  record_commit: 'a3fe98fab4cda8137d29507035fa405910338fc8',
  record_sha256: 'e4f19c1c252b5efbdf514d5a09ca66c5c496c315ef93799625d18319f38e48b5',
  transport_commit: 'ba2120d16b69a54524d9cb4176e8fd4fd763c8c0',
  engine_version: 'E6.1-2026-10-14', transport_version: 'T1.2-2026-11-03',
  schema: 'ci.reco.v1', universe_version: 'U12-CEO3-R5-2026-11-08',
  dataset_id: 'U12-CEO3-R5-2026-11-08/recommendation_view',
  dataset_content_sha256: 'b136d0e66fd9dda89c31c0ac5c46116d090a68f0756baa2e99e08f8da2b0046a',
  p2_commit: '723748dfd32a7b88ef56b3bc55893fdd19ed7a0c', p2_serving_sha256: '02139f4146067089942fcdcc945e4008ad567a12095f84a3f0fc993c1c4f3a81',
  p3_artifact: 'R5-ACCEPTED-2026-11-08',
} as const;
export const ACCEPTED_R5_ROOT = 'p1-accepted/U12-CEO3-R5';
/* P1-RELEASE-U12-CEO3-R6 — vendored from p1-r6-20261229 @ 6514ca7 (record sha256 below; VENDORED.json). Built on P2 58d7148 (serving sha256 da7f1724…),
   exactly the serving release P5 serves. Engine E6.2-2026-12-29 (R5: E6.1): a fully-electric brief lists only fully electric versions; parser, copy,
   transport and schema are byte-identical to R5. The record's own status is CANDIDATE (release authority acceptance pending): that status is pinned
   here so the binding fails if the record changes. R5 stays vendored and immutable; ACCEPTED_R5 is kept for its tests and as the rollback binding. */
export const ACCEPTED_R6 = {
  record: 'P1-RELEASE-U12-CEO3-R6',
  record_status: 'CANDIDATE (not accepted: needs the release authority)',
  record_sha256: 'f8315f88868ef706a5dd8b7970be498822ccd332a0cdf0fc4ee8152a180dbd53',
  engine_version: 'E6.2-2026-12-29', transport_version: 'T1.2-2026-11-03',
  schema: 'ci.reco.v1', universe_version: 'U12-CEO3-R6-2026-12-29',
  dataset_id: 'U12-CEO3-R6-2026-12-29/recommendation_view',
  dataset_content_sha256: '96acffe7b7218afff27b5647c3b3fedad4bfb3db17b2d9bd6efb6d95ebac0f81',
  p2_commit: '58d7148fd7c7317b597f1322b4191101b1b611f9', p2_serving_sha256: 'da7f172407b9600cc2e45d4d75a85dec77c8fb1801e71a1c753f93cfd8de8835',
} as const;
export const ACCEPTED_R6_ROOT = 'p1-accepted/U12-CEO3-R6';
/* P1-RELEASE-U12-CEO3-R8 — vendored from p1-r8-20261229 @ b953a76 (record sha256 below; VENDORED.json). Built on P2 7a9eb01 (waves 2+3; serving sha256 51aa73f1…,
   revision eddc816bc88f), exactly the serving release P5 serves. Engine E6.2 unchanged. R6->R8: DFSK E5/E5 Plus REEV plug-in flag (P1 convention; the site adds no
   plug-in/range-extender copy), Nissan Qashqai FWD, AVATR 07 (all versions ev -> hybrid/REEV with plug-in flag). Record status is CANDIDATE (release authority
   acceptance pending) and is pinned here. R5 and R6 stay vendored and immutable and verifiable (R6 against its own pinned P2 58d7148 copy). */
export const ACCEPTED_R8 = {
  record: 'P1-RELEASE-U12-CEO3-R8',
  record_status: 'CANDIDATE (not accepted: needs the release authority)',
  record_sha256: '3a3f76d3dd6e9868f1a343312c93d73ec3999a746034e1ebc67cb064dc0a34d5',
  engine_version: 'E6.2-2026-12-29', transport_version: 'T1.2-2026-11-03',
  schema: 'ci.reco.v1', universe_version: 'U12-CEO3-R8-2026-12-29',
  dataset_id: 'U12-CEO3-R8-2026-12-29/recommendation_view',
  dataset_content_sha256: '03af46682f659307ffa3307a5ed5cfe51364947677f3e088372caf462e97cee0',
  p2_commit: '7a9eb01c0806bb78beb7ddbf5d370fc30cdd9bf0', p2_serving_sha256: '51aa73f12445f5e3cf9e86d5de76eb90c64aa61b0450c90af323c2ab64c5008e',
} as const;
export const ACCEPTED_R8_ROOT = 'p1-accepted/U12-CEO3-R8';
/* Exact audited R8 correction: one unknown-price hold and bilingual around-budget copy. R8 stays immutable. */
export const ACCEPTED_R8_CORR1 = {
  ...ACCEPTED_R8,
  record: 'P1-RELEASE-U12-CEO3-R8-CORR1',
  record_sha256: 'bda0cab538c50889df1f5c7a0eb34b510cb6ef6cef4a14b32211e31507449d02',
  universe_version: 'U12-CEO3-R8-CORR1-2026-12-31',
  dataset_id: 'U12-CEO3-R8-CORR1-2026-12-31/recommendation_view',
  dataset_content_sha256: 'cf78ff20d125bbca315525fad3c2a73ea1d188f8608dc5a3d0711d89fbcace72',
} as const;
export const ACCEPTED_R8_CORR1_ROOT = 'p1-accepted/U12-CEO3-R8-CORR1';
/* Exact independently reviewed local CORR2 candidate; remote release approval remains separate. */
export const ACCEPTED_R8_CORR2 = {
  ...ACCEPTED_R8_CORR1,
  record: 'P1-RELEASE-U12-CEO3-R8-CORR2',
  record_sha256: '8cceb955d0f269ea2b111c9fd0226431e3d063703b02e9b5190d8e6b6addea3e',
  engine_version: 'E6.3-2026-12-31',
  universe_version: 'U12-CEO3-R8-CORR2-2026-12-31',
  dataset_id: 'U12-CEO3-R8-CORR2-2026-12-31/recommendation_view',
  dataset_content_sha256: '99ee6b84eec8b7f90c3819ef45f710dfba1695d395e5a205d10e44e65211bc7b',
  p2_revision: 'be08d092efe2',
  p2_serving_sha256: 'c2e724b34973589054310f92be6916ffa1f7e2c3470710b3cd86d441be8b777d',
} as const;
export const ACCEPTED_R8_CORR2_ROOT = 'p1-accepted/U12-CEO3-R8-CORR2';
/* Independently accepted CORR3 candidate, exact local W3 V2 public P2 input. Production approval separate. */
export const ACCEPTED_R8_CORR3 = {
  ...ACCEPTED_R8_CORR2,
  record: 'P1-RELEASE-U12-CEO3-R8-CORR3',
  record_sha256: '0746a592cd15ceef4196df44d453c5be7655deabb3f86ff67b004a41886715e4',
  universe_version: 'U12-CEO3-R8-CORR3-2027-01-01',
  dataset_id: 'U12-CEO3-R8-CORR3-2027-01-01/recommendation_view',
  dataset_content_sha256: '7b9f8fc5db791b19a3cdb91e998868ea0854aaf6ef0d9856543567afb40f4c14',
  p2_revision: '6ff1611f4889',
  p2_serving_sha256: '8d92a32fbb5c21e4a1844667c072084607994771c68c07b63a5187b84cb7b59d',
} as const;
export const ACCEPTED_R8_CORR3_ROOT = 'p1-accepted/U12-CEO3-R8-CORR3';
/* Independently accepted next-cycle CORR4 exact record and matching GA-W9 public catalogue. Local integration QA only; production GO separate. */
export const ACCEPTED_R8_CORR4 = {
  ...ACCEPTED_R8_CORR3,
  record: 'P1-RELEASE-U12-CEO3-R8-CORR4',
  record_sha256: '20cd3a03857aeba365396690960a016435e29c77a569aa3292bc2ad3ff66a843',
  engine_version: 'E6.4-2027-01-01', transport_version: 'T1.3-2027-01-01',
  universe_version: 'U12-CEO3-R8-CORR4-2027-01-01',
  dataset_id: 'U12-CEO3-R8-CORR4-2027-01-01/recommendation_view',
  dataset_content_sha256: 'ffd0df1d4a5eaa78168ed972d9a217920b142814c6cca7e8e4a95b3bbb7d604b',
  p2_revision: '8bee88d12500',
  p2_serving_sha256: '6db41ad380e5f6d0528883c0ed999cfc4d1fc53745dfe39932531db0d51e9da0',
} as const;
export const ACCEPTED_R8_CORR4_ROOT = 'p1-accepted/U12-CEO3-R8-CORR4';
// W10 changes catalogue source metadata only. Logical CORR4 release/engine/transport/dataset bytes stay identical.
export const ACCEPTED_R8_CORR4_W10 = {
  ...ACCEPTED_R8_CORR4,
  record_sha256: '2daddd417a790a6f043e329d2d56b857cd47a3a8507d3b49ad1a20bbc98bab93',
  p2_revision: '1646947f7e4c',
  p2_serving_sha256: '4098f67c0d5041bb9e28cc37e4b4ae8947a621aba0e744f763e9c55881121b14',
} as const;
export const ACCEPTED_R8_CORR4_W10_ROOT = 'p1-accepted/U12-CEO3-R8-CORR4-W10-BINDING';


export type Binding = typeof BOUND | typeof ACCEPTED_R5 | typeof ACCEPTED_R6 | typeof ACCEPTED_R8 | typeof ACCEPTED_R8_CORR1 | typeof ACCEPTED_R8_CORR2 | typeof ACCEPTED_R8_CORR3 | typeof ACCEPTED_R8_CORR4 | typeof ACCEPTED_R8_CORR4_W10;
export const r5Enabled = () => true;
/* The selected binding is R8-CORR4 with W10 metadata-only binding. The ONLY alternative is the isolated R5 compatibility fixture used by CI (fmc.r4 + r4-browser): it needs the explicit
   marker below AND a non-production deploy env, and is ignored (R8-CORR4-W10 stays bound) in production. It still verifies the real R5 bytes and record and
   never relaxes a check. */
export const R5_FIXTURE_MARKER = 'ci-r5-compat-fixture';
export const selectedBinding = (): Binding =>
  process.env.P1_FIXTURE_BINDING === R5_FIXTURE_MARKER && process.env.VERCEL_ENV !== 'production' && process.env.CI_ENV !== 'production' ? ACCEPTED_R5 : ACCEPTED_R8_CORR4_W10;

const RUNTIME_FILES = ['engine', 'parser', 'copy_i18n', 'presentation_extracted', 'redaction', 'transport', 'schema', 'p5_contract', 'dataset_manifest', 'dataset_view'];
const RUNTIME_FILES_R6 = ['engine', 'parser', 'copy_i18n', 'presentation_extracted', 'redaction', 'transport', 'schema', 'dataset_manifest', 'dataset_view'];

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Dataset = { id: string; universe_version: string; sha256: string; registry: unknown; U: { meta: any; models: any[] } };
export type Transport = {
  SCHEMA: string; TRANSPORT_VERSION: string; ENGINE_VERSION: string; LOCALES: string[];
  loadAcceptedDataset(src: string): Dataset;
  execute(brief: any, ds: Dataset, o: { locale: string; asOf?: string }): any;
  understand(text: string, ds: Dataset, o?: { locale?: string }): any;
  nextQuestion(brief: any, asked: string[], ds: Dataset, o: { path: string }): string | null;
  normalize(brief: any, ds: Dataset): any;
  mergeAnswer(brief: any, patch: any, ds: Dataset): any;
  editBrief?(brief: any, changes: any, ds: Dataset): any;
  summary(brief: any, ds: Dataset, o: { locale: string }): { key: string; label: string; value: { html: string; text: string } }[];
  decodeShare(token: string, ds: Dataset): any;
  _internals: { E: any; P: any; I: any; Present: any };
};

export type ReleaseState =
  | { ok: true; T: Transport; ds: Dataset; checks: string[] }
  | { ok: false; error: string; checks: string[] };

export const releaseRoot = () => path.join(process.cwd(), selectedBinding() === ACCEPTED_R5 ? ACCEPTED_R5_ROOT : ACCEPTED_R8_CORR4_W10_ROOT);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
declare const __non_webpack_require__: NodeRequire | undefined;
// Load the vendored CommonJS at runtime from disk (not bundled), so the bytes executed are the bytes hash-checked.
const nodeRequire: NodeRequire = typeof __non_webpack_require__ === 'function' ? __non_webpack_require__ : eval('require');

// `binding` is explicit only in tests (T1 tamper suite); the runtime always verifies the selected binding.
export function verifyRelease(root = releaseRoot(), req: NodeRequire = nodeRequire, binding: Binding = selectedBinding()): ReleaseState {
  const r6 = binding === ACCEPTED_R6, r8 = binding === ACCEPTED_R8, corr1 = binding === ACCEPTED_R8_CORR1, corr2 = binding === ACCEPTED_R8_CORR2, corr3 = binding === ACCEPTED_R8_CORR3, corr4 = binding === ACCEPTED_R8_CORR4, w10 = binding === ACCEPTED_R8_CORR4_W10, noTc = r6 || r8 || corr1 || corr2 || corr3 || corr4 || w10, candidate = binding === ACCEPTED_R5 || noTc;
  const checks: string[] = [];
  const fail = (error: string): ReleaseState => ({ ok: false, error, checks });
  try {
    const recBytes = readFileSync(path.join(root, `buyer-decision/release/${binding.record}.json`));
    if (sha(recBytes) !== binding.record_sha256) return fail('release record hash mismatch');
    const rec = JSON.parse(recBytes.toString('utf8'));
    const tc = (binding as { transport_commit?: string }).transport_commit; // R6 pins its record hash and files instead of a transport commit
    if (rec.record !== binding.record || (tc !== undefined && (rec.transport_commit ?? rec.source_commit) !== tc) || rec.engine_version !== binding.engine_version ||
        rec.transport_version !== binding.transport_version || rec.universe_version !== binding.universe_version || rec.schema !== binding.schema ||
        rec.dataset?.content_sha256 !== binding.dataset_content_sha256 || (!candidate && rec.semantic_changes !== 'NONE')) return fail('release record does not match the bound release');
    if (binding === ACCEPTED_R5 && (rec.status !== 'ACCEPTED' || rec.p2_input?.commit !== ACCEPTED_R5.p2_commit ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R5.p2_serving_sha256)) return fail('R5 record is not the accepted release on the bound P2 input');
    if (r6 && (rec.status !== ACCEPTED_R6.record_status || rec.p2_input?.commit !== ACCEPTED_R6.p2_commit ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R6.p2_serving_sha256)) return fail('R6 record is not the bound release on the bound P2 input');
    if (r8 && (rec.status !== ACCEPTED_R8.record_status || rec.p2_input?.commit !== ACCEPTED_R8.p2_commit ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8.p2_serving_sha256)) return fail('R8 record is not the bound release on the bound P2 input');
    if (corr1 && (rec.status !== ACCEPTED_R8_CORR1.record_status || rec.p2_input?.commit !== ACCEPTED_R8_CORR1.p2_commit ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8_CORR1.p2_serving_sha256)) return fail('R8-CORR1 record is not the bound release on the bound P2 input');
    if (corr2 && (rec.status !== ACCEPTED_R8_CORR2.record_status || rec.p2_input?.commit !== ACCEPTED_R8_CORR2.p2_commit ||
        rec.p2_input?.revision !== ACCEPTED_R8_CORR2.p2_revision ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8_CORR2.p2_serving_sha256)) return fail('R8-CORR2 record is not the bound release on the bound P2 input');
    if (corr3 && (rec.status !== ACCEPTED_R8_CORR3.record_status || rec.p2_input?.commit !== ACCEPTED_R8_CORR3.p2_commit ||
        rec.p2_input?.revision !== ACCEPTED_R8_CORR3.p2_revision ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8_CORR3.p2_serving_sha256)) return fail('R8-CORR3 record is not the bound release on the bound P2 input');
    // The nested public_serving block is the historical W3 sanitization receipt. Use ONLY current p2_input.files.
    if (corr4 && (rec.status !== ACCEPTED_R8_CORR4.record_status || rec.p2_input?.commit !== ACCEPTED_R8_CORR4.p2_commit ||
        rec.p2_input?.revision !== ACCEPTED_R8_CORR4.p2_revision ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8_CORR4.p2_serving_sha256)) return fail('R8-CORR4 record is not the bound release on the exact current P2 input');

    if (w10 && (rec.status !== ACCEPTED_R8_CORR4_W10.record_status || rec.p2_input?.commit !== ACCEPTED_R8_CORR4_W10.p2_commit ||
        rec.p2_input?.revision !== ACCEPTED_R8_CORR4_W10.p2_revision ||
        rec.p2_input?.files?.['catalogue-serving.release.json'] !== ACCEPTED_R8_CORR4_W10.p2_serving_sha256)) return fail('CORR4 W10 metadata record is not the exact current P2 input');
    checks.push(`record ${rec.record} sha256 ok`);
    const runtimeFiles = noTc ? RUNTIME_FILES_R6 : RUNTIME_FILES;
    for (const k of runtimeFiles) {
      const f = rec.files[candidate && k === 'p5_contract' ? 'p5_handoff' : k];
      const b = readFileSync(path.join(root, f.path));
      if (sha(b) !== f.sha256 || b.length !== f.bytes) return fail(`file hash mismatch: ${f.path}`);
    }
    checks.push(`${runtimeFiles.length} files sha256 ok`);
    const T = req(path.join(root, 'buyer-decision/transport/reco.js')) as Transport;
    if (T.ENGINE_VERSION !== rec.engine_version || T.TRANSPORT_VERSION !== rec.transport_version || T.SCHEMA !== rec.schema) return fail('transport version mismatch');
    checks.push(`engine ${T.ENGINE_VERSION}, transport ${T.TRANSPORT_VERSION} ok`);
    const ds = T.loadAcceptedDataset(path.join(root, rec.dataset.path));
    if (ds.universe_version !== binding.universe_version || ds.sha256 !== binding.dataset_content_sha256 || ds.id !== binding.dataset_id) return fail('dataset is not the bound accepted dataset');
    checks.push(`dataset ${ds.id} ${ds.sha256.slice(0, 12)} ok`);
    return { ok: true, T, ds, checks };
  } catch (e) {
    return fail(`release load failed: ${(e as Error).message}`);
  }
}

let state: ReleaseState | null = null;
export const release = () => {
  if (state) return state;
  const binding = selectedBinding();
  if (binding !== ACCEPTED_R5) {
    try {
      const actual = sha(readFileSync(path.join(process.cwd(), 'data/registry/catalogue-serving.release.json')));
      if (!('p2_serving_sha256' in binding) || actual !== binding.p2_serving_sha256) return state = { ok: false, error: 'Selected P1 release does not match deployed P2 serving bytes', checks: [] };
    } catch { return state = { ok: false, error: 'P2 serving bytes unavailable', checks: [] }; }
  }
  return state = verifyRelease();
};
