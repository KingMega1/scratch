# P1 -> P5 handoff: U12-CEO3-R8 (CANDIDATE; not accepted, not deployed)

Owner: P1 (P1-R6-20261229). Record `release/P1-RELEASE-U12-CEO3-R8.json`. R5, R6 and R7 dirs are byte-immutable and stay independently verifiable (R6 = candidate @ 6514ca7, P2 58d7148).
Engine **E6.2-2026-12-29**, transport T1.2-2026-11-03, schema ci.reco.v1. Parser, i18n, transport, schema, engine.js are byte-identical to R6; R8 differs from R6 only in the dataset.

## Bind (pin these exact values)
- Record id `P1-RELEASE-U12-CEO3-R8`; record sha256 in `../VENDORED.json` (`record_sha256`).
- P2 input: data commit `7a9eb01c0806bb78beb7ddbf5d370fc30cdd9bf0`; serving release sha256 `51aa73f12445f5e3cf9e86d5de76eb90c64aa61b0450c90af323c2ab64c5008e`; other five inputs unchanged (record). `web/data/registry/catalogue-serving.release.json` must be this file when R8 is bound.
- Dataset `U12-CEO3-R8-2026-12-29`: hashes in the record and `../VENDORED.json`; R7 is superseded before use.
- Engine E6.2-2026-12-29, unchanged.

## Verify
`node tools/rebuild_r8.mjs <six P2 inputs dir>`. Tests: `tests/r8_parity.test.js`, `tests/r8_ev_versions.test.js`, `tests/r8_budget_regression.js` (+ fixtures; includes AVATR 07: fully-electric brief never returns it, not-electric brief may).

## R7 -> R8
Only avatr/07 (see `datasets/U12-CEO3-R8-2026-12-29/R7-R8-DIFF.md`): ev -> hybrid + plug-in on all three versions. No price change.
