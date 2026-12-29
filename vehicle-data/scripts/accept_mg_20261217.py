#!/usr/bin/env python3
"""MG Al Mansour retail price list printed 17.12.2026: 15 exact-label observations, dispositioned one by one (P2-MG-20261229).

Normal Tier A dated-list path: appends the ACCEPT rows to registry/price_evidence_manual.csv (idempotent) and writes the per-row receipt
review/mg_mansour_20261217_dispositions.csv. Additive: exact label, null model year, SOURCE_PRINTED_DATE (printed date orders documents only,
never served as an effective date). The issuer string carries the list date so PS-3 (trim/year-scoped, daa045b/6f893da) supersedes only the SAME
trim of the 15.10.2026 list; other trims are untouched. No alias, no generation binding, no discontinuation, no spec/brochure/image change.
Run, then run scripts/canonical.py.
"""
import csv, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE_ID, FILE_SHA = "1lBONS8NYDPfpAjQCT-q-QBsTxMBAs4yB", "e61c1eec90791dd30f10811e06b6a9e96b2a60b188695ca45b57650957fe4d22"
URL = f"https://drive.google.com/file/d/{FILE_ID}/view"
ISSUER = "Al Mansour / MG Egypt (CEO-supplied list 17.12.2026)"
REF = f"MG1217:drive:{FILE_ID}:sha256:{FILE_SHA}"
GEN = ("exact-label price observation served under the label the 29 Nov owner disposition accepted for the same values, null MY, 'New' kept only in the "
       "receipt; no generation claim, no GEN-1 binding, no spec/brochure/image change (price rows alone assert no generation)")
# claim, printed label, model_id, p1_id, served label, price, disposition, baseline price_id (accepted 15.10.2026 row), baseline egp, reason
ROWS = [
    ("MG17-1", "MG4 EV Urban Comfort", "m_000391", "mg/4", "Urban Comfort", 890000, "ACCEPT", "", "", "NEW trim on existing mg/4 (no new ID); additive"),
    ("MG17-2", "MG4 EV Urban Luxury", "m_000391", "mg/4", "Urban Luxury", 974000, "ACCEPT", "", "", "NEW trim on existing mg/4 (no new ID); additive"),
    ("MG17-3", "New MG 5 Comfort", "m_000204", "mg/5", "Comfort", 899990, "ACCEPT", "5f11191f8a2a", "889990", GEN),
    ("MG17-4", "New MG 5 Luxury", "m_000204", "mg/5", "Luxury", 999990, "ACCEPT", "f7ba5357f210", "989990", GEN),
    ("MG17-5", "New MG ZS COM", "m_000211", "mg/zs", "ZS COM", 1050000, "ACCEPT", "", "", GEN + "; new trim label on mg/zs, additive"),
    ("MG17-6", "New MG ZS LUX", "m_000211", "mg/zs", "ZS LUX", 1165000, "HOLD", "b4bbe1584928", "1165000",
     "HOLD only this claim: same value as accepted 'ZS Plus' but identity unresolved; the 29 Nov owner disposition forbids a ZS LUX/ZS Plus merge, and serving both labels at 1,165,000 would show one apparent trim twice"),
    ("MG17-7", "New MG ZS Turbo", "m_000211", "mg/zs", "ZS Turbo", 1290000, "ACCEPT", "", "", GEN + "; new trim label on mg/zs, additive; no Turbo/Luxury Turbo alias"),
    ("MG17-8", "MG GT Luxury", "m_000208", "mg/gt", "Luxury", 1175000, "UNCHANGED", "6084bc10e680", "1175000", "equals the served 15.10.2026 row for the same exact trim; no row added"),
    ("MG17-9", "MG G50 Plus", "m_000207", "mg/g50-plus", "G50 Plus", 1325000, "UNCHANGED", "0db91a184f74", "1325000", "same as MG17-8"),
    ("MG17-10", "MG ONE Luxury", "m_000209", "mg/one", "Luxury", 1425000, "UNCHANGED", "fc67012c19f4", "1425000", "same as MG17-8"),
    ("MG17-11", "MG RX5+ Luxury", "m_000292", "mg/rx5", "RX5+ Luxury", 1500000, "ACCEPT", "2f660c344c77", "1475000", "same trim as the 15.10.2026 row; PS-3 same-trim update (+25,000)"),
    ("MG17-12", "MG HS HEV", "m_000020", "mg/hs", "HS HEV", 1675000, "ACCEPT", "81431f9f64aa", "1650000",
     "same trim as the 15.10.2026 row; PS-3 same-trim update (+25,000); HS AS33 LUX 1,550,000 is not on this list and stays served (no discontinuation inferred)"),
    ("MG17-13", "MG 7 Trophy", "m_000206", "mg/7", "Trophy", 1775000, "ACCEPT", "51ad88e22f6d", "1750000", "same trim as the 15.10.2026 row; PS-3 same-trim update (+25,000)"),
    ("MG17-14", "MG RX9 PHEV", "m_000210", "mg/rx9", "RX9 PHEV", 1989990, "HOLD", "ab8efe92faec", "1959990",
     "label 'RX9 PHEV' is not the accepted 'RX9'; 29 Nov owner disposition: RX9 PHEV must stay PHEV and not map to the existing RX9 version; no alias; accepted 'RX9' 1,959,990 stays served"),
    ("MG17-15", "MG Cyberster", "m_000392", "mg/cyberster", "Cyberster", 2850000, "UNCHANGED", "97489d63b0f0", "2850000", "same as MG17-8"),
]
MCOLS = ["p1_id", "model_year", "trim_label", "price_egp", "effective_date", "date_basis", "as_of", "issuer", "tier", "evidence_url", "evidence_ref",
         "observed_at", "confidence", "kind", "note"]
