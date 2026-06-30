#!/usr/bin/env python3
"""Abra audio generation. Reads abra_v15.json, generates one MP3 per card
keyed to card ID via Google Cloud TTS (es-US WaveNet-B). Idempotent: only
generates files that don't already exist."""

import json
import os
import re
import sys
import time

from google.cloud import texttospeech

JSON_PATH = "abra_v15.json"
OUT_DIR = "audio"
VOICE = "es-US-Wavenet-B"
LANGUAGE_CODE = "es-US"
SLASH_PAUSE_MS = 350
SPEAKING_RATE = 0.92
SLEEP_BETWEEN_CALLS = 0.05


def strip_blank(text: str) -> str:
    text = re.sub(r"_+", "", text)
    text = re.sub(r"\s{2,}", " ", text)
    text = re.sub(r"[\s,]+$", "", text).strip()
    return text


def split_slash_variants(text: str):
    parts = [p.strip() for p in re.split(r"\s*/\s*", text) if p.strip()]
    return parts if parts else [text.strip()]


def build_ssml(spanish: str) -> str:
    cleaned = strip_blank(spanish)
    halves = split_slash_variants(cleaned)
    escaped = [
        h.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        for h in halves
    ]
    if len(escaped) == 1:
        inner = escaped[0]
    else:
        joiner = f'<break time="{SLASH_PAUSE_MS}ms"/>'
        inner = joiner.join(escaped)
    return f"<speak>{inner}</speak>"


def iter_cards(data):
    seen = set()

    def handle_lessons(lessons):
        for lesson in lessons:
            for card in lesson.get("cards", []):
                cid = card.get("id")
                sp = card.get("spanish")
                if not cid or not sp:
                    continue
                if cid in seen:
                    continue
                seen.add(cid)
                yield cid, sp

    intro = data.get("intro", {})
    yield from handle_lessons(intro.get("lessons", []))

    for cat in data.get("library", {}).get("categories", []):
        for sec in cat.get("sections", []):
            yield from handle_lessons(sec.get("lessons", []))


def main():
    if not os.path.exists(JSON_PATH):
        sys.exit(f"Cannot find {JSON_PATH} in the current directory.")

    with open(JSON_PATH, encoding="utf-8") as f:
        data = json.load(f)

    os.makedirs(OUT_DIR, exist_ok=True)

    client = texttospeech.TextToSpeechClient()
    voice = texttospeech.VoiceSelectionParams(
        language_code=LANGUAGE_CODE, name=VOICE
    )
    audio_config = texttospeech.AudioConfig(
        audio_encoding=texttospeech.AudioEncoding.MP3,
        speaking_rate=SPEAKING_RATE,
    )

    generated, skipped, errors = 0, 0, 0

    for cid, spanish in iter_cards(data):
        out_path = os.path.join(OUT_DIR, f"{cid}.mp3")
        if os.path.exists(out_path):
            skipped += 1
            continue

        ssml = build_ssml(spanish)
        try:
            resp = client.synthesize_speech(
                input=texttospeech.SynthesisInput(ssml=ssml),
                voice=voice,
                audio_config=audio_config,
            )
            with open(out_path, "wb") as out:
                out.write(resp.audio_content)
            generated += 1
            print(f"  + {cid}  ({spanish})")
            time.sleep(SLEEP_BETWEEN_CALLS)
        except Exception as e:
            errors += 1
            print(f"  ! {cid}  FAILED: {e}", file=sys.stderr)

    print(
        f"\nDone. generated={generated} skipped(existing)={skipped} "
        f"errors={errors} voice={VOICE}"
    )


if __name__ == "__main__":
    main()
