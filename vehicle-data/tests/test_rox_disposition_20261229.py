"""ROX disposition receipts (P2-ROX-20261229). No accepted ROX data was added or changed: this pins the served state so a later
change to ROX is deliberate. rox/01: two Tier B 2026 trim prices served. rox/adamas: no accepted price (PB-2 REWORK, trim labels differ
across sites with no documented alias). No ROX logo, brochure, official hero or gallery is accepted."""
import csv, json, pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class RoxDisposition(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rel = {m["p1_id"]: m for m in json.loads((ROOT / "views/catalogue-serving.release.json").read_text())["entries"]}
        cls.prices = [r for r in rd("registry/u11_prices.csv") if r["p1_id"].startswith("rox/")]

    def test_rox01_served_rows_exact(self):
        tr = self.rel["rox/01"]["accepted"]["price"]["trims"]
        self.assertEqual([(t["label"], t["model_year"], t["price_egp"], t["tier"]) for t in tr],
                         [("Family 7 Seats", 2026, 3500000, "B"), ("Aviation 6 Seats", 2026, 3585000, "B")])

    def test_rox01_2025_rows_not_served(self):
        for r in self.prices:
            if r["p1_id"] == "rox/01" and r["model_year"] == "2025":
                self.assertEqual(r["status"], "REWORK")

    def test_adamas_no_accepted_price(self):
        self.assertIsNone(self.rel["rox/adamas"]["accepted"]["price"])
        rows = [r for r in self.prices if r["p1_id"] == "rox/adamas"]
        self.assertEqual(len(rows), 6)
        self.assertTrue(all(r["status"] == "REWORK" for r in rows))

    def test_no_rox_logo_brochure_official_hero(self):
        for k in ("rox/01", "rox/adamas"):
            a = self.rel[k]["accepted"]
            self.assertFalse(a["brochures"] or a["logo"] or a["hero_image"] or a["gallery"])


if __name__ == "__main__":
    unittest.main()
