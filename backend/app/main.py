import threading
import uuid
import requests
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.db import get_conn
from app.matching import match_providers
from app.ai.conversation import ConversationManager, SERVICE_QUESTIONS
from app.ai.understanding import service_to_kinyarwanda, understand_request
from app.services.soil import get_soil
from app.services.telephony import (
    DEFAULT_FORWARD_PHONE,
    handle_africastalking_webhook,
    handle_twilio_webhook,
)
from app.services.weather import get_weather

app = FastAPI(title="Duhuze API", version="0.2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_root_dir = Path(__file__).resolve().parents[2]
_candidate_dists = [
    _root_dir / "DUHUZE_frontend" / "frontend" / "dist",
    _root_dir / "frontend" / "dist",
]
FRONTEND_DIST = next((p for p in _candidate_dists if p.is_dir()), _candidate_dists[0])
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="frontend-assets")

_sessions_lock = threading.Lock()
_sessions: dict[str, ConversationManager] = {}


def _make_spoken_reply(reply: str, cm: ConversationManager) -> str:
    """Build warm, clear Kinyarwanda TTS text for basic phone speakers."""
    if (
        cm.waiting_for_provider_choice
        and cm.matched_providers
        and reply.startswith("Twabonye ")
    ):
        sector = cm.answers.get("sector") or ""
        count = len(cm.matched_providers)
        where = f" muri {sector}" if sector else ""
        parts = [f"Twabonye abatanga serivise {count}{where}."]
        for idx, p in enumerate(cm.matched_providers[:5], start=1):
            name = p.get("name") or f"Utanga serivise wa {idx}"
            price = p.get("price")
            if price is not None:
                parts.append(f"{idx}. {name}, igiciro ni amafaranga {int(price)}.")
            else:
                parts.append(f"{idx}. {name}.")
        parts.append(
            "Hitamo utanga serivise ukoresheje nimero ye, urugero rimwe, "
            "cyangwa umbaze ikibazo kuri umwe muri bo."
        )
        return " ".join(parts)
    if len(reply) > 360:
        first_para = reply.split("\n\n")[0].strip()
        if len(first_para) <= 320:
            return first_para
    return reply


@app.on_event("startup")
def _prewarm_voice_models():
    def _bg():
        try:
            if _tts_ready() and _asr_ready():
                from app.ai.voice_service import synthesize_kinyarwanda_wav, warmup_models
                warmup_models()
                cm_tmp = ConversationManager()
                synthesize_kinyarwanda_wav(cm_tmp.start())
                synthesize_kinyarwanda_wav("Mwihangane, sinumvise neza. Mwongere muvuge.")
                synthesize_kinyarwanda_wav(
                    "Murakoze kuduha ayo makuru. Mbere yo gushaka abatanga serivise, "
                    "twifuza kumenya amafaranga mwateganyije. Budget yanyu ni angahe mu mafaranga y'u Rwanda?"
                )
                seen = set()
                for qlist in SERVICE_QUESTIONS.values():
                    for _, qtext in qlist:
                        if qtext not in seen:
                            seen.add(qtext)
                            synthesize_kinyarwanda_wav(qtext)
        except Exception:
            pass

    threading.Thread(target=_bg, daemon=True).start()

TTS_CHECKPOINT = Path(__file__).resolve().parents[1] / "kinya_flex_tts_base_trained.pt"
ASR_CACHE = Path.home() / ".cache" / "huggingface" / "hub" / "models--cdli--whisper-small_finetuned_kinyarwanda_standard_speech_v1.0"

TTS_EXPECTED_BYTES = 1_111_000_000   # ~1059.8 MB
ASR_EXPECTED_BYTES = 966_000_000     # ~922.2 MB safetensors (966,995,080 bytes)


def _tts_ready() -> bool:
    return TTS_CHECKPOINT.exists() and TTS_CHECKPOINT.stat().st_size >= TTS_EXPECTED_BYTES


def _asr_ready() -> bool:
    safetensors = list(ASR_CACHE.rglob("model.safetensors"))
    return bool(safetensors) and safetensors[0].stat().st_size >= ASR_EXPECTED_BYTES


