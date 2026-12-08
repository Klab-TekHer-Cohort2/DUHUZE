"""
Helpers that make Duhuze understand what speech recognition writes.

Whisper (or any ASR) gives text like "Yego." or "Yego, murakoze" or
"ibihumbi icumi" / "ibihumbi magana atanu", while the conversation code
was written for typed answers like "yego" and "500000". These helpers close that gap.
"""

import re
from difflib import SequenceMatcher


# ----------------------------------
# CLEANING AND YES / NO MATCHING
# ----------------------------------

# Words a farmer may add politely without changing the meaning.
FILLER_WORDS = {
    "murakoze", "mwarakoze", "urakoze", "cyane", "rwose", "neza",
    "ok", "okay", "nyabuneka", "mbabarira",
}


def clean(text):
    """Lowercase, remove punctuation, keep apostrophes, collapse spaces."""
    text = (text or "").lower().replace("\u2019", "'").replace("\u2018", "'")
    text = re.sub(r"[^a-z0-9'\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def matches(message, phrases):
    """
    True when `message` means one of `phrases`.

    "Yego."            -> matches "yego"
    "yego, murakoze"   -> matches "yego"   (polite filler is allowed)
    "yego yego"        -> matches "yego"
    "oya ndashaka imbuto" does NOT match "oya": it is a new request.
    """
    spoken = clean(message)

    if not spoken:
        return False

    cleaned_phrases = [clean(p) for p in phrases]

    if spoken in cleaned_phrases:
        return True

    allowed = set(FILLER_WORDS)
    for phrase in cleaned_phrases:
        allowed.update(phrase.split())

    if any(word not in allowed for word in spoken.split()):
        return False

    padded = f" {spoken} "
    return any(f" {phrase} " in padded for phrase in cleaned_phrases if phrase)


# ----------------------------------
# NUMBERS: DIGITS OR KINYARWANDA WORDS
# ----------------------------------

UNITS = {}


def _add(value, *words):
    for word in words:
        UNITS[word] = value


_add(1, "rimwe", "kimwe", "umwe", "imwe", "bumwe", "kamwe", "rumwe", "gumwe")
_add(2, "kabiri", "babiri", "ebyiri", "ibiri", "zibiri", "bibiri", "abiri", "yombi")
_add(3, "gatatu", "batatu", "butatu", "eshatu", "itatu", "atatu", "zitatu", "bitatu", "katatu")
_add(4, "kane", "bane", "ane", "enye", "ine", "zine", "bine")
_add(5, "gatanu", "batanu", "atanu", "itanu", "zitanu", "butanu", "bitanu", "katanu")
_add(6, "gatandatu", "batandatu", "atandatu", "itandatu", "zitandatu", "butandatu", "bitandatu", "katandatu")
_add(7, "karindwi", "barindwi", "arindwi", "indwi", "zirindwi", "birindwi", "burindwi")
_add(8, "umunani", "munani", "inani", "zinani", "binani", "banani", "kanani")
_add(9, "icyenda", "cyenda", "urwenda", "rwenda", "zicyenda", "bicyenda")
_add(10, "icumi", "cumi", "ichumi", "chumi")

SCALES = {
    "ibihumbi": 1000,
    "bihumbi": 1000,
    "miliyoni": 1_000_000,
    "miriyoni": 1_000_000,
}

_KNOWN_NUMBER_WORDS = (
    list(UNITS.keys())
    + list(SCALES.keys())
    + ["igihumbi", "gihumbi", "makumyabiri", "ijana", "mirongo", "magana", "igice"]
)

_NON_NUMBER_WORDS = {
    "ibigori", "igori", "ibirayi", "ikirayi", "ibishyimbo", "igishyimbo",
    "imbuto", "ifumbire", "imyumbati", "umuceri", "ingano", "umurenge",
    "umurima", "umusaruro", "ubutaka", "ikirere", "imvura", "imashini",
    "ikibazo", "serivise", "serivisi", "igiciro", "ibiciro", "ubufasha",
}

_ASR_NUMBER_TYPOS = {
    "ibiyumbi": "ibihumbi",
    "ishumi": "icumi",
}


def _fuzzy_number_token(token: str) -> str:
    """Map slight Whisper ASR misspellings (e.g. ibiyumbi -> ibihumbi, ishumi -> icumi)."""
    if token in _ASR_NUMBER_TYPOS:
        return _ASR_NUMBER_TYPOS[token]
    if (
        token in UNITS
        or token in SCALES
        or token in ("igihumbi", "gihumbi", "makumyabiri", "ijana", "mirongo", "magana", "igice")
        or token in _NON_NUMBER_WORDS
        or len(token) < 5
    ):
        return token
    best_word = token
    best_score = 0.0
    for candidate in _KNOWN_NUMBER_WORDS:
        if abs(len(token) - len(candidate)) > 1:
            continue
        score = SequenceMatcher(None, token, candidate).ratio()
        if score > best_score:
            best_score = score
            best_word = candidate
    return best_word if best_score >= 0.84 else token


def _words_to_number(text):
    """
    Kinyarwanda number words -> number. Returns None if none were found.

    Examples:
        "kane" -> 4          "makumyabiri na kane" -> 24
        "igihumbi" -> 1000   "igihumbi kimwe" -> 1000
        "ibihumbi icumi" -> 10000
        "ibihumbi bitanu" -> 5000
        "ibihumbi magana atanu" -> 500000
        "miliyoni imwe n'ibihumbi magana atanu" -> 1500000
        "hegitari imwe n'igice" -> 1.5
    """
    tokens = [_fuzzy_number_token(t) for t in re.findall(r"[a-z]+", text)]

    total = 0.0
    group = 0.0
    scale = 1
    found = False

    def flush():
        nonlocal total, group
        value = group if (group or scale == 1) else 1
        total += value * scale
        group = 0.0

    i = 0
    while i < len(tokens):
        token = tokens[i]

        if token in SCALES:
            flush()
            scale = SCALES[token]

        elif token in ("igihumbi", "gihumbi"):
            flush()
            scale = 1
            total += 1000
            # Handle "igihumbi kimwe" (= 1000, not 1001)
            if i + 1 < len(tokens) and tokens[i + 1] in ("kimwe", "rimwe"):
                i += 1

        elif token == "makumyabiri":
            group += 20

        elif token == "ijana":
            group += 100

        elif token in ("mirongo", "magana"):
            multiplier = 10 if token == "mirongo" else 100

            if i + 1 < len(tokens) and tokens[i + 1] in UNITS:
                group += UNITS[tokens[i + 1]] * multiplier
                i += 1
            else:
                i += 1
                continue

        elif token == "igice":
            group += 0.5

        elif token in UNITS:
            group += UNITS[token]

        else:
            i += 1
            continue

        found = True
        i += 1

    if not found:
        return None

    flush()
    return total


def parse_number(text):
    """
    Read a number from what the farmer said or typed.

    Handles "5000", "5,000", "5 000", "1.5", "500000", mixed "ibihumbi 10",
    and Kinyarwanda words ("ibihumbi icumi", "ibihumbi magana atanu").
    Returns a float, or None.
    """
    if text is None:
        return None

    spoken = str(text).lower()

    # Handle mixed ASR output like "ibihumbi 10" or "miliyoni 2"
    mixed_thousand = re.search(r"\bi?bihumbi\s+(\d+(?:[.,]\d+)?)\b", spoken)
    if mixed_thousand:
        val = float(mixed_thousand.group(1).replace(",", "."))
        return val * 1000 if val < 1000 else val

    mixed_million = re.search(r"\bmi[lr]iyoni\s+(\d+(?:[.,]\d+)?)\b", spoken)
    if mixed_million:
        val = float(mixed_million.group(1).replace(",", "."))
        return val * 1_000_000 if val < 1_000_000 else val

    # 5,000 / 5 000 / 5.000 / 1 250 000  (thousand separators)
    match = re.search(r"(?<!\d)\d{1,3}(?:[ ,.]\d{3})+(?!\d)", spoken)
    if match:
        return float(re.sub(r"[ ,.]", "", match.group()))

    # 500000 / 1.5 / 2,5
    match = re.search(r"\d+(?:[.,]\d+)?", spoken)
    if match:
        return float(match.group().replace(",", "."))

    return _words_to_number(spoken)
