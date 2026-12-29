"""Alias scope (P2-REVIEWER-20261229 negative test): an alias binds only the documented historical 2026-10-13 kia_eg_web observation to its EIT target,
never a newer observation with the same labels; config keys other than decision/aliases are refused."""
import copy, importlib.util, json, pathlib, tempfile, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
_s = importlib.util.spec_from_file_location("canon_scope", ROOT / "scripts" / "canonical.py")
C = importlib.util.module_from_spec(_s)
_s.loader.exec_module(C)
CFG = json.loads((ROOT / "config" / "trim_identity_aliases.json").read_text())
EIT_ISS = "EIT (Kia Egypt distributor) price list (CEO-supplied)"


def row(a, web, price, as_of, ref, year=""):
    ev = a["evidence"]
    return dict(p1_id=a["p1_id"], model_year=year if web else str(ev["eit"]["model_year"]), trim_label=a["trim_label"] if web else a["to_trim_label"],
                trim_key=a["trim_key"] if web else a["to_trim_key"], price_egp=price, effective_date="" if web else "2026-10-13",
                date_basis="OBSERVED" if web else "SOURCE_STATED", as_of=as_of, issuer=a["issuer"] if web else EIT_ISS, tier="A", status="ACCEPT",
                reason="PA-1", kind="trim", evidence_ref=ref, evidence_url="u")


def run(rows, aliases):
    rows = copy.deepcopy(rows)
    C.supersede(rows, [], authority=[], aliases=aliases)
    return [r["status"] for r in rows]


class AliasScope(unittest.TestCase):
    def test_historical_observation_bound_new_observation_not(self):
        full = C.load_aliases()
        self.assertEqual(len(CFG["aliases"]), 5)
        for a in CFG["aliases"]:
            k = (a["p1_id"], a["issuer"], a["trim_key"], a["trim_label"])
            al = {k: full[k]}  # one alias at a time: check_aliases needs every aliased source row present
            ref = a["evidence"]["web"]["observations_file"].rsplit("/", 1)[1].split(".")[0] + ":xyz:ptr"
            eit = row(a, False, 1000, "2026-10-13", "OCT21:drive:x")
            hist = row(a, True, 1000, "2026-10-13", ref)
            self.assertEqual(run([hist, eit], al), ["CORROBORATES_TIER_A_DOC", "ACCEPT"], a["trim_label"])  # original observation still bound
            hist2 = row(a, True, 1100, "2026-10-13", ref)
            self.assertEqual(run([hist2, eit], al), ["SUPERSEDED_BY_NEWER_TIER_A", "ACCEPT"], a["trim_label"])
            for price in (1000, 1100000):  # a NEW observation (as_of 2026-12-20, other evidence_ref): same price and changed price
                new = row(a, True, price, "2026-12-20", "O9_2026-12-20_99999999:abc:ptr")
                self.assertEqual(run([new, eit], al), ["ACCEPT", "ACCEPT"], (a["trim_label"], price))
            same_day_other_ref = row(a, True, 1000, "2026-10-13", "O9_2026-12-20_99999999:abc:ptr")
            self.assertEqual(run([same_day_other_ref, eit], al), ["ACCEPT", "ACCEPT"])

    def test_config_with_extra_key_is_refused(self):
        for key in ("provisional_unverified", "reviewer_blocked", "anything"):
            c = dict(CFG, **{key: CFG["aliases"][:1]})
            with tempfile.TemporaryDirectory() as d:
                p = pathlib.Path(d) / "a.json"
                p.write_text(json.dumps(c))
                with self.assertRaises(SystemExit) as cm:
                    C.load_aliases(str(p))
                self.assertIn("unsupported keys", str(cm.exception))
                self.assertIn("Build refused", str(cm.exception))
        self.assertEqual(len(C.load_aliases(str(ROOT / "config" / "trim_identity_aliases.json"))), 5)


if __name__ == "__main__":
    unittest.main()
