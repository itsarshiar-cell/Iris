# Dockerfile

# Goal: Container image for deploying the server to a host that supports WebSockets (Fly.io, Railway, Render).

# Planned:
# - python slim base, install requirements.txt
# - Download the Whisper model during the build, so the first request isn't slow
# - Run: uvicorn main:app --host 0.0.0.0 --port $PORT
# - Needs about 1-2 GB RAM for base.en / small.en on CPU
