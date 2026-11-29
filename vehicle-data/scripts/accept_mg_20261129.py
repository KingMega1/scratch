#!/usr/bin/env python3
"""CEO "MG Go" intake, 29 Nov 2026 (Claude standing in for P2).

Writes (idempotent): the 13 exact-label MG prices accepted in AT-138, the all-new MG5 / MG ZS brochure facts and
images, and the generation replacement record for mg/5 and mg/zs (registry/generation_replacements.csv, rule GEN-1).
No model year, trim mapping or discontinuation is inferred. Run, then run scripts/canonical.py.

  accept_mg_20261129.py --list <price list jpg> --mg5 <MG 5 brochure pdf> --zs <MG ZS brochure pdf> --images <dir>

<dir> holds the embedded brochure images as extracted by `pdfimages -j` into mg5/i-NNN.jpg and zs/i-NNN.jpg.
"""
import argparse, csv, hashlib, io, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG, DAY, BASE = "20261129mg", "2026-11-29", "62f6cbb"
RELEASE = "P2-CEO-CONFIRMED-20261129-MG-R1"
AUTH = "CEO approval 'MG Go' (2026-11-29); price observations accepted in Control Tower AT-138"
ISSUER = "Al Mansour / MG Egypt (CEO-supplied list)"
LIST_ID, LIST_SHA = "1qtLC_IhNhp2w6zTOAHEZ40d2hEaSDGG6", "a5dd6d4ecda25e3491ea4afc1242ff42431ae447c8248cd92f378675192f8c61"
CARRIER = "CEO-supplied copy of branded Mansour/MG retail price list dated 25.11.2026"
drive = lambda i: f"https://drive.google.com/file/d/{i}/view"
# p1_id, printed model line, served label (exact printed trim wording), price
PRICES = [("mg/5", "MG 5 Comfort", "Comfort", 899990), ("mg/5", "MG 5 Luxury", "Luxury", 999990),
          ("mg/zs", "MG ZS COM", "ZS COM", 1050000), ("mg/zs", "MG ZS LUX", "ZS LUX", 1165000),
          ("mg/zs", "MG ZS Turbo", "ZS Turbo", 1290000), ("mg/gt", "MG GT Luxury", "Luxury", 1175000),
          ("mg/g50-plus", "MG G50 Plus", "G50 Plus", 1325000), ("mg/one", "MG ONE Luxury", "Luxury", 1425000),
          ("mg/rx5", "MG RX5+ Luxury", "RX5+ Luxury", 1500000), ("mg/hs", "MG HS HEV", "HS HEV", 1675000),
          ("mg/7", "MG 7 Trophy", "Trophy", 1775000), ("mg/rx9", "MG RX9 PHEV", "RX9 PHEV", 1989990),
          ("mg/cyberster", "MG Cyberster", "Cyberster", 2850000)]
# served version powertrain already accepted at the base for these single-powertrain models (RX9 also printed "PHEV"); carried unchanged
KEEP_POWERTRAIN = {"mg/rx9": "PHEV", "mg/rx5": "Petrol", "mg/cyberster": "Electric"}
BROCHURES = {"mg/5": ("1m_lebinbkChQB6MbiQ4EtpMCORxMZSa6", "MG 5- Final.pdf", "7429cd1c7c61aaab56bea7159f022459811474d68fe9483ba9dbe9daecd85705",
                      "Comfort, Luxury", "mg5"),
             "mg/zs": ("18C0HzwVdfvaNUeUQeo0lYJuuVy8oGvc-", "MG ZS- Final.pdf", "1fe1caa0028fac79b747f8143fb905fb2c024a704f9bee4579bc9856decb8b2b",
                       "Comfort, Luxury, Luxury Turbo", "zs")}
