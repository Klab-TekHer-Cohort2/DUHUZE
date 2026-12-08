import re
from difflib import SequenceMatcher


SERVICE_KEYWORDS = [
    (
        "Seeds and Fertilizers",
        [
            "imbuto", "mbuto", "ifumbire", "fumbire", "nkunganire",
            "imbuto zindobanure", "seed", "seeds", "fertilizer", "fertilizers",
        ],
    ),
    (
        "Irrigation Services",
        [
            "kuhira", "kwuhira", "uhira", "amazi", "imiyoboro",
            "irrigation", "pompe", "pumps",
        ],
    ),
    (
        "Land Preparation",
        [
            "gutegura umurima", "untegurira umurima", "tegura umurima",
            "guhinga", "hinga", "guhingisha", "hingisha", "imashini ihinga",
            "turagiteri", "tractor", "land preparation", "ploughing", "plowing",
        ],
    ),
    (
        "Pest and Disease Control",
        [
            "udukoko", "indwara", "imiti", "umuti", "gutera imiti",
            "kurwanya", "nematode", "inyenzi", "pest", "pests", "disease",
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
            "kumisha", "umisha", "kumishiriza", "nakumishiriza",
            "kubika umusaruro", "ubuhunikiro", "guhunikira", "gutunganya umusaruro",
            "post-harvest", "post harvest", "processing", "drying", "storage",
        ],
    ),
    (
        "Transportation and Market Services",
        [
            "gutwara", "twara", "intwarira", "gutwarira", "imodoka",
            "transport", "kugeza ku isoko", "isoko", "kugurisha", "market",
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
    "Land Preparation": "gutegura umurima",
    "Seeds and Fertilizers": "imbuto n'ifumbire",
    "Irrigation Services": "kuhira imyaka",
    "Pest and Disease Control": "kurwanya udukoko n'indwara",
    "Harvesting Services": "gusarura",
    "Post-Harvest Services": "gufata neza umusaruro",
    "Transportation and Market Services": "gutwara no gucuruza umusaruro",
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

    # 1. Identify agricultural service
    for service_name, keywords in SERVICE_KEYWORDS:
        if any(word in text for word in keywords):
            result["service"] = service_name
            break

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
