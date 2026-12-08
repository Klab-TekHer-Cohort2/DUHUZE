import os
import threading
from urllib.parse import quote
from xml.sax.saxutils import escape

import requests

from app.ai.conversation import ConversationManager

DEFAULT_FORWARD_PHONE = os.getenv("DUHUZE_FORWARD_PHONE", "+250771493852")

_call_sessions_lock = threading.Lock()
_call_sessions: dict[str, ConversationManager] = {}


def normalize_rwanda_phone(phone: str) -> str:
    """Normalize local Rwandan numbers like 0771493852 to +250771493852."""
    digits = "".join(ch for ch in (phone or "") if ch.isdigit() or ch == "+")
    if digits.startswith("0") and len(digits) == 10:
        return "+250" + digits[1:]
    if digits.startswith("250") and len(digits) == 12:
        return "+" + digits
    return digits or DEFAULT_FORWARD_PHONE


def get_or_create_call_session(session_id: str) -> tuple[ConversationManager, bool]:
    """Return (ConversationManager, is_new) for an active phone call."""
    with _call_sessions_lock:
        cm = _call_sessions.get(session_id)
        if cm is None:
            cm = ConversationManager()
            _call_sessions[session_id] = cm
            return cm, True
        return cm, False


def end_call_session(session_id: str) -> None:
    with _call_sessions_lock:
        _call_sessions.pop(session_id, None)


def _tts_url(base_url: str, text: str) -> str:
    return f"{base_url.rstrip('/')}/tts?text={quote(text)}"


def download_recording_audio(recording_url: str) -> bytes:
    resp = requests.get(recording_url, timeout=20)
    resp.raise_for_status()
    return resp.content


def handle_africastalking_webhook(
    base_url: str,
    session_id: str,
    is_active: str = "1",
    recording_url: str | None = None,
    mode: str = "ai",
    forward_to: str = DEFAULT_FORWARD_PHONE,
) -> str:
    """Build Africa's Talking XML response for inbound voice calls."""
    target = escape(normalize_rwanda_phone(forward_to))

    if is_active == "0":
        end_call_session(session_id)
        return "<Response/>"

    if mode == "forward":
        return f'<Response><Dial phoneNumbers="{target}" /></Response>'

    cm, is_new = get_or_create_call_session(session_id)
    if is_new and not recording_url:
        reply = cm.start()
    elif recording_url:
        from app.ai.voice_service import transcribe_kinyarwanda_audio
        audio_bytes = download_recording_audio(recording_url)
        transcript = transcribe_kinyarwanda_audio(audio_bytes)
        reply = cm.process_message(transcript) if transcript else "Mwihangane, sinumvise neza. Mwongere muvuge."
    else:
        reply = "Mwihangane, sinumvise neza. Mwongere muvuge."

    spoken = getattr(cm, "last_spoken_reply", None) or reply
    play_url = escape(_tts_url(base_url, spoken))

    if cm.end_requested:
        end_call_session(session_id)
        return f'<Response><Play url="{play_url}" /><Dial phoneNumbers="{target}" /></Response>'

    return (
        "<Response>"
        f'<Record finishOnKey="#" maxLength="10" trimSilence="true" playBeep="true">'
        f'<Play url="{play_url}" />'
        "</Record>"
        "</Response>"
    )


def handle_twilio_webhook(
    base_url: str,
    call_sid: str,
    recording_url: str | None = None,
    mode: str = "ai",
    forward_to: str = DEFAULT_FORWARD_PHONE,
) -> str:
    """Build Twilio TwiML XML response for inbound voice calls."""
    target = escape(normalize_rwanda_phone(forward_to))

    if mode == "forward":
        return f"<Response><Dial>{target}</Dial></Response>"

    cm, is_new = get_or_create_call_session(call_sid)
    if is_new and not recording_url:
        reply = cm.start()
    elif recording_url:
        from app.ai.voice_service import transcribe_kinyarwanda_audio
        audio_bytes = download_recording_audio(recording_url)
        transcript = transcribe_kinyarwanda_audio(audio_bytes)
        reply = cm.process_message(transcript) if transcript else "Mwihangane, sinumvise neza. Mwongere muvuge."
    else:
        reply = "Mwihangane, sinumvise neza. Mwongere muvuge."

    spoken = getattr(cm, "last_spoken_reply", None) or reply
    play_url = escape(_tts_url(base_url, spoken))

    if cm.end_requested:
        end_call_session(call_sid)
        return f"<Response><Play>{play_url}</Play><Dial>{target}</Dial></Response>"

    callback = escape(f"{base_url.rstrip('/')}/voice/twilio")
    return (
        "<Response>"
        f"<Play>{play_url}</Play>"
        f'<Record action="{callback}" method="POST" maxLength="10" finishOnKey="#" playBeep="true" />'
        "</Response>"
    )
