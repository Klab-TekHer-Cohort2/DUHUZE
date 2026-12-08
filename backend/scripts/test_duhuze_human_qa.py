"""
Comprehensive tests for Duhuze's human-like, farmer-led Q&A, Kinyarwanda
company name speech normalization, full backend knowledge access, and latency.
"""

import sys
import time
import unittest
from pathlib import Path

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.ai.conversation import ConversationManager
from app.ai.kinyarwanda_speech import (
    company_name_to_kinyarwanda,
    phone_to_kinyarwanda,
    to_spoken_kinyarwanda,
)
from app.ai.knowledge import ensure_database_seeded
from app.ai.understanding import understand_request
from app.db import get_conn


class TestDuhuzeHumanQA(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        ensure_database_seeded()

    def test_database_seeded_with_all_backend_tables(self):
        conn = get_conn()
        try:
            providers = conn.execute("SELECT COUNT(*) FROM providers").fetchone()[0]
            subsidies = conn.execute("SELECT COUNT(*) FROM subsidy_prices").fetchone()[0]
            programs = conn.execute("SELECT COUNT(*) FROM program_services").fetchone()[0]
            referrals = conn.execute("SELECT COUNT(*) FROM referral_contacts").fetchone()[0]
            self.assertGreaterEqual(providers, 5)
            self.assertGreaterEqual(subsidies, 11)
            self.assertGreaterEqual(programs, 3)
            self.assertGreaterEqual(referrals, 3)
        finally:
            conn.close()

    def test_company_names_converted_to_kinyarwanda(self):
        self.assertEqual(company_name_to_kinyarwanda("HARAKA Holdings Company Ltd"), "Ikigo cya Haraka")
        self.assertEqual(company_name_to_kinyarwanda("EMFAGM Ltd"), "Ikigo cya Emufagemu")
        self.assertEqual(company_name_to_kinyarwanda("One Acre Fund / Tubura"), "Ikigo cya Tubura")
        self.assertIn("Iburasirazuba", company_name_to_kinyarwanda("Eastern Seed Solution Company Ltd"))
        self.assertIn("Minisiteri y'Ubuhinzi", company_name_to_kinyarwanda("MINAGRI / TFI&M Village Mechanization Service Centre"))
        self.assertIn("Rabe", company_name_to_kinyarwanda("SAIP II / RAB - Gatsibo Irrigation Support"))

        spoken_phone = phone_to_kinyarwanda("0788400048")
        self.assertIn("zeru karindwi umunani umunani", spoken_phone)
        self.assertNotIn("0788400048", spoken_phone)

        spoken = to_spoken_kinyarwanda("HARAKA Holdings Company Ltd itanga DAP ku 1,060 RWF/kg, tel 0788400048.")
        self.assertIn("Ikigo cya Haraka", spoken)
        self.assertIn("Dape", spoken)
        self.assertIn("amafaranga y'u Rwanda 1060 ku kilo", spoken)
        self.assertNotIn("HARAKA Holdings Company Ltd", spoken)

    def test_farmer_led_qa_without_robotic_interrogation(self):
        cm = ConversationManager()
        greeting = cm.start()
        self.assertIn("Muraho", greeting)
        self.assertFalse(cm.end_requested)

        # 1. Farmer asks for maize seeds -> Duhuze immediately shares backend providers & details
        r1 = cm.process_message("Ndashaka imbuto z'ibigori")
        self.assertIn("Tubura", r1)
        self.assertIn("HARAKA", r1)
        self.assertNotIn("gihembwe cy'ihinga", r1)  # Did NOT interrogate with rigid questions!
        self.assertIn("Ikigo cya Tubura", cm.last_spoken_reply)
        self.assertIn("Ikigo cya Haraka", cm.last_spoken_reply)

        # 2. Farmer asks a specific question about Tubura terms before connecting
        r2 = cm.process_message("Tubura ikora ite? Bishyura bate?")
        self.assertIn("1,900", r2)
        self.assertIn("1,050", r2)
        self.assertIn("nyuma yo gusarura", r2)
        self.assertIn("land certificate", r2.lower())

        # 3. Farmer asks about DAP fertilizer price
        r3 = cm.process_message("Ibiciro by'ifumbire ya DAP ni angahe?")
        self.assertIn("1,060", r3)
        self.assertIn("890", r3)
        self.assertIn("53,000", r3)
        self.assertIn("*774#", r3)

        # 4. Farmer asks about land preparation with machines
        r4 = cm.process_message("Guhinga n'imashini bitwara angahe?")
        self.assertIn("50,000", r4)
        self.assertIn("HABINEZA Eliezer", r4)
        self.assertIn("mazutu", r4.lower())

        # 5. Farmer asks to connect to Tubura -> gets full info BEFORE connection confirmation
        r5 = cm.process_message("Nyihuza na Tubura")
        self.assertIn("0781711101", r5)
        self.assertTrue(cm.waiting_for_connection_consent)
        self.assertFalse(cm.end_requested)

        # 6. Farmer confirms -> gets number and conversation stays open for more questions!
        r6 = cm.process_message("Yego")
        self.assertIn("0781711101", r6)
        self.assertFalse(cm.end_requested)

        # 7. Farmer ends conversation naturally
        r7 = cm.process_message("Murabeho")
        self.assertTrue(cm.end_requested)

    def test_irrigation_referral_and_legacy_flow(self):
        cm = ConversationManager()
        cm.service = "Irrigation Services"
        cm.answers = {"sector": "Kabarore"}
        resp = cm._find_providers()
        self.assertIn("SAIP II / RAB", resp)
        self.assertIn("50%", resp)
        self.assertTrue(cm.waiting_for_referral_consent)

        yes_resp = cm.process_message("Yego")
        self.assertIn("0788512496", yes_resp)
        self.assertFalse(cm.waiting_for_referral_consent)

    def test_understanding_all_services(self):
        samples = [
            ("Nkeneye imbuto z'ibigori", "Seeds and Fertilizers"),
            ("Nkeneye serivisi yo kuhira umurima", "Irrigation Services"),
            ("Nkeneye umuntu untegurira umurima", "Land Preparation"),
            ("Ibihingwa byanjye birwaye, nkeneye imiti", "Pest and Disease Control"),
            ("Nkeneye abakozi bansarurira ibigori", "Harvesting Services"),
            ("Nkeneye aho nakumishiriza umusaruro", "Post-Harvest Services"),
            ("Nkeneye imodoka intwarira umusaruro ku isoko", "Transportation and Market Services"),
        ]
        for msg, expected in samples:
            self.assertEqual(understand_request(msg)["service"], expected)

    def test_response_speed(self):
        cm = ConversationManager()
        cm.start()
        queries = [
            "Ndashaka imbuto z'ibigori",
            "Ibiciro by'ifumbire ya DAP ni angahe?",
            "Gahunda ya Nkunganire ikora ite?",
            "Guhinga n'imashini bitwara angahe?",
            "Ndashaka kuhira imyaka",
            "Nyihuza na Haraka",
        ]
        t0 = time.perf_counter()
        for q in queries:
            cm.process_message(q)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        avg_ms = elapsed_ms / len(queries)
        print(f"\n[PERF] {len(queries)} queries processed in {elapsed_ms:.2f} ms (avg {avg_ms:.2f} ms/query)")
        self.assertLess(avg_ms, 50.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
