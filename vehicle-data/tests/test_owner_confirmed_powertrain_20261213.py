"""AT-174 owner-confirmed powertrain (13 Dec 2026): Soueast S06 MY2027 Highline Plus 1.5L Turbo is petrol (OC-1)."""
import csv, json, pathlib, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "0606f8960975f137ed677220f8103beac91bec4e"  # AT-174 integration commit, before this change
KEY = ("soueast/s-06", 2027, "Highline Plus 1.5L Turbo")
ROX = ("rox/01", "rox/adamas")
STATEMENT = "owner_confirmed, CEO Mega, 2026-12-13, via Ops/Suzy relay"


def trims(rel):
    for e in rel["entries"] + rel["market_additions"]:
        for t in ((e["accepted"].get("price") or {}).get("trims") or []):
            yield (e.get("p1_id") or e.get("identity"), t.get("model_year"), t["label"]), t


class OwnerConfirmedPowertrain(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rel = json.loads((ROOT / "views/catalogue-serving.release.json").read_text())
        cls.now = dict(trims(cls.rel))

    def test_provenance_fields(self):
        t = self.now[KEY]
        self.assertEqual((t["powertrain"], t["plug_in"], t["price_egp"], t["price_egp"] == 1390000), ("petrol", False, 1390000, True))
        s = t["powertrain_source"]
        self.assertEqual((s["rule"], s["provenance"], s["confirmed_by"], s["confirmed_on"], s["channel"], s["price_id"], s["statement"]),
                         ("OC-1", "owner_confirmed", "CEO Mega", "2026-12-13", "Ops/Suzy relay", "be8698176c21", STATEMENT))
        self.assertIs(s["printed_on_price_list"], False)  # not printed wording
        self.assertIs(s["inferred"], False)  # not generic single-powertrain inference
        self.assertNotIn("wording", s)
        self.assertNotEqual(s["rule"], "VP-1")

    def test_price_and_date_unchanged(self):
        t = self.now[KEY]
        self.assertEqual((t["price_egp"], t["date_basis"], t["as_of"], t["effective_date"]), (1390000, "SOURCE_PRINTED_DATE", "2026-11-18", None))

    def test_only_one_trim_is_owner_confirmed(self):
        oc = [k for k, t in self.now.items() if (t.get("powertrain_source") or {}).get("rule") == "OC-1"]
        self.assertEqual(oc, [KEY])
        reg = list(csv.DictReader((ROOT / "registry/owner_confirmed_powertrains.csv").open(newline="", encoding="utf-8")))
        self.assertEqual([(r["p1_id"], int(r["model_year"]), r["trim_label"]) for r in reg], [KEY])

    def test_no_other_trim_powertrain_or_provenance_changed(self):
        try:
            old = json.loads(subprocess.run(["git", "show", f"{BASE}:vehicle-data/views/catalogue-serving.release.json"], cwd=ROOT,
                                            capture_output=True, check=True).stdout)
        except Exception as ex:  # needs full git history
            self.skipTest(f"baseline {BASE[:7]} not available: {ex}")
        old = {k: v for k, v in trims(old) if k[0] not in ROX}  # ROX is dispositioned separately (test_rox_disposition_20261229)
        # MG Al Mansour 17.12.2026: the six MG models' price trims are covered by tests/test_mg_mansour_20261217.py (exact before/after, powertrain kept)
        MG = ("mg/4", "mg/5", "mg/7", "mg/hs", "mg/zs", "mg/rx5")
        old = {k: v for k, v in old.items() if k[0] not in MG}
        now = {k: v for k, v in self.now.items() if k[0] not in ROX and k[0] not in MG}
        self.assertEqual(set(old), set(now))
        WAVE2 = {"dfsk/e5", "dfsk/e5-plus", "avatr/07"}  # P2 wave 2 VP-1 REEV rows are covered by tests/test_p2_wave2_20261229.py
        pick = lambda t: (t.get("powertrain"), t.get("plug_in"), t.get("powertrain_source"), t["price_egp"], t.get("date_basis"), t.get("as_of"))
        self.assertEqual([k for k in old if k != KEY and k[0] not in WAVE2 and pick(old[k]) != pick(now[k])], [])
        self.assertEqual(old[KEY]["powertrain"], "Petrol")  # was generic single-powertrain inference, no source
        self.assertNotIn("powertrain_source", old[KEY])

    def test_sibling_s06_trims_keep_printed_wording(self):
        for l in ("Highline 1.5L Turbo", "Premium 1.6L Turbo", "DM Intelligent 1.5L Turbo PHEV"):
            self.assertEqual(self.now[("soueast/s-06", 2027, l)]["powertrain_source"]["rule"], "VP-1")


if __name__ == "__main__":
    unittest.main()
