#!/usr/bin/env python3
"""MG Al Mansour retail price list printed 17.12.2026: 15 exact-label observations, dispositioned one by one (P2-MG-20261229).

Writes (idempotent) review/ceo_confirmed_prices_20261217mg.csv (all 15 rows with disposition and reason),
registry/ceo_confirmed_accepted_20261217mg.csv (ACCEPT rows only) and review/ceo_acceptance_20261217mg.json.
Price rows only: no specs, brochures, images, generation replacement, alias or discontinuation. No model year (none printed) and no
effective date (none printed) is inferred; the printed date orders documents only (date_basis SOURCE_PRINTED_DATE).
Run, then run scripts/canonical.py.
"""
import csv, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG, DAY, BASE = "20261217mg", "2026-12-29", "daa045b25605fabccdff8ea5a700e0b86e38f320"
RELEASE = "P2-CEO-CONFIRMED-20261217-MG-R1"
FILE_ID, FILE_SHA = "1lBONS8NYDPfpAjQCT-q-QBsTxMBAs4yB", "e61c1eec90791dd30f10811e06b6a9e96b2a60b188695ca45b57650957fe4d22"
URL = f"https://drive.google.com/file/d/{FILE_ID}/view"
ISSUER = "Al Mansour / MG Egypt (CEO-supplied list)"  # same issuer string as the accepted 15.10.2026 Mansour rows (PS-4 / PI-2 same-issuer series)
CARRIER = "Mansour/MG Retail Price List 17.12.2026, page 1, first-party intake 17 Dec (review/intake-dispositions-20261217.json, claims MG17-1..15)"
AUTH = ("Ops Controller dispatch 29 Dec 2026 relaying CEO approval (29 Dec 10:12 Cairo, via Suzy) of the earliest website release of the "
        "verified MG correction; source observation accepted ACCEPT_EXACT_LABEL_SOURCE_OBSERVATION in the 17 Dec P2 intake")
GEN = ("'New MG 5/ZS' labels are not bound to mg/5 / mg/zs in this base: the GEN-1 generation replacement (CEO 'MG Go' 29 Nov) is only on "
       "claude/mg-facelift-p2 (f668802) and the 29 Nov owner disposition holds automatic MG5 generation binding, a ZS LUX/ZS Plus merge and a "
       "Turbo/Luxury Turbo alias; prices alone would serve new-generation prices with previous-generation specs/images. The accepted "
       "15.10.2026 rows stay served unchanged")
