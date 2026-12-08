"""
Unified backend knowledge access and automatic SQLite synchronization.

Ensures Duhuze can immediately read ALL backend data:
- providers, provider_services, provider_areas, services, locations
- provider_reviews (verified ratings & counts)
- referral_contacts
- subsidy_prices (2027A fertilizers & 2026A-2026B seeds)
- program_services (Smart Nkunganire *774# services)
- weather & soil data (via app.services.weather and app.services.soil)
"""

from __future__ import annotations

import re
import threading
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

from app.db import get_conn
from app.matching import match_providers
from app.ai.kinyarwanda_speech import company_name_to_kinyarwanda

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
UPDATED_EXCEL = DATA_DIR / "Duhuze_Provider_Information_Gatsibo_Kabarore_Updated.xlsx"

_seed_lock = threading.Lock()
_seeded_once = False

SERVICES = [
    "Land Preparation",
    "Seeds and Fertilizers",
    "Irrigation Services",
    "Pest and Disease Control",
    "Harvesting Services",
    "Post-Harvest Services",
    "Transportation and Market Services",
]

GATSIBO_SECTORS = [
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

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sector TEXT NOT NULL UNIQUE,
    district TEXT NOT NULL DEFAULT 'Gatsibo',
    latitude REAL,
    longitude REAL
);

CREATE TABLE IF NOT EXISTS providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact_person TEXT,
    phone TEXT,
    location_id INTEGER,
    equipment TEXT,
    capacity TEXT,
    working_hours TEXT,
    qualifications TEXT,
    notes TEXT,
    source TEXT DEFAULT 'manual',
    verified INTEGER DEFAULT 0,
    is_test INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    last_confirmed TEXT,
    covers_whole_district INTEGER DEFAULT 0,
    FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS provider_services (
    provider_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL,
    price REAL,
    price_unit TEXT,
    price_notes TEXT,
    available INTEGER DEFAULT 1,
    PRIMARY KEY (provider_id, service_id),
    FOREIGN KEY (provider_id) REFERENCES providers(id),
    FOREIGN KEY (service_id) REFERENCES services(id)
);

CREATE TABLE IF NOT EXISTS provider_areas (
    provider_id INTEGER NOT NULL,
    location_id INTEGER NOT NULL,
    PRIMARY KEY (provider_id, location_id),
    FOREIGN KEY (provider_id) REFERENCES providers(id),
    FOREIGN KEY (location_id) REFERENCES locations(id)
);

CREATE TABLE IF NOT EXISTS api_cache (
    key TEXT PRIMARY KEY,
    fetched_at TEXT NOT NULL,
    payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS provider_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id INTEGER NOT NULL,
    service_id INTEGER,
    quality_rating INTEGER NOT NULL CHECK (quality_rating BETWEEN 1 AND 5),
    reliability_rating INTEGER NOT NULL CHECK (reliability_rating BETWEEN 1 AND 5),
    communication_rating INTEGER NOT NULL CHECK (communication_rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_verified INTEGER DEFAULT 0,
    FOREIGN KEY (provider_id) REFERENCES providers(id),
    FOREIGN KEY (service_id) REFERENCES services(id)
);

CREATE TABLE IF NOT EXISTS referral_contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    service_category TEXT NOT NULL,
    district TEXT,
    sector TEXT,
    role_description TEXT,
    source TEXT,
    verified INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS subsidy_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    input_name TEXT NOT NULL,
    season TEXT NOT NULL,
    total_price_per_kg REAL NOT NULL,
    subsidy_per_kg REAL NOT NULL,
    farmer_price_per_kg REAL,
    farmer_price_per_50kg REAL,
    source TEXT,
    verified INTEGER DEFAULT 0,
    last_confirmed TEXT,
    UNIQUE (input_name, season)
);

