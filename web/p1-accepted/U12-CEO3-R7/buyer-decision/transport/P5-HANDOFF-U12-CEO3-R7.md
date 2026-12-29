# P1 -> P5 handoff: U12-CEO3-R7 (CANDIDATE; not accepted, not deployed)

Owner: P1 (P1-R6-20261229). Record `release/P1-RELEASE-U12-CEO3-R7.json`. R5 and R6 dirs are byte-immutable and stay independently verifiable (R6 = candidate @ 6514ca7, P2 58d7148).
Engine **E6.2-2026-12-29**, transport T1.2-2026-11-03, schema ci.reco.v1. Parser, i18n, transport, schema, engine.js are byte-identical to R6; R7 differs from R6 only in the dataset.

## Bind (pin these exact values)
- Record id `P1-RELEASE-U12-CEO3-R7`; record sha256 in `../VENDORED.json` (`record_sha256`).
- P2 input: data commit `0c6490038835083a7681f70ed7acb4eb21b24c9d`; serving release sha256 `760876b1edc083fbfcd1ced8a7bc78085d05a8d17dd32c0646ff536a508e2185` (revision `8f931198eb5b`); `web/data/registry/catalogue-serving.release.json` must be this file when R7 is bound. Other five input hashes: record.
- Dataset `U12-CEO3-R7-2026-12-29`: 426 identities, 425 in universe; file sha256 `bb1cdfde77eab113412bc1fc8cbe26ea2e8b9513050cc47fec1e38e3d5620315`; content (`ds.sha256`) `acf291b69d237f0c15e4d26c679767ab221f0e682d58deda4d001c934359ad02`; manifest `9fc13b4b0ceee3b4b02954594a9715a90cb8dfdfe18ea8d589fd4f9a6ddb3a1d`; engine.js `3ab518c4...`.
- `src/server/p1/release.ts` is not touched by P1. 

## Verify
`node tools/rebuild_r7.mjs <dir with the six P2 inputs>` (two identical builds, hashes, parity, negative controls). Tests: `tests/r7_parity.test.js`, `tests/r7_ev_versions.test.js`, `tests/r7_budget_regression.js` (+ `tests/fixtures/r7_budget_regression.fixtures.json`), buyer_scenarios, named_cars, ceo_failures.

## R6 -> R7 (see `datasets/U12-CEO3-R7-2026-12-29/R6-R7-DIFF.md`)
dfsk/e5 and dfsk/e5-plus REEV: plugin flag true (pt hybrid; no new copy). nissan/qashqai awd true -> false. Nissan Sentra: no P1 field. Prices/identities unchanged (276/276). Four corpus heroes change (L3, L3a, R1, R2: nissan/qashqai -> toyota/bz4x) because of Qashqai FWD.
