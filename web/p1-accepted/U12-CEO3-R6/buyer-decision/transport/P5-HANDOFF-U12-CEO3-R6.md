# P1 -> P5 handoff: U12-CEO3-R6 (CANDIDATE; not accepted, not deployed)

Owner: P1 (P1-R6-20261229). Record: `release/P1-RELEASE-U12-CEO3-R6.json`. R5 (`../U12-CEO3-R5`) is untouched and immutable.
Engine **E6.2-2026-12-29** (R5: E6.1-2026-10-14), transport T1.2-2026-11-03, schema ci.reco.v1. Parser, i18n, transport and schema are byte-identical to R5. Engine change: two lines in `app/engine.js` (`eligibility()` and `versions()`): a fully-electric brief (`pt === 'ev'`) lists and budget-checks only the fully electric versions of a model that has any. Control: `tests/r6_ev_versions.test.js` fails on the E6.1 engine. U11 strict regression 1142/1142, 0 changes; R5/R6 corpus 56 changes, identical list.

## Bind
- P2 input: data commit `58d7148fd7c7317b597f1322b4191101b1b611f9`, serving release sha256 `da7f172407b9600cc2e45d4d75a85dec77c8fb1801e71a1c753f93cfd8de8835` (= `web/data/registry/catalogue-serving.release.json`). Other five input hashes are in the record.
- Dataset `U12-CEO3-R6-2026-12-29`: 426 identities, 425 in universe; file sha256 `6242dc9fd1398291ec8476ad5aa717b7585ac9e9fef8210d81b5b6c9da6ae454`; `ds.sha256` (content) `96acffe7b721...` (full value in the record).
- P5 must bind engine_version E6.2-2026-12-29 (record). P5 change needed (not done by P1): point `src/server/p1/release.ts` at R6 (record id, sha256s, universe/dataset hashes) and replace the 9-model LAG list in `tests/unit/p1-r4-release.test.mjs` with `assert.deepEqual(bad, [])` (the R6 parity test `tests/r6_parity.test.js` has no tolerated list).

## Verify
`node tools/rebuild_r6.mjs <dir with the six P2 inputs>` rebuilds twice (identical), checks hashes against the record, runs parity + negative controls.
`node tests/r6_budget_regression.js ../../U12-CEO3-R5/buyer-decision/datasets/U12-CEO3-R5-2026-11-08 datasets/U12-CEO3-R6-2026-12-29 --write tests/fixtures/r6_budget_regression.fixtures.json` re-derives the before/after fixtures.

## What changed vs R5 (36 models incl. 1 new identity; table in `datasets/U12-CEO3-R6-2026-12-29/R5-R6-DIFF.md`)
1. Prices (9 models, previously tolerated): MG 4/5/7/HS/ZS/RX5 (Al Mansour 17 Dec 2026, official, no model year), ROX 01 (+ null-year 3.69M/3.79M observations kept null-year), ROX Adamas (4.2M/4.3M, no model year), Soueast S06 (+ Highline Plus 1,390,000 petrol).
2. Powertrain from P2 per-version values (335/335 explicit values match): BYD ATTO 8 DM-i hybrid+plug-in (was ev), XPENG G7/X9/GX REEV hybrid+plug-in (was ev), XPENG P7+ EV=ev / REEV=hybrid+plug-in, Forthing Friday REEV, Deepal S05/S07/G318, Forthing S7/T5, BYD M9, iCaur V27, MHero 1, Santa Fe HEV, Mercedes A-Class, Audi RS e-tron GT, Lexus RX350h, HS HEV, Soueast S06/S08 DM, Mercedes A-Class, Audi RS e-tron GT. Left unknown because P2 gives no version value: Nissan Qashqai versions, Lexus LX600 versions (R5 inferred petrol from a single-powertrain model).
3. HR-V (`honda/hr-v`, new identity): in the universe with NO price. The EGP 1,499,000 dated introductory offer (P2 `offers`, `is_list_price:false`, u11_prices kind=offer) never feeds a budget.
4. Display/other: soueast S-05/S-07/S-09, Haval H7/V7: dates or `source_powertrain` metadata only (no price/powertrain change).
