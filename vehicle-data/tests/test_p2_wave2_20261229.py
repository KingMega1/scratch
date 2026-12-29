"""P2 wave 2 (29 Dec 2026): DFSK E5/E5 Plus REEV (VP-1), Nissan Sentra transmission, Nissan Qashqai drive. Nothing else changes."""
import csv, json, pathlib, subprocess, unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "58d7148fd7c7317b597f1322b4191101b1b611f9"


def rd(p):
    return list(csv.DictReader((ROOT / p).open(encoding="utf-8", newline="")))


def prev(p):
    return subprocess.run(["git", "show", f"{BASE}:vehicle-data/{p}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def trims(path, rel):
    d = json.loads((ROOT / path).read_text())
    out = {}
    for m in (d["entries"] if rel else d["models"]):
        pr = (m["accepted"]["price"] if rel else m.get("price")) or {}
        out[m["p1_id"]] = (pr.get("trims", []), m)
    return out


class Wave2(unittest.TestCase):
    def test_dfsk_reev_exact_both_views(self):
        for path, rel in (("views/canonical_u11.json", False), ("views/catalogue-serving.release.json", True)):
            t = trims(path, rel)
            for pid, sha in (("dfsk/e5", "5f9093dd3a692cef804254b24931bd0f7386caeb69db395ede7542aa6a444868"), ("dfsk/e5-plus", "c527d0b1414d6df37efaeee23613c318e3f7f35c9bb87fcfb46c3ee3c45641f1")):
                tr, m = t[pid]
                self.assertEqual([(x["label"], x["model_year"], x["powertrain"], x["powertrain_source"]["rule"], x["powertrain_source"]["sha256"]) for x in tr],
                                 [("REEV", 2027, "reev", "VP-1", sha)], (path, pid))
                if rel:  # RC1 top-level set stays; the VP-2 correction is carried in accepted.powertrains
                    self.assertEqual(m["accepted"]["powertrains"], ["reev"], pid)
                    self.assertEqual(m["accepted"]["powertrains_correction"]["rule"], "VP-2")

    def test_dfsk_prices_unchanged(self):
        self.assertEqual((ROOT / "registry/u11_prices.csv").read_text(), prev("registry/u11_prices.csv"))
        rows = {r["p1_id"]: r for r in rd("registry/u11_prices.csv") if r["p1_id"] in ("dfsk/e5", "dfsk/e5-plus")}
        self.assertEqual((rows["dfsk/e5"]["price_egp"], rows["dfsk/e5-plus"]["price_egp"]), ("1294900", "1494900"))

    def test_vp_rows_added_only_two(self):
        old = prev("registry/version_powertrains_20261108.csv").splitlines()
        cur = (ROOT / "registry/version_powertrains_20261108.csv").read_text().splitlines()
        self.assertEqual(cur[:len(old)], old)
        self.assertEqual(len(cur) - len(old), 2 + 3)  # wave 3 adds 3 Avatr 07 rows after wave 2 (tests/test_p2_wave3_20261229.py)

    def test_nissan_facts_exact(self):
        now = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] in ("nissan/qashqai", "nissan/sentra")]
        old = {tuple(r.items()) for r in csv.DictReader(prev("registry/u11_spec_facts.csv").splitlines()) if r["p1_id"] in ("nissan/qashqai", "nissan/sentra")}
        added = [r for r in now if tuple(r.items()) not in old]
        self.assertEqual(sorted((r["p1_id"], r["field"], r["value"], r["applicability"], r["tier"], r["status"]) for r in added),
                         [("nissan/qashqai", "drive", "FWD", "Qashqai N-connecta", "A", "ACCEPT"), ("nissan/qashqai", "drive", "FWD", "Qashqai N-connecta Plus", "A", "ACCEPT"),
                          ("nissan/qashqai", "drive", "FWD", "Qashqai Tekna", "A", "ACCEPT"),
                          ("nissan/sentra", "transmission", "Automatic - Xtronic CVT", "Sentra Premium", "A", "ACCEPT")])
        self.assertEqual(old - {tuple(r.items()) for r in now}, set())  # nothing removed or altered

    def test_excluded_qashqai_grades_have_no_drive(self):
        for r in rd("registry/u11_spec_facts.csv"):
            if r["p1_id"] == "nissan/qashqai" and r["field"] == "drive":
                self.assertNotIn("4WD", r["applicability"])
                self.assertNotIn("e-PWR", r["applicability"])

    def test_no_seats_added_for_qashqai(self):
        old = [r for r in csv.DictReader(prev("registry/u11_spec_facts.csv").splitlines()) if r["p1_id"] == "nissan/qashqai" and r["field"] == "seats"]
        now = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] == "nissan/qashqai" and r["field"] == "seats"]
        self.assertEqual(old, now)

    def test_no_other_model_changed(self):
        W = {"dfsk/e5", "dfsk/e5-plus", "nissan/qashqai", "nissan/sentra", "avatr/07"}
        for path, key in (("views/canonical_u11.json", "models"), ("views/catalogue-serving.release.json", "entries")):
            cur, old = json.loads((ROOT / path).read_text()), json.loads(prev(path))
            for d in (cur, old):
                d[key] = [m for m in d[key] if m["p1_id"] not in W]
                for k in ("revision", "inputs", "counts", "counts_market_universe", "evidence_authority"):
                    d.pop(k, None)
            self.assertEqual(cur, old, path)

    def test_negative_control_vp_row_must_match_served_version(self):
        import sys, tempfile, shutil
        sys.path.insert(0, str(ROOT / "scripts"))
        import canonical as c
        pv = dict(trims=[dict(label="REEV", model_year=2027)])
        tmp = pathlib.Path(tempfile.mkdtemp())
        try:
            rows = [r for r in rd("registry/version_powertrains_20261108.csv")]
            for r in rows:
                if r["p1_id"] == "dfsk/e5":
                    r["trim_label"] = "NOT A SERVED TRIM"
            f = tmp / "vp.csv"
            with f.open("w", newline="", encoding="utf-8") as h:
                w = csv.DictWriter(h, fieldnames=list(rows[0]), lineterminator="\n"); w.writeheader(); w.writerows(rows)
            old = c.VP_FILE
            c.VP_FILE = str(f)
            try:
                with self.assertRaises(SystemExit):
                    c.apply_version_powertrains("dfsk/e5", pv)
            finally:
                c.VP_FILE = old
        finally:
            shutil.rmtree(tmp)


if __name__ == "__main__":
    unittest.main()
