"""HOLD_IDENTITY_UNRESOLVED receipts (option C, P2-REVIEWER-20261229 approved scope, 2026-12-29).
Three historical kia_eg_web observations are kept intact but held: web label differs from the EIT printed label, no documented alias, no
inferred model year. They must not be accepted, aliased or served as trims; nothing else may change versus 8615a99."""
import csv, json, pathlib, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
PREV = "8615a99021a024d7976bb7380083b6e8e2c569a9"
HOLDS = {"278b78620c4c": ("kia/ev6", "All new GT", "GT", 96), "4649e82f0d2e": ("kia/seltos", "HL-Turbo", "Highline Turbo", 79),
         "d911154f9fdb": ("kia/seltos", "TL-Turbo", "Topline Turbo", 80)}
STATUS = "HOLD_IDENTITY_UNRESOLVED"
HRV_OFFER_IDS = {"8723de5ea959"}
EIT_SHA = "5b62a14342852a700751c8e1c23e525dca12d2083cb32416c546745af5faa824"


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def prev(path):
    try:
        return subprocess.check_output(["git", "show", f"{PREV}:vehicle-data/{path}"], cwd=ROOT, stderr=subprocess.DEVNULL).decode()
    except Exception as ex:
        raise unittest.SkipTest(f"{PREV[:7]} not available: {ex}")


def served(path, release):
    d = json.loads((ROOT / path).read_text())
    out = {}
    for m in (d["entries"] if release else d["models"]):
        pr = (m["accepted"]["price"] if release else m.get("price")) or {}
        out[m["p1_id"]] = pr.get("trims", [])
    return out


