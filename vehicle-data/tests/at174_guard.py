"""Eight-row guard for test_no_accepted_evidence_lost (AT-174 Soueast R1 slot 2 refresh), 2026-12-28.

For each of the 8 replaced observations (review/at174-integration-20261212.json change_B.refreshes) every non-provenance field of the old
served trim must be retained, unchanged, in the replacement trim. The only permitted differences are the NAMED overrides below; a stale
override (one that did not apply) is itself a violation. Returns a list of violation strings (empty = pass) so negative controls can
feed it mutated data."""

# Source/owner/date provenance fields of a served trim. Provenance of the replaced row moves to the newer list; nothing else may change.
PROVENANCE_FIELDS = ("as_of", "date_basis", "effective_date", "evidence_url", "issuer")
# Fields the newer build may ADD to a served trim (VP-1 / OC-1 powertrain evidence); an addition is never a loss.
ADDITION_FIELDS = ("plug_in", "powertrain", "powertrain_source")
# Approved overrides of an old field on the replaced rows: price_id -> {field: (old value, new value)}.
# VP-1 (AT-39, registry/version_powertrains_20261108.csv): powertrain taken from the price list's own wording
# (S06 Highline / Premium: "GASOLINE-POWERED VEHICLES" -> petrol; S06 DM Intelligent: "PLUG-IN HYBRID VEHICLES (PHEV)" -> phev).
# The owner-confirmed S06 Highline Plus 1.5L Turbo petrol (OC-1, price id be8698176c21, EGP 1,390,000) and the Corolla petrol correction
# (C14, original hybrid fact kept in correction history) are NOT old observations and are checked separately (test_owner_confirmed_*,
# test_at174_*); they need no override here.
APPROVED_OVERRIDES = {
    "ffbd95483129": {"powertrain": ("Petrol", "petrol")},
    "4df0c9037b86": {"powertrain": ("Petrol", "petrol")},
    "56da3a73ba02": {"powertrain": ("Petrol", "phev")},
}
# REQUIRED additions (fields the old served trim did not have): price_id -> {field: exact value}. Each must be PRESENT and EXACTLY equal:
# omitting or changing plug_in, powertrain (only where the old trim had none) or the VP-1 powertrain_source (rule, sha256, url, wording) is a
# violation. A replaced row not listed here (s-05, s-07, s-09) may not gain any of these fields.
_SHA = "2adfa42e9105ed3cbc6bfd1056dce18dd69ce0f30e44f780d505116c2a0e0562"
_URL = "https://drive.google.com/file/d/1J0jxomzyG9QwYyfRg0bCBQ9acAVkjMIe/view"
def _vp(w):
    return {"rule": "VP-1", "sha256": _SHA, "url": _URL, "wording": w}
REQUIRED_ADDITIONS = {
    "ffbd95483129": {"plug_in": False, "powertrain_source": _vp("GASOLINE-POWERED VEHICLES: S06 Highline 1.5L Turbo")},
    "4df0c9037b86": {"plug_in": False, "powertrain_source": _vp("GASOLINE-POWERED VEHICLES: S06 Premium 1.6L Turbo")},
    "56da3a73ba02": {"plug_in": True, "powertrain_source": _vp("PLUG-IN HYBRID VEHICLES (PHEV): S06DM Intelligent")},
    "a9f460462c28": {"powertrain": "phev", "plug_in": True, "powertrain_source": _vp("PLUG-IN HYBRID VEHICLES (PHEV): S08DM Intelligent")},
}
APPROVED_ADDITIONS = REQUIRED_ADDITIONS  # backward-compatible name


def eight_row_violations(old_models, now_models, prices, refreshes, overrides=APPROVED_OVERRIDES, additions=REQUIRED_ADDITIONS):
    """old_models/now_models: p1_id -> canonical model dict (RAW old, no VP-1 stripping). prices: registry/u11_prices.csv rows."""
    out, used = [], set()
    pr = {r["price_id"]: r for r in prices}
    if len(refreshes) != 8:
        out.append(f"expected 8 refreshes, got {len(refreshes)}")
    for x in refreshes:
        pid = x["price_id"]
        r = pr.get(pid)
        if not r or (r["p1_id"], r["trim_label"], int(r["price_egp"])) != (x["p1_id"], x["trim"], x["price_egp"]):
            out.append(f"{pid}: registry row missing or different from review file")
            continue
        if r["status"] != "CORROBORATES_TIER_A_DOC":
            out.append(f"{pid}: old row not retained as CORROBORATES_TIER_A_DOC ({r['status']})")
        key = (int(r["model_year"]), r["trim_label"], int(r["price_egp"]))
        o = [t for t in ((old_models.get(r["p1_id"]) or {}).get("price") or {}).get("trims", [])
             if (t.get("model_year"), t["label"], t["price_egp"]) == key]
        n = [t for t in ((now_models.get(r["p1_id"]) or {}).get("price") or {}).get("trims", [])
             if (t.get("model_year"), t["label"], t["price_egp"]) == key]
        if len(o) != 1 or len(n) != 1:
            out.append(f"{pid}: old trim found {len(o)}x, replacement found {len(n)}x for {key}")
            continue
        o, n = o[0], n[0]
        ov = overrides.get(pid, {})
        for f, v in o.items():
            if f in PROVENANCE_FIELDS:
                continue
            if f in ov:
                if v != ov[f][0] or n.get(f) != ov[f][1]:
                    out.append(f"{pid}: override {f} expected {ov[f]}, saw ({v!r}, {n.get(f)!r})")
                else:
                    used.add((pid, f))
            elif n.get(f) != v:
                out.append(f"{pid}: field {f} not retained: old {v!r} new {n.get(f)!r}")
        ad = additions.get(pid, {})
        for f in n:
            if f in o or f in PROVENANCE_FIELDS:
                continue
            if f not in ADDITION_FIELDS:
                out.append(f"{pid}: unexpected added field {f}")
            elif f not in ad:
                out.append(f"{pid}: added {f}={n[f]!r} not approved for this row")
        for f, v in ad.items():
            if f in o:
                continue  # a field the old trim had is governed by overrides
            if f not in n:
                out.append(f"{pid}: required added field {f} omitted")
            elif n[f] != v or type(n[f]) is not type(v):
                out.append(f"{pid}: required added field {f} changed: {n[f]!r} != {v!r}")
        if n.get("tier") != "A":
            out.append(f"{pid}: tier {n.get('tier')!r}")
    for pid, fl in overrides.items():
        for f in fl:
            if (pid, f) not in used:
                out.append(f"{pid}: approved override {f} did not apply (stale allowlist)")
    return out