# claim, printed label, model_id, p1_id, served label, price, disposition, baseline price_id, baseline egp, reason
ROWS = [
    ("MG17-1", "MG4 EV Urban Comfort", "m_000391", "mg/4", "Urban Comfort", 890000, "HOLD", "", "",
     "NEW observation (not on 15.10 or 25.11 lists); new trim identity on existing mg/4, no new ID needed. A CEO-confirmed intake serves only its own "
     "cohort, which would stop serving the accepted mg/4 Standard/Luxury MY2026 rows without discontinuation evidence; needs an explicit serving decision"),
    ("MG17-2", "MG4 EV Urban Luxury", "m_000391", "mg/4", "Urban Luxury", 974000, "HOLD", "", "", "NEW observation; same as MG17-1"),
    ("MG17-3", "New MG 5 Comfort", "m_000204", "mg/5", "Comfort", 899990, "HOLD", "5f11191f8a2a", "889990", GEN + "; reconfirms 25.11 value, +10,000 vs 15.10"),
    ("MG17-4", "New MG 5 Luxury", "m_000204", "mg/5", "Luxury", 999990, "HOLD", "f7ba5357f210", "989990", GEN + "; reconfirms 25.11 value, +10,000 vs 15.10"),
    ("MG17-5", "New MG ZS COM", "m_000211", "mg/zs", "ZS COM", 1050000, "HOLD", "", "", GEN + "; reconfirms 25.11 value; no accepted counterpart"),
    ("MG17-6", "New MG ZS LUX", "m_000211", "mg/zs", "ZS LUX", 1165000, "HOLD", "b4bbe1584928", "1165000",
     GEN + "; reconfirms 25.11 value; equal value to accepted 'ZS Plus' is not an identity (no ZS LUX/ZS Plus merge)"),
    ("MG17-7", "New MG ZS Turbo", "m_000211", "mg/zs", "ZS Turbo", 1290000, "HOLD", "", "", GEN + "; reconfirms 25.11 value; no Turbo to Luxury Turbo alias"),
    ("MG17-8", "MG GT Luxury", "m_000208", "mg/gt", "Luxury", 1175000, "UNCHANGED", "6084bc10e680", "1175000",
     "equals the served 15.10.2026 Mansour row for the same exact trim (and the 25.11 value); no row added, so served provenance is not touched"),
    ("MG17-9", "MG G50 Plus", "m_000207", "mg/g50-plus", "G50 Plus", 1325000, "UNCHANGED", "0db91a184f74", "1325000", "same as MG17-8"),
    ("MG17-10", "MG ONE Luxury", "m_000209", "mg/one", "Luxury", 1425000, "UNCHANGED", "fc67012c19f4", "1425000", "same as MG17-8"),
    ("MG17-11", "MG RX5+ Luxury", "m_000292", "mg/rx5", "RX5+ Luxury", 1500000, "ACCEPT", "2f660c344c77", "1475000",
     "exact label of the served 15.10.2026 Mansour row; mg/rx5 serves this single trim, so no other trim is affected; +25,000 (reconfirms 25.11 value)"),
    ("MG17-12", "MG HS HEV", "m_000020", "mg/hs", "HS HEV", 1675000, "HOLD", "81431f9f64aa", "1650000",
     "a CEO-confirmed intake serves only its own cohort, which would stop serving accepted 'HS AS33 LUX' (1,550,000) that this partial list does not "
     "mention; no discontinuation is inferred from omission (and mg/hs price_from would move 1,550,000 to 1,675,000). Needs an explicit serving decision"),
    ("MG17-13", "MG 7 Trophy", "m_000206", "mg/7", "Trophy", 1775000, "ACCEPT", "51ad88e22f6d", "1750000",
     "exact label of the served 15.10.2026 Mansour row; mg/7 serves this single trim; +25,000 (reconfirms 25.11 value)"),
    ("MG17-14", "MG RX9 PHEV", "m_000210", "mg/rx9", "RX9 PHEV", 1989990, "HOLD", "ab8efe92faec", "1959990",
     "label 'RX9 PHEV' is not the accepted label 'RX9' (15.10.2026); 29 Nov owner disposition: RX9 PHEV must stay PHEV and must not map to the "
     "existing RX9 fuel version, so no alias is applied; accepted 'RX9' 1,959,990 stays served"),
    ("MG17-15", "MG Cyberster", "m_000392", "mg/cyberster", "Cyberster", 2850000, "UNCHANGED", "97489d63b0f0", "2850000", "same as MG17-8"),
]
# served version powertrain already accepted at the base (single-powertrain model basis); carried unchanged so the served trim loses nothing
KEEP_POWERTRAIN = {"mg/rx5": "Petrol"}
LCOLS = ["row_id", "p1_id", "model_id", "model_printed", "trim_label", "model_year", "price_egp", "document_date", "date_basis", "as_of", "kind",
         "disposition", "source_url", "source_sha256", "issuer", "accepted_price_id", "accepted_egp", "delta_egp", "note"]


def key(s):
    return "".join(c for c in s.lower().replace("+", "plus") if c.isalnum())


