import re
from difflib import SequenceMatcher


SERVICE_KEYWORDS = [
    (
        "Seeds and Fertilizers",
        [
            "imbuto", "mbuto", "ifumbire", "fumbire", "nkunganire", "inyongeramusaruro",
            "iyongeramusaruro", "imbuto zindobanure", "seed", "seeds", "fertilizer",
            "fertilizers", "dap", "dape", "urea", "irya", "npk", "haraka", "emfagm",
            "emufagemu", "eastern seed", "tubura", "hw 301", "hw 300", "rhmh", "peka",
            "774", "775", "agronome",
        ],
    ),
    (
        "Irrigation Services",
        [
            "kuhira", "kwuhira", "uhira", "amazi", "imiyoboro",
            "irrigation", "pompe", "pumps", "saip", "sayipe", "rab", "rabe",
        ],
    ),
    (
        "Land Preparation",
        [
            "gutegura umurima", "untegurira umurima", "tegura umurima",
            "guhinga", "hinga", "guhingisha", "hingisha", "imashini ihinga",
            "imashini", "turagiteri", "tractor", "land preparation", "ploughing",
            "plowing", "gusanza", "mazutu", "diesel", "habineza", "mechanization",
        ],
    ),
    (
        "Pest and Disease Control",
        [
            "udukoko", "ubukoko", "indwara", "imiti", "umuti", "gutera imiti",
            "kurwanya", "ibyonnyi", "nematode", "inyenzi", "pest", "pests", "disease",
        ],
    ),
    (
        "Harvesting Services",
        [
            "gusarura", "sarura", "bansarurira", "isarura",
            "harvest", "harvesting",
        ],
    ),
    (
        "Post-Harvest Services",
        [
            "kumisha", "umisha", "kumishiriza", "nakumishiriza", "ubwanikiro",
            "kubika umusaruro", "ubuhunikiro", "guhunikira", "gutunganya umusaruro",
            "post-harvest", "post harvest", "processing", "drying", "storage",
        ],
    ),
    (
        "Transportation and Market Services",
        [
            "gutwara", "twara", "intwarira", "gutwarira", "imodoka",
            "transport", "kugeza ku isoko", "isoko", "kugurisha", "kugura umusaruro",
            "abaguzi", "umuguzi", "bagura", "market",
        ],
    ),
]

CROP_KEYWORDS = [
    ("Irish potato", ["ibirayi", "ikirayi", "birayi", "irish potato", "potato", "potatoes"]),
    ("Maize", ["ibigori", "igori", "bigori", "maize", "corn"]),
    ("Beans", ["ibishyimbo", "igishyimbo", "bishyimbo", "beans", "bean"]),
    ("Soybean", ["soya", "soybean", "soybeans"]),
    ("Cassava", ["imyumbati", "umwumbati", "myumbati", "cassava"]),
    ("Rice", ["umuceri", "muceri", "rice"]),
    ("Wheat", ["ingano", "ngano", "wheat"]),
]

SECTORS = [
    "Kabarore",
    "Kiziguro",
    "Rugarama",
    "Muhura",
    "Kiramuruzi",
    "Gatsibo",
    "Gitoki",
    "Remera",
    "Nyagihanga",
    "Kageyo",
    "Ngarama",
    "Gasange",
    "Murambi",
    "Rwimbogo",
]

SECTOR_ALIASES = {
    "remara": "Remera",
    "kabarori": "Kabarore",
    "kabarure": "Kabarore",
    "kabaruri": "Kabarore",
    "akabarure": "Kabarore",
    "kabarole": "Kabarore",
    "kiziguru": "Kiziguro",
    "kiramuluzi": "Kiramuruzi",
}

SERVICE_KINYARWANDA = {
    "Land Preparation": "gutegura umurima n'imashini zihinga",
    "Seeds and Fertilizers": "imbuto n'ifumbire",
    "Irrigation Services": "kuhira imyaka",
    "Pest and Disease Control": "kurwanya udukoko n'indwara",
    "Harvesting Services": "gusarura",
    "Post-Harvest Services": "gufata neza no kubika umusaruro",
    "Transportation and Market Services": "gutwara no kugurisha umusaruro ku isoko",
}


def service_to_kinyarwanda(service_name: str) -> str:
    return SERVICE_KINYARWANDA.get(service_name, service_name)