A5, AZ = "Comfort / Luxury", "Comfort / Luxury / Luxury Turbo"
# read from the rendered specification pages (page 4 of each brochure), visual check 2026-11-29
SPECS = {"mg/5": [(A5, "length_mm", "4607", "mm"), (A5, "width_mm", "1818", "mm"), (A5, "height_mm", "1490", "mm"),
                  (A5, "wheelbase_mm", "2680", "mm"), (A5, "boot_l", "406", "L"), (A5, "engine", "1.5L", ""),
                  (A5, "power_hp", "110", "hp"), (A5, "torque_nm", "140", "Nm"), (A5, "transmission", "CVT", ""),
                  ("Comfort", "airbags", "4", "count"), ("Luxury", "airbags", "6", "count"),
                  (A5, "warranty", "6 years / 150000 km", "")],
         "mg/zs": [(AZ, "length_mm", "4430", "mm"), (AZ, "width_mm", "1818", "mm"), (AZ, "height_mm", "1635", "mm"),
                   (AZ, "wheelbase_mm", "2610", "mm"), (AZ, "boot_l", "443", "L"),
                   (A5, "engine", "1.5L", ""), ("Luxury Turbo", "engine", "1.5L Turbo", ""),
                   (A5, "power_hp", "110", "hp"), ("Luxury Turbo", "power_hp", "170", "hp"),
                   (A5, "torque_nm", "140", "Nm"), ("Luxury Turbo", "torque_nm", "275", "Nm"),
                   (AZ, "transmission", "CVT", ""), ("Comfort", "airbags", "2", "count"), ("Luxury", "airbags", "4", "count"),
                   ("Luxury Turbo", "airbags", "6", "count"), (AZ, "warranty", "6 years / 150000 km", "")]}
# p1_id, kind, brochure image index, pdf object id, served path, view, colour, setting, alt en, alt ar
MEDIA = [("mg/5", "hero", 0, 117, "media/models/mg-5-2026.webp", "front_3q", "silver", "studio",
          "All-new MG 5, silver, front three-quarter view", "ام جي 5 الجديدة كليًا - منظر أمامي جانبي"),
         ("mg/5", "gallery", 1, 4, "media/models/mg-5/2026-01.webp", "front", "silver", "studio",
          "All-new MG 5, silver, front view", "ام جي 5 الجديدة كليًا - منظر أمامي"),
         ("mg/5", "gallery", 4, 10, "media/models/mg-5/2026-02.webp", "interior", "", "interior",
          "All-new MG 5 cabin: steering wheel, dashboard and centre screen", "ام جي 5 الجديدة كليًا - المقصورة الداخلية"),
         ("mg/5", "gallery", 2, 5, "media/models/mg-5/2026-03.webp", "detail", "silver", "studio",
          "All-new MG 5 open boot with luggage", "ام جي 5 الجديدة كليًا - شنطة السيارة"),
         ("mg/zs", "hero", 0, 121, "media/models/mg-zs-2026.webp", "front_3q", "red", "outdoor",
          "All-new MG ZS, red, front three-quarter view", "ام جي زد اس الجديدة كليًا - منظر أمامي جانبي"),
         ("mg/zs", "gallery", 1, 4, "media/models/mg-zs/2026-01.webp", "rear_3q", "red", "outdoor",
          "All-new MG ZS, red, rear three-quarter view", "ام جي زد اس الجديدة كليًا - منظر خلفي جانبي")]


def read(p):
    with open(os.path.join(ROOT, p), newline="", encoding="utf-8") as f:
        r = csv.DictReader(f)
        return list(r), list(r.fieldnames)