def write(p, cols, rows):
    with open(os.path.join(ROOT, p), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n", extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def main():
    icols = next(csv.reader(open(os.path.join(ROOT, "registry/ceo_confirmed_accepted_20261108.csv"), newline="", encoding="utf-8")))
    prices = {r["price_id"]: r for r in csv.DictReader(open(os.path.join(ROOT, "registry/u11_prices.csv"), newline="", encoding="utf-8"))}
    ledger, acc = [], []
    for n, (claim, printed, mid, p1, label, egp, disp, bid, begp, why) in enumerate(ROWS, 1):
        assert claim == f"MG17-{n}"
        if bid:
            assert prices[bid]["p1_id"] == p1 and int(prices[bid]["price_egp"]) == int(begp), bid
        delta = egp - int(begp) if begp else ""
        if disp == "UNCHANGED":
            assert delta == 0
        rid = f"MG1217-{n:03d}"
        ledger.append(dict(row_id=rid, p1_id=p1, model_id=mid, model_printed=printed, trim_label=label, model_year="", price_egp=egp,
                           document_date="2026-12-17", date_basis="SOURCE_PRINTED_DATE", as_of=DAY, kind="retail", disposition=disp,
                           source_url=URL, source_sha256=FILE_SHA, issuer=ISSUER, accepted_price_id=bid, accepted_egp=begp, delta_egp=delta,
                           note=f"printed '{printed}' ({claim}); {why}"))
        if disp != "ACCEPT":
            continue
        acc.append(dict(price_id=f"mg1217-{n:03d}", model_id=mid, p1_id=p1, model_year="", trim_label=label, trim_key=key(label), price_egp=egp,
                        effective_date="", date_basis="SOURCE_PRINTED_DATE", as_of=DAY, issuer=ISSUER, tier="A", evidence_url=URL,
                        evidence_ref=f"drive:{FILE_ID}#sha256={FILE_SHA}", observed_at=DAY, confidence="HIGH", status="ACCEPT",
                        reason=f"Al Mansour list printed 17.12.2026 ({claim}); exact label; no model year or effective date printed or inferred",
                        sites=1, kind="trim", source_type="Official Pricelist", source_carrier=CARRIER, source_sha256=FILE_SHA,
                        confirmation_authority=AUTH, confirmation_status="CEO_CONFIRMED", ledger_row_id=rid, release_id=RELEASE,
                        baseline_price_id=bid, baseline_egp=begp, confirmed_delta_egp=delta, baseline_evidence_url=prices[bid]["evidence_url"],
                        baseline_commit=BASE, printed_date="2026-12-17", powertrain=KEEP_POWERTRAIN.get(p1, "")))
    write(f"review/ceo_confirmed_prices_{TAG}.csv", LCOLS, ledger)
    write(f"registry/ceo_confirmed_accepted_{TAG}.csv", icols, acc)
    cnt = {}
    for r in ledger:
        cnt[r["disposition"]] = cnt.get(r["disposition"], 0) + 1
    json.dump(dict(task_id="MG Mansour 17 Dec (P2-MG-20261229)", release_id=RELEASE, state="CANDIDATE_FOR_INDEPENDENT_REVIEW", base_commit=BASE,
                   intake=AUTH, priced_observations=15, accepted_retail_rows=len(acc), dispositions=cnt,
                   source_files=[dict(drive=FILE_ID, sha256=FILE_SHA, name="Mansour/MG Retail Price List17.12.2026")],
                   holds=["no model year printed: kept null", "no effective date printed: kept null (printed date 2026-12-17 orders documents only)",
                          "9 rows HOLD with exact reasons in review/ceo_confirmed_prices_20261217mg.csv; their accepted 15.10.2026 values stay served",
                          "original image bytes not re-hashed in this session; sha256 and file id are those recorded in the 17 Dec intake"]),
              open(os.path.join(ROOT, "review", f"ceo_acceptance_{TAG}.json"), "w"), indent=1, ensure_ascii=False)
    print(cnt, len(acc))


if __name__ == "__main__":
    main()
