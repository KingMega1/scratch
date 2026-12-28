"""P2 integrator 2026-12-28: PS-3 supersession is trim/year-scoped (canonical.supersede) and the AT-174 eight-row loss guard compares every
non-provenance field. Synthetic function-level fixtures plus negative controls on the committed canonical output.
CANONICAL_PATH may point at another canonical.py (used to prove these fixtures FAIL on the unfixed 3583a64 code)."""
import copy, csv, importlib.util, json, os, pathlib, sys, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from at174_guard import eight_row_violations, APPROVED_OVERRIDES, REQUIRED_ADDITIONS
_p = os.environ.get("CANONICAL_PATH", str(ROOT / "scripts" / "canonical.py"))
_s = importlib.util.spec_from_file_location("canon_under_test", _p)
C = importlib.util.module_from_spec(_s)
_s.loader.exec_module(C)

OLD_ISS, NEW_ISS = "Issuer A (CEO-supplied)", "Issuer B (CEO-supplied)"
EIGHT = ["d8ec51473826", "ffbd95483129", "4df0c9037b86", "56da3a73ba02", "98d068262f65", "eae0de5d8c13", "a9f460462c28", "bf0efe9fa10a"]


def row(trim, price, issuer, eff="", basis=None, as_of=None, year="2027", p1="test/model", ref=None, key=None, kind="trim"):
    basis = basis or ("SOURCE_STATED" if eff else "SOURCE_PRINTED_DATE")
    return dict(p1_id=p1, model_year=year, trim_label=trim, trim_key=key or trim.lower().replace(" ", ""), price_egp=price, effective_date=eff,
                date_basis=basis, as_of=as_of or eff, issuer=issuer, tier="A", status="ACCEPT", reason="PA-1", kind=kind,
                evidence_ref=ref or issuer, evidence_url="u")


def run(rows, **kw):
    rows = copy.deepcopy(rows)
    import inspect
    if "authority" in inspect.signature(C.supersede).parameters:
        C.supersede(rows, [], **{"authority": [], "aliases": {}, **kw})
    else:  # unfixed 3583a64 code has no scoping parameters: the same fixtures run against its real logic
        C.supersede(rows, [])
    return [r["status"] for r in rows], rows


