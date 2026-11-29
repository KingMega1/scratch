# MG 29 Nov candidate: NOT accepted, one invariant test blocks it

State: 57 of 58 tests pass. No test was changed, skipped or removed (one new test file was added).

Failing: `tests/test_ceo_intake_20261102.py::test_no_accepted_evidence_lost`.
It requires every value accepted at base 01f976e to remain served; only prices may be superseded.
Replacing the MG 5 and MG ZS generation removes exactly these from the served records (checked across all models):
mg/5 and mg/zs: specs, brochures, hero_image, gallery. Nothing else is lost.
The previous values stay in the registries as SUPERSEDED_GENERATION / SUPERSEDED.

Decision needed from the P2 owner / CEO (not applied): let that test accept removals of those four fields only for models
listed in registry/generation_replacements.csv, while asserting the old rows are still in the registries.

Not run: P1 R6 build, P5 binding, preview.
