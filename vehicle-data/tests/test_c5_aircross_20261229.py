"""C5 Aircross (m_000008) P2 integration, 29 Dec 2026: technical identity only; prices unchanged; seven unverified Citroen prices not served."""
import csv, json, pathlib, subprocess, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
P1 = "citroen/c5-aircross"
ID = "1qkKxDHbKoyUpjyw_U3DC3p8bcJ2G852F"
FACTS = {"engine_l": "1.6", "power_hp": "180", "torque_nm": "300", "transmission": "6-speed automatic", "fuel_tank_l": "55",
         "boot_l": "565", "boot_max_l": "1668", "length_mm": "4652", "width_mm": "1902", "height_mm": "1689", "wheelbase_mm": "2784"}
NOT_PROMOTED = {"powertrain_class", "drive", "seats", "ground_clearance_mm", "airbags", "wheels_in", "warranty_new"}


def rd(p):
    return list(csv.DictReader(open(ROOT / p, encoding="utf-8", newline="")))


def prev(path):
    out = subprocess.run(["git", "show", "d26ca5584c6fe39a9213744e09a319daf7ed8375:vehicle-data/" + path], cwd=ROOT, capture_output=True, text=True, check=True)
    return out.stdout


class C5(unittest.TestCase):
    def test_brochure_row(self):
        r = [b for b in rd("registry/brochures.csv") if b["drive_id"] == ID]
        self.assertEqual(len(r), 1)
        self.assertEqual((r[0]["p1_id"], r[0]["status"], r[0]["bytes"]), (P1, "ACCEPT", "11235847"))
        self.assertIn("no MY, date or price", r[0]["reason"])
        old = [b for b in rd("registry/brochures.csv") if b["drive_id"] == "1z1YyR0vdu3gHJTqhAt9EVcB0ICm3hRvr"]
        self.assertEqual(old[0]["status"], "MARKET_STATUS_CONFLICT")  # older generation untouched

    def test_facts_exact_and_sourced(self):
        got = {r["field"]: r for r in rd("registry/spec_facts.csv") if r["source_drive_id"] == ID}
        self.assertEqual({k: v["value"] for k, v in got.items()}, FACTS)
        for r in got.values():
            self.assertEqual((r["p1_id"], r["status"]), (P1, "ACCEPT"))
            self.assertIn("model year unstated", r["applicability"])
            self.assertIn("all grades", r["applicability"])

    def test_no_grade_equipment_or_unprinted_fields(self):
        fields = {r["field"] for r in rd("registry/spec_facts.csv") if r["source_drive_id"] == ID}
        self.assertFalse(fields & NOT_PROMOTED)

    def test_prices_unchanged_and_no_new_c5_price(self):
        OTHER = ("rox/01", "rox/adamas", "mg/4", "mg/5", "mg/7", "mg/hs", "mg/zs", "mg/rx5")  # later accepted ROX and MG lanes add price rows / spec facts; everything else must be unchanged
        cur = [r for r in rd("registry/u11_prices.csv") if r["p1_id"] not in OTHER]
        self.assertEqual(cur, [r for r in csv.DictReader(prev("registry/u11_prices.csv").splitlines()) if r["p1_id"] not in OTHER])
        rows = [r for r in rd("registry/u11_prices.csv") if r["p1_id"] == P1 and r["status"] == "ACCEPT"]
        self.assertEqual(sorted((r["trim_label"], r["price_egp"], r["model_year"]) for r in rows),
                         [("Advanced", "1749000", "2027"), ("Ultimate", "1989000", "2027")])
        self.assertFalse([r for r in rd("registry/u11_prices.csv") if r["p1_id"] == P1 and ("meraude" in r["trim_label"].lower() or r["price_egp"] == "1849000")])

    def test_held_prices_not_served(self):
        d = json.loads((ROOT / "views/catalogue-serving.release.json").read_text())
        e = [m for m in d["market_additions"] if m["identity"] == P1][0]
        trims = {(t["label"], t["price_egp"]) for t in (e["accepted"]["price"] or {}).get("trims", [])}
        self.assertEqual(trims, {("Advanced", 1749000), ("Ultimate", 1989000)})
        self.assertNotIn(1849000, {p for _, p in trims})

    def test_c5_spec_values_served_with_source(self):
        d = json.loads((ROOT / "views/canonical_u11.json").read_text())
        m = [x for x in d["models"] if x["p1_id"] == P1][0]
        for f, v in FACTS.items():
            self.assertIn((v, "drive:" + ID), {(s["value"], s["source"]) for s in m["specs"][f]}, f)

    def test_only_c5_changed_in_registry(self):
        self.assertEqual((ROOT / "registry/price_holds.csv").read_text(), prev("registry/price_holds.csv"))
        cur = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] not in (P1, "rox/01", "rox/adamas", "nissan/qashqai", "nissan/sentra")]
        old = [r for r in csv.DictReader(prev("registry/u11_spec_facts.csv").splitlines()) if r["p1_id"] not in (P1, "rox/01", "rox/adamas", "nissan/qashqai", "nissan/sentra")]
        self.assertEqual(cur, old)


if __name__ == "__main__":
    unittest.main()