class HoldReceipts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prices = {r["price_id"]: r for r in rd("registry/u11_prices.csv")}
        cls.holds = {r["price_id"]: r for r in rd("registry/price_holds.csv")}

    def test_three_hold_rows_exact(self):
        cfg = json.loads((ROOT / "config/trim_identity_aliases.json").read_text())
        drive = cfg["aliases"][0]["evidence"]["eit"]["drive_id"]
        for pid, (p1, web, eit, line) in HOLDS.items():
            h = self.holds[pid]
            self.assertEqual((h["p1_id"], h["status"], h["decided_on"]), (p1, STATUS, "2026-12-29"), pid)
            self.assertEqual(h["decided_by"], "P2-REVIEWER-20261229 scope approval; Ops Controller dispatch per Suzy 29 Dec 00:00 Cairo")
            for needle in (f"'{web}'", f"'{eit}'", "no documented alias; no inferred MY", "AT-174", drive, EIT_SHA,
                           f"oct21_transcription.tsv line {line}", "O4_2026-10-12_38371221478.official_observations.csv", "evidence_pointer"):
                self.assertIn(needle, h["reason"] + h["evidence"], (pid, needle))
        self.assertEqual(len(self.holds), 4)

    def test_final_status_equals_hold_status_and_web_observation_intact(self):
        for pid, (p1, web, eit, line) in HOLDS.items():
            r = self.prices[pid]
            self.assertEqual((r["p1_id"], r["trim_label"], r["issuer"], r["model_year"], r["tier"]), (p1, web, "kia_eg_web", "", "A"))
            self.assertEqual(r["status"], self.holds[pid]["status"], pid)  # PH-1 only applies to rows still ACCEPT: assert FINAL status
            self.assertIn(self.holds[pid]["reason"], r["reason"])
            self.assertTrue(r["evidence_ref"].startswith("O4_2026-10-12_38371221478:"))

    def test_only_these_three_rows_changed_vs_8615a99(self):
        old = {r["price_id"]: r for r in csv.DictReader(prev("registry/u11_prices.csv").splitlines())}
        self.assertEqual(len(old), 2257)
        # 29 Dec 2026 HR-V EX intake (p2-hrv-ex-my2027-20261229): exactly one new row, the held dated offer (kind=offer, tier C, REWORK)
        extra = set(self.prices) - set(old)
        self.assertEqual(extra, HRV_OFFER_IDS)
        self.assertEqual({self.prices[k]["p1_id"] for k in extra}, {"honda/hr-v"})
        self.assertEqual(set(old), set(self.prices) - extra)
        diff = {k for k in old if old[k] != self.prices[k]}
        self.assertEqual(diff, set(HOLDS))
        for k in diff:
            self.assertEqual({c for c in old[k] if old[k][c] != self.prices[k][c]}, {"status", "reason"}, k)
            self.assertEqual((old[k]["status"], self.prices[k]["status"]), ("CORROBORATES_TIER_A_DOC", STATUS))
        from collections import Counter
        c, o = Counter(r["status"] for k, r in self.prices.items() if k not in extra), Counter(r["status"] for r in old.values())
        self.assertEqual((o["CORROBORATES_TIER_A_DOC"], c["CORROBORATES_TIER_A_DOC"], c[STATUS]), (28, 25, 3))
        self.assertEqual({k: v for k, v in o.items() if k != "CORROBORATES_TIER_A_DOC"}, {k: v for k, v in c.items() if k not in ("CORROBORATES_TIER_A_DOC", STATUS)})

    def test_eit_and_ceo_rows_unchanged(self):
        old = {r["price_id"]: r for r in csv.DictReader(prev("registry/u11_prices.csv").splitlines())}
        n = 0
        for k, r in old.items():
            if r["issuer"].startswith("EIT") or r.get("confirmation_status") == "CEO_CONFIRMED" or r.get("ledger_row_id"):
                self.assertEqual(r, self.prices[k], k)
                n += 1
        self.assertGreater(n, 90)
        for k in ("3ffc4fd39375", "794687048eb5", "daa23fa4ee39"):
            self.assertEqual(old[k], self.prices[k])

    def test_passat_hold_row_unchanged(self):
        old = prev("registry/price_holds.csv").splitlines()
        cur = (ROOT / "registry/price_holds.csv").read_text(encoding="utf-8").splitlines()
        self.assertEqual(cur[:len(old)], old)

    def test_not_served_and_served_sets_exact(self):
        for path, rel in (("views/canonical_u11.json", False), ("views/catalogue-serving.release.json", True)):
            s = served(path, rel)
            for p1 in ("kia/ev6", "kia/seltos"):
                self.assertFalse([t for t in s[p1] if t.get("issuer") == "kia_eg_web"], (path, p1))
                for pid, (hp1, web, eit, line) in HOLDS.items():
                    self.assertFalse([t for t in s[hp1] if t["label"] == web], (path, pid))
            self.assertEqual({(t["label"], t["model_year"]) for t in s["kia/seltos"]}, {("EX", 2027), ("Highline Turbo", 2027), ("Topline Turbo", 2027)})
            self.assertEqual(len(s["kia/seltos"]), 3)
            self.assertEqual({t["label"]: t["price_egp"] for t in s["kia/ev6"]}, {"Earth": 2350000, "GT-line": 2600000, "GT": 3050000})
            self.assertEqual(len(s["kia/ev6"]), 3)

    def test_serving_views_identical_to_8615a99_except_hrv_and_c5_additions(self):
        # byte-identical at 8615a99; since 29 Dec 2026 the only permitted differences are the honda/hr-v addition (HR-V EX intake) and the citroen/c5-aircross brochure/spec addition (C5 integration)
        def strip(d):
            d = json.loads(json.dumps(d))
            for k in ("models", "entries", "market_additions"):
                if k in d:
                    d[k] = [m for m in d[k] if (m.get("p1_id") or m.get("identity")) not in ("honda/hr-v", "citroen/c5-aircross")]
            for k in ("counts", "counts_market_universe", "revision", "inputs", "release_id"):
                d.pop(k, None)
            return d
        for p in ("views/canonical_u11.json", "views/catalogue-serving.release.json"):
            self.assertEqual(strip(json.loads((ROOT / p).read_text())), strip(json.loads(prev(p))), p)
        for p in ("review/u11_coverage.csv", "registry/u11_models.csv"):
            cur, old = (ROOT / p).read_text(encoding="utf-8").splitlines(), prev(p).splitlines()
            drop = lambda L: [x for x in L if "honda/hr-v" not in x and "citroen/c5-aircross" not in x]
            self.assertEqual(drop(cur), drop(old), p)
            self.assertEqual(len(cur) - len(old), 1, p)  # HR-V adds one row; C5 adds none

if __name__ == "__main__":
    unittest.main()