class TTSRequest(BaseModel):
    text: str
    speaker_id: int = 0
    length_scale: float = 1.1


# ── Duhuze React Frontend (annetorah/DUHUZE) ──────────────────────────────────
@app.get("/", response_class=FileResponse)
def home():
    dist_index = FRONTEND_DIST / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    raise HTTPException(status_code=404, detail="Frontend build not found")


# ── Health Check ───────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}


# ── Model Download Status ──────────────────────────────────────────────────────
@app.get("/model-status")
def model_status():
    tts_size = TTS_CHECKPOINT.stat().st_size if TTS_CHECKPOINT.exists() else 0
    safetensors = list(ASR_CACHE.rglob("model.safetensors"))
    asr_size = safetensors[0].stat().st_size if safetensors else 0
    return {
        "tts_ready": _tts_ready(),
        "tts_downloaded_mb": round(tts_size / 1024 / 1024, 1),
        "tts_total_mb": round(TTS_EXPECTED_BYTES / 1024 / 1024, 1),
        "tts_pct": round(tts_size / TTS_EXPECTED_BYTES * 100, 1),
        "asr_ready": _asr_ready(),
        "asr_downloaded_mb": round(asr_size / 1024 / 1024, 1),
        "asr_total_mb": round(ASR_EXPECTED_BYTES / 1024 / 1024, 1),
        "asr_pct": round(asr_size / ASR_EXPECTED_BYTES * 100, 1),
    }


# ── Kinyarwanda Text-to-Speech (DeepKIN FlexTTS) ──────────────────────────────
@app.post("/tts")
def tts_post(payload: TTSRequest):
    if not _tts_ready():
        raise HTTPException(status_code=503, detail="TTS model still downloading")
    try:
        from app.ai.voice_service import synthesize_kinyarwanda_wav
        wav_bytes = synthesize_kinyarwanda_wav(
            payload.text,
            speaker_id=payload.speaker_id,
            length_scale=payload.length_scale,
        )
        return Response(content=wav_bytes, media_type="audio/wav")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS failed: {e}")


@app.get("/tts")
def tts_get(
    text: str,
    speaker_id: int = Query(0, ge=0, le=49),
    length_scale: float = Query(1.1, ge=0.5, le=2.0),
):
    if not _tts_ready():
        raise HTTPException(status_code=503, detail="TTS model still downloading")
    try:
        from app.ai.voice_service import synthesize_kinyarwanda_wav
        wav_bytes = synthesize_kinyarwanda_wav(text, speaker_id=speaker_id, length_scale=length_scale)
        return Response(content=wav_bytes, media_type="audio/wav")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS failed: {e}")


# ── Kinyarwanda Speech-to-Text (Whisper Kinyarwanda) ──────────────────────────
@app.post("/stt")
async def speech_to_text(file: UploadFile = File(...)):
    if not _asr_ready():
        raise HTTPException(status_code=503, detail="ASR model still downloading")
    try:
        from app.ai.voice_service import transcribe_kinyarwanda_audio
        audio_bytes = await file.read()
        transcript = transcribe_kinyarwanda_audio(audio_bytes)
        print(f"[STT] transcript={transcript!r}", flush=True)
        return {"text": transcript}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"STT failed: {e}")


class ChatStartRequest(BaseModel):
    session_id: str | None = None


class ChatMessageRequest(BaseModel):
    session_id: str
    message: str


@app.post("/chat/start")
def chat_start(payload: ChatStartRequest | None = None):
    session_id = (payload.session_id if payload and payload.session_id else None) or str(uuid.uuid4())
    cm = ConversationManager()
    reply = cm.start()
    with _sessions_lock:
        _sessions[session_id] = cm
    return {
        "session_id": session_id,
        "reply": reply,
        "spoken_reply": reply,
        "providers": [],
        "end_requested": cm.end_requested,
    }


