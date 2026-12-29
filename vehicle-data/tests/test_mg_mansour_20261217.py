import collections, csv, json, pathlib, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "daa045b25605fabccdff8ea5a700e0b86e38f320"
def rows(p): return list(csv.DictReader((ROOT / p).open(newline="", encoding="utf-8")))


class MgMansour20261217(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.led = rows("review/ceo_confirmed_prices_20261217mg.csv")
        cls.acc = rows("registry/ceo_confirmed_accepted_20261217mg.csv")
        cls.new = {m["p1_id"]: m for m in json.loads((ROOT / "views/canonical_u11.json").read_text())["models"]}
        cls.old = {m["p1_id"]: m for m in json.loads(subprocess.check_output(
            ["git", "show", BASE + ":vehicle-data/views/canonical_u11.json"], cwd=ROOT))["models"]}

    def served(self, k): return {t["label"]: t["price_egp"] for t in self.new[k]["price"]["trims"]}

    def test_fifteen_dispositioned(self):
        self.assertEqual(len(self.led), 15)
        self.assertEqual(collections.Counter(r["disposition"] for r in self.led), {"ACCEPT": 2, "UNCHANGED": 4, "HOLD": 9})
        self.assertEqual({r["ledger_row_id"] for r in self.acc}, {r["row_id"] for r in self.led if r["disposition"] == "ACCEPT"})
        for r in self.led:
            self.assertEqual((r["model_year"], r["document_date"], r["date_basis"]), ("", "2026-12-17", "SOURCE_PRINTED_DATE"))
            self.assertIn("Mansour", r["issuer"])

    def test_accepted_values_served_exact_label_no_inferred_dates(self):
        self.assertEqual(self.served("mg/rx5"), {"RX5+ Luxury": 1500000})
        self.assertEqual(self.served("mg/7"), {"Trophy": 1775000})
        for r in self.acc:
            self.assertEqual((r["model_year"], r["effective_date"], r["printed_date"], r["tier"]), ("", "", "2026-12-17", "A"))
            self.assertTrue(r["baseline_price_id"] and int(r["baseline_egp"]) + int(r["confirmed_delta_egp"]) == int(r["price_egp"]))

    def test_only_mg7_and_rx5_price_changed(self):
        changed = {k for k, m in self.new.items() if m != self.old[k]}
        self.assertEqual(changed, {"mg/7", "mg/rx5"})
        for k in changed:
            self.assertEqual({f for f in self.new[k] if self.new[k][f] != self.old[k].get(f)}, {"price"})
        for k in ("mg/7", "mg/rx5"):  # served trim keeps its powertrain value and label; only price/provenance move
            o, n = self.old[k]["price"]["trims"][0], self.new[k]["price"]["trims"][0]
            self.assertEqual((o["label"], o.get("powertrain")), (n["label"], n.get("powertrain")), k)

    def test_hold_and_unchanged_rows_leave_served_prices_untouched(self):
        for k in ("mg/4", "mg/5", "mg/zs", "mg/hs", "mg/rx9", "mg/gt", "mg/g50-plus", "mg/one", "mg/cyberster"):
            self.assertEqual(self.new[k]["price"], self.old[k]["price"], k)
        self.assertEqual(self.served("mg/hs"), {"HS AS33 LUX": 1550000, "HS HEV": 1650000})  # no discontinuation inferred from omission
        self.assertEqual(self.served("mg/rx9"), {"RX9": 1959990})  # RX9 PHEV not mapped to RX9
        self.assertEqual(self.served("mg/zs"), {"ZS Plus": 1165000})
        self.assertEqual(self.served("mg/5"), {"Comfort": 889990, "Luxury": 989990})

    def test_no_duplicate_serving_and_no_new_ids(self):
        for k, m in self.new.items():
            dup = lambda mm: len([(t["model_year"], t["label"]) for t in (mm["price"] or {}).get("trims", [])]) - \
                len({(t["model_year"], t["label"]) for t in (mm["price"] or {}).get("trims", [])})
            self.assertLessEqual(dup(m), dup(self.old[k]), k)  # pre-existing duplicates (e.g. volkswagen/tayron) are not part of this lane
            if k.startswith("mg/"):
                self.assertEqual(dup(m), 0, k)
        self.assertEqual({r["model_id"] for r in rows("registry/u11_models.csv")}, {r["model_id"] for r in
                         csv.DictReader(subprocess.check_output(["git", "show", BASE + ":vehicle-data/registry/u11_models.csv"], cwd=ROOT, text=True).splitlines())})

    def test_accepted_prices_in_history_not_deleted(self):
        now = {r["price_id"]: r for r in rows("registry/u11_prices.csv")}
        for r in csv.DictReader(subprocess.check_output(["git", "show", BASE + ":vehicle-data/registry/u11_prices.csv"], cwd=ROOT, text=True).splitlines()):
            self.assertIn(r["price_id"], now)
            self.assertEqual(now[r["price_id"]]["price_egp"], r["price_egp"])


if __name__ == "__main__":
    unittest.main()
