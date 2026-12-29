"""ROX integration receipts (P2-ROX-20261229; AT-106 1-6 and AT-131 R1-R2 as accepted in AT-138). Pins the served state:
- four Tier B price OBSERVATIONS added under exact model + seat label, model year UNCONFIRMED, publication dates preserved;
- the MY2026 rox/01 rows stay and keep price_from; the six rox/adamas MY2026 rows stay REWORK (not served);
- accepted source-scoped specs; held items (cluster, ROX 01 screens, facelift/MY, MY2027 and Family/Aviation aliases) absent."""
import csv, json, pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class RoxIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rel = {m["p1_id"]: m for m in json.loads((ROOT / "views/catalogue-serving.release.json").read_text())["entries"]}
        cls.prices = [r for r in rd("registry/u11_prices.csv") if r["p1_id"].startswith("rox/")]
        cls.specs = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"].startswith("rox/") and r["status"] == "ACCEPT"]

    def trims(self, k):
        return sorted((t["label"], t["model_year"], t["price_egp"], t["tier"], t["as_of"]) for t in self.rel[k]["accepted"]["price"]["trims"])

    def test_rox01_served_trims(self):
        self.assertEqual(self.trims("rox/01"), sorted([("Family 7 Seats", 2026, 3500000, "B", "2026-10-22"), ("Aviation 6 Seats", 2026, 3585000, "B", "2026-10-22"),
                                                       ("7 Seats", None, 3690000, "B", "2026-11-15"), ("6 Seats", None, 3790000, "B", "2026-11-15")], key=str))
        p = self.rel["rox/01"]["accepted"]["price"]
        self.assertEqual((p["price_from"], p["model_year"]), (3500000, 2026))  # newest-dated rule keeps the MY2026 cohort for price_from

    def test_adamas_served_trims_my_unconfirmed(self):
        self.assertEqual(self.trims("rox/adamas"), sorted([("7 Seats", None, 4200000, "B", "2026-11-15"), ("6 Seats", None, 4300000, "B", "2026-11-15")], key=str))
        self.assertIsNone(self.rel["rox/adamas"]["accepted"]["price"]["model_year"])
        for t in self.rel["rox/adamas"]["accepted"]["price"]["trims"]:
            self.assertIsNone(t["effective_date"])
            self.assertEqual(t["date_basis"], "OBSERVED")
            self.assertNotIn("powertrain", t)

    def test_no_alias_and_no_my2027(self):
        for r in self.prices:
            self.assertNotEqual(r["model_year"], "2027")
            if r["price_egp"] in ("3690000", "3790000", "4200000", "4300000"):
                self.assertEqual((r["status"], r["tier"], r["model_year"], r["effective_date"]), ("ACCEPT", "B", "", ""))
                self.assertIn(r["trim_label"], ("7 Seats", "6 Seats"))

    def test_adamas_mY2026_rows_still_rework(self):
        old = [r for r in self.prices if r["p1_id"] == "rox/adamas" and r["model_year"] == "2026"]
        self.assertEqual(len(old), 6)
        self.assertTrue(all(r["status"] == "REWORK" for r in old))

    def test_specs_exact(self):
        got = {(r["p1_id"], r["field"], r["applicability"][:22]): (r["value"], r["unit"]) for r in self.specs if r["field"] != "powertrain_class" and r["applicability"].startswith(("Egypt brochure ROX", "Egypt OEM ROX"))}
        ad = {"length_mm": ("5298", "mm"), "width_mm": ("1985", "mm"), "height_mm": ("1856", "mm"), "wheelbase_mm": ("3010", "mm"), "battery_kwh": ("56.01", "kWh"),
              "ev_range_km": ("235", "km WLTC"), "total_range_km": ("1226", "km WLTC combined"), "central_screen_in": ("15.7", "in"), "rear_screen_in": ("15.7", "in")}
        rx = {"length_mm": ("5295", "mm"), "width_mm": ("1980", "mm"), "height_mm": ("1869", "mm"), "wheelbase_mm": ("3010", "mm"), "battery_kwh": ("56.01", "kWh"),
              "ev_range_km": ("235", "km WLTC"), "total_range_km": ("1115", "km WLTC hybrid")}
        self.assertEqual({k[1]: v for k, v in got.items() if k[0] == "rox/adamas"}, ad)
        self.assertEqual({k[1]: v for k, v in got.items() if k[0] == "rox/01"}, rx)

    def test_held_items_not_integrated(self):
        fields = {r["field"] for r in self.specs}
        self.assertFalse(fields & {"instrument_cluster_in", "cluster_in"})
        self.assertFalse([r for r in self.specs if r["p1_id"] == "rox/01" and "screen" in r["field"]])
        self.assertFalse([r for r in self.specs if r["p1_id"] == "rox/adamas" and r["field"] in ("power_hp", "powertrain_class")])

    def test_rox01_not_electric_generic_hybrid_sc1(self):
        cor = [r for r in rd("registry/spec_fact_corrections.csv") if r["p1_id"] == "rox/01"]
        self.assertEqual([(r["correction_id"], r["field"], r["value"], r["decided_on"]) for r in cor],
                         [("ROX01-POWERTRAIN-CLASS-ELECTRIC-REMOVED", "powertrain_class", "Electric", "2026-12-29")])
        self.assertIn("CEO 10:20 gate + Suzy 29 Dec relay (ROX hybrid evidence)", cor[0]["decision_ref"])
        pc = [r for r in self.specs if r["p1_id"] == "rox/01" and r["field"] == "powertrain_class"]
        self.assertEqual([r["value"] for r in pc], ["Hybrid"])
        a = self.rel["rox/01"]["accepted"]
        self.assertEqual([x["value"] for x in a["specs"]["powertrain_class"]], ["Hybrid"])
        self.assertEqual({t["powertrain"] for t in a["price"]["trims"]}, {"Hybrid"})
        self.assertEqual(self.rel["rox/01"]["powertrains"], ["hybrid"])
        for k in ("plug_in", "powertrain_source"):  # plug-in vs range-extender not distinguished: finer variant HOLD
            self.assertFalse([t for t in a["price"]["trims"] if k in t])

    def test_price_from_unchanged(self):
        p = self.rel["rox/01"]["accepted"]["price"]
        self.assertEqual((p["price_from"], p["model_year"], p["as_of"]), (3500000, 2026, "2026-10-22"))

    def test_no_logo_brochure_official_hero(self):
        for k in ("rox/01", "rox/adamas"):
            a = self.rel[k]["accepted"]
            self.assertFalse(a["brochures"] or a["logo"] or a["hero_image"] or a["gallery"])


if __name__ == "__main__":
    unittest.main()
