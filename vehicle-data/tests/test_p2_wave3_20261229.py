"""P2 wave 3 (29 Dec 2026): AVATR 07 version powertrain REEV (VP-1) per exact grade. Nothing else changes."""
import csv, json, pathlib, subprocess, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "0c6490038835083a7681f70ed7acb4eb21b24c9d"
SHA = "6a2848b2d64e45ccc8ac509adb1a4b2a49ed2e0f3dafa52e514f79300d9da6bf"
GRADES = ["AWD Premium", "AWD Premium Vision", "RWD Luxury"]


def prev(p):
    return subprocess.run(["git", "show", f"{BASE}:vehicle-data/{p}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout


class Wave3(unittest.TestCase):
    def test_avatr_trims_reev_both_views(self):
        for path, rel in (("views/canonical_u11.json", False), ("views/catalogue-serving.release.json", True)):
            d = json.loads((ROOT / path).read_text())
            m = [x for x in (d["entries"] if rel else d["models"]) if x["p1_id"] == "avatr/07"][0]
            pr = m["accepted"]["price"] if rel else m["price"]
            self.assertEqual(sorted((t["label"], t["model_year"], t["powertrain"], t["powertrain_source"]["rule"], t["powertrain_source"]["sha256"]) for t in pr["trims"]),
                             [(g, 2027, "reev", "VP-1", SHA) for g in GRADES])
            if rel:
                self.assertEqual(m["accepted"]["powertrains"], ["reev"])
                self.assertEqual(m["accepted"]["powertrains_correction"]["to"], ["reev"])

    def test_prices_and_specs_unchanged(self):
        for p in ("registry/u11_prices.csv", "registry/u11_spec_facts.csv", "registry/u11_models.csv"):
            self.assertEqual((ROOT / p).read_text(encoding="utf-8"), prev(p), p)
        pr = {(r["trim_label"], r["price_egp"]) for r in csv.DictReader((ROOT / "registry/u11_prices.csv").open(encoding="utf-8")) if r["p1_id"] == "avatr/07" and r["status"] == "ACCEPT"}
        self.assertEqual(pr, {("RWD Luxury", "2290000"), ("AWD Premium", "2690000"), ("AWD Premium Vision", "2790000")})

    def test_vp_rows_exactly_three_appended(self):
        old = prev("registry/version_powertrains_20261108.csv").splitlines()
        cur = (ROOT / "registry/version_powertrains_20261108.csv").read_text().splitlines()
        self.assertEqual(cur[:len(old)], old)
        added = list(csv.DictReader(["\n".join([cur[0]] + cur[len(old):])][0].splitlines()))
        self.assertEqual(sorted(r["trim_label"] for r in added), GRADES)
        for r in added:
            self.assertEqual((r["p1_id"], r["powertrain"], r["status"], r["source_sha256"]), ("avatr/07", "reev", "ACCEPT", SHA))
            self.assertIn("p7", r["source_wording"]); self.assertIn("p10", r["source_wording"])

    def test_no_other_model_changed(self):
        for path, key in (("views/canonical_u11.json", "models"), ("views/catalogue-serving.release.json", "entries")):
            cur, old = json.loads((ROOT / path).read_text()), json.loads(prev(path))
            for d in (cur, old):
                d[key] = [m for m in d[key] if m["p1_id"] != "avatr/07"]
                for k in ("revision", "inputs", "counts", "counts_market_universe", "evidence_authority"):
                    d.pop(k, None)
            self.assertEqual(cur, old, path)

    def test_skipped_candidates_untouched(self):
        for pid in ("jaecoo/j7-phev", "jaecoo/j8-phev", "baic/x55e", "xpeng/gx"):
            for p in ("registry/spec_facts.csv", "registry/brochures.csv"):
                a = [l for l in (ROOT / p).read_text().splitlines() if l.startswith(pid + ",") or ("," + pid + ",") in l]
                b = [l for l in prev(p).splitlines() if l.startswith(pid + ",") or ("," + pid + ",") in l]
                self.assertEqual(a, b, (pid, p))


if __name__ == "__main__":
    unittest.main()
