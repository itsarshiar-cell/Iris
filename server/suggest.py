# suggest.py

# Goal: Ask an LLM for replies the user might want to say, based on the conversation so far.

# Planned:
# - suggest_replies(history) -> list[str]: 3 short replies in first person, varied (yes / no / question)
# - suggest_words(history, draft) -> list[str]: next few words for what the user is typing (optional)
# - Small, fast model; strict output format (JSON list) and a short timeout
# - API key from the environment, never sent to the browser
