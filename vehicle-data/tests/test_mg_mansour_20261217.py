import collections, csv, json, pathlib, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "db55ac220eb7c4dd3c04737a355893124bf0e320"
SHA = "e61c1eec90791dd30f10811e06b6a9e96b2a60b188695ca45b57650957fe4d22"
def rows(p):
    with (ROOT / p).open(newline="", encoding="utf-8") as f: return list(csv.DictReader(f))
def git(p): return subprocess.check_output(["git", "show", f"{BASE}:vehicle-data/{p}"], cwd=ROOT, text=True)


class MgMansour20261217(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.led = rows("review/mg_mansour_20261217_dispositions.csv")
        cls.new = {m["p1_id"]: m for m in json.loads((ROOT / "views/canonical_u11.json").read_text())["models"]}
        cls.old = {m["p1_id"]: m for m in json.loads(git("views/canonical_u11.json"))["models"]}
        cls.man = [r for r in rows("registry/price_evidence_manual.csv") if r["issuer"].startswith("Al Mansour") and "17.12.2026" in r["issuer"]]

    def trims(self, d, k): return {t["label"]: t for t in d[k]["price"]["trims"]}
    def served(self, k): return {l: t["price_egp"] for l, t in self.trims(self.new, k).items()}

    def test_fifteen_dispositioned(self):
        self.assertEqual(len(self.led), 15)
        self.assertEqual(collections.Counter(r["disposition"] for r in self.led), {"ACCEPT": 9, "UNCHANGED": 4, "HOLD": 2})
        self.assertEqual({r["row_id"] for r in self.led if r["disposition"] == "HOLD"}, {"MG1217-006", "MG1217-014"})
        for r in self.led:
            self.assertEqual((r["model_year"], r["effective_date"], r["document_date"], r["date_basis"], r["source_sha256"]), ("", "", "2026-12-17", "SOURCE_PRINTED_DATE", SHA))
            self.assertIn("Mansour", r["issuer"])
        self.assertEqual(sorted((r["p1_id"], r["trim_label"], int(r["price_egp"])) for r in self.man),
                         sorted((r["p1_id"], r["trim_label"], int(r["price_egp"])) for r in self.led if r["disposition"] == "ACCEPT"))

    def test_manual_rows_exact_semantics(self):
        for r in self.man:
            self.assertEqual((r["model_year"], r["effective_date"], r["date_basis"], r["as_of"], r["tier"], r["kind"]), ("", "", "SOURCE_PRINTED_DATE", "2026-12-17", "A", "trim"))
            self.assertIn(SHA, r["evidence_ref"])

    def test_served_before_after(self):
        self.assertEqual(self.served("mg/rx5"), {"RX5+ Luxury": 1500000})
        self.assertEqual(self.served("mg/7"), {"Trophy": 1775000})
        self.assertEqual(self.served("mg/hs"), {"HS AS33 LUX": 1550000, "HS HEV": 1675000})
        self.assertEqual(self.new["mg/hs"]["price"]["price_from"], 1550000)
        self.assertEqual(self.served("mg/5"), {"Comfort": 899990, "Luxury": 999990})
        self.assertEqual(self.served("mg/zs"), {"ZS COM": 1050000, "ZS Plus": 1165000, "ZS Turbo": 1290000})
        self.assertEqual(self.served("mg/4"), {"Urban Comfort": 890000, "Urban Luxury": 974000})
        self.assertEqual({k for k, m in self.new.items() if m != self.old[k]}, {"mg/4", "mg/5", "mg/7", "mg/hs", "mg/zs", "mg/rx5", "honda/hr-v", "dfsk/e5", "dfsk/e5-plus", "nissan/qashqai", "nissan/sentra", "avatr/07"})  # last four: P2 wave 2  # honda/hr-v: dated offers field (P2-OFFERS-20261229)
        self.assertEqual({f for f in self.new["honda/hr-v"] if self.new["honda/hr-v"][f] != self.old["honda/hr-v"].get(f)}, {"offers"})
        for k in ("mg/4", "mg/5", "mg/7", "mg/hs", "mg/zs", "mg/rx5"):
            self.assertEqual({f for f in self.new[k] if self.new[k][f] != self.old[k].get(f)}, {"price"}, k)

    def test_untouched_trims_and_powertrain_kept(self):
        o, n = self.trims(self.old, "mg/hs"), self.trims(self.new, "mg/hs")
        self.assertEqual(o["HS AS33 LUX"], n["HS AS33 LUX"])  # omission from the partial list infers no discontinuation
        self.assertEqual(self.trims(self.old, "mg/zs")["ZS Plus"], self.trims(self.new, "mg/zs")["ZS Plus"])
        for k, l in (("mg/hs", "HS HEV"), ("mg/rx5", "RX5+ Luxury"), ("mg/7", "Trophy"), ("mg/5", "Comfort"), ("mg/5", "Luxury")):
            for f in ("powertrain", "plug_in", "powertrain_source"):
                self.assertEqual(self.trims(self.old, k)[l].get(f), self.trims(self.new, k)[l].get(f), (k, l, f))
        for k in ("mg/rx9", "mg/gt", "mg/g50-plus", "mg/one", "mg/cyberster", "mg/6"):
            self.assertEqual(self.new[k], self.old[k], k)
        self.assertEqual(self.served("mg/rx9"), {"RX9": 1959990})  # RX9 PHEV not mapped, not added

    def test_mg4_tier_b_rows_history_kept(self):
        pr = {r["price_id"]: r for r in rows("registry/u11_prices.csv")}
        for pid, v in (("a6dd43b54820", 1200000), ("43ed1adb8e00", 1400000)):
            self.assertEqual((pr[pid]["status"], int(pr[pid]["price_egp"])), ("SUPERSEDED_BY_TIER_A", v))

    def test_no_duplicate_serving_no_new_ids_history_kept(self):
        for k, m in self.new.items():
            if k.startswith("mg/"):
                lab = [(t["model_year"], t["label"]) for t in (m["price"] or {}).get("trims", [])]
                self.assertEqual(len(lab), len(set(lab)), k)
        self.assertEqual(rows("registry/u11_models.csv"), list(csv.DictReader(git("registry/u11_models.csv").splitlines())))
        now = {r["price_id"]: r for r in rows("registry/u11_prices.csv")}
        for r in csv.DictReader(git("registry/u11_prices.csv").splitlines()):
            self.assertEqual(now[r["price_id"]]["price_egp"], r["price_egp"])

    def test_no_alias_or_generation_binding(self):
        self.assertEqual(git("config/trim_identity_aliases.json"), (ROOT / "config/trim_identity_aliases.json").read_text())
        self.assertFalse((ROOT / "registry/generation_replacements.csv").exists())
        self.assertEqual(git("registry/spec_facts.csv"), (ROOT / "registry/spec_facts.csv").read_text())


if __name__ == "__main__":
    unittest.main()
