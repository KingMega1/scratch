import csv, json, pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
def rows(p): return list(csv.DictReader((ROOT / p).open(newline="", encoding="utf-8")))


class MgIntake20261129(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.acc = rows("registry/ceo_confirmed_accepted_20261129mg.csv")
        rel = json.loads((ROOT / "views/catalogue-serving.release.json").read_text())
        cls.by = {e.get("p1_id") or e.get("identity"): e for e in rel["entries"] + rel.get("market_additions", [])}

    def served(self, k): return {t["label"]: t["price_egp"] for t in self.by[k]["accepted"]["price"]["trims"]}

    def test_thirteen_exact_labels_served(self):
        self.assertEqual(len(self.acc), 13)
        for r in self.acc:
            self.assertEqual(self.served(r["p1_id"])[r["trim_label"]], int(r["price_egp"]), r["price_id"])
        self.assertEqual(sum(len(self.served(k)) for k in {r["p1_id"] for r in self.acc}), 13)

    def test_no_model_year_or_effective_date_inferred(self):
        for r in self.acc:
            self.assertEqual((r["model_year"], r["effective_date"], r["printed_date"]), ("", "", "2026-11-25"))
        self.assertIn("RX9 PHEV", self.served("mg/rx9"))

    def test_replaced_generation_serves_only_new_brochure(self):
        for g in rows("registry/generation_replacements.csv"):
            a, ref = self.by[g["p1_id"]]["accepted"], f'drive:{g["brochure_drive_id"]}'
            for facts in list(a["specs"].values()) + [a["warranty"]]:
                self.assertTrue(all(f["source"].startswith(ref) for f in facts), g["p1_id"])
            self.assertEqual([b["drive_id"] for b in a["brochures"]], [g["brochure_drive_id"]])
            for m in [a["hero_image"]] + a["gallery"]:
                self.assertIn("2026", m["src"])
            self.assertIsNone(a["hero_image_limited"])

    def test_previous_generation_kept_in_history(self):
        old = [r for r in rows("registry/u11_spec_facts.csv") if r["status"] == "SUPERSEDED_GENERATION"]
        self.assertEqual({r["p1_id"] for r in old}, {"mg/5", "mg/zs"})
        for p in ("registry/brochures.csv",):
            self.assertEqual({r["p1_id"] for r in rows(p) if r["status"] == "SUPERSEDED_GENERATION"}, {"mg/5", "mg/zs"})


if __name__ == "__main__":
    unittest.main()
