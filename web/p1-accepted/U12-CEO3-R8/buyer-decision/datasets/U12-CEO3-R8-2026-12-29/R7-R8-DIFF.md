# R7 -> R8 per-model changes (P2 0c64900 -> 7a9eb01); every other model is byte-identical (meta.version aside)

| model | field | R7 | R8 | reason |
|---|---|---|---|---|
| avatr/07 | model powertrains | ["ev"] | ["hybrid"] | P2 wave 3: model powertrain ev -> reev (REEV = hybrid + plug-in flag by P1 convention) |
| avatr/07 | all three versions (RWD Luxury 2,290,000; AWD Premium 2,690,000; AWD Premium Vision 2,790,000; MY2027) | pt ev, plugin false | pt hybrid, plugin true | same |

Prices, model years, identities: unchanged (276/276). The corpus/regression result list is identical to R7 (56 changes vs snapshot, same cases); AVATR 07 leaves fully-electric results and is eligible for not-electric / hybrid briefs.
