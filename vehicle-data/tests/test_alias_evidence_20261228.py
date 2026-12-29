"""Every ACTIVE trim-identity alias must be backed by repo records (not by price or position); reviewer_blocked entries must not be applied."""
import csv, json, pathlib, re, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
CFG = json.loads((ROOT / "config" / "trim_identity_aliases.json").read_text())


def rd(p, **k):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f, **k))


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower()).replace("swivilling", "swiveling")


class AliasEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prices = {r["price_id"]: r for r in rd("registry/u11_prices.csv")}
        cls.tsv = (ROOT / "review/oct21_transcription.tsv").read_text(encoding="utf-8").split("\n")
        cls.man = (ROOT / "registry/price_evidence_manual.csv").read_text(encoding="utf-8").split("\n")
        cls.obs = rd("inputs/u11/official/O4_2026-10-12_38371221478.official_observations.csv")

    def test_active_aliases_are_wording_verified_and_cited(self):
        self.assertEqual(len(CFG["aliases"]), 5)
        for a in CFG["aliases"]:
            ev, tag = a["evidence"], (a["p1_id"], a["trim_label"])
            self.assertEqual(norm(a["trim_label"]), norm(a["to_trim_label"]), tag)  # wording, not price
            w, t = self.prices[ev["web"]["price_id"]], self.prices[ev["eit"]["price_id"]]
            self.assertEqual((w["p1_id"], w["issuer"], w["trim_label"], w["model_year"]), (a["p1_id"], a["issuer"], a["trim_label"], ""), tag)
            self.assertEqual((t["p1_id"], t["trim_label"], t["trim_key"], int(t["model_year"])), (a["p1_id"], a["to_trim_label"], a["to_trim_key"], ev["eit"]["model_year"]), tag)
            self.assertEqual(w["model_id"], t["model_id"], tag)
            self.assertEqual((t["evidence_ref"], t["issuer"].startswith("EIT")), (ev["eit"]["evidence_ref"], True), tag)
            self.assertIn(ev["eit"]["drive_id"], t["evidence_url"])
            o = [x for x in self.obs if x["universe_id"] == a["p1_id"] and x["trim_raw"] == a["trim_label"] and x["page_sha256"] == ev["web"]["page_sha256"]]
            self.assertEqual(len(o), 1, tag)
            self.assertEqual((o[0]["model_year"], o[0]["evidence_pointer"]), ("", ev["web"]["evidence_pointer"]), tag)  # web source states NO model year
            model = {"kia/ev3": "EV3", "kia/ev6": "EV6", "kia/ev9": "EV9", "kia/seltos": "Seltos"}[a["p1_id"]]
            cols = self.tsv[ev["eit"]["transcription_line"] - 1].split("\t")
            self.assertEqual((cols[0], cols[4], cols[5], int(cols[6])), (ev["eit"]["drive_id"], model, a["to_trim_label"], ev["eit"]["model_year"]), tag)
            self.assertIn(f"model/trim as printed: {model} / {a['to_trim_label']}", self.man[ev["eit"]["manual_registry_line"] - 1])
            self.assertEqual(a["verdict"], "WORDING_VERIFIED_YEAR_NOT_STATED_BY_WEB_SOURCE")

    def test_no_provisional_aliases_only_five_documented(self):  # rewritten 2026-12-29 (option C, P2-REVIEWER-20261229)
        self.assertNotIn("provisional_unverified", CFG)
        self.assertNotIn("reviewer_blocked", CFG)
        self.assertEqual(sorted(CFG), ["aliases", "decision"])
        self.assertEqual(len(CFG["aliases"]), 5)
        self.assertIn("Only the 5 documented aliases", CFG["decision"])
        held = {"All new GT", "HL-Turbo", "TL-Turbo"}
        self.assertFalse(held & {a["trim_label"] for a in CFG["aliases"]})

    def test_canonical_loads_exactly_the_five_alias_keys(self):
        import importlib.util
        s = importlib.util.spec_from_file_location("c", ROOT / "scripts" / "canonical.py")
        c = importlib.util.module_from_spec(s)
        s.loader.exec_module(c)
        want = {(a["p1_id"], a["issuer"], a["trim_key"], a["trim_label"]): (a["to_trim_key"], a["to_trim_label"]) for a in CFG["aliases"]}
        got = c.load_aliases()
        self.assertEqual(set(got), set(want))
        self.assertEqual({k: v[:2] for k, v in got.items()}, want)
        self.assertEqual(len(want), 5)
        self.assertEqual(len(c.load_aliases()) - len(want), 0)  # 3 holds are not aliases: see test_price_holds_identity_20261229.py
