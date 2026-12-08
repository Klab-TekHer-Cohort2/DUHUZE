import io
import re
import threading
from collections import OrderedDict
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from scipy.signal import resample_poly

PROJECT_ROOT = Path(__file__).resolve().parents[2]
TTS_CHECKPOINT = PROJECT_ROOT / "kinya_flex_tts_base_trained.pt"
TTS_SAMPLE_RATE = 24000
ASR_MODEL_ID = "cdli/whisper-small_finetuned_kinyarwanda_standard_speech_v1.0"
ASR_LOCAL_DIR = (
    Path.home()
    / ".cache"
    / "huggingface"
    / "hub"
    / "models--cdli--whisper-small_finetuned_kinyarwanda_standard_speech_v1.0"
    / "snapshots"
    / "main"
)
ASR_SAMPLE_RATE = 16000

_tts_lock = threading.Lock()
_tts_model = None
_text_to_sequence = None

_asr_lock = threading.Lock()
_asr_processor = None
_asr_model = None

_tts_cache_lock = threading.Lock()
_tts_cache: OrderedDict[tuple[str, int, float], bytes] = OrderedDict()
_TTS_CACHE_MAX = 512


def _get_tts():
    global _tts_model, _text_to_sequence
    if _tts_model is not None:
        return _tts_model, _text_to_sequence

    with _tts_lock:
        if _tts_model is not None:
            return _tts_model, _text_to_sequence

        if not TTS_CHECKPOINT.exists():
            raise FileNotFoundError(
                f"Kinya Flex TTS checkpoint not found at {TTS_CHECKPOINT}"
            )

        from deepkin.data.kinya_norm import text_to_sequence
        from deepkin.modules.tts_modules import FlexTTS
        from deepkin.modules.tts_arguments import TTSArguments

        checkpoint = torch.load(
            TTS_CHECKPOINT,
            map_location="cpu",
            mmap=True,
            weights_only=False,
        )

        model = FlexTTS(TTSArguments())
        model.load_state_dict(
            checkpoint["model_state_dict"]["flex_tts"],
            assign=True,
        )
        model.eval()
        model.remove_weight_norm()
        if hasattr(model, "enc_q"):
            del model.enc_q
        del checkpoint

        _tts_model = model
        _text_to_sequence = text_to_sequence
        return _tts_model, _text_to_sequence


def _get_asr():
    global _asr_processor, _asr_model
    if _asr_model is not None:
        return _asr_processor, _asr_model

    with _asr_lock:
        if _asr_model is not None:
            return _asr_processor, _asr_model

        from transformers import WhisperForConditionalGeneration, WhisperProcessor

        model_source = str(ASR_LOCAL_DIR) if (ASR_LOCAL_DIR / "model.safetensors").exists() else ASR_MODEL_ID
        local_only = model_source != ASR_MODEL_ID
        processor = WhisperProcessor.from_pretrained(model_source, local_files_only=local_only)
        model = WhisperForConditionalGeneration.from_pretrained(model_source, local_files_only=local_only)
        model.eval()

        _asr_processor = processor
        _asr_model = model
        return _asr_processor, _asr_model


def warmup_models():
    """Preload TTS and ASR models so first request is fast."""
    _get_tts()
    _get_asr()


def _split_sentences(text: str, max_chars: int = 240):
    """Split long Kinyarwanda text into clean sentence chunks for FlexTTS."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+|\n+", text.strip()) if p.strip()]
    chunks = []
    current = ""
    for part in parts:
        if len(current) + len(part) + 1 <= max_chars:
            current = f"{current} {part}".strip()
        else:
            if current:
                chunks.append(current)
            current = part
    if current:
        chunks.append(current)
    return chunks or [text.strip()]


def synthesize_kinyarwanda_wav(
    text: str,
    speaker_id: int = 0,
    length_scale: float = 1.1,
) -> bytes:
    """Synthesize Kinyarwanda speech into WAV bytes using DeepKIN FlexTTS."""
    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")

    normalized_text = re.sub(r"\s+", " ", text.strip())
    cache_key = (normalized_text, int(speaker_id), round(float(length_scale), 2))
    with _tts_cache_lock:
        cached = _tts_cache.get(cache_key)
        if cached is not None:
            _tts_cache.move_to_end(cache_key)
            return cached

    model, text_to_sequence = _get_tts()
    speaker = torch.LongTensor([int(speaker_id)])
    pause = np.zeros(int(TTS_SAMPLE_RATE * 0.12), dtype=np.float32)

    audio_segments = []
    for chunk in _split_sentences(normalized_text):
        tokens = text_to_sequence(chunk, norm=True)
        if not tokens:
            continue
        interspersed = [value for token in tokens for value in (0, token)]
        text_tensor = torch.LongTensor(interspersed).unsqueeze(0)
        text_length = torch.LongTensor([len(interspersed)])

        with _tts_lock, torch.inference_mode():
            wav = (
                model.infer(
                    text_tensor,
                    text_length,
                    speaker,
                    noise_scale=0.667,
                    length_scale=length_scale,
                )[0][0, 0]
                .cpu()
                .float()
                .numpy()
            )
        audio_segments.append(wav)
        audio_segments.append(pause)

    if not audio_segments:
        raise ValueError("No speakable Kinyarwanda tokens found in text.")

    full_audio = np.concatenate(audio_segments)
    buf = io.BytesIO()
    sf.write(buf, full_audio, TTS_SAMPLE_RATE, format="WAV", subtype="PCM_16")
    buf.seek(0)
    wav_bytes = buf.read()

    with _tts_cache_lock:
        _tts_cache[cache_key] = wav_bytes
        if len(_tts_cache) > _TTS_CACHE_MAX:
            _tts_cache.popitem(last=False)

    return wav_bytes


def transcribe_kinyarwanda_audio(audio_bytes: bytes) -> str:
    """Transcribe spoken Kinyarwanda audio bytes using Whisper-Small-Kinyarwanda."""
    if not audio_bytes:
        return ""

    audio, sr = sf.read(io.BytesIO(audio_bytes), dtype="float32")
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)

    if len(audio) < int(sr * 0.2):
        return ""

    # Trim leading/trailing silence so Whisper processes less audio on CPU
    abs_audio = np.abs(audio)
    peak = float(np.max(abs_audio)) if len(abs_audio) else 0.0
    if peak > 0.005:
        thresh = max(0.005, peak * 0.06)
        non_silent = np.where(abs_audio > thresh)[0]
        if len(non_silent) > 0:
            pad = int(sr * 0.15)
            start = max(0, int(non_silent[0]) - pad)
            end = min(len(audio), int(non_silent[-1]) + pad)
            audio = audio[start:end]

    if sr != ASR_SAMPLE_RATE:
        from math import gcd
        divisor = gcd(int(sr), ASR_SAMPLE_RATE)
        audio = resample_poly(audio, ASR_SAMPLE_RATE // divisor, int(sr) // divisor).astype(np.float32)

    processor, model = _get_asr()
    inputs = processor(
        audio,
        sampling_rate=ASR_SAMPLE_RATE,
        return_tensors="pt",
    )

    with _asr_lock, torch.inference_mode():
        predicted_ids = model.generate(
            inputs.input_features,
            language="sw",
            task="transcribe",
            max_new_tokens=48,
            num_beams=1,
            do_sample=False,
        )

    transcript = processor.batch_decode(predicted_ids, skip_special_tokens=True)[0].strip()
    return transcript
