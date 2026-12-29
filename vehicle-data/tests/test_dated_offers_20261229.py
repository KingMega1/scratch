"""Dated offers field (29 Dec 2026): HR-V EX introductory offer is exposed beside price, never as a list price."""
import csv, json, pathlib, shutil, subprocess, sys, tempfile, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import canonical as c

BASE = "36892df16b713059b978095e7d998c6a1ca1ae38"
WAVE2 = ("dfsk/e5", "dfsk/e5-plus", "nissan/qashqai", "nissan/sentra", "avatr/07")  # P2 wave 2 (29 Dec 2026): DFSK REEV, Nissan Sentra transmission, Qashqai drive
LABEL = "Introductory offer, not the current list price"


def prev(p):
    return subprocess.run(["git", "show", f"{BASE}:vehicle-data/{p}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def load(p):
    return json.loads((ROOT / p).read_text())


class Offers(unittest.TestCase):
    def test_canonical_offer_exact(self):
        m = [x for x in load("views/canonical_u11.json")["models"] if x["p1_id"] == "honda/hr-v"][0]
        self.assertEqual(len(m["offers"]), 1)
        o = m["offers"][0]
        self.assertEqual((o["amount_egp"], o["model_year"], o["trim"], o["valid_from"], o["valid_to"], o["is_list_price"], o["label"], o["limited_time"]),
                         (1499000, 2027, "EX", "2026-12-20", None, False, LABEL, True))
        self.assertEqual(o["source_price_id"], "8723de5ea959")

    def test_release_offer_beside_price_not_in_it(self):
        a = [x for x in load("views/catalogue-serving.release.json")["market_additions"] if x["identity"] == "honda/hr-v"][0]
        self.assertEqual(a["accepted"]["offers"][0]["amount_egp"], 1499000)
        self.assertIsNone(a["accepted"]["price"])
        self.assertIn("NO_ACCEPTED_PRICE", a["missing_evidence"])
        self.assertNotIn("1499000", json.dumps(a["accepted"]["price"]))

    def test_no_price_surface_carries_offer(self):
        cov = [r for r in csv.DictReader((ROOT / "review/u11_coverage.csv").open(encoding="utf-8")) if r["p1_id"] == "honda/hr-v"][0]
        self.assertEqual(cov["price_from_egp"], "")
        self.assertEqual(cov["price_status"], "REWORK")
        acc = [r for r in csv.DictReader((ROOT / "registry/u11_prices.csv").open(encoding="utf-8")) if r["p1_id"] == "honda/hr-v" and r["status"] == "ACCEPT"]
        self.assertEqual(acc, [])

    def test_only_hrv_changed(self):
        for p, keys in (("views/canonical_u11.json", ("models",)), ("views/catalogue-serving.release.json", ("entries", "market_additions"))):
            cur, old = load(p), json.loads(prev(p))
            for d in (cur, old):
                d.pop("revision", None); d.pop("inputs", None)  # inputs lists input file hashes; wave 2 adds one
                for k in keys:
                    d[k] = [m for m in d[k] if (m.get("p1_id") or m.get("identity")) not in ("honda/hr-v",) + WAVE2]
            self.assertEqual(cur, old, p)
        for p in ("registry/u11_prices.csv", "registry/u11_models.csv"):
            self.assertEqual((ROOT / p).read_text(encoding="utf-8"), prev(p), p)
        drop = lambda t: [x for x in t.splitlines() if not any("," + q + "," in x for q in WAVE2)]
        self.assertEqual(drop((ROOT / "review/u11_coverage.csv").read_text(encoding="utf-8")), drop(prev("review/u11_coverage.csv")))

    def _build_in(self, mutate):
        tmp = pathlib.Path(tempfile.mkdtemp())
        try:
            (tmp / "registry").mkdir()
            for f in ("dated_offers.csv", "u11_prices.csv"):
                shutil.copy(ROOT / "registry" / f, tmp / "registry" / f)
            mutate(tmp)
            old, c.ROOT = c.ROOT, str(tmp)
            try:
                return c.dated_offers()
            finally:
                c.ROOT = old
        finally:
            shutil.rmtree(tmp)

    @staticmethod
    def _edit(path, fn):
        rows = list(csv.DictReader(path.open(encoding="utf-8")))
        fn(rows)
        with path.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
            w.writeheader(); w.writerows(rows)

    def test_clean_control_loads(self):
        self.assertEqual(self._build_in(lambda t: None)["honda/hr-v"][0]["amount_egp"], 1499000)

    def test_mutation_amount_mismatch_refused(self):
        with self.assertRaises(SystemExit):
            self._build_in(lambda t: self._edit(t / "registry/dated_offers.csv", lambda r: r[0].update(amount_egp="1500000")))

    def test_mutation_source_accepted_price_refused(self):
        def m(t):
            self._edit(t / "registry/u11_prices.csv", lambda r: [x.update(status="ACCEPT") for x in r if x["price_id"] == "8723de5ea959"])
        with self.assertRaises(SystemExit):
            self._build_in(m)

    def test_mutation_source_tier_or_kind_refused(self):
        for k, v in (("tier", "A"), ("kind", "trim")):
            with self.assertRaises(SystemExit, msg=k):
                self._build_in(lambda t: self._edit(t / "registry/u11_prices.csv", lambda r: [x.update({k: v}) for x in r if x["price_id"] == "8723de5ea959"]))

    def test_mutation_missing_source_or_date_or_kind_refused(self):
        for k, v in (("source_price_id", "nope"), ("valid_from", ""), ("offer_kind", "LIST_PRICE"), ("trim_label", "LX"), ("status", "ACCEPT"), ("tier", "A")):
            with self.assertRaises(SystemExit, msg=k):
                self._build_in(lambda t: self._edit(t / "registry/dated_offers.csv", lambda r: r[0].update({k: v})))


if __name__ == "__main__":
    unittest.main()
