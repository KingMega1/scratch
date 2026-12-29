# R6 -> R7 per-model changes (P2 58d7148 -> 0c64900); every other model is byte-identical (meta.version aside)

| model | field | R6 | R7 | reason |
|---|---|---|---|---|
| dfsk/e5 | version REEV (1,294,900, MY2027) | pt hybrid, plugin false | pt hybrid, plugin true | P2 wave 2 typed the REEV label; P1 convention (REEV = plug-in hybrid flag); no new copy |
| dfsk/e5-plus | version REEV (1,494,900, MY2027) | pt hybrid, plugin false | pt hybrid, plugin true | same |
| nissan/qashqai | awd | true | false | P2 wave 2: Qashqai is FWD |
| nissan/sentra | none | - | - | transmission is not in the P1 view; no P1 change |

Prices, model years, identities: unchanged (276/276 parity, no tolerated list).
Corpus/regression effect: the same 56 cases differ from the snapshot as in R5 and R6, but the hero of four cases (L3, L3a, R1, R2) is now toyota/bz4x instead of nissan/qashqai (driven by the Qashqai FWD correction).
