# session.py

# Goal: State for one WebSocket connection.

# Planned:
# - history: list of (speaker, text), "them" from transcripts, "me" from 'sent' messages
# - Keep only the last N turns for the LLM prompt
# - Limits: max utterance length (bytes), utterances per minute, idle timeout
# - Nothing is written to disk
