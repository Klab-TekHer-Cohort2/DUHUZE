"""
Kinyarwanda speech & company-name normalization for natural DeepKIN FlexTTS output.

Converts English/acronym provider names, units, USSD codes, agricultural terms,
and phone numbers into smooth, authentic Kinyarwanda speech so Duhuze speaks
like a human Rwandan advisor rather than mispronouncing English text.
"""

from __future__ import annotations

import re

# Explicit, natural Kinyarwanda names for known backend organizations/providers.
COMPANY_KINYARWANDA_MAP: dict[str, str] = {
    "haraka holdings company ltd": "Ikigo cya Haraka",
    "haraka holdings": "Ikigo cya Haraka",
    "emfagm ltd": "Ikigo cya Emufagemu",
    "emfagm": "Ikigo cya Emufagemu",
    "eastern seed solution company ltd": "Ikigo cy'Iburasirazuba gitanga imbuto cya Isitani Sidi",
    "eastern seed solution": "Ikigo cy'Iburasirazuba gitanga imbuto cya Isitani Sidi",
    "one acre fund / tubura": "Ikigo cya Tubura",
    "one acre fund": "Ikigo cya Tubura",
    "tubura": "Ikigo cya Tubura",
    "minagri / tfi&m village mechanization service centre": "Ikigo cya Minisiteri y'Ubuhinzi gitanga imashini zihinga i Kabarore",
    "minagri / tfi&m irrigation and mechanization task force": "Itsinda rya Minisiteri y'Ubuhinzi rishinzwe kuhira n'imashini zihinga",
    "saip ii / rab - gatsibo irrigation support": "Gahunda ya Rabe ifasha mu kuhira i Gatsibo",
    "saip ii / rab — gatsibo small-scale irrigation support": "Gahunda ya Rabe ifasha mu kuhira i Gatsibo",
    "saip ii / rab": "Gahunda ya Rabe ifasha mu kuhira",
    "sector agronomist (agronome w'umurenge)": "Agoronome w'umurenge",
    "sector agronomist": "Agoronome w'umurenge",
    "the start small ltd": "Ikigo cya Sitati Simoli",
}

_DIGIT_WORDS = {
    "0": "zeru",
    "1": "rimwe",
    "2": "kabiri",
    "3": "gatatu",
    "4": "kane",
    "5": "gatanu",
    "6": "gatandatu",
    "7": "karindwi",
    "8": "umunani",
    "9": "icyenda",
}

_FALLBACK_WORD_MAP = {
    "company": "ikigo",
    "holdings": "",
    "ltd": "",
    "limited": "",
    "inc": "",
    "llc": "",
    "co": "",
    "corp": "",
    "seed": "imbuto",
    "seeds": "imbuto",
    "solution": "ibisubizo",
    "solutions": "ibisubizo",
    "service": "serivise",
    "services": "serivise",
    "centre": "ikigo",
    "center": "ikigo",
    "support": "ubufasha",
    "irrigation": "kuhira",
    "mechanization": "imashini zihinga",
    "agricultural": "y'ubuhinzi",
    "agriculture": "ubuhinzi",
    "agri": "ubuhinzi",
    "cooperative": "koperative",
    "coop": "koperative",
    "farmers": "abahinzi",
    "farmer": "umuhinzi",
    "village": "umudugudu",
    "district": "akarere",
    "sector": "umurenge",
    "eastern": "y'iburasirazuba",
    "fertilizer": "ifumbire",
    "fertilizers": "ifumbire",
    "inputs": "inyongeramusaruro",
    "input": "inyongeramusaruro",
    "transport": "gutwara umusaruro",
    "market": "isoko",
    "minagri": "Minisiteri y'Ubuhinzi",
    "rab": "ikigo cya Rabe",
    "saip": "gahunda ya Sayipe",
    "rwanda": "u Rwanda",
    "agro": "ubuhinzi",
    "dealers": "abacuruzi",
    "dealer": "umucuruzi",
    "small-scale": "bito",
}

_LETTER_PHONETICS = {
    "a": "a", "b": "be", "c": "se", "d": "de", "e": "e",
    "f": "efu", "g": "je", "h": "hashi", "i": "i", "j": "ji",
    "k": "ka", "l": "eli", "m": "emu", "n": "eni", "o": "o",
    "p": "pe", "q": "ki", "r": "eri", "s": "esi", "t": "te",
    "u": "i", "v": "ve", "w": "daburive", "x": "igisi", "y": "igereki",
    "z": "zedi",
}


