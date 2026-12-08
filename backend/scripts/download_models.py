"""
Robust model downloader with chunked streaming and resume support.
Downloads via direct requests to bypass huggingface_hub stalling issues.
"""
import os
import sys
import time
import requests

CHUNK_SIZE = 1024 * 1024  # 1 MB chunks

def download_file(url, dest_path, label="file"):
    dest_path = os.path.abspath(dest_path)
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)

    # Resume support
    headers = {}
    existing = 0
    if os.path.exists(dest_path):
        existing = os.path.getsize(dest_path)
        if existing > 0:
            headers["Range"] = f"bytes={existing}-"
            print(f"[{label}] Resuming from {existing / 1024 / 1024:.1f} MB")

    resp = requests.get(url, headers=headers, stream=True, timeout=60)
    if resp.status_code == 416:
        print(f"[{label}] Already fully downloaded.")
        return dest_path
    resp.raise_for_status()

    total = int(resp.headers.get("Content-Length", 0)) + existing
    mode = "ab" if existing else "wb"
    downloaded = existing
    t0 = time.time()
    last_report = t0

    print(f"[{label}] Total size: {total / 1024 / 1024:.1f} MB")
    with open(dest_path, mode) as f:
        for chunk in resp.iter_content(chunk_size=CHUNK_SIZE):
            if chunk:
                f.write(chunk)
                downloaded += len(chunk)
                now = time.time()
                if now - last_report >= 10:
                    pct = downloaded / total * 100 if total else 0
                    speed = (downloaded - existing) / (now - t0) / 1024
                    print(f"[{label}] {downloaded/1024/1024:.1f}/{total/1024/1024:.1f} MB  ({pct:.1f}%)  {speed:.0f} KB/s")
                    last_report = now

    print(f"[{label}] DONE -> {dest_path}  ({downloaded/1024/1024:.1f} MB)")
    return dest_path


if __name__ == "__main__":
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    # --- TTS model ---
    tts_url = "https://huggingface.co/C4IR-RW/kinya-flex-tts/resolve/main/kinya_flex_tts_base_trained.pt"
    tts_dest = os.path.join(base, "kinya_flex_tts_base_trained.pt")

    # Check against actual server size before skipping
    try:
        head = requests.head(tts_url, timeout=20, allow_redirects=True)
        server_size = int(head.headers.get("Content-Length", 0))
    except Exception:
        server_size = 0
    local_size = os.path.getsize(tts_dest) if os.path.exists(tts_dest) else 0
    if server_size > 0 and local_size >= server_size:
        print(f"[TTS] Already complete: {local_size/1024/1024:.1f} MB, skipping.")
    else:
        print(f"[TTS] Starting/resuming download ({local_size/1024/1024:.1f}/{server_size/1024/1024:.1f} MB)...")
        download_file(tts_url, tts_dest, label="TTS")

    # --- ASR model files ---
    asr_model = "cdli/whisper-small_finetuned_kinyarwanda_standard_speech_v1.0"
    asr_base_url = f"https://huggingface.co/{asr_model}/resolve/main"
    asr_cache = os.path.join(os.path.expanduser("~"), ".cache", "huggingface", "hub",
                             "models--cdli--whisper-small_finetuned_kinyarwanda_standard_speech_v1.0", "snapshots", "main")

    asr_files = [
        "config.json",
        "tokenizer.json",
        "tokenizer_config.json",
        "vocab.json",
        "merges.txt",
        "preprocessor_config.json",
        "processor_config.json",
        "special_tokens_map.json",
        "added_tokens.json",
        "model.safetensors",
        "generation_config.json",
        "normalizer.json",
    ]

    print(f"\n[ASR] Downloading {asr_model} files...")
    for fname in asr_files:
        url = f"{asr_base_url}/{fname}"
        dest = os.path.join(asr_cache, fname)
        if os.path.exists(dest) and os.path.getsize(dest) > 0:
            print(f"[ASR] {fname} already exists ({os.path.getsize(dest)} bytes), skipping.")
            continue
        try:
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            resp = requests.head(url, timeout=15)
            if resp.status_code == 404:
                print(f"[ASR] {fname} not found on HF, skipping.")
                continue
            download_file(url, dest, label=f"ASR/{fname}")
        except Exception as e:
            print(f"[ASR] WARNING: {fname} failed: {e}")

    print("\nAll downloads complete.")
