"""
Duhuze Conversational Engine — warm, human-like, farmer-led Kinyarwanda advisor.

Key design principles:
1. Farmer-led Q&A: Never interrogate the farmer with rigid checklists. Let the
   farmer ask any question according to the service they want, and answer fast.
2. Full backend access: Reads providers, provider_services, provider_reviews,
   referral_contacts, subsidy_prices, program_services, weather, and soil data.
3. Informed connection: Shares clear service, pricing, terms, and verification
   details BEFORE connecting the farmer to a provider.
4. Natural Kinyarwanda speech: Produces both rich display text (`reply`) and
   clean spoken Kinyarwanda (`last_spoken_reply`) with Kinyarwanda company names
   and spoken phone digits for DeepKIN FlexTTS.
"""

from __future__ import annotations

import re

from app.db import get_conn
from app.ai.kinyarwanda_speech import (
    company_name_to_kinyarwanda,
    to_spoken_kinyarwanda,
)
from app.ai.knowledge import (
    describe_provider_details_rw,
    ensure_database_seeded,
    find_provider_in_message,
    get_all_provider_names,
    get_program_services,
    get_providers_for_service,
    get_referral_contacts,
    get_subsidy_prices,
)
from app.ai.text_utils import clean, matches, parse_number
from app.ai.understanding import (
    SECTORS,
    detect_topics,
    service_to_kinyarwanda,
    understand_request,
)


# Preserved for backward compatibility with any external imports.
SERVICE_QUESTIONS = {
    "Land Preparation": [
        ("sector", "Muri akahe karere n'umurenge muherereyemo?"),
    ],
    "Seeds and Fertilizers": [
        ("crop", "Ni ikihe gihingwa ushaka guhinga?"),
        ("sector", "Muri akahe karere n'umurenge muherereyemo?"),
    ],
    "Irrigation Services": [
        ("sector", "Muri akahe karere n'umurenge muherereyemo?"),
    ],
    "Pest and Disease Control": [
        ("crop", "Ni ikihe gihingwa gifite ikibazo?"),
    ],
    "Harvesting Services": [
        ("crop", "Ni ikihe gihingwa ushaka gusarura?"),
    ],
    "Post-Harvest Services": [
        ("crop", "Ni ikihe gihingwa wasaruye?"),
    ],
    "Transportation and Market Services": [
        ("crop", "Ni uwuhe musaruro ushaka gutwara?"),
    ],
}

_CROP_RW = {
    "Maize": "ibigori",
    "Beans": "ibishyimbo",
    "Soybean": "soya",
    "Irish potato": "ibirayi",
    "Cassava": "imyumbati",
    "Rice": "umuceri",
    "Wheat": "ingano",
}


def _crop_rw(crop: str | None) -> str:
    if not crop:
        return ""
    return _CROP_RW.get(crop, crop)