def _normalize_key(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def company_name_to_kinyarwanda(name: str) -> str:
    """Return a Kinyarwanda-friendly spoken name for any service provider or company."""
    if not name:
        return ""
    raw = name.strip()
    key = _normalize_key(raw)
    if key in COMPANY_KINYARWANDA_MAP:
        return COMPANY_KINYARWANDA_MAP[key]

    # Check partial known keys (longest first)
    for k in sorted(COMPANY_KINYARWANDA_MAP, key=len, reverse=True):
        if k in key:
            return COMPANY_KINYARWANDA_MAP[k]

    # Dynamic fallback for new companies added to DB in the future
    cleaned = re.sub(r"\b(company\s+ltd|co\.?\s*ltd|ltd\.?|inc\.?|llc|sarl|plc)\b", "", raw, flags=re.IGNORECASE)
    cleaned = cleaned.replace("&", " na ").replace("/", " cyangwa ").replace("-", " ")
    tokens = [t for t in re.split(r"\s+", cleaned) if t]
    out_tokens: list[str] = []
    for tok in tokens:
        low = tok.lower().strip(".,()")
        if low in _FALLBACK_WORD_MAP:
            mapped = _FALLBACK_WORD_MAP[low]
            if mapped:
                out_tokens.append(mapped)
        elif tok.isupper() and 2 <= len(low) <= 5 and low.isalpha():
            # Spell short unknown acronyms in Kinyarwanda phonetics
            out_tokens.append(" ".join(_LETTER_PHONETICS.get(ch, ch) for ch in low))
        else:
            out_tokens.append(tok)

    result = re.sub(r"\s+", " ", " ".join(out_tokens)).strip()
    if not result:
        return raw
    if not result.lower().startswith(("ikigo", "koperative", "gahunda", "itsinda", "agoronome", "minisiteri")):
        return f"Ikigo cya {result}"
    return result


def phone_to_kinyarwanda(phone: str) -> str:
    """Format phone number(s) into natural spoken Kinyarwanda digit groups."""
    if not phone:
        return ""
    parts = [p.strip() for p in re.split(r"\s*/\s*|\s*,\s*", phone) if p.strip()]
    spoken_numbers: list[str] = []
    for part in parts:
        digits = "".join(ch for ch in part if ch.isdigit())
        if digits.startswith("250") and len(digits) == 12:
            digits = "0" + digits[3:]
        if not digits:
            continue
        words = [_DIGIT_WORDS.get(d, d) for d in digits]
        # Group 4-3-3 for 10-digit Rwandan numbers (e.g., 0788 400 048)
        if len(words) == 10:
            spoken = (
                " ".join(words[:4]) + ", "
                + " ".join(words[4:7]) + ", "
                + " ".join(words[7:])
            )
        else:
            spoken = " ".join(words)
        spoken_numbers.append(spoken)
    return " cyangwa ".join(spoken_numbers) if spoken_numbers else phone


def ussd_to_kinyarwanda(code: str) -> str:
    """Speak USSD codes like *774# clearly in Kinyarwanda."""
    inner = code.strip().lstrip("*").rstrip("#")
    digits = " ".join(_DIGIT_WORDS.get(ch, ch) for ch in inner if ch.isdigit())
    return f"akanyenyeri {digits} akadirishya"


_STATIC_REPLACEMENTS = [
    (re.compile(pat, flags=re.IGNORECASE), rep)
    for pat, rep in [
        (r"\bMINAGRI\b", "Minisiteri y'Ubuhinzi"),
        (r"\bSAIP\s*II\b", "Gahunda ya Sayipe ya kabiri"),
        (r"\bSAIP\b", "Gahunda ya Sayipe"),
        (r"\bRAB\b", "ikigo cya Rabe"),
        (r"\bTFI&M\b", "imashini zihinga no kuhira"),
        (r"\bSmart\s+Nkunganire\b", "Nkunganire"),
        (r"\bNPK\s*17-17-17\b", "Eni Pe Ka cumi na karindwi"),
        (r"\bNPK\b", "Eni Pe Ka"),
        (r"\bDAP\b", "Dape"),
        (r"\bUREA\b", "Iriya"),
        (r"\bHW\s*301\b", "Hashi W magana atatu na rimwe"),
        (r"\bHW\s*300\b", "Hashi W magana atatu"),
        (r"\bRWF\s*/\s*(?:kg|kilo)\b", "amafaranga y'u Rwanda ku kilo"),
        (r"\bRWF\s+per\s+kg\b", "amafaranga y'u Rwanda ku kilo"),
        (r"\bRWF\s*/\s*(?:ha|hegitari)\b", "amafaranga y'u Rwanda kuri hegitari"),
        (r"\bRWF\s+per\s+hectare\b", "amafaranga y'u Rwanda kuri hegitari"),
        (r"\bRWF\b", "amafaranga y'u Rwanda"),
        (r"\(\s*diesel\s*\)", ""),
        (r"\(\s*land\s+certificate\s*\)", ""),
        (r"\b(\d+(?:[.,]\d+)?)\s*kg\b", r"\1 kilo"),
        (r"\b(\d+(?:[.,]\d+)?)\s*ha\b", r"\1 hegitari"),
        (r"\bkg\b", "kilo"),
        (r"\bha\b", "hegitari"),
        (r"\b2026A\b", "2026 A"),
        (r"\b2026B\b", "2026 B"),
        (r"\b2027A\b", "2027 A"),
        (r"\bQDS\b", "imbuto zemejwe z'abahinzi"),
        (r"\bUSSD\b", "kode ya telefoni"),
        (r"([A-Za-zÀ-ž']+)\s*/\s*([A-Za-zÀ-ž']+)", r"\1 cyangwa \2"),
        (r"\bya\s+Ikigo\b", "y'Ikigo"),
        (r"\bna\s+Ikigo\b", "n'Ikigo"),
        (r"\b(\d+)\s+amafaranga y'u Rwanda\s+ku\s+kilo\b", r"amafaranga y'u Rwanda \1 ku kilo"),
        (r"\b(\d+)\s+amafaranga y'u Rwanda\s+kuri\s+hegitari\b", r"amafaranga y'u Rwanda \1 kuri hegitari"),
        (r"\b(\d+)\s+amafaranga y'u Rwanda\b", r"amafaranga y'u Rwanda \1"),
    ]
]
_RE_THOUSAND_COMMA = re.compile(r"(?<=\d),(?=\d{3}\b)")
_RE_USSD = re.compile(r"\*\d{3,4}#")
_RE_PHONE = re.compile(r"(?:\+?250\s*|0)7\d(?:[\s-]?\d){7}(?:\s*/\s*(?:\+?250\s*|0)7\d(?:[\s-]?\d){7})*")
_RE_MARKDOWN = re.compile(r"[*_`#•]+")
_RE_NEWLINES = re.compile(r"\n+")
_RE_DOTS = re.compile(r"\.\s*\.")
_RE_SPACES = re.compile(r"\s+")

_NAME_PATTERN_CACHE: dict[tuple[str, ...], list[tuple[re.Pattern, str]]] = {}


def _get_name_patterns(extra_provider_names: list[str] | None) -> list[tuple[re.Pattern, str]]:
    cache_key = tuple(sorted(set(extra_provider_names or [])))
    cached = _NAME_PATTERN_CACHE.get(cache_key)
    if cached is not None:
        return cached

    known_names = list(COMPANY_KINYARWANDA_MAP.keys())
    if extra_provider_names:
        known_names.extend(extra_provider_names)

    seen_lower: set[str] = set()
    patterns: list[tuple[re.Pattern, str]] = []
    for name in sorted(known_names, key=len, reverse=True):
        nl = _normalize_key(name)
        if not nl or nl in seen_lower or len(nl) < 4:
            continue
        seen_lower.add(nl)
        rw = company_name_to_kinyarwanda(name)
        if name.lower() != rw.lower():
            pat = re.compile(r"(?<!Ikigo cya\s)(?<!cya\s)\b" + re.escape(name) + r"\b", flags=re.IGNORECASE)
        else:
            pat = re.compile(re.escape(name), flags=re.IGNORECASE)
        patterns.append((pat, rw))

    _NAME_PATTERN_CACHE[cache_key] = patterns
    return patterns


def to_spoken_kinyarwanda(
    text: str,
    extra_provider_names: list[str] | None = None,
) -> str:
    """
    Convert any Kinyarwanda/mixed response text into clean, natural spoken Kinyarwanda
    tailored for DeepKIN FlexTTS.
    """
    if not text:
        return ""

    out = text

    # 1. Clean thousand-separator commas FIRST (1,060 -> 1060) before unit & number formatting
    out = _RE_THOUSAND_COMMA.sub("", out)

    # 2. Replace provider/company names (both known map and any dynamic DB names)
    for pat, rw in _get_name_patterns(extra_provider_names):
        if pat.search(out):
            out = pat.sub(rw, out)

    # 3. Replace USSD codes (*774#, *775#)
    out = _RE_USSD.sub(lambda m: ussd_to_kinyarwanda(m.group(0)), out)

    # 4. Replace phone numbers (07XXXXXXXX or +2507XXXXXXXX, including slash pairs)
    out = _RE_PHONE.sub(lambda m: phone_to_kinyarwanda(m.group(0)), out)

    # 5. Replace agricultural acronyms, seed codes, units, and grammar
    for pat, rep in _STATIC_REPLACEMENTS:
        out = pat.sub(rep, out)

    # 6. Strip markdown & collapse newlines into clean spoken pauses
    out = _RE_MARKDOWN.sub("", out)
    out = _RE_NEWLINES.sub(". ", out)
    out = _RE_DOTS.sub(".", out)
    out = _RE_SPACES.sub(" ", out).strip()

    return out
