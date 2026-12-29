"""Honda HR-V EX (Egypt): official technical facts accepted; the 20 Dec 2026 EGP 1,499,000 media-reported offer kept separate and not served."""
import csv, json, pathlib, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "daa045b25605fabccdff8ea5a700e0b86e38f320"
SPEC = "https://www.hondaegypt.com.eg/car/HR-V/Specifications/32"
BRO = "https://ar.hondaegypt.com.eg/launch-assets/car/ab3ab1bdefbaf2e5d42483ac16df5db301d75accc85e833f87f87c497b48861b.pdf"


def rd(p):
    with open(ROOT / p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def jl(p):
    with open(ROOT / p, encoding="utf-8") as f:
        return json.load(f)


class HrvIdentity(unittest.TestCase):
    def test_existing_p1_id_kept_single_new_model_id(self):
        m = [r for r in rd("registry/u11_models.csv") if r["p1_id"] == "honda/hr-v"]
        self.assertEqual(len(m), 1)
        self.assertEqual((m[0]["site_slug"], m[0]["universe"], m[0]["id_status"], m[0]["on_sale_u11"]), ("honda-hr-v", "P2_ADDITION", "ACCEPTED", "false"))
        ids = [r["model_id"] for r in rd("registry/u11_models.csv")]
        self.assertEqual(len(ids), len(set(ids)))

    def test_only_new_model_added_vs_base(self):
        old = subprocess.check_output(["git", "show", f"{BASE}:vehicle-data/registry/u11_models.csv"], cwd=ROOT, text=True).splitlines()
        new = (ROOT / "registry/u11_models.csv").read_text(encoding="utf-8").splitlines()
        self.assertEqual([x for x in new if x not in old], [x for x in new if "honda/hr-v" in x])
        self.assertEqual([x for x in old if x not in new], [])


class HrvTechnical(unittest.TestCase):
    EXPECT = {"engine_cc": "1498", "power_hp": "119", "torque_nm": "145", "length_mm": "4398", "width_mm": "1790", "height_mm": "1590",
              "wheelbase_mm": "2610", "ground_clearance_mm": "196", "fuel_tank_l": "50", "tyres": "215/60 R17", "wheels_in": "17"}

    @classmethod
    def setUpClass(cls):
        cls.f = [r for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] == "honda/hr-v"]

    def test_values_accepted_from_official_page(self):
        by = {r["field"]: r for r in self.f}
        for k, v in self.EXPECT.items():
            self.assertEqual((by[k]["value"], by[k]["status"], by[k]["tier"], by[k]["source"]), (v, "ACCEPT", "A", SPEC), k)
        self.assertEqual(by["transmission"]["value"], "Continuously variable transmission (CVT)")
        self.assertEqual(by["airbags"]["source"], BRO)

    def test_unsupported_fields_not_present(self):
        have = {r["field"] for r in self.f}
        for k in ("drive", "seats", "warranty", "kerb_weight_kg", "boot_l", "fuel_type", "powertrain_class", "fuel_consumption_l100"):
            self.assertNotIn(k, have)
        self.assertTrue(all(r["status"] == "ACCEPT" for r in self.f))
        self.assertTrue(all(r["applicability"] == "EX" for r in self.f))

    def test_brochure_accepted_with_hash(self):
        b = [r for r in rd("registry/brochures.csv") if r["p1_id"] == "honda/hr-v"]
        self.assertEqual(len(b), 1)
        self.assertEqual((b[0]["status"], b[0]["url"], b[0]["sha256"]), ("ACCEPT", BRO, BRO.rsplit("/", 1)[1][:-4]))


class HrvOfferSeparate(unittest.TestCase):
    def test_offer_row_is_dated_offer_not_list_price(self):
        p = [r for r in rd("registry/u11_prices.csv") if r["p1_id"] == "honda/hr-v"]
        self.assertEqual(len(p), 1)
        r = p[0]
        self.assertEqual((r["kind"], r["tier"], r["status"], int(r["price_egp"]), r["effective_date"], r["model_year"], r["trim_label"]),
                         ("offer", "C", "REWORK", 1499000, "2026-12-20", "2027", "EX"))
        self.assertIn("NOT the current official list price", r["reason"])

    def test_offer_not_served_as_price(self):
        rel = jl("views/catalogue-serving.release.json")
        e = [x for x in rel["market_additions"] if x["identity"] == "honda/hr-v"]
        self.assertEqual(len(e), 1)
        self.assertIsNone(e[0]["accepted"]["price"])
        self.assertIn("NO_ACCEPTED_PRICE", e[0]["missing_evidence"])
        self.assertIn("honda/hr-v", [x for x in rel["market_additions"] if x["identity"] == "honda/hr-v"][0]["identity"])
        self.assertNotIn("1499000", json.dumps({k: v for k, v in e[0]["accepted"].items() if k != "offers"}))  # offers field is the labelled, separate surface
        can = [m for m in jl("views/canonical_u11.json")["models"] if m["p1_id"] == "honda/hr-v"][0]
        self.assertIsNone(can["price"])

    def test_no_model_year_on_technical_facts(self):
        self.assertTrue(all("2027" not in r["applicability"] and "2027" not in r["value"] for r in rd("registry/u11_spec_facts.csv") if r["p1_id"] == "honda/hr-v"))


class HrvMediaNotAccepted(unittest.TestCase):
    def test_assets_ledgered_clearance_not_established_and_not_accepted(self):
        a = rd("review/hrv_ex_my2027_media_20261229.csv")
        self.assertEqual(len(a), 36)
        self.assertTrue(all(r["asset_use_status"] == "CLEARANCE_NOT_ESTABLISHED" and len(r["sha256"]) == 64 and r["width"] and r["height"] for r in a))
        self.assertFalse([r for r in rd("registry/media_accepted.csv") if r["owner"] == "honda/hr-v"])


if __name__ == "__main__":
    unittest.main()