LCOLS = ["row_id", "p1_id", "model_id", "model_printed", "trim_label", "model_year", "price_egp", "document_date", "date_basis", "effective_date",
         "issuer", "source_url", "source_sha256", "disposition", "baseline_price_id", "baseline_egp", "delta_egp", "reason"]


def main():
    mp = os.path.join(ROOT, "registry/price_evidence_manual.csv")
    old = list(csv.DictReader(open(mp, newline="", encoding="utf-8")))
    have = {(r["p1_id"], r["trim_label"], r["evidence_ref"]) for r in old}
    prices = {r["price_id"]: r for r in csv.DictReader(open(os.path.join(ROOT, "registry/u11_prices.csv"), newline="", encoding="utf-8"))}
    new, led = [], []
    for n, (claim, printed, mid, p1, label, egp, disp, bid, begp, why) in enumerate(ROWS, 1):
        assert claim == f"MG17-{n}"
        if bid:
            assert prices[bid]["p1_id"] == p1 and int(prices[bid]["price_egp"]) == int(begp), bid
        delta = egp - int(begp) if begp else ""
        assert disp != "UNCHANGED" or delta == 0
        led.append(dict(row_id=f"MG1217-{n:03d}", p1_id=p1, model_id=mid, model_printed=printed, trim_label=label, model_year="", price_egp=egp,
                        document_date="2026-12-17", date_basis="SOURCE_PRINTED_DATE", effective_date="", issuer=ISSUER, source_url=URL,
                        source_sha256=FILE_SHA, disposition=disp, baseline_price_id=bid, baseline_egp=begp, delta_egp=delta, reason=f"{claim}: {why}"))
        if disp == "ACCEPT" and (p1, label, REF) not in have:
            new.append(dict(p1_id=p1, model_year="", trim_label=label, price_egp=egp, effective_date="", date_basis="SOURCE_PRINTED_DATE",
                            as_of="2026-12-17", issuer=ISSUER, tier="A", evidence_url=URL, evidence_ref=REF, observed_at="2026-12-29",
                            confidence="HIGH", kind="trim",
                            note=(f"P2-MG-20261229; Mansour/MG Retail Price List17.12.2026 page 1, printed '{printed}' ({claim}); source date 2026-12-17, no model year or "
                                  "effective date printed (null, printed date orders documents only); exact label; additive trim/year-scoped PS-3; "
                                  "CEO-supplied wording per Ops relay of CEO approval 29 Dec 10:12 Cairo for earliest release of the verified MG correction; "
                                  "original image bytes not re-hashed by P2 (sha256 as recorded in the 17 Dec intake)")))
    if new:
        with open(mp, "a", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=MCOLS, lineterminator="\n")
            w.writerows(new)
    with open(os.path.join(ROOT, "review/mg_mansour_20261217_dispositions.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=LCOLS, lineterminator="\n")
        w.writeheader()
        w.writerows(led)
    print(len(new), "manual rows appended")


if __name__ == "__main__":
    main()
