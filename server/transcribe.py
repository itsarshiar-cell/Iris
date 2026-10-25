# transcribe.py

# Goal: Turn one utterance of audio into text with Whisper.

# Planned:
# - Load faster-whisper once at startup (e.g. "base.en", device="cpu", compute_type="int8")
# - transcribe(pcm_bytes) -> str: Int16 PCM @ 16 kHz -> float32 numpy -> text
# - beam_size=1, language="en" for speed
# - Drop known hallucinations on near-silence ("Thank you.", "you", "Thanks for watching!")
# - Blocking: call it with asyncio.to_thread from main.py