class SupersedeScope(unittest.TestCase):
    OLD = lambda self, **k: row("Premium", 1500000, OLD_ISS, eff="2026-10-18", **k)

    def test_a_partial_list_different_trim_keeps_both(self):  # fixture (a)
        s, _ = run([self.OLD(), row("Base", 1000000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_b_same_price_distinct_trims_no_corroboration(self):  # fixture (b)
        s, _ = run([self.OLD(), row("Base", 1500000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_c_same_trim_printed_refresh_supersedes(self):  # fixture (c)
        s, r = run([self.OLD(), row("Premium", 1500000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["CORROBORATES_TIER_A_DOC", "ACCEPT"])
        s, r = run([self.OLD(), row("Premium", 1600000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"])
        self.assertEqual(r[1]["effective_date"], "")  # printed date orders documents only, never emitted as effective_date
        self.assertEqual(r[1]["date_basis"], "SOURCE_PRINTED_DATE")

    def test_d_stated_date_partial_list_keeps_both(self):  # fixture (d)
        for price in (1000000, 1500000):
            s, _ = run([self.OLD(), row("Base", price, NEW_ISS, eff="2026-11-18")])
            self.assertEqual(s, ["ACCEPT", "ACCEPT"], price)

    def test_same_trim_stated_newer_date_supersedes(self):
        s, _ = run([self.OLD(), row("Premium", 1600000, NEW_ISS, eff="2026-11-18")])
        self.assertEqual(s, ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"])

    def test_older_printed_date_never_wins(self):
        s, _ = run([self.OLD(), row("Premium", 1600000, NEW_ISS, as_of="2026-09-01")])
        self.assertEqual(s, ["ACCEPT", "SUPERSEDED_BY_NEWER_TIER_A"])  # the stated 2026-10-18 row is newer; the older printed list loses
        s, _ = run([self.OLD(), row("Base", 1600000, NEW_ISS, as_of="2026-09-01")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_different_model_year_unaffected(self):
        s, _ = run([self.OLD(), row("Premium", 1600000, NEW_ISS, as_of="2026-11-18", year="2028")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_different_model_unaffected(self):
        s, _ = run([self.OLD(), row("Premium", 1600000, NEW_ISS, as_of="2026-11-18", p1="test/other")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_complementary_channels_never_supersede(self):
        a, b = "Abou Ghaly Motors (Geely distributor) price list (CEO-supplied)", "Auto Mobility (Geely distributor, CKD) price list (CEO-supplied)"
        s, _ = run([row("GL", 1, a, eff="2026-10-01", p1="geely/emgrand"), row("GL", 2, b, eff="2026-11-01", p1="geely/emgrand")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_trim_label_must_match_exactly_not_only_key(self):
        s, _ = run([self.OLD(), row("PREMIUM", 1600000, NEW_ISS, as_of="2026-11-18", key="premium")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_blank_model_year_old_row_still_binds_same_trim(self):  # existing model-year exception, now trim-scoped
        s, _ = run([row("Premium", 1500000, OLD_ISS, eff="2026-10-18", year=""), row("Premium", 1600000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"])
        s, _ = run([row("Premium", 1500000, OLD_ISS, eff="2026-10-18", year=""), row("Base", 1600000, NEW_ISS, as_of="2026-11-18")])
        self.assertEqual(s, ["ACCEPT", "ACCEPT"])

    def test_alias_binds_label_variant_of_same_trim_only(self):
        web = row("HL-Turbo", 1524900, "kia_eg_web", basis="OBSERVED", as_of="2026-10-13", year="", key="hlturbo")
        doc = row("Highline Turbo", 1524900, NEW_ISS, eff="2026-10-13")
        self.assertEqual(run([web, doc])[0], ["ACCEPT", "ACCEPT"])  # no alias, no binding (price equality alone is never enough)
        al = {("test/model", "kia_eg_web", "hlturbo", "HL-Turbo"): ("highlineturbo", "Highline Turbo")}
        self.assertEqual(run([web, doc], aliases=al)[0], ["CORROBORATES_TIER_A_DOC", "ACCEPT"])
        with self.assertRaises(SystemExit):  # stale alias stops the build
            run([doc], aliases=al)


class CompleteListAuthority(unittest.TestCase):
    def auth(self, trims=("Base",), **k):
        return [dict(p1_id="test/model", model_year="2027", issuer=NEW_ISS, evidence_ref=NEW_ISS, verified_by="reviewer", verified_on="2026-12-28",
                     basis="checked against source PDF", covers_trims=[dict(trim_key=t.lower(), trim_label=t) for t in trims], **k)]

    def test_e_authority_positive_control(self):
        rows = [row("Premium", 1500000, OLD_ISS, eff="2026-10-18"), row("Base", 1000000, NEW_ISS, as_of="2026-11-18")]
        self.assertEqual(run(rows)[0], ["ACCEPT", "ACCEPT"])  # default OFF
        s, r = run(rows, authority=self.auth())
        self.assertEqual(s, ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"])
        self.assertIn("complete-list authority", r[0]["reason"])
        s, _ = run([row("Premium", 1000000, OLD_ISS, eff="2026-10-18"), row("Base", 1000000, NEW_ISS, as_of="2026-11-18")], authority=self.auth())
        self.assertEqual(s, ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"])  # an absent trim is superseded, never 'corroborated' by price equality

    def test_authority_scope_limits(self):
        auth = self.auth()
        for old in (row("Premium", 1500000, OLD_ISS, eff="2026-10-18", year="2028"), row("Premium", 1500000, OLD_ISS, eff="2026-10-18", p1="test/other"),
                    row("Premium", 1500000, OLD_ISS, eff="2026-12-01")):  # other year / other model / older doc is newer than the list
            self.assertEqual(run([old, row("Base", 1000000, NEW_ISS, as_of="2026-11-18")], authority=auth)[0], ["ACCEPT", "ACCEPT"])
        a, b = "Abou Ghaly Motors (Geely distributor) price list (CEO-supplied)", "Auto Mobility (Geely distributor, CKD) price list (CEO-supplied)"
        rows = [row("GL", 1, a, eff="2026-10-01", p1="geely/emgrand"), row("Other", 2, b, eff="2026-11-01", p1="geely/emgrand", ref="B")]
        au = [dict(self.auth(trims=("Other",))[0], p1_id="geely/emgrand", issuer=b, evidence_ref="B")]
        self.assertEqual(run(rows, authority=au)[0], ["ACCEPT", "ACCEPT"])  # channel exception survives authority

    def test_invalid_authority_stops_build(self):
        rows = [row("Premium", 1500000, OLD_ISS, eff="2026-10-18"), row("Base", 1000000, NEW_ISS, as_of="2026-11-18")]
        for bad in (self.auth(trims=("Base", "Premium")), self.auth(trims=("Other",)), [dict(self.auth()[0], verified_by="")],
                    [dict(self.auth()[0], evidence_ref="nope")], [dict(self.auth()[0], covers_trims=[])]):
            with self.assertRaises(SystemExit):
                run(rows, authority=bad)

    def test_shipped_authority_is_off(self):
        self.assertEqual(json.loads((ROOT / "config" / "complete_list_authority.json").read_text())["lists"], [])


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class EightRowGuardNegativeControls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import subprocess
        base = "01f976ed5eadd6a8fdc9a649c8adc8f0145fc01b"
        cls.old = {m["p1_id"]: m for m in json.loads(subprocess.check_output(["git", "show", f"{base}:vehicle-data/views/canonical_u11.json"], cwd=ROOT))["models"]}
        cls.now = {m["p1_id"]: m for m in json.loads((ROOT / "views/canonical_u11.json").read_text())["models"]}
        cls.prices = rd("registry/u11_prices.csv")
        cls.ref = json.loads((ROOT / "review/at174-integration-20261212.json").read_text())["change_B"]["refreshes"]
        cls.pr = {r["price_id"]: r for r in cls.prices}
        assert sorted(x["price_id"] for x in cls.ref) == sorted(EIGHT)

    def v(self, now=None, **k):
        return eight_row_violations(self.old, now or self.now, self.prices, self.ref, **k)

    def trim(self, now, pid):
        r = self.pr[pid]
        return next(t for t in now[r["p1_id"]]["price"]["trims"] if (t["model_year"], t["label"], t["price_egp"]) == (int(r["model_year"]), r["trim_label"], int(r["price_egp"])))

    def test_positive_control_clean(self):
        self.assertEqual(self.v(), [])

    def mutated(self, pid, field, value):
        now = copy.deepcopy(self.now)
        t = self.trim(now, pid)
        if value is None:
            del t[field]
        else:
            t[field] = value
        return self.v(now)

    def test_powertrain_mutation_caught_for_all_eight(self):
        for pid in EIGHT:
            self.assertTrue(self.mutated(pid, "powertrain", "INVALID_MUTATION"), pid)

    def test_price_mutation_caught_for_all_eight(self):
        for pid in EIGHT:
            self.assertTrue(self.mutated(pid, "price_egp", 1), pid)

    def test_other_non_provenance_fields_caught_for_all_eight(self):
        for pid in EIGHT:
            for f, val in (("label", "Mutated 1.5L Turbo"), ("model_year", 2026), ("tier", "B"), ("unexpected_field", "x")):
                self.assertTrue(self.mutated(pid, f, val), (pid, f))

    def test_removed_trim_caught(self):
        for pid in EIGHT:
            now = copy.deepcopy(self.now)
            t = self.trim(now, pid)
            now[self.pr[pid]["p1_id"]]["price"]["trims"].remove(t)
            self.assertTrue(self.v(now), pid)

    def test_omitted_required_added_field_caught_per_id(self):  # Suzy escape: replacement missing powertrain_source / plug_in / powertrain
        for pid, req in REQUIRED_ADDITIONS.items():
            for f in req:
                self.assertTrue(self.mutated(pid, f, None), (pid, f, "omission"))

    def test_changed_required_added_field_caught_per_id(self):
        for pid, req in REQUIRED_ADDITIONS.items():
            for f, v in req.items():
                bad = {"plug_in": (not v) if isinstance(v, bool) else None, "powertrain": "INVALID_MUTATION"}.get(f)
                if f == "powertrain_source":
                    for k in v:  # change each provenance key in turn, and drop each key in turn
                        self.assertTrue(self.mutated(pid, f, dict(v, **{k: "MUTATED"})), (pid, f, k))
                        self.assertTrue(self.mutated(pid, f, {x: y for x, y in v.items() if x != k}), (pid, f, k, "dropped"))
                    self.assertTrue(self.mutated(pid, f, dict(v, rule="OC-1")), (pid, f, "rule"))
                else:
                    self.assertTrue(self.mutated(pid, f, bad), (pid, f))

    def test_unlisted_rows_may_not_gain_powertrain_fields(self):
        for pid in set(EIGHT) - set(REQUIRED_ADDITIONS):
            for f, val in (("powertrain_source", {"rule": "VP-1"}), ("plug_in", False)):
                self.assertTrue(self.mutated(pid, f, val), (pid, f))

    def test_stale_or_wrong_override_caught(self):
        self.assertTrue(self.v(overrides={**APPROVED_OVERRIDES, "d8ec51473826": {"powertrain": ("Petrol", "petrol")}}))
        self.assertTrue(self.v(overrides={"ffbd95483129": {"powertrain": ("Petrol", "petrol")}}))  # others now unexplained

    def test_registry_row_status_change_caught(self):
        prices = copy.deepcopy(self.prices)
        next(r for r in prices if r["price_id"] == "bf0efe9fa10a")["status"] = "SUPERSEDED_BY_NEWER_TIER_A"
        self.assertTrue(eight_row_violations(self.old, self.now, prices, self.ref))


class ApprovedChangesRetained(unittest.TestCase):
    def test_s06_highline_plus_petrol_and_corolla_unchanged(self):
        now = {m["p1_id"]: m for m in json.loads((ROOT / "views/canonical_u11.json").read_text())["models"]}
        t = next(t for t in now["soueast/s-06"]["price"]["trims"] if t["label"] == "Highline Plus 1.5L Turbo")
        self.assertEqual((t["price_egp"], t["powertrain"], t["powertrain_source"]["rule"], t["powertrain_source"]["price_id"]), (1390000, "petrol", "OC-1", "be8698176c21"))
        v = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] == "toyota/corolla" and r["field"] == "power_hp"]
        self.assertEqual(sorted(r["value"] for r in v), ["120", "120 HP/ 6000 RPM"])
        c = [r for r in rd("registry/spec_fact_corrections.csv") if r["correction_id"] == "C14-REWORK-COROLLA-POWER-SEPARATION"]
        self.assertEqual(len(c), 1)


if __name__ == "__main__":
    unittest.main()
