// Live binding check for web-smoke-live. Usage: node ops/check-live-binding.mjs <health.json> <expected-release> <expected-universe>
// Env: EXPECT_COMMIT (optional 40-hex; production commit must equal it).
// Rules (no check is relaxed): env=production, recommendation.release and universe_version equal the expected pair, integrity===true, status==="ready",
// top-level commit is a 40-hex SHA (the production deploy commit, taken from /api/health). recommendation.release_commit is the P1 *record* commit: R8 is a
// CANDIDATE record with no record_commit, so /api/health reports null; null is accepted ONLY for that case, otherwise it must be a 40-hex SHA.
import { readFileSync } from 'node:fs';
const [file, wantRelease, wantUniverse] = process.argv.slice(2);
const h = JSON.parse(readFileSync(file, 'utf8')), r = h.recommendation ?? {};
const HEX40 = /^[0-9a-f]{40}$/;
console.log(JSON.stringify({ env: h.env, commit: h.commit, release: r.release, release_commit: r.release_commit, universe: r.universe_version, dataset: r.dataset_sha256, integrity: r.integrity, status: r.status }));
const errs = [];
if (!wantRelease || !wantUniverse) errs.push('expected release/universe missing (web/ops/smoke-live.request lines 1-2)');
if (h.env !== 'production') errs.push(`env=${h.env}`);
if (r.release !== wantRelease) errs.push(`release=${r.release} expected ${wantRelease}`);
if (r.universe_version !== wantUniverse) errs.push(`universe_version=${r.universe_version} expected ${wantUniverse}`);
if (r.integrity !== true) errs.push(`integrity=${r.integrity}`);
if (r.status !== 'ready') errs.push(`status=${r.status}`);
if (!HEX40.test(h.commit ?? '')) errs.push(`commit=${h.commit} is not a 40-hex SHA`);
else if (process.env.EXPECT_COMMIT && h.commit !== process.env.EXPECT_COMMIT) errs.push(`commit=${h.commit} expected ${process.env.EXPECT_COMMIT}`);
if (r.release_commit === null) { if (r.release !== 'P1-RELEASE-U12-CEO3-R8') errs.push(`release_commit=null is only valid for the R8 candidate record, release=${r.release}`); }
else if (!HEX40.test(r.release_commit ?? '')) errs.push(`release_commit=${r.release_commit} is neither null nor 40-hex`);
if (errs.length) { for (const e of errs) console.error('::error::live binding: ' + e); process.exit(1); }
console.log('live binding OK');
