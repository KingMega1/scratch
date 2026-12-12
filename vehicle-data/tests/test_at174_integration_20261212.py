"""AT-174 integration 2026-12-12: C14 Corolla power separation (A) and Soueast R1 slot 2 prices (B)."""
import csv, json, pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
OLD = {"d8ec51473826": ("soueast/s-05", 1090000), "ffbd95483129": ("soueast/s-06", 1370000), "4df0c9037b86": ("soueast/s-06", 1510000),
       "56da3a73ba02": ("soueast/s-06", 1689000), "98d068262f65": ("soueast/s-07", 1415000), "eae0de5d8c13": ("soueast/s-07", 1555000),
       "a9f460462c28": ("soueast/s-08-dm", 1849000), "bf0efe9fa10a": ("soueast/s-09", 1620000)}
SRC = "https://drive.google.com/file/d/1EXsdvbaiE8vMm1jF0ex0fTIV46zQc1ZJ/view"


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class CorollaPowerSeparation(unittest.TestCase):
    def test_hybrid_row_removed_petrol_rows_kept(self):
        v = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] == "toyota/corolla" and r["field"] == "power_hp"]
        self.assertEqual(sorted(r["value"] for r in v), ["120", "120 HP/ 6000 RPM"])
        self.assertFalse(any("Hybrid" in r["applicability"] or "189" in r["value"] for r in v))
        self.assertFalse(any(r["p1_id"] == "toyota/corolla-hybrid" and r["field"] == "power_hp" for r in rd("registry/u11_spec_facts.csv")))

    def test_original_row_kept_as_history(self):
        c = [r for r in rd("registry/spec_fact_corrections.csv") if r["correction_id"] == "C14-REWORK-COROLLA-POWER-SEPARATION"]
        self.assertEqual(len(c), 1)
        self.assertEqual((c[0]["value"], c[0]["applicability"], c[0]["original_status"]), ("96 HP(Engine) & 93 HP(HEV Motor)", "Corolla Hybrid", "ACCEPT"))
        obs = (ROOT / "inputs/u11/official/O4_2026-10-12_38371221478.official_observations.csv").read_text(encoding="utf-8")
        self.assertIn("96 HP(Engine) & 93 HP(HEV Motor)", obs)


class SoueastR1Slot2(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prices = rd("registry/u11_prices.csv")
        cls.rel = json.loads((ROOT / "views/catalogue-serving.release.json").read_text())

    def test_eight_refreshes_preserve_prior_observation(self):
        by = {r["price_id"]: r for r in self.prices}
        for pid, (p1, v) in OLD.items():
            self.assertEqual((by[pid]["p1_id"], int(by[pid]["price_egp"]), by[pid]["status"]), (p1, v, "CORROBORATES_TIER_A_DOC"))
            self.assertEqual(by[pid]["effective_date"], "2026-10-18")
        new = [r for r in self.prices if r["evidence_url"] == SRC and r["status"] == "ACCEPT"]
        self.assertEqual(len(new), 9)
        self.assertTrue(all(r["effective_date"] == "" and r["as_of"] == "2026-11-18" and r["tier"] == "A" for r in new))

    def test_new_trim_and_served_cohort(self):
        e = {x["p1_id"]: x for x in self.rel["entries"]}
        t = {(x["label"], x["price_egp"]) for x in e["soueast/s-06"]["accepted"]["price"]["trims"]}
        self.assertEqual(t, {("Highline 1.5L Turbo", 1370000), ("Highline Plus 1.5L Turbo", 1390000), ("Premium 1.6L Turbo", 1510000),
                             ("DM Intelligent 1.5L Turbo PHEV", 1689000)})
        for p1, v in (("soueast/s-05", 1090000), ("soueast/s-09", 1620000), ("soueast/s-08-dm", 1849000)):
            self.assertEqual([x["price_egp"] for x in e[p1]["accepted"]["price"]["trims"]], [v])
        for x in e["soueast/s-06"]["accepted"]["price"]["trims"]:
            self.assertIsNone(x["effective_date"])
            self.assertEqual(x["date_basis"], "SOURCE_PRINTED_DATE")

    def test_no_warranty_or_equipment_inheritance(self):
        e = next(x for x in self.rel["entries"] if x["p1_id"] == "soueast/s-06")
        self.assertNotIn("Highline Plus", json.dumps(e["accepted"]["specs"]))