class ConversationManager:
    def __init__(self):
        ensure_database_seeded()
        self.service: str | None = None
        self.answers: dict = {}
        self.questions: list = []
        self.current_question = 0
        self.started = False

        self.matched_providers: list[dict] = []
        self.selected_provider: dict | None = None

        self.waiting_for_provider_choice = False
        self.waiting_for_connection_consent = False
        self.waiting_for_referral_consent = False
        self.waiting_for_service_completion = False
        self.waiting_for_followup = False

        self.referral_contact: dict | None = None
        self.review_step: str | None = None
        self.review_data: dict = {}

        self.end_requested = False
        self.last_spoken_reply: str | None = None
        self.history: list[tuple[str, str]] = []

    def _finalize_reply(
        self,
        reply: str,
        spoken_override: str | None = None,
        extra_names: list[str] | None = None,
    ) -> str:
        """Prepare both display reply and natural spoken Kinyarwanda reply."""
        if extra_names is None:
            from app.ai import knowledge as _k

            if _k._provider_names_cache is not None:
                extra_names = _k._provider_names_cache
            else:
                conn = get_conn()
                try:
                    extra_names = get_all_provider_names(conn)
                finally:
                    conn.close()

        spoken_source = spoken_override if spoken_override is not None else reply
        self.last_spoken_reply = to_spoken_kinyarwanda(
            spoken_source,
            extra_provider_names=extra_names,
        )
        self.history.append(("duhuze", reply))
        return reply

    def start(self) -> str:
        self.started = True
        self.end_requested = False
        greeting = (
            "Muraho neza! Murakaza neza kuri Duhuze. "
            "Ndi hano ngo mbafashe nk'umujyanama wanyu mu buhinzi. "
            "Mumbwire serivise mukeneye cyangwa ikibazo mufite uyu munsi."
        )
        return self._finalize_reply(greeting, greeting)

    # --------------------------------------------------
    # INTENT & MESSAGE HELPERS
    # --------------------------------------------------

    def _is_end_request(self, message: str) -> bool:
        end_phrases = [
            "murabeho",
            "murabeho neza",
            "ndarangije ikiganiro",
            "ndarangije",
            "ndashaka guhagarika ikiganiro",
            "ndashaka guhagarika",
            "ndahagaritse",
            "ndagiye",
            "turarangije",
            "byarangiye",
            "ndashaka gusoza",
            "oya nta kindi",
            "nta kindi murakoze",
        ]
        return matches(message, end_phrases)

    def _is_courtesy_message(self, message: str) -> bool:
        courtesy_phrases = [
            "murakoze",
            "namwe murakoze",
            "murakoze cyane",
            "urakoze",
            "namwe",
            "oya murakoze",
            "ntakindi",
            "nta kindi",
            "ntacyo",
            "thanks",
        ]
        return matches(message, courtesy_phrases)

    def _reset_request(self) -> None:
        self.service = None
        self.answers = {}
        self.questions = []
        self.current_question = 0
        self.matched_providers = []
        self.selected_provider = None
        self.waiting_for_provider_choice = False
        self.waiting_for_connection_consent = False
        self.waiting_for_referral_consent = False
        self.waiting_for_service_completion = False
        self.referral_contact = None
        self.review_step = None
        self.review_data = {}
        self.waiting_for_followup = False

    # --------------------------------------------------
    # MAIN MESSAGE PROCESSING
    # --------------------------------------------------

    def process_message(self, message: str) -> str:
        message = (message or "").strip()
        if not message:
            return self._finalize_reply("Mbabarira, sinumvise neza. Mwongere mumbwire ikibazo cyanyu.")

        self.history.append(("farmer", message))

        # 1. Explicit goodbye / end conversation
        if self._is_end_request(message):
            self.end_requested = True
            self.waiting_for_followup = False
            return self._finalize_reply(
                "Murakoze cyane kuvugana na Duhuze. Twishimiye kubafasha, mugire umunsi mwiza n'umusaruro mwiza!"
            )

        self.end_requested = False

        # 2. Active review flow (if the farmer is rating a provider)
        if self.review_step:
            return self._collect_review(message)

        # 3. Referral consent (e.g., SAIP II / RAB irrigation referral)
        if self.waiting_for_referral_consent:
            topics = detect_topics(message)
            # Only handle yes/no if it's actually a yes/no; otherwise let them ask a new question!
            if matches(message, ["yego", "yes", "ndabyemeye", "ndemeye", "ego", "ndabishaka", "oya", "no", "simbishaka", "oya rwose", "sinemeye"]):
                return self._handle_referral_consent(message)
            if topics["question"] or understand_request(message).get("service"):
                self.waiting_for_referral_consent = False
            else:
                return self._handle_referral_consent(message)

        # 4. Connection consent (farmer confirming they want to call the chosen provider)
        if self.waiting_for_connection_consent:
            if matches(message, ["yego", "ye", "yes", "ndabyemeye", "ndemeye", "ego", "oya", "no", "simbishaka", "oya rwose"]):
                return self._handle_connection_consent(message)
            # If farmer asks a question about the selected provider instead of saying yes/no, answer it!
            self.waiting_for_connection_consent = False

        # 5. Service completion / courtesy
        if self.waiting_for_service_completion and matches(
            message, ["yego", "yes", "narayibonye", "narahawe", "ego", "oya", "no", "sindayibona", "sindahabwa"]
        ):
            return self._check_service_completion(message)

        if self._is_courtesy_message(message):
            if self.waiting_for_followup or self.selected_provider or self.matched_providers:
                return self._finalize_reply(
                    "Nta kibazo rwose, murakoze namwe! Niba hari ikindi kibazo cyangwa indi serivise mukeneye, mumbwire."
                )

        # 6. Extract entities and topics from latest farmer message
        detected = understand_request(message)
        topics = detect_topics(message)

        if detected.get("sector"):
            self.answers["sector"] = detected["sector"]
        if detected.get("crop"):
            self.answers["crop"] = detected["crop"]

        # Pure greeting with no service/question yet
        if topics["greeting"] and not detected.get("service") and not any(
            topics[k] for k in ("weather", "soil", "nkunganire", "fertilizer", "seed_prices", "services_overview", "price", "connect")
        ) and not self.matched_providers:
            return self._finalize_reply(
                "Muraho neza! Nishimiye kubumva. Mumbwire ikibazo mufite cyangwa serivise y'ubuhinzi mukeneye uyu munsi."
            )

        conn = get_conn()
        try:
            # Warm provider names cache on this single connection
            get_all_provider_names(conn)

            # 7. Check if farmer is asking about or selecting a specific provider
            mentioned_provider = None
            if self.matched_providers:
                mentioned_provider = find_provider_in_message(
                    message,
                    self.matched_providers,
                    allow_number=self.waiting_for_provider_choice,
                )
            if mentioned_provider is None:
                all_candidates = self._get_all_or_current_candidates(conn)
                mentioned_provider = find_provider_in_message(
                    message,
                    all_candidates,
                    allow_number=False,
                )

            if mentioned_provider is not None:
                # If they explicitly ask to connect / choose / get phone number
                if topics["connect"] or (
                    self.waiting_for_provider_choice
                    and parse_number(message) is not None
                    and not topics["question"]
                ):
                    return self._connect_to_provider(conn, mentioned_provider)
                # Otherwise they are asking for info about this provider!
                return self._answer_specific_provider(conn, mentioned_provider, message)

            # 8. Weather query
            if topics["weather"]:
                return self._answer_weather(conn, self.answers.get("sector") or "Kabarore")

            # 9. Soil query
            if topics["soil"]:
                return self._answer_soil(conn, self.answers.get("sector") or "Kabarore")

            # 10. Fertilizer subsidy prices query (DAP, UREA, NPK)
            if topics["fertilizer"] and (topics["price"] or topics["question"] or not detected.get("service")):
                return self._answer_fertilizer_prices(conn, message)

            # 11. Smart Nkunganire registration / program query
            if topics["nkunganire"] and not detected.get("crop") and "imbuto" not in message.lower():
                return self._answer_nkunganire(conn)

            # 12. Seed prices / varieties query
            if topics["seed_prices"]:
                return self._answer_seed_prices(conn, self.answers.get("crop"))

            # 13. General overview of what Duhuze offers
            if topics["services_overview"] and not detected.get("service"):
                return self._answer_services_overview(conn)

            # 14. Service detected or follow-up question in an active service context
            if detected.get("service"):
                self.service = detected["service"]
                return self._answer_service_inquiry(conn, message, detected, topics)

            # If farmer is asking a follow-up question in current service/provider context
            if self.selected_provider is not None and (topics["question"] or topics["price"]):
                return self._answer_specific_provider(conn, self.selected_provider, message)

            if self.matched_providers and (topics["question"] or topics["price"]):
                return self._answer_provider_question(message)

            if self.service is not None:
                return self._answer_service_inquiry(conn, message, detected, topics)

            # 15. Friendly human guidance if unclear
            return self._answer_services_overview(conn, polite_clarify=True)
        finally:
            conn.close()

    # --------------------------------------------------
    # KNOWLEDGE-DRIVEN HUMAN ANSWERS
    # --------------------------------------------------

    def _get_all_or_current_candidates(self, conn) -> list[dict]:
        return get_providers_for_service(conn, service=None, sector=None, crop=None)

    def _answer_services_overview(self, conn, polite_clarify: bool = False) -> str:
        intro = (
            "Mwihangane sinumvise neza icyo mushaka, ariko ndi hano ngo mbafashe. "
            if polite_clarify
            else "Rwose ndishimiye kubafasha! "
        )
        reply = (
            f"{intro}Kuri Duhuze dufasha abahinzi kubona amakuru yizewe no guhuzwa n'abatanga serivise muri Kabarore na Gatsibo, "
            "harimo: imbuto zindobanure n'ifumbire ya Nkunganire, imashini zihinga zo gutegura umurima, "
            "ubufasha mu kuhira imyaka, kugurisha umusaruro w'ibigori, ndetse n'amakuru y'ikirere n'ubutaka.\n\n"
            "Mumbaze ikibazo mwifuza cyangwa mumbwire serivise mukeneye."
        )
        spoken = (
            f"{intro}Kuri Duhuze tubafasha kubona amakuru no guhuzwa n'abatanga serivise mu buhinzi, "
            "nk'imbuto zindobanure n'ifumbire ya Nkunganire, imashini zihinga, kuhira imyaka, no kugurisha umusaruro. "
            "Mumbaze ikibazo mwifuza cyangwa mumbwire serivise mukeneye."
        )
        return self._finalize_reply(reply, spoken)

    def _answer_nkunganire(self, conn) -> str:
        self.service = "Seeds and Fertilizers"
        programs = get_program_services(conn)
        providers = get_providers_for_service(conn, "Seeds and Fertilizers", self.answers.get("sector"))
        self.matched_providers = providers
        self.waiting_for_provider_choice = bool(providers)

        lines = [
            "Gahunda ya Smart Nkunganire ifasha abahinzi kubona ifumbire n'imbuto zindobanure ku giciro cyunganiriwe na Leta:"
        ]
        _prog_rw = {
            "Registration in Smart Nkunganire": "Kwiyandikisha muri Smart Nkunganire: Kanda *774# cyangwa wegere Agoronome w'umurenge agufashe",
            "Purchasing Subsidized Fertilizer": "Kugura ifumbire yunganiriwe (DAP, UREA, NPK): Ugurira ku bacuruzi b'inyongeramusaruro bemewe mu murenge wa Kabarore",
            "Purchasing Subsidized Certified Seeds": "Kugura imbuto zindobanure zunganiriwe: Wiyandikisha muri Smart Nkunganire (*774#) ukabona uburenganzira bwo kugura ku bigo byemewe na RAB nka HARAKA, Eastern Seed Solution na EMFAGM",
        }
        for p in programs:
            lines.append(f"- {_prog_rw.get(p['name'], p['name'] + ': ' + (p.get('how_to_access') or ''))}.")
        lines.append(
            "Icyitonderwa: Muri Kabarore, Agoronome w'umurenge ni we wemeza ubusabe bwawe muri Smart Nkunganire."
        )
        lines.append("Mushobora no kumbaza ibiciro by'ifumbire cyangwa iby'imbuto, cyangwa mukambwira uwo mushaka ko tubahuza.")

        spoken = (
            "Kuri gahunda ya Nkunganire, umuhinzi yiyandikisha akoresheje kode ya telefoni ya *774# "
            "cyangwa agafashwa na Agoronome w'umurenge wa Kabarore. "
            "Nyuma yo kwemererwa, ugura ifumbire ya Dape, Iriya na Eni Pe Ka cyangwa imbuto zemewe ku giciro cyunganiriwe na Leta. "
            "Mumbaze niba mushaka kumenya ibiciro cyangwa abacuruzi bemewe."
        )
        return self._finalize_reply("\n".join(lines), spoken)

    def _answer_fertilizer_prices(self, conn, message: str) -> str:
        self.service = "Seeds and Fertilizers"
        rows = get_subsidy_prices(conn)
        fert_rows = [r for r in rows if r["season"] == "2027A"]
        low = message.lower()
        specific = [
            r for r in fert_rows
            if (
                ("dap" in low or "dape" in low) and "dap" in r["input_name"].lower()
            )
            or (("urea" in low or "irya" in low) and "urea" in r["input_name"].lower())
            or ("npk" in low and "npk" in r["input_name"].lower())
        ]
        target_rows = specific or fert_rows

        lines = ["Ibiciro by'ifumbire muri gahunda ya Smart Nkunganire (igihembwe cya 2027A) i Kabarore na Gatsibo:"]
        spoken_parts = ["Ibiciro by'ifumbire mu gihembwe cya 2027A muri gahunda ya Nkunganire ni ibi:"]
        for r in target_rows:
            bag = f" ({int(r['farmer_price_per_50kg']):,} RWF ku mufuka wa 50 kg)" if r.get("farmer_price_per_50kg") else ""
            lines.append(
                f"- {r['input_name']}: Igiciro cyose ni {int(r['total_price_per_kg']):,} RWF/kg, "
                f"inkunga ya Leta ni {int(r['subsidy_per_kg']):,} RWF/kg, umuhinzi yishyura "
                f"{int(r['farmer_price_per_kg']):,} RWF/kg{bag}."
            )
            bag_sp = (
                f", cyangwa amafaranga {int(r['farmer_price_per_50kg'])} ku mufuka wa kilo mirongo itanu"
                if r.get("farmer_price_per_50kg")
                else ""
            )
            spoken_parts.append(
                f"{r['input_name']}: umuhinzi yishyura amafaranga {int(r['farmer_price_per_kg'])} ku kilo{bag_sp}, "
                f"nyuma ya nkunganire ya Leta y'amafaranga {int(r['subsidy_per_kg'])}."
            )
        lines.append("Kugira ngo ubone iyi nkunga, iyandikishe ukanda *774# cyangwa wegere Agoronome w'umurenge, hanyuma ugurire ku bacuruzi bemewe.")
        spoken_parts.append("Kugira ngo ubone iki giciro, iyandikishe muri Nkunganire ukanda *774#. Hari ikindi mwifuza kumbaza?")
        return self._finalize_reply("\n".join(lines), " ".join(spoken_parts))

    def _answer_seed_prices(self, conn, crop: str | None = None) -> str:
        self.service = "Seeds and Fertilizers"
        rows = [r for r in get_subsidy_prices(conn) if r["season"] == "2026A-2026B"]
        if crop:
            filtered = [r for r in rows if crop.lower() in r["input_name"].lower()]
            if filtered:
                rows = filtered

        providers = get_providers_for_service(conn, "Seeds and Fertilizers", self.answers.get("sector"), crop=crop)
        self.matched_providers = providers
        self.waiting_for_provider_choice = bool(providers)

        lines = ["Ibiciro by'imbuto zindobanure muri gahunda ya Nkunganire (2026A-2026B):"]
        for r in rows:
            lines.append(
                f"- {r['input_name']}: Igiciro cyose {int(r['total_price_per_kg']):,} RWF/kg, "
                f"nkunganire {int(r['subsidy_per_kg']):,} RWF/kg, umuhinzi yishyura {int(r['farmer_price_per_kg']):,} RWF/kg."
            )
        lines.append(
            "Nanone, One Acre Fund / Tubura itanga imbuto z'ibigori za HW 301 na HW 300 ku mafaranga 1,900 RWF/kg "
            "(cyangwa 1,050 RWF/kg ku bahinzi bafite ubushobozi buke), ikishyurwa nyuma yo gusarura."
        )
        lines.append("Mumbwire niba mushaka kumenya abacuruzi bazitanga cyangwa guhuzwa na bo.")

        spoken = (
            "Muri gahunda ya Nkunganire, imbuto z'ibigori nka R H M H na W H zunganirwa amafaranga 1800 ku kilo, "
            "aho umuhinzi yishyura hagati y'amafaranga 785 na 1600 ku kilo bitewe n'ubwoko. "
            "Imbuto za soya zo umuhinzi yishyura amafaranga 580 cyangwa 645 ku kilo. "
            "Kandi Ikigo cya Tubura gitanga imbuto z'ibigori bishyura nyuma yo gusarura ku mafaranga 1900 cyangwa 1050 ku kilo. "
            "Mumbwire niba mwifuza amakuru y'abazitanga cyangwa guhuzwa na bo."
        )
        return self._finalize_reply("\n".join(lines), spoken)

    def _answer_weather(self, conn, sector: str) -> str:
        from app.services.weather import get_weather

        try:
            w = get_weather(conn, sector)
            cur = w["current"]
            reply = (
                f"Amakuru y'ikirere mu murenge wa {sector} ubu: "
                f"ubushyuhe ni {cur['temperature_c']}°C, ubuhehere ni {cur['humidity_pct']}%, "
                f"imvura ubu ni {cur['rain_mm']} mm. "
                f"Mu minsi 7 ishize haguye imvura ya {w['rain_last_7_days_mm']} mm, "
                f"kandi mu minsi 7 iri imbere hateganyijwe imvura ya {w['rain_next_7_days_mm']} mm. "
                "Ese hari ikindi mwifuza kumbaza cyangwa serivise mukeneye?"
            )
            return self._finalize_reply(reply)
        except Exception:
            return self._finalize_reply(
                f"Mbabarira, amakuru y'ikirere cy'ako kanya mu murenge wa {sector} ntabwo ashoboye kuboneka ubu "
                "kuko bisaba interineti na GPS y'umurenge. Ariko nshobora kubafasha mu bindi bibazo by'ubuhinzi!"
            )

    def _answer_soil(self, conn, sector: str) -> str:
        from app.services.soil import get_soil

        try:
            s = get_soil(conn, sector)
            ph = s["values"].get("phh2o", {}).get("0-5cm")
            soc = s["values"].get("soc", {}).get("0-5cm")
            reply = (
                f"Ubutaka bwo mu murenge wa {sector} (0-5cm) bufite pH ya {ph} "
                f"n'ibinyabutabire by'ubutaka (organic carbon) bingana na {soc}. "
                "Ibi bigaragaza ko gukoresha ifumbire y'imborera hamwe na Nkunganire bifasha kongera umusaruro. "
                "Ese hari ikindi mwifuza kumbaza?"
            )
            return self._finalize_reply(reply)
        except Exception:
            return self._finalize_reply(
                f"Mbabarira, amakuru y'ubutaka bwa {sector} ntabwo ashoboye kuboneka ubu. "
                "Niba mukeneye inama ku ifumbire ya DAP, UREA cyangwa NPK n'abacuruzi bayitanga, mumbaze rwose!"
            )

    def _answer_service_inquiry(self, conn, message: str, detected: dict, topics: dict) -> str:
        service = self.service
        sector = self.answers.get("sector") or detected.get("sector")
        crop = self.answers.get("crop") or detected.get("crop")

        # Lookup providers (prefer sector match if known, else all active providers for that service)
        providers = get_providers_for_service(conn, service=service, sector=sector, crop=crop)
        self.matched_providers = providers
        self.selected_provider = None

        if providers:
            self.waiting_for_provider_choice = True
            return self._present_service_and_providers(conn, service, sector, crop, providers, topics)

        # No direct provider: check referral contacts!
        referrals = get_referral_contacts(conn, service=service, sector=sector, district="Gatsibo")
        if referrals:
            ref = referrals[0]
            self.referral_contact = ref
            self.waiting_for_referral_consent = bool(ref.get("phone"))
            return self._present_referral_info(service, sector, ref)

        # No provider and no referral in DB yet for this service: answer honestly and helpfully
        self.waiting_for_provider_choice = False
        svc_rw = service_to_kinyarwanda(service)
        where = f" mu murenge wa {sector}" if sector else " muri Kabarore na Gatsibo"
        extra_tip = ""
        if service in ("Harvesting Services", "Post-Harvest Services"):
            extra_tip = (
                " Icyakora niba mufite umusaruro w'ibigori mushaka kugurisha, "
                "Ikigo cya Tubura kirawugura."
            )
        reply = (
            f"Murakoze kubaza ibijyanye na {svc_rw}. "
            f"Kugeza ubu{where}, nta utanga iyo serivise wihariye urandikwa muri sisitemu yacu ya Duhuze.{extra_tip} "
            "Mushobora kwegera Agoronome w'umurenge cyangwa mukambaza indi serivise dufite "
            "nk'imbuto n'ifumbire, imashini zihinga, kuhira, cyangwa kugurisha ibigori."
        )
        return self._finalize_reply(reply)

    def _present_service_and_providers(
        self,
        conn,
        service: str,
        sector: str | None,
        crop: str | None,
        providers: list[dict],
        topics: dict,
    ) -> str:
        svc_rw = service_to_kinyarwanda(service)
        crop_part = f" ku gihingwa cy'{_crop_rw(crop)}" if crop else ""
        where_part = f" mu murenge wa {sector}" if sector else " muri Kabarore, Akarere ka Gatsibo"

        lines = [
            f"Ni byiza cyane! Ku bijyanye na {svc_rw}{crop_part}{where_part}, "
            f"dore amakuru yose dufite muri Duhuze ku batanga iyi serivise ({len(providers)}):"
        ]
        for idx, p in enumerate(providers, start=1):
            lines.append(f"\n{idx}. {describe_provider_details_rw(p, include_phone=False)}")

        # Include relevant Nkunganire fertilizer/seed guidance if Seeds & Fertilizers
        if service == "Seeds and Fertilizers" and (topics["price"] or topics["nkunganire"] or topics["fertilizer"]):
            lines.append(
                "\nAmakuru y'inyongera ya Smart Nkunganire (*774#): "
                "Ifumbire ya DAP igura 1,060 RWF/kg, UREA 1,090 RWF/kg, NPK 1,054 RWF/kg."
            )

        lines.append(
            "\nMumbaze ikibazo cyose mufite ku biciro, ibisabwa, cyangwa umwe muri bo; "
            "cyangwa mumbwire izina cyangwa nimero y'uwo mwifuza ko tubahuza."
        )

        # Concise, warm spoken summary with Kinyarwanda company names & key facts
        spoken_items: list[str] = []
        for p in providers[:4]:
            rw_name = company_name_to_kinyarwanda(p["name"])
            if service == "Land Preparation":
                spoken_items.append(
                    f"{rw_name}, uyoborwa na {p.get('contact_person') or 'ushinzwe imashini'}, "
                    "aho guhinga no gusanza ubutaka busanzwe ari amafaranga 50000 kuri hegitari, "
                    "guhinga gusa ni 40000, gusanza ni 25000, gutera ni 20000, "
                    "kandi umuhinzi yitangira mazutu."
                )
            elif service == "Transportation and Market Services":
                spoken_items.append(
                    f"{rw_name} bagura umusaruro w'ibigori ku giciro cyo ku isoko gitewe n'ubwiza bw'ibigori."
                )
            elif "tubura" in p["name"].lower():
                spoken_items.append(
                    f"{rw_name} itanga imbuto z'ibigori ku mafaranga 1900 ku kilo cyangwa 1050 ku bafite ubushobozi buke, "
                    "bisaba icyangombwa cy'ubutaka kandi bakishyura nyuma yo gusarura."
                )
            else:
                notes_low = (p.get("price_notes") or "").lower()
                crops_found = []
                for en, rw in [("maize", "ibigori"), ("bean", "ibishyimbo"), ("soybean", "soya"), ("potato", "ibirayi"), ("cassava", "imyumbati"), ("rice", "umuceri")]:
                    if en in notes_low:
                        crops_found.append(rw)
                if crops_found:
                    spoken_items.append(f"{rw_name} itanga imbuto za {', '.join(crops_found)} zemewe na Rabe.")
                else:
                    spoken_items.append(f"{rw_name} itanga imbuto zindobanure zemewe na Rabe.")

        spoken = (
            f"Ku bijyanye na {svc_rw}{crop_part}{where_part}, dufite abatanga serivise {len(providers)}: "
            + " ".join(spoken_items)
            + " Mumbaze ikibazo mufite kuri bo, cyangwa mumbwire uwo mwifuza ko tubahuza."
        )
        return self._finalize_reply("\n".join(lines), spoken)

    def _present_referral_info(self, service: str, sector: str | None, ref: dict) -> str:
        svc_rw = service_to_kinyarwanda(service)
        rw_name = company_name_to_kinyarwanda(ref["name"])
        where = f" muri {sector}" if sector else " muri Gatsibo"
        role = ref.get("role_description") or ""

        if service == "Irrigation Services":
            reply = (
                f"Ku bijyanye no {svc_rw}{where}: ubu muri sisitemu yacu nta mutekinisiye wihariye ushyiraho ibikoresho byo kuhira turabona, "
                f"ariko dufite contact y'ubufasha ya {ref['name']} ({rw_name}).\n"
                "- Icyo bafasha: Gahunda ya SAIP II itanga inkunga ya 50% ku bikoresho byo kuhira ku buso bwa hegitari 0.5 kugeza kuri 10 "
                "(umuhinzi yitangira 50%).\n"
                "- Icyitonderwa: Aba si bo ubwabo bashyiraho ibikoresho, ahubwo bakuyobora ku wemewe ukorera muri Kabarore.\n"
                "Mumbaze niba hari ikindi kibazo mufite, cyangwa musubize Yego niba mwifuza nimero yabo."
            )
            spoken = (
                f"Ku bijyanye no {svc_rw}, nta mutekinisiye wihariye w'amazi dufite muri sisitemu, "
                f"ariko hari {rw_name}. Bafasha abahinzi kubona inkunga ya mirongo itanu ku ijana yo kuhira kuri hegitari igice kugeza ku icumi, "
                "kandi bakakuyobora ku babikora bemewe. Ese murifuza ko mbaha nimero yabo, cyangwa mufite ikindi kibazo?"
            )
            return self._finalize_reply(reply, spoken)

        reply = (
            f"Ku bijyanye na {svc_rw}{where}, dufite contact y'ubufasha ya {ref['name']}: {role} "
            + ("Ese murifuza nimero yabo? Musubize Yego cyangwa Oya." if ref.get("phone") else "")
        )
        return self._finalize_reply(reply)

    def _answer_specific_provider(self, conn, provider: dict, message: str) -> str:
        self.selected_provider = provider
        if provider not in self.matched_providers:
            self.matched_providers = [provider]
        self.waiting_for_provider_choice = True

        details = describe_provider_details_rw(provider, include_phone=False)
        rw_name = company_name_to_kinyarwanda(provider["name"])

        reply = (
            f"Dore amakuru arambuye kuri {details}\n\n"
            "Ese mufite ikindi kibazo kuri uyu utanga serivise, cyangwa murifuza ko mbaha nimero ye mukavugana?"
        )

        # Build natural spoken summary with full relevant details before connecting
        spoken_parts = [f"Amakuru kuri {rw_name}:"]
        if provider.get("contact_person"):
            spoken_parts.append(f"Ushinzwe gufasha abahinzi ni {provider['contact_person']}.")
        if provider.get("price") is not None:
            unit = provider.get("price_unit") or "RWF"
            spoken_parts.append(f"Igiciro cy'ibanze ni {int(provider['price'])} {unit}.")
        if provider.get("price_notes"):
            spoken_parts.append(self._summarize_notes_for_speech(provider["price_notes"]))
        if provider.get("verified"):
            spoken_parts.append("Amakuru yabo yaragenzuwe.")
        rev_count = provider.get("verified_review_count") or 0
        if rev_count > 0 and provider.get("verified_average_rating") is not None:
            spoken_parts.append(f"Bafite amanota {provider['verified_average_rating']:.1f} kuri atanu.")
        spoken_parts.append("Ese hari ikindi mumbaza kuri bo, cyangwa mbahuze na bo?")

        return self._finalize_reply(reply, " ".join(spoken_parts))

    def _summarize_notes_for_speech(self, notes: str) -> str:
        from app.ai.knowledge import _translate_notes_summary_rw

        translated = _translate_notes_summary_rw(notes)
        # Keep spoken summary natural and concise
        return translated

    def _connect_to_provider(self, conn, provider: dict) -> str:
        self.selected_provider = provider
        self.waiting_for_provider_choice = False

        if not provider.get("phone"):
            self.waiting_for_connection_consent = False
            return self._finalize_reply(
                f"Muhisemo {provider['name']}, ariko nta nimero ye ya telefoni iboneka muri sisitemu ubu.\n\n"
                + self._offer_other_providers()
            )

        # Give full key details BEFORE final connection confirmation so farmer is well informed!
        details = describe_provider_details_rw(provider, include_phone=True)
        rw_name = company_name_to_kinyarwanda(provider["name"])
        self.waiting_for_connection_consent = True

        reply = (
            f"Murakoze guhitamo {provider['name']}. Mbere yo kuvugana na bo, dore incamake y'ibyo mukwiye kumenya:\n"
            f"{details}\n\n"
            "Ese muremeza ko muhamagara iyi nimero cyangwa hari ikindi kibazo mukibaza?"
        )
        spoken = (
            f"Muhisemo {rw_name}. Mbere yo kubahamagara, amakuru yabo ni aya: "
            + self._summarize_notes_for_speech(provider.get("price_notes") or "")
            + f" Nimero ya telefoni yabo ni {provider['phone']}. "
            "Muremeza ko mubahamagara cyangwa mufite ikindi kibazo?"
        )
        return self._finalize_reply(reply, spoken)

    # --------------------------------------------------
    # COMPATIBILITY / STATE HANDLERS
    # --------------------------------------------------

    def _find_providers(self) -> str:
        """Direct provider lookup helper (also supports legacy scripts like test_referral.py)."""
        sector_input = self.answers.get("sector")
        if not sector_input:
            return self._finalize_reply("Mumbwire umurenge muherereyemo kugira ngo ndebe abatanga serivise babegereye.")

        conn = get_conn()
        try:
            locations = conn.execute("SELECT DISTINCT sector, district FROM locations").fetchall()
            normalized_input = re.sub(r"[^a-z0-9]+", " ", str(sector_input).lower()).strip()
            matched_location = None
            for loc in locations:
                if loc["sector"].lower() in normalized_input:
                    matched_location = loc
                    break
            if matched_location is None:
                fuzzy = understand_request(str(sector_input)).get("sector")
                if fuzzy:
                    for loc in locations:
                        if loc["sector"].lower() == fuzzy.lower():
                            matched_location = loc
                            break

            if matched_location:
                self.answers["sector"] = matched_location["sector"]
                self.answers["district"] = matched_location["district"]

            return self._answer_service_inquiry(
                conn,
                "",
                {"service": self.service, "sector": self.answers.get("sector"), "crop": self.answers.get("crop")},
                detect_topics(""),
            )
        finally:
            conn.close()

    def _answer_provider_question(self, message: str) -> str:
        if not self.matched_providers:
            return self._finalize_reply(
                "Nta mutanga serivise turahitamo ubu. Mumbwire serivise mukeneye kugira ngo mbafashe."
            )
        conn = get_conn()
        try:
            target = find_provider_in_message(message, self.matched_providers) or self.selected_provider or self.matched_providers[0]
            return self._answer_specific_provider(conn, target, message)
        finally:
            conn.close()

    def _handle_referral_consent(self, message: str) -> str:
        yes_answers = ["yego", "yes", "ndabyemeye", "ndemeye", "ego", "ndabishaka"]
        no_answers = ["oya", "no", "simbishaka", "oya rwose", "sinemeye"]

        if matches(message, yes_answers):
            self.waiting_for_referral_consent = False
            contact = self.referral_contact
            self.referral_contact = None
            if not contact or not contact.get("phone"):
                return self._finalize_reply(
                    "Mbabarira, nta nimero ya telefoni yabo iboneka ubu. Ese hari ikindi twabafasha?"
                )
            rw_name = company_name_to_kinyarwanda(contact["name"])
            reply = (
                f"Dore amakuru y'abo mwabaza ubufasha:\n"
                f"- Izina: {contact['name']}\n"
                f"- Nimero ya telefoni: {contact['phone']}\n"
                "- Icyitonderwa: Iyi nimero ni iyo kubaza ubufasha no kumenya uwemewe ukora iyo serivise; "
                "ntabwo ari bo ubwabo bayishyiraho.\n\n"
                "Hari ikindi kibazo cyangwa indi serivise mukeneye?"
            )
            spoken = (
                f"Murakoze. Nimero ya {rw_name} ni {contact['phone']}. "
                "Iyi nimero ni iyo kubaza ubufasha kugira ngo bakuyobore ku babikora bemewe. "
                "Hari ikindi kibazo mwifuza kumbaza?"
            )
            self.waiting_for_followup = True
            return self._finalize_reply(reply, spoken)

        if matches(message, no_answers):
            self.waiting_for_referral_consent = False
            self.referral_contact = None
            self.waiting_for_followup = True
            return self._finalize_reply(
                "Nta kibazo rwose. Hari ikindi kibazo cyangwa indi serivise twabafasha?"
            )

        return self._finalize_reply("Mumbwire niba mwifuza nimero yabo (Yego cyangwa Oya), cyangwa mumbaze ikindi kibazo.")

    def _offer_other_providers(self) -> str:
        selected_id = self.selected_provider.get("id") if self.selected_provider else None
        remaining = [p for p in self.matched_providers if p.get("id") != selected_id]
        self.matched_providers = remaining
        self.selected_provider = None

        if not remaining:
            self.waiting_for_provider_choice = False
            self.waiting_for_followup = True
            return "Hari ikindi kibazo cyangwa indi serivise y'ubuhinzi mwifuza?"

        self.waiting_for_provider_choice = True
        lines = ["Dore abandi batanga serivise mushobora kubazaho cyangwa guhitamo:"]
        for idx, p in enumerate(remaining, start=1):
            lines.append(f"{idx}. {p['name']} ({company_name_to_kinyarwanda(p['name'])})")
        lines.append("Mumbwire uwo mwifuza kumenyaho byinshi cyangwa guhuzwa na we.")
        return "\n".join(lines)

    def _handle_connection_consent(self, message: str) -> str:
        yes_answers = ["yego", "ye", "yes", "ndabyemeye", "ndemeye", "ego"]
        no_answers = ["oya", "no", "simbishaka", "oya rwose"]

        if matches(message, yes_answers):
            self.waiting_for_connection_consent = False
            self.waiting_for_service_completion = True
            self.waiting_for_followup = True
            p = self.selected_provider
            rw_name = company_name_to_kinyarwanda(p["name"])
            reply = (
                f"Murakoze cyane! Nimero ya {p['name']} ni {p['phone']}. "
                "Mushobora kubahamagara mukabavugisha kuri serivise mukeneye no ku giciro cyayo. "
                "Niba hari ikindi kibazo cyangwa indi serivise mukeneye, ndi hano rwose!"
            )
            spoken = (
                f"Murakoze cyane! Nimero ya {rw_name} ni {p['phone']}. "
                "Mushobora kubahamagara mukavugana neza. Niba hari ikindi kibazo mukeneye kumbaza, mumbwire."
            )
            return self._finalize_reply(reply, spoken)

        if matches(message, no_answers):
            self.waiting_for_connection_consent = False
            return self._finalize_reply(self._offer_other_providers())

        return self._finalize_reply("Ese murifuza ko mubahamagara (Yego cyangwa Oya), cyangwa mufite ikindi kibazo?")

    def _check_service_completion(self, message: str) -> str:
        yes_answers = ["yego", "yes", "narayibonye", "narahawe", "ego"]
        no_answers = ["oya", "no", "sindayibona", "sindahabwa"]

        if matches(message, yes_answers):
            self.waiting_for_service_completion = False
            self.review_step = "quality"
            return self._finalize_reply(
                "Ni byiza cyane! Twishimiye ko mwahawe serivise. "
                "Mwayiha amanota angahe kuva kuri 1 kugeza kuri 5?"
            )

        if matches(message, no_answers):
            self.waiting_for_service_completion = False
            return self._finalize_reply(
                "Murakoze kutumenyesha. Ntimugire ikibazo, reka turebe abandi batanga serivise.\n\n"
                + self._offer_other_providers()
            )

        return self._finalize_reply("Ese mwamaze guhabwa serivise? Musubize Yego cyangwa Oya.")

    def _collect_review(self, message: str) -> str:
        rating_value = parse_number(message)
        rating_match = rating_value if rating_value in (1, 2, 3, 4, 5) else None

        if self.review_step in ("quality", "reliability", "communication"):
            if not rating_match:
                return self._finalize_reply("Mwatanga amanota ari hagati ya 1 na 5, urugero 4.")
            rating = int(rating_match)
            if self.review_step == "quality":
                self.review_data["quality_rating"] = rating
                self.review_step = "reliability"
                return self._finalize_reply(
                    "Murakoze. Ese yubahirije igihe n'ibyo mwumvikanyeho? Mumuhaye amanota angahe kuva kuri 1 kugeza kuri 5?"
                )
            if self.review_step == "reliability":
                self.review_data["reliability_rating"] = rating
                self.review_step = "communication"
                return self._finalize_reply(
                    "Murakoze. Uko yabavugishije byari bimeze bite? Mumuhaye amanota angahe kuva kuri 1 kugeza kuri 5?"
                )
            self.review_data["communication_rating"] = rating
            self.review_step = "comment"
            return self._finalize_reply(
                "Murakoze. Hari ikindi gitekerezo mwifuza gutanga kuri serivise mwahawe? Cyangwa muvuge ngo Nta kindi."
            )

        if self.review_step == "comment":
            comment = None if matches(message, ["nta kindi", "oya", "ntacyo", "no"]) else message
            self.review_data["comment"] = comment
            return self._save_review()

        return self._finalize_reply("Mbabarira, mwongere mutubwire.")

    def _save_review(self) -> str:
        provider = self.selected_provider
        conn = get_conn()
        try:
            service_row = conn.execute("SELECT id FROM services WHERE name = ?", (self.service,)).fetchone()
            service_id = service_row["id"] if service_row else None
            conn.execute(
                """
                INSERT INTO provider_reviews (
                    provider_id, service_id, quality_rating, reliability_rating,
                    communication_rating, comment, is_verified
                )
                VALUES (?, ?, ?, ?, ?, ?, 0)
                """,
                (
                    provider["id"],
                    service_id,
                    self.review_data["quality_rating"],
                    self.review_data["reliability_rating"],
                    self.review_data["communication_rating"],
                    self.review_data.get("comment"),
                ),
            )
            conn.commit()
        finally:
            conn.close()

        avg = (
            self.review_data["quality_rating"]
            + self.review_data["reliability_rating"]
            + self.review_data["communication_rating"]
        ) / 3
        self.review_step = None
        self.waiting_for_followup = True
        return self._finalize_reply(
            f"Murakoze cyane kuduha igitekerezo! Amanota {avg:.1f}/5 mwahaye {provider['name']} yabitswe neza. "
            "Hari ikindi kibazo cyangwa serivise mwifuza?"
        )