CREATE TABLE IF NOT EXISTS program_services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program TEXT NOT NULL,
    name TEXT NOT NULL,
    how_it_helps TEXT,
    provided_by TEXT,
    how_to_access TEXT,
    ussd_code TEXT,
    service_id INTEGER,
    contact_note TEXT,
    source TEXT,
    UNIQUE (program, name),
    FOREIGN KEY (service_id) REFERENCES services(id)
);
"""


def _add_column_if_missing(conn, table: str, column: str, definition: str) -> None:
    cols = [r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def _read_xlsx_sheets(path: Path) -> dict[str, list[list[str]]]:
    """Read sheets from an .xlsx file using openpyxl if installed, else stdlib XML."""
    try:
        from openpyxl import load_workbook  # type: ignore

        wb = load_workbook(path, read_only=True, data_only=True)
        out: dict[str, list[list[str]]] = {}
        for sheet in wb:
            rows: list[list[str]] = []
            for r in sheet.iter_rows(values_only=True):
                vals = [str(v).strip() for v in r if v is not None and str(v).strip()]
                if vals:
                    rows.append(vals)
            out[sheet.title] = rows
        wb.close()
        return out
    except ImportError:
        pass

    out = {}
    with zipfile.ZipFile(path) as z:
        ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        sst: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("s:si", ns):
                sst.append(
                    "".join(
                        t.text or ""
                        for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")
                    )
                )
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {r.attrib["Id"]: r.attrib["Target"] for r in rels}
        for s in wb.findall(".//s:sheet", ns):
            name = s.attrib["name"]
            rid = s.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            tgt = rel_map[rid].lstrip("/")
            if not tgt.startswith("xl/"):
                tgt = "xl/" + tgt
            sroot = ET.fromstring(z.read(tgt))
            rows = []
            for r in sroot.findall(".//s:row", ns):
                vals = []
                for c in r.findall("s:c", ns):
                    t = c.attrib.get("t")
                    if t == "inlineStr":
                        txt = "".join(
                            x.text or ""
                            for x in c.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")
                        ).strip()
                        if txt:
                            vals.append(txt)
                    else:
                        v = c.find("s:v", ns)
                        if v is not None and v.text is not None:
                            val = sst[int(v.text)] if t == "s" else v.text
                            if val.strip():
                                vals.append(val.strip())
                if vals:
                    rows.append(vals)
            out[name] = rows
    return out


def _get_or_create_location(conn, sector: str, district: str = "Gatsibo") -> int:
    row = conn.execute("SELECT id FROM locations WHERE sector = ?", (sector,)).fetchone()
    if row:
        return row["id"]
    cur = conn.execute(
        "INSERT INTO locations (sector, district) VALUES (?, ?)",
        (sector, district),
    )
    return cur.lastrowid


def _get_service_id(conn, name: str) -> int:
    row = conn.execute("SELECT id FROM services WHERE name = ?", (name,)).fetchone()
    if row:
        return row["id"]
    cur = conn.execute("INSERT INTO services (name) VALUES (?)", (name,))
    return cur.lastrowid


def _upsert_provider(
    conn,
    name: str,
    phone: str | None,
    location_id: int,
    contact_person: str | None = None,
    equipment: str | None = None,
    capacity: str | None = None,
    qualifications: str | None = None,
    notes: str | None = None,
    verified: int = 0,
    last_confirmed: str | None = None,
    covers_whole_district: int = 0,
) -> int:
    row = conn.execute("SELECT id FROM providers WHERE name = ?", (name,)).fetchone()
    if row:
        pid = row["id"]
        conn.execute(
            """
            UPDATE providers
            SET phone = COALESCE(?, phone),
                location_id = COALESCE(?, location_id),
                contact_person = COALESCE(?, contact_person),
                equipment = COALESCE(?, equipment),
                capacity = COALESCE(?, capacity),
                qualifications = COALESCE(?, qualifications),
                notes = COALESCE(?, notes),
                last_confirmed = COALESCE(?, last_confirmed),
                covers_whole_district = MAX(covers_whole_district, ?)
            WHERE id = ?
            """,
            (
                phone,
                location_id,
                contact_person,
                equipment,
                capacity,
                qualifications,
                notes,
                last_confirmed,
                covers_whole_district,
                pid,
            ),
        )
    else:
        cur = conn.execute(
            """
            INSERT INTO providers (
                name, contact_person, phone, location_id, equipment, capacity,
                qualifications, notes, source, verified, is_test, is_active,
                last_confirmed, covers_whole_district
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Excel workbook', ?, 0, 1, ?, ?)
            """,
            (
                name,
                contact_person,
                phone,
                location_id,
                equipment,
                capacity,
                qualifications,
                notes,
                verified,
                last_confirmed,
                covers_whole_district,
            ),
        )
        pid = cur.lastrowid

    conn.execute(
        "INSERT OR IGNORE INTO provider_areas (provider_id, location_id) VALUES (?, ?)",
        (pid, location_id),
    )
    return pid


def _upsert_provider_service(
    conn,
    provider_id: int,
    service_name: str,
    price: float | None = None,
    price_unit: str | None = None,
    price_notes: str | None = None,
) -> None:
    sid = _get_service_id(conn, service_name)
    conn.execute(
        """
        INSERT INTO provider_services (provider_id, service_id, price, price_unit, price_notes, available)
        VALUES (?, ?, ?, ?, ?, 1)
        ON CONFLICT(provider_id, service_id) DO UPDATE SET
            price = COALESCE(excluded.price, provider_services.price),
            price_unit = COALESCE(excluded.price_unit, provider_services.price_unit),
            price_notes = COALESCE(excluded.price_notes, provider_services.price_notes),
            available = 1
        """,
        (provider_id, sid, price, price_unit, price_notes),
    )


def _seed_from_excel_and_defaults(conn) -> None:
    """Seed schema, services, Gatsibo sectors, and all workbook data if missing."""
    conn.executescript(SCHEMA_SQL)
    _add_column_if_missing(conn, "providers", "covers_whole_district", "INTEGER DEFAULT 0")

    conn.executemany("INSERT OR IGNORE INTO services (name) VALUES (?)", [(s,) for s in SERVICES])
    for sector in GATSIBO_SECTORS:
        _get_or_create_location(conn, sector, "Gatsibo")

    kabarore_id = _get_or_create_location(conn, "Kabarore", "Gatsibo")

    # Seed core providers & referral contacts from the verified Gatsibo/Kabarore workbook
    haraka_id = _upsert_provider(
        conn,
        name="HARAKA Holdings Company Ltd",
        phone="0788400048",
        location_id=kabarore_id,
        qualifications="Ku rutonde rwemejwe na MINAGRI/RAB mu gihembwe cya 2026A na 2026B",
        notes="MINAGRI/RAB authorized certified seed supplier (2026A/2026B) in Kabarore, Gatsibo.",
        verified=1,
        last_confirmed="2026-11-24",
    )
    _upsert_provider_service(
        conn,
        haraka_id,
        "Seeds and Fertilizers",
        price_notes="Products: Maize, beans, and soybean seeds. Listed on MINAGRI/RAB approved list for 2026A/2026B seasons.",
    )

    emfagm_id = _upsert_provider(
        conn,
        name="EMFAGM Ltd",
        phone="0788307609",
        location_id=kabarore_id,
        qualifications="Ku rutonde rwemejwe na MINAGRI/RAB mu gihembwe cya 2026A na 2026B",
        notes="MINAGRI/RAB authorized certified/improved seed supplier (2026A/2026B) in Kabarore, Gatsibo.",
        verified=1,
        last_confirmed="2026-11-24",
    )
    _upsert_provider_service(
        conn,
        emfagm_id,
        "Seeds and Fertilizers",
        price_notes="Products: Improved and certified seeds. Listed on MINAGRI/RAB approved list for 2026A/2026B seasons.",
    )

    eastern_id = _upsert_provider(
        conn,
        name="Eastern Seed Solution Company Ltd",
        phone="0788486454 / 0788758246",
        location_id=kabarore_id,
        qualifications="Ku rutonde rwemejwe na MINAGRI/RAB mu gihembwe cya 2026A na 2026B",
        notes="MINAGRI/RAB authorized certified seed supplier (2026A/2026B) in Kabarore, Gatsibo.",
        verified=1,
        last_confirmed="2026-11-24",
    )
    _upsert_provider_service(
        conn,
        eastern_id,
        "Seeds and Fertilizers",
        price_notes="Products: Maize, soybean, Irish potato, cassava, rice, and bean seeds. Listed on MINAGRI/RAB approved list for 2026A/2026B seasons.",
    )

    tubura_id = _upsert_provider(
        conn,
        name="One Acre Fund / Tubura",
        phone="0781711101",
        location_id=kabarore_id,
        qualifications="USSD: *775# | Land certificate required for subsidy eligibility",
        notes="USSD: *775# | Payment after harvest. Discounted seed price (1,050 RWF/kg) for farmers with limited financial capacity.",
        verified=1,
        last_confirmed="2026-11-24",
    )
    _upsert_provider_service(
        conn,
        tubura_id,
        "Seeds and Fertilizers",
        price=1900,
        price_unit="RWF per kg",
        price_notes=(
            "Improved maize seeds: HW 301 and HW 300. Standard price: 1,900 RWF/kg. "
            "Discounted price: 1,050 RWF/kg (saves 850 RWF/kg) for farmers with limited financial capacity. "
            "Land certificate required for subsidy eligibility. Payment after harvest. USSD: *775#."
        ),
    )
    _upsert_provider_service(
        conn,
        tubura_id,
        "Transportation and Market Services",
        price_notes=(
            "Buys maize harvest. Buying price depends on maize quality and current market price. "
            "USSD: *775#. Confirm current buying price with Tubura."
        ),
    )

    mech_id = _upsert_provider(
        conn,
        name="MINAGRI / TFI&M Village Mechanization Service Centre",
        contact_person="HABINEZA Eliezer",
        phone="0788517405",
        location_id=kabarore_id,
        equipment="Imashini zihinga (tractors, ploughs, harrows, planters)",
        qualifications="Ikigo cyemewe na MINAGRI gitanga serivise y'imashini zihinga muri Kabarore",
        notes=(
            "Kabarore Village Mechanization Service Centre (HABINEZA Eliezer). "
            "Farmer supplies diesel. Confirm current availability, requested work, and final quote. "
            "National MINAGRI Task Force backup numbers: 0788536069 / 0788468101 / 0788886743."
        ),
        verified=1,
        last_confirmed="2026-11-24",
    )
    _upsert_provider_service(
        conn,
        mech_id,
        "Land Preparation",
        price=50000,
        price_unit="RWF per hectare",
        price_notes=(
            "Ordinary land: ploughing + harrowing 50,000 RWF/ha; ploughing only 40,000 RWF/ha; "
            "harrowing only 25,000 RWF/ha; planting 20,000 RWF/ha. "
            "Rough/virgin land: ploughing + harrowing 100,000 RWF/ha. Farmer supplies diesel."
        ),
    )

    # Link district-wide providers to all Gatsibo sectors if flagged
    conn.execute(
        """
        INSERT OR IGNORE INTO provider_areas (provider_id, location_id)
        SELECT p.id, l.id
        FROM providers p
        CROSS JOIN locations l
        WHERE p.covers_whole_district = 1 AND l.district = 'Gatsibo'
        """
    )

    # Referral contacts (irrigation support, Smart Nkunganire agronomist, mechanization escalation)
    referrals = [
        (
            "SAIP II / RAB - Gatsibo Irrigation Support",
            "0788512496",
            "Irrigation Services",
            "Gatsibo",
            None,
            (
                "Referral/support contact only — NOT a confirmed irrigation installer. "
                "Eligible small-scale irrigation equipment on 0.5-10 ha gets 50% project subsidy "
                "and 50% farmer contribution. Ask SAIP II/RAB to identify the approved supplier/installer in Kabarore."
            ),
            "RAB / SAIP II Official Notice",
            1,
        ),
        (
            "Sector Agronomist (Agronome w'Umurenge)",
            None,
            "Seeds and Fertilizers",
            "Gatsibo",
            "Kabarore",
            "Approves farmer requests in Smart Nkunganire (*774#). Visit Kabarore Sector office for registration/approval assistance.",
            "MINAGRI Smart Nkunganire Guidelines",
            1,
        ),
        (
            "MINAGRI / TFI&M Irrigation and Mechanization Task Force",
            "0788536069 / 0788468101 / 0788886743",
            "Land Preparation",
            "Gatsibo",
            None,
            "National MINAGRI escalation numbers for mechanization and irrigation support.",
            "MINAGRI Mechanization Guide",
            1,
        ),
    ]
    for name, phone, cat, dist, sec, role, src, ver in referrals:
        exists = conn.execute(
            "SELECT 1 FROM referral_contacts WHERE name = ? AND service_category = ?",
            (name, cat),
        ).fetchone()
        if not exists:
            conn.execute(
                """
                INSERT INTO referral_contacts (name, phone, service_category, district, sector, role_description, source, verified, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (name, phone, cat, dist, sec, role, src, ver),
            )

    # Seed subsidy prices (fertilizers 2027A + seeds 2026A-2026B)
    subsidy_rows = [
        ("DAP", "2027A", 1950, 890, 1060, 53000, "MINAGRI / RAB Official Subsidy Rates", 1, "2026-11-24"),
        ("UREA", "2027A", 1980, 890, 1090, 54500, "MINAGRI / RAB Official Subsidy Rates", 1, "2026-11-24"),
        ("NPK 17-17-17", "2027A", 1861, 807, 1054, 52700, "MINAGRI / RAB Official Subsidy Rates", 1, "2026-11-24"),
        ("Maize (RHMH1601, RHMH1611)", "2026A-2026B", 2585, 1800, 785, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Maize (WH605, WH508)", "2026A-2026B", 3400, 1800, 1600, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Maize (RHMH1520)", "2026A-2026B", 2585, 1800, 785, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Maize (APIS610, APIS630)", "2026A-2026B", 2750, 1800, 950, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Maize (MUH501)", "2026A-2026B", 3000, 1800, 1200, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Maize (ETG M601)", "2026A-2026B", 2900, 1800, 1100, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Soybean Certified (Peka 6, SB24, RWASOYO20)", "2026A-2026B", 1500, 855, 645, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
        ("Soybean QDS (Peka 6, SB24, RWASOYO20)", "2026A-2026B", 1350, 770, 580, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"),
    ]
    # Also parse live values from Updated Excel if present so workbook updates reflect automatically
    if UPDATED_EXCEL.exists():
        try:
            sheets = _read_xlsx_sheets(UPDATED_EXCEL)
            for row in sheets.get("2. Fertilizer Prices (2027A)", []):
                if len(row) >= 4 and row[0].isdigit():
                    fname = row[1]
                    total = float(row[2])
                    sub = float(row[3])
                    farmer_kg = round(total - sub, 2)
                    bag_50 = round(farmer_kg * 50, 2)
                    subsidy_rows = [r for r in subsidy_rows if not (r[0] == fname and r[1] == "2027A")]
                    subsidy_rows.append((fname, "2027A", total, sub, farmer_kg, bag_50, "MINAGRI / RAB Official Subsidy Rates", 1, "2026-11-24"))
            for row in sheets.get("3. Seed Prices (2026A-2026B)", []):
                if len(row) >= 5 and row[0].isdigit():
                    crop_label = row[1]
                    variety = row[2]
                    total = float(row[3])
                    sub = float(row[4])
                    farmer_kg = round(total - sub, 2)
                    key_name = f"{crop_label} ({variety})"
                    subsidy_rows = [r for r in subsidy_rows if not (r[0] == key_name and r[1] == "2026A-2026B")]
                    subsidy_rows.append((key_name, "2026A-2026B", total, sub, farmer_kg, None, "MINAGRI / APTC Seed Price Guidelines", 1, "2026-11-24"))
        except Exception:
            pass

    for item in subsidy_rows:
        conn.execute(
            """
            INSERT OR IGNORE INTO subsidy_prices (
                input_name, season, total_price_per_kg, subsidy_per_kg,
                farmer_price_per_kg, farmer_price_per_50kg, source, verified, last_confirmed
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            item,
        )

    seeds_sid = _get_service_id(conn, "Seeds and Fertilizers")
    program_rows = [
        (
            "Smart Nkunganire",
            "Registration in Smart Nkunganire",
            "Farmer registers personal details, land plots, and required agricultural inputs",
            "Smart Nkunganire System & Kabarore Sector Agronomist",
            "Dial *774# or get assistance from a local agricultural officer",
            "*774#",
            seeds_sid,
            "Kabarore Sector Agronomist approves farmer requests",
            "MINAGRI Smart Nkunganire Guidelines",
        ),
        (
            "Smart Nkunganire",
            "Purchasing Subsidized Fertilizer",
            "Farmer accesses fertilizers such as DAP, UREA, and NPK at subsidized prices",
            "Authorized Agro-dealers",
            "Purchase from an authorized agro-dealer operating in Kabarore Sector",
            "*774#",
            seeds_sid,
            None,
            "MINAGRI Smart Nkunganire Guidelines",
        ),
        (
            "Smart Nkunganire",
            "Purchasing Subsidized Certified Seeds",
            "Farmer accesses certified maize, soybean, or wheat seeds at subsidized rates",
            "RAB-authorized seed companies (e.g., HARAKA, Eastern Seed Solution, EMFAGM)",
            "Register in Smart Nkunganire (*774#) and receive authorization to purchase",
            "*774#",
            seeds_sid,
            None,
            "MINAGRI Smart Nkunganire Guidelines",
        ),
    ]
    for p in program_rows:
        conn.execute(
            """
            INSERT OR IGNORE INTO program_services (
                program, name, how_it_helps, provided_by, how_to_access,
                ussd_code, service_id, contact_note, source
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            p,
        )


def ensure_database_seeded() -> None:
    """Fast idempotent check ensuring duhuze.db has schema and full backend data."""
    global _seeded_once
    if _seeded_once:
        return
    with _seed_lock:
        if _seeded_once:
            return
        conn = get_conn()
        try:
            tables = {
                r["name"]
                for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
            }
            needs_seed = not {"providers", "subsidy_prices", "program_services", "referral_contacts"}.issubset(tables)
            if not needs_seed:
                p_cnt = conn.execute("SELECT COUNT(*) FROM providers").fetchone()[0]
                s_cnt = conn.execute("SELECT COUNT(*) FROM subsidy_prices").fetchone()[0]
                ps_cnt = conn.execute("SELECT COUNT(*) FROM program_services").fetchone()[0]
                needs_seed = p_cnt == 0 or s_cnt == 0 or ps_cnt == 0

            if needs_seed:
                conn.execute("BEGIN")
                _seed_from_excel_and_defaults(conn)
                conn.commit()
            _seeded_once = True
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
            raise
        finally:
            conn.close()


def _attach_reviews(conn, provider: dict) -> dict:
    review = conn.execute(
        """
        SELECT
            COUNT(*) AS review_count,
            AVG((quality_rating + reliability_rating + communication_rating) / 3.0) AS average_rating
        FROM provider_reviews
        WHERE provider_id = ? AND is_verified = 1
        """,
        (provider["id"],),
    ).fetchone()
    provider["verified_review_count"] = review["review_count"] if review else 0
    provider["verified_average_rating"] = review["average_rating"] if review else None
    return provider


def get_providers_for_service(
    conn,
    service: str | None = None,
    sector: str | None = None,
    crop: str | None = None,
) -> list[dict]:
    """
    Fetch providers with full details from backend DB.
    If sector is given, uses `match_providers`. Otherwise returns all active providers
    matching the service (and ranked by crop compatibility if crop is given).
    """
    ensure_database_seeded()
    if service and sector:
        res = match_providers(conn, service, sector, limit=None, crop=crop)
        if res["found"]:
            return res["providers"]

    where_clauses = ["p.is_active = 1", "ps.available = 1"]
    params: list = []
    if service:
        where_clauses.append("s.name = ?")
        params.append(service)
    if sector:
        where_clauses.append("(al.sector = ? OR p.covers_whole_district = 1)")
        params.append(sector)

    rows = conn.execute(
        f"""
        SELECT DISTINCT
            p.id,
            p.name,
            p.contact_person,
            p.phone,
            p.notes,
            p.equipment,
            p.capacity,
            p.working_hours,
            p.verified,
            p.last_confirmed,
            p.qualifications,
            p.covers_whole_district,
            hl.sector AS home_sector,
            hl.district AS home_district,
            s.name AS service_name,
            ps.price,
            ps.price_unit,
            ps.price_notes,
            ps.available
        FROM providers p
        JOIN provider_services ps ON ps.provider_id = p.id
        JOIN services s ON s.id = ps.service_id
        LEFT JOIN provider_areas pa ON pa.provider_id = p.id
        LEFT JOIN locations al ON al.id = pa.location_id
        LEFT JOIN locations hl ON hl.id = p.location_id
        WHERE {' AND '.join(where_clauses)}
        ORDER BY p.verified DESC, p.name ASC
        """,
        params,
    ).fetchall()

    providers = [_attach_reviews(conn, dict(r)) for r in rows]

    # Prioritize crop-matching providers if crop was mentioned
    if crop and providers:
        from app.matching import _crop_match

        def _sort_key(p: dict):
            info = f"{p.get('notes') or ''} {p.get('price_notes') or ''}"
            cm = _crop_match(crop, info)
            p["crop_match"] = cm
            return (0 if cm is True else 1 if cm is None else 2, -(p.get("verified") or 0), p["name"].lower())

        providers.sort(key=_sort_key)

    return providers


def get_referral_contacts(
    conn,
    service: str | None = None,
    sector: str | None = None,
    district: str = "Gatsibo",
) -> list[dict]:
    ensure_database_seeded()
    clauses = ["is_active = 1"]
    params: list = []
    if service:
        clauses.append("service_category = ?")
        params.append(service)
    if district:
        clauses.append("(district = ? OR district IS NULL)")
        params.append(district)
    if sector:
        clauses.append("(sector = ? OR sector IS NULL)")
        params.append(sector)
    rows = conn.execute(
        f"""
        SELECT * FROM referral_contacts
        WHERE {' AND '.join(clauses)}
        ORDER BY CASE WHEN sector IS NOT NULL THEN 0 ELSE 1 END, id ASC
        """,
        params,
    ).fetchall()
    return [dict(r) for r in rows]


def get_subsidy_prices(conn, query: str | None = None) -> list[dict]:
    ensure_database_seeded()
    rows = [dict(r) for r in conn.execute("SELECT * FROM subsidy_prices ORDER BY id").fetchall()]
    if not query:
        return rows
    q = query.lower()
    filtered = [r for r in rows if any(w in r["input_name"].lower() for w in q.split() if len(w) >= 3)]
    return filtered or rows


def get_program_services(conn) -> list[dict]:
    ensure_database_seeded()
    return [dict(r) for r in conn.execute("SELECT * FROM program_services ORDER BY id").fetchall()]


_provider_names_cache: list[str] | None = None


def get_all_provider_names(conn) -> list[str]:
    global _provider_names_cache
    if _provider_names_cache is not None:
        return _provider_names_cache
    ensure_database_seeded()
    names = [r["name"] for r in conn.execute("SELECT name FROM providers WHERE is_active = 1").fetchall()]
    names.extend(r["name"] for r in conn.execute("SELECT name FROM referral_contacts WHERE is_active = 1").fetchall())
    _provider_names_cache = names
    return names


def find_provider_in_message(
    message: str,
    candidates: list[dict],
    allow_number: bool = False,
) -> dict | None:
    """Match a provider mentioned by name, Kinyarwanda name, alias, or list number."""
    if not message or not candidates:
        return None
    low = message.lower()

    # 1. Match by explicit provider name or Kinyarwanda name or distinctive keyword
    aliases = {
        "haraka": "haraka",
        "emfagm": "emfagm",
        "emufagemu": "emfagm",
        "eastern": "eastern",
        "isitani": "eastern",
        "tubura": "tubura",
        "one acre": "tubura",
        "minagri": "minagri",
        "minisiteri": "minagri",
        "habineza": "minagri",
        "eliezer": "minagri",
        "mechanization": "minagri",
        "imashini": "minagri",
        "saip": "saip",
        "sayipe": "saip",
        "rab": "saip",
        "rabe": "saip",
    }
    for alias, target_sub in aliases.items():
        if alias in low:
            for p in candidates:
                full_text = f"{p.get('name', '')} {p.get('contact_person', '')}".lower()
                if target_sub in full_text:
                    return p

    for p in candidates:
        name_low = (p.get("name") or "").lower()
        rw_low = company_name_to_kinyarwanda(p.get("name") or "").lower()
        if name_low and name_low in low:
            return p
        if rw_low and rw_low in low:
            return p
        for token in re.findall(r"[a-z]{4,}", name_low):
            if token in ("company", "holdings", "solution", "service", "centre", "village", "support", "gatsibo", "fund", "acre"):
                continue
            if token in low:
                return p

    if not allow_number:
        return None

    # 2. Match by ordinal/number ("1", "rimwe", "ya mbere", "2", "kabiri", etc.)
    from app.ai.text_utils import clean, parse_number

    num = parse_number(message)
    if num is not None:
        idx = int(num) - 1
        if 0 <= idx < len(candidates):
            return candidates[idx]

    words = clean(message).split()
    if "mbere" in words and candidates:
        return candidates[0]
    if "kabiri" in words and len(candidates) >= 2:
        return candidates[1]
    if "gatatu" in words and len(candidates) >= 3:
        return candidates[2]

    return None


def describe_provider_details_rw(provider: dict, include_phone: bool = True) -> str:
    """
    Build a rich, natural Kinyarwanda summary of a provider using all stored backend info
    so the farmer has enough information BEFORE connecting.
    """
    raw_name = provider.get("name") or ""
    rw_name = company_name_to_kinyarwanda(raw_name)
    display_name = f"{rw_name} ({raw_name})" if rw_name.lower() != raw_name.lower() else raw_name

    lines: list[str] = [f"{display_name}:"]

    sector = provider.get("home_sector")
    district = provider.get("home_district") or "Gatsibo"
    if sector:
        lines.append(f"- Aho bakorera: Umurenge wa {sector}, Akarere ka {district}.")
    elif provider.get("covers_whole_district"):
        lines.append(f"- Aho bakorera: Akarere ka {district} kose.")

    if provider.get("contact_person"):
        lines.append(f"- Ushinzwe ubujyanama/guhuza: {provider['contact_person']}.")

    if provider.get("price") is not None:
        unit = provider.get("price_unit") or "RWF"
        lines.append(f"- Igiciro cy'ibanze: {int(provider['price']):,} {unit}.")

    price_notes = (provider.get("price_notes") or "").strip()
    if price_notes:
        lines.append(f"- Ibyo batanga n'amabwiriza: {_translate_notes_summary_rw(price_notes)}")

    if provider.get("equipment"):
        lines.append(f"- Ibikoresho: {provider['equipment']}.")
    if provider.get("capacity"):
        lines.append(f"- Ubushobozi: {provider['capacity']}.")
    if provider.get("working_hours"):
        lines.append(f"- Amasaha y'akazi: {provider['working_hours']}.")
    if provider.get("qualifications"):
        lines.append(f"- Icyemezo/Ubuziranenge: {provider['qualifications']}.")
    if provider.get("notes") and provider.get("notes") not in price_notes:
        lines.append(f"- Andi makuru: {_translate_notes_summary_rw(provider['notes'])}")

    if provider.get("verified"):
        lines.append("- Amakuru yabo yaragenzuwe kandi aremewe.")
    else:
        lines.append("- Amakuru yabo akwiye kwemezwa na bo mbere yo gutangira.")

    rev_count = provider.get("verified_review_count") or 0
    avg_rating = provider.get("verified_average_rating")
    if rev_count > 0 and avg_rating is not None:
        lines.append(f"- Amanota y'abahinzi babahaye: {avg_rating:.1f}/5 (ibitekerezo {rev_count}).")

    if include_phone:
        if provider.get("phone"):
            lines.append(f"- Telefoni: {provider['phone']}.")
        else:
            lines.append("- Nta nimero ya telefoni yabo iboneka muri sisitemu ubu.")

    return "\n".join(lines)


def _translate_notes_summary_rw(notes: str) -> str:
    """Turn common English backend note phrases into clear, readable Kinyarwanda."""
    text = notes.strip()
    replacements = [
        ("Products:", "Ibyo batanga:"),
        ("Maize, beans, and soybean seeds.", "imbuto z'ibigori, ibishyimbo na soya."),
        ("Maize, bean and soybean seeds.", "imbuto z'ibigori, ibishyimbo na soya."),
        ("Maize, soybean, Irish potato, cassava, rice, and bean seeds.", "imbuto z'ibigori, soya, ibirayi, imyumbati, umuceri n'ibishyimbo."),
        ("Maize, soybean, Irish potato, cassava, rice and bean seeds.", "imbuto z'ibigori, soya, ibirayi, imyumbati, umuceri n'ibishyimbo."),
        ("Improved and certified seeds.", "imbuto zindobanure kandi zemewe."),
        ("Listed on MINAGRI/RAB approved list for 2026A/2026B seasons.", "Bari ku rutonde rwemejwe na MINAGRI/RAB mu gihembwe cya 2026A na 2026B."),
        ("Confirm current authorization and availability.", "Mubaze niba imbuto zihari ubu."),
        ("Improved maize seeds: HW 301 and HW 300.", "Imbuto z'ibigori zindobanure za HW 301 na HW 300."),
        ("Standard price: 1,900 RWF/kg.", "Igiciro gisanzwe ni 1,900 RWF ku kilo."),
        ("Discounted price: 1,050 RWF/kg (saves 850 RWF/kg) for farmers with limited financial capacity.", "Igiciro cyoroherejwe ni 1,050 RWF ku kilo (kugabanyirizwa 850 RWF/kg) ku bahinzi bafite ubushobozi buke."),
        ("Reported discounted price: 1050 RWF/kg for farmers with limited financial capacity.", "Igiciro cyoroherejwe ni 1,050 RWF ku kilo ku bahinzi bafite ubushobozi buke."),
        ("Land certificate required for subsidy eligibility.", "Bisaba icyangombwa cy'ubutaka (land certificate) kugira ngo ubone Nkunganire."),
        ("Payment after harvest.", "Kwishyura bikorwa nyuma yo gusarura."),
        ("Buys maize harvest.", "Bagura umusaruro w'ibigori."),
        ("Buying price depends on maize quality and current market price.", "Igiciro cyo kugura giterwa n'ubwiza bw'ibigori n'igiciro cyo ku isoko."),
        ("Buying price depends on maize quality and market price.", "Igiciro cyo kugura giterwa n'ubwiza bw'ibigori n'igiciro cyo ku isoko."),
        ("Confirm current buying price with Tubura.", "Mubaze igiciro kigezweho mbere yo kugurisha."),
        ("Confirm current buying price with provider.", "Mubaze igiciro kigezweho mbere yo kugurisha."),
        ("Confirm eligibility and price.", "Mwemeze niba mwujuje ibisabwa n'igiciro."),
        ("Ordinary land: ploughing + harrowing 50,000 RWF/ha; ploughing only 40,000 RWF/ha; harrowing only 25,000 RWF/ha; planting 20,000 RWF/ha.", "Ubutaka busanzwe: guhinga no gusanza ni 50,000 RWF/hegitari; guhinga gusa ni 40,000 RWF/ha; gusanza gusa ni 25,000 RWF/ha; gutera ni 20,000 RWF/ha."),
        ("Rough/virgin land: ploughing + harrowing 100,000 RWF/ha.", "Ubutaka bukomeye cyangwa budahingwa cyane: guhinga no gusanza ni 100,000 RWF/hegitari."),
        ("Farmer supplies diesel.", "Umuhinzi ni we witangira mazutu (diesel)."),
        ("Confirm current availability, requested work, and final quote before matching.", "Mubaze mbere niba imashini zihari n'igiciro cya nyuma."),
        ("Confirm current availability before matching.", "Mubaze mbere niba imashini zihari."),
    ]
    for src, dst in replacements:
        text = text.replace(src, dst)
    return text