def write(p, cols, rows):
    with open(os.path.join(ROOT, p), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\r\n" if CRLF.get(p) else "\n", extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


CRLF = {}


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main():
    from PIL import Image
    ap = argparse.ArgumentParser()
    for k in ("list", "mg5", "zs", "images"):
        ap.add_argument("--" + k, required=True)
    a = ap.parse_args()
    for p in ("registry/spec_facts.csv", "registry/brochures.csv", "registry/media_accepted.csv", "registry/media_metadata.csv"):
        CRLF[p] = b"\r\n" in open(os.path.join(ROOT, p), "rb").read(4096)
    assert sha(open(a.list, "rb").read()) == LIST_SHA, "price list bytes differ from the AT-138 accepted source"
    sizes = {}
    for pid, path in (("mg/5", a.mg5), ("mg/zs", a.zs)):
        b = open(path, "rb").read()
        assert sha(b) == BROCHURES[pid][2], pid + " brochure bytes differ"
        sizes[pid] = len(b)

    # ---- prices
    old, _ = read("registry/u11_prices.csv")
    _, icols = read("registry/ceo_confirmed_accepted_20261108.csv")
    models = {r["p1_id"]: r["model_id"] for r in read("registry/u11_models.csv")[0]}
    key = lambda s: "".join(c for c in s.lower().replace("+", "plus") if c.isalnum())
    ledger, acc = [], []
    for n, (p1, printed, label, egp) in enumerate(PRICES, 1):
        rid, pid = f"MG1129-{n:03d}", f"mg1129-{n:03d}"
        prev = [r for r in old if r["p1_id"] == p1 and r["trim_label"] == label and r["tier"] == "A" and r["issuer"] == ISSUER
                and r["effective_date"] == "2026-10-15" and not r["price_id"].startswith("mg1129")]
        prev = prev[0] if prev else None
        delta = egp - int(prev["price_egp"]) if prev else None
        note = f"printed '{printed}'; " + (f"was {prev['price_egp']} on the 15.10.2026 list" if prev else "new printed label on this list")
        ledger.append(dict(row_id=rid, p1_id=p1, model_id=models[p1], model_printed=printed, trim_label=label, model_year="", price_egp=egp,
                           document_date="2026-11-25", date_basis="SOURCE_PRINTED_DATE", as_of=DAY, kind="retail", disposition="ACCEPT",
                           source_url=drive(LIST_ID), source_sha256=LIST_SHA, issuer=ISSUER,
                           accepted_price_id=prev["price_id"] if prev else "", accepted_egp=prev["price_egp"] if prev else "",
                           delta_egp="" if delta is None else delta, note=note))
        acc.append(dict(price_id=pid, model_id=models[p1], p1_id=p1, model_year="", trim_label=label, trim_key=key(label), price_egp=egp,
                        effective_date="", date_basis="SOURCE_PRINTED_DATE", as_of=DAY, issuer=ISSUER, tier="A", evidence_url=drive(LIST_ID),
                        evidence_ref=f"drive:{LIST_ID}#sha256={LIST_SHA}", observed_at=DAY, confidence="HIGH_CEO_CONFIRMED",
                        status="ACCEPT", reason="MG Go (CEO 29 Nov); AT-138 exact-label acceptance; 13/13 values visually matched; "
                        "list date printed 25.11.2026, no effective date or model year inferred", sites=1, kind="trim",
                        source_type="Official Pricelist", source_carrier=CARRIER, source_sha256=LIST_SHA, confirmation_authority=AUTH,
                        confirmation_status="CEO_CONFIRMED", ledger_row_id=rid, release_id=RELEASE,
                        baseline_price_id=prev["price_id"] if prev else "", baseline_egp=prev["price_egp"] if prev else "",
                        confirmed_delta_egp="" if delta is None else delta, baseline_evidence_url=prev["evidence_url"] if prev else "",
                        baseline_commit=BASE, printed_date="2026-11-25", powertrain=KEEP_POWERTRAIN.get(p1, "")))
    write(f"review/ceo_confirmed_prices_{TAG}.csv", list(ledger[0]), ledger)
    write(f"registry/ceo_confirmed_accepted_{TAG}.csv", icols, acc)
    json.dump(dict(task_id="AT-120/AT-138 MG", release_id=RELEASE, state="CANDIDATE_BLOCKED_NOT_ACCEPTED", base_commit=BASE,
                   intake=AUTH, priced_observations=13, accepted_retail_rows=13, dispositions={"ACCEPT": 13},
                   source_files=[dict(drive=LIST_ID, sha256=LIST_SHA, name="PHOTO-2026-11-25-15-44-53.jpg")] +
                   [dict(drive=v[0], sha256=v[2], name=v[1]) for v in BROCHURES.values()],
                   holds=["no model year on the list: kept null", "ZS price labels (ZS COM/LUX/Turbo) are not bound to brochure grade names",
                          "no discontinuation inferred for omitted versions (HS AS33 LUX, ZS Plus, MG4, MG6); served price shows the "
                          "confirmed cohort only and earlier rows stay in registry/u11_prices.csv", "16 December launch date not used"]),
              open(os.path.join(ROOT, "review", f"ceo_acceptance_{TAG}.json"), "w"), indent=1, ensure_ascii=False)

    # ---- generation replacement (GEN-1), specs, brochures
    write("registry/generation_replacements.csv", ["p1_id", "brochure_drive_id", "replaces", "basis", "decided_by", "decided_on"],
          [dict(p1_id=p, brochure_drive_id=v[0], replaces="previous-generation specs, brochure and images",
                basis="All-new brochure (MG branded, design matches the MG Egypt announcement of the all-new MG5 and MG ZS)",
                decided_by="CEO ('MG Go')", decided_on=DAY) for p, v in BROCHURES.items()])
    facts, fcols = read("registry/spec_facts.csv")
    new_ids = {v[0] for v in BROCHURES.values()}
    facts = [r for r in facts if r["source_drive_id"] not in new_ids]
    for p1, rows in SPECS.items():
        for app, field, value, unit in rows:
            facts.append(dict(p1_id=p1, applicability=app, field=field, value=value, unit=unit, source_drive_id=BROCHURES[p1][0],
                              source_issuer="MG Egypt", status="ACCEPT", source_ref="#page=4"))
    write("registry/spec_facts.csv", fcols, facts)
    bro, bcols = read("registry/brochures.csv")
    bro = [r for r in bro if r["drive_id"] not in new_ids]
    for r in bro:
        if r["p1_id"] in BROCHURES and r["status"] == "ACCEPT":
            r["status"], r["reason"] = "SUPERSEDED_GENERATION", r["reason"] + "; GEN-1 previous generation (CEO MG Go 2026-11-29)"
    for p1, (did, title, digest, scope, _) in BROCHURES.items():
        bro.append(dict(drive_id=did, title=title, bytes=sizes[p1], p1_id=p1, variant_scope=scope, issuer="MG Egypt",
                        egypt_basis="MG-branded Arabic/English brochure supplied by CEO 25 Nov; design matches MG Egypt announcement",
                        status="ACCEPT", reason="BR-1 CEO MG Go 2026-11-29; distributor name is not printed in the brochure", url="", sha256=digest))
    write("registry/brochures.csv", bcols, bro)

    # ---- media
    reg, rcols = read("registry/media_accepted.csv")
    meta, mcols = read("registry/media_metadata.csv")
    new_paths = {m[4] for m in MEDIA}
    reg = [r for r in reg if r["local_path"] not in new_paths]
    dropped = set()
    for r in reg:
        if r["owner"] in BROCHURES and r["kind"] in ("hero", "gallery") and r["status"] in ("ACCEPT", "ACCEPT_LIMITED"):
            r["status"] = "SUPERSEDED"
            r["notes"] += "; GEN-1 previous generation superseded 2026-11-29 (CEO MG Go)"
        if r["owner"] in BROCHURES and r["kind"] in ("hero", "gallery") and r["status"] == "SUPERSEDED":
            dropped.add(r["asset_id"])
    meta = [r for r in meta if r["asset_id"] not in dropped and r["served_path"] not in new_paths]
    for p1, kind, idx, obj, path, view, colour, setting, en, ar in MEDIA:
        did, _, _, _, folder = BROCHURES[p1]
        raw = open(os.path.join(a.images, folder, f"i-{idx:03d}.jpg"), "rb").read()
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        dst = os.path.join(ROOT, path)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im.save(dst, "WEBP", quality=85, method=6)
        out = open(dst, "rb").read()
        digest, aid, url = sha(raw), sha(raw)[:12], f"{drive(did)}#xref={obj}"
        basis = "CEO_APPROVED_OEM_OFFICIAL (CEO-MEDIA-2026-10-13; brochure supplied by CEO, MG Go 2026-11-29)"
        reg.append(dict(asset_id=aid, owner=p1, kind=kind, status="ACCEPT", quality_class="WEB", width=im.width, height=im.height,
                        sha256=digest, url=url, page=drive(did), rights_basis=basis, license="", verified_by="Claude visual review (P2 fallback)",
                        verified_at=DAY, local_path=path, notes="embedded brochure image at native resolution (below the 1200 px hero "
                        "preference); distributor name not printed in brochure", credit="MG"))
        meta.append(dict(asset_id=aid, owner=p1, brand="MG", model=p1.split("/")[1].upper(), kind=kind, model_year="", trim="",
                         view_angle=view, color=colour, setting=setting, people="no", width=im.width, height=im.height, format="WEBP",
                         served_path=path, served_file_sha256=sha(out), served_bytes=len(out), source_sha256=digest, source_page=drive(did),
                         source_url=url, rights_basis=basis, license="", credit="MG", alt_text_en=en, alt_text_ar=ar,
                         metadata_method="visual review of the served file; model year and trim left blank (not verifiable from the image)",
                         reviewed_on=DAY))
    write("registry/media_accepted.csv", rcols, reg)
    write("registry/media_metadata.csv", mcols, meta)
    print(f"intake {len(acc)} prices, {sum(map(len, SPECS.values()))} spec facts, {len(MEDIA)} images")


if __name__ == "__main__":
    main()