@app.post("/chat/message")
def chat_message(payload: ChatMessageRequest):
    with _sessions_lock:
        cm = _sessions.get(payload.session_id)
        if cm is None:
            cm = ConversationManager()
            cm.start()
            _sessions[payload.session_id] = cm
    reply = cm.process_message(payload.message)
    providers = cm.matched_providers if cm.waiting_for_provider_choice else []
    call_done = bool(cm.end_requested or cm.waiting_for_service_completion)
    return {
        "session_id": payload.session_id,
        "reply": reply,
        "spoken_reply": _make_spoken_reply(reply, cm),
        "providers": providers,
        "end_requested": call_done,
    }


# ── AI Understanding ───────────────────────────────────────────────────────────
@app.get("/understand")
def understand(message: str):
    result = understand_request(message)
    if result.get("service"):
        result["service_rw"] = service_to_kinyarwanda(result["service"])
    else:
        result["service_rw"] = None
    return result


# ── Sectors ────────────────────────────────────────────────────────────────────
@app.get("/sectors")
def sectors():
    conn = get_conn()
    try:
        rows = conn.execute(
            "SELECT sector, district, latitude, longitude FROM locations ORDER BY sector"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


# ── Services ───────────────────────────────────────────────────────────────────
@app.get("/services")
def services():
    conn = get_conn()
    try:
        return [
            r["name"]
            for r in conn.execute("SELECT name FROM services ORDER BY id")
        ]
    finally:
        conn.close()


# ── Provider Matching ──────────────────────────────────────────────────────────
@app.get("/providers/match")
def providers_match(
    service: str,
    sector: str,
    crop: str | None = None,
    limit: int = Query(3, ge=1, le=10),
):
    conn = get_conn()
    try:
        return match_providers(conn, service, sector, limit, crop=crop)
    finally:
        conn.close()


# ── Weather ────────────────────────────────────────────────────────────────────
@app.get("/sector/{name}/weather")
def sector_weather(name: str):
    conn = get_conn()
    try:
        return get_weather(conn, name)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except requests.exceptions.RequestException:
        raise HTTPException(status_code=502, detail="Weather service unavailable")
    finally:
        conn.close()


# ── Soil ───────────────────────────────────────────────────────────────────────
@app.get("/sector/{name}/soil")
def sector_soil(name: str):
    conn = get_conn()
    try:
        return get_soil(conn, name)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except requests.exceptions.RequestException:
        raise HTTPException(status_code=502, detail="Soil service unavailable")
    finally:
        conn.close()


# ── Telephony Webhooks (Africa's Talking & Twilio) ────────────────────────────
@app.post("/voice/africastalking")
async def voice_africastalking(
    request: Request,
    mode: str = Query("forward", pattern="^(forward|ai)$"),
    forward_to: str = Query(DEFAULT_FORWARD_PHONE),
):
    form = await request.form()
    session_id = str(form.get("sessionId") or form.get("callerNumber") or "at-call")
    is_active = str(form.get("isActive") or "1")
    recording_url = form.get("recordingUrl")
    base_url = str(request.base_url).rstrip("/")
    xml = handle_africastalking_webhook(
        base_url=base_url,
        session_id=session_id,
        is_active=is_active,
        recording_url=str(recording_url) if recording_url else None,
        mode=mode,
        forward_to=forward_to,
    )
    return Response(content=xml, media_type="application/xml")


@app.post("/voice/twilio")
async def voice_twilio(
    request: Request,
    mode: str = Query("forward", pattern="^(forward|ai)$"),
    forward_to: str = Query(DEFAULT_FORWARD_PHONE),
):
    form = await request.form()
    call_sid = str(form.get("CallSid") or form.get("From") or "twilio-call")
    recording_url = form.get("RecordingUrl")
    base_url = str(request.base_url).rstrip("/")
    xml = handle_twilio_webhook(
        base_url=base_url,
        call_sid=call_sid,
        recording_url=str(recording_url) if recording_url else None,
        mode=mode,
        forward_to=forward_to,
    )
    return Response(content=xml, media_type="application/xml")


# ── React Router SPA Fallback ─────────────────────────────────────────────────
@app.get("/{full_path:path}", response_class=FileResponse)
def spa_fallback(full_path: str):
    candidate = FRONTEND_DIST / full_path
    if full_path and candidate.is_file():
        return FileResponse(candidate)
    dist_index = FRONTEND_DIST / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    raise HTTPException(status_code=404, detail="Not found")