def understand_request(message):
    """
    Understand a farmer's agricultural service request
    in Kinyarwanda or English.
    """
    text = re.sub(r"[^\w\s'-]", " ", (message or "").lower())
    text = re.sub(r"\s+", " ", text).strip()

    result = {
        "service": None,
        "crop": None,
        "sector": None,
    }

    # 1. Identify agricultural service (check Transportation/Market if explicitly selling/buying harvest)
    for service_name, keywords in SERVICE_KEYWORDS:
        if any(word in text for word in keywords):
            result["service"] = service_name
            break

    # Disambiguate "Tubura" + "kugurisha / bagura umusaruro / isoko" -> Market service
    if any(w in text for w in ["kugurisha", "bagura", "abaguzi", "umuguzi", "isoko", "gutwara"]):
        result["service"] = "Transportation and Market Services"

    # 2. Identify crop
    for crop_name, keywords in CROP_KEYWORDS:
        if any(word in text for word in keywords):
            result["crop"] = crop_name
            break

    # 3. Identify sector
    for sector_name in SECTORS:
        if sector_name.lower() in text:
            result["sector"] = sector_name
            break

    if result["sector"] is None:
        for alias, canonical in SECTOR_ALIASES.items():
            if alias in text:
                result["sector"] = canonical
                break

    # Fuzzy fallback for Whisper ASR spelling variations (e.g. kabarure -> Kabarore)
    if result["sector"] is None:
        best_sector = None
        best_score = 0.0
        for token in text.replace("'", " ").split():
            if len(token) < 5:
                continue
            for sector_name in SECTORS:
                score = SequenceMatcher(None, token, sector_name.lower()).ratio()
                if score > best_score:
                    best_score = score
                    best_sector = sector_name
        if best_score >= 0.78:
            result["sector"] = best_sector

    return result


def detect_topics(message: str) -> dict[str, bool]:
    """Fast local detection of specific farmer question topics."""
    low = (message or "").lower()
    return {
        "weather": any(w in low for w in ["ikirere", "imvura", "izuba", "ubushyuhe", "weather", "umuyaga", "izagwa"]),
        "soil": any(w in low for w in ["ubutaka", "soil", "ph", "uburumbuke"]),
        "nkunganire": any(w in low for w in ["nkunganire", "774", "kwiyandikisha", "agronome", "subsidy", "inkunga"]),
        "fertilizer": any(w in low for w in ["ifumbire", "fumbire", "dap", "dape", "urea", "irya", "npk", "umufuka"]),
        "seed_prices": any(w in low for w in ["ubwoko bw'imbuto", "imbuto zigura", "igiciro cy'imbuto", "hw 301", "hw 300", "rhmh", "peka", "soya"]),
        "price": any(w in low for w in ["igiciro", "ibiciro", "angahe", "amafaranga", "kugura", "gura", "bisaba angahe", "bitwara angahe", "batwara angahe", "bishyura"]),
        "connect": any(
            w in low
            for w in [
                "nyihuza", "duhuze na", "mpa nimero", "mpereza nimero", "nimero ya", "telefoni ya",
                "ndamuhisemo", "nhisemo", "hitamo", "ndashaka kuvugana", "ndifuza kuvugana",
                "muhamagare", "kumuhamagara", "connect", "nimero ye",
            ]
        ),
        "services_overview": any(
            w in low
            for w in [
                "mufasha iki", "mutanga izihe serivise", "izihe serivisi", "serivise mutanga",
                "duhuze ikora iki", "duhuze ni iki", "mushobora kumfasha iki",
            ]
        ),
        "greeting": any(w in low for w in ["muraho", "mwaramutse", "mwiriwe", "amakuru", "bite", "hello", "hi"]),
        "question": "?" in low or any(
            w in low
            for w in [
                "ese", "nde", "iki", "angahe", "hehe", "ryari", "gute", "ite", "bate",
                "bimeze", "ibikoresho", "ubumenyi", "ubushobozi", "yagenzuwe", "amanota",
                "ibitekerezo", "akorera", "bakorera", "sobanura", "mubwire", "mumbwire",
                "bishoboka", "izihe", "uwuhe", "akahe", "ni iki", "bisaba",
            ]
        ),
    }
