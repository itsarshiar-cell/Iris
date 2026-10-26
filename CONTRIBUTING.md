# Contributing to iris

This is the working guide for building out the MVP: what exists, what's planned, who works on what, and the few agreements that let us work in parallel without stepping on each other.

For how the gaze pipeline works (MediaPipe → features → calibration → keyboard), read the [README](README.md) first.

## The MVP

A website with an eye-typing demo for having a conversation in person:

1. The user calibrates once, then types on the on-screen keyboard by looking at keys (dwell to select).
2. The mic listens to the person they're talking to. Voice activity detection (VAD) cuts out each thing that person says, Whisper transcribes it, and it appears as a "them" message.
3. An LLM reads the conversation and suggests full replies, so the user can answer with one dwell instead of typing every letter.
4. What the user sends is spoken aloud with text-to-speech.
5. Around the demo: landing page, how it works, about, privacy.

## Current status

| Area | Status |
| --- | --- |
| Face tracking, features, blink detection | Done (`web/src/gaze/`) |
| Calibration math (ridge regression) | Done (`calibration.ts`), no UI yet |
| Keyboard, dwell selection, word suggestions | Done, driven by the **mouse** for now |
| Routing | `react-router` installed, routes not set up yet |
| Everything else | Stub files with a `// Goal:` / `// Planned:` header describing what goes in them |

## Architecture

```
Browser                                              Server (Python, FastAPI)
───────                                              ────────────────────────
webcam → GazeProvider → pointRef ─┐
                                  ├→ useDwell → keyboard / suggestions / quick phrases
mouse (fallback) → pointRef ──────┘                   │
                                                      ↓ send
                                               speak.ts (TTS, pauses VAD)
mic → vad.ts ── one utterance (binary) ──── /ws ──→ transcribe.py (Whisper)
                                                      │
"them" bubble ← { type: 'transcript' } ←──────────────┤
                                                      ↓ history (session.py)
reply suggestions ← { type: 'suggestions' } ←──── suggest.py (LLM)
typing ──────────── { type: 'draft' / 'sent' } ──→
```

Camera video never leaves the browser. Only audio clips and text go to the server.

## File map

Files marked **stub** contain only a comment describing their purpose. Read the comment before starting on a file.

```
web/src/
  App.tsx                 Routes (to do: <Routes> with Layout, move Chat out to pages/Demo.tsx)
  settings.ts             stub: user preferences (dwell time, input mode, TTS)
  gaze/
    faceTracker.ts        Camera + MediaPipe loop
    features.ts           Landmarks → feature vector, blink detection
    calibration.ts        Feature vector → screen pixel
    filter.ts             stub: smoothing of the gaze point (One Euro filter)
    GazeProvider.tsx      stub: one shared tracker for the whole app, exposes pointRef
    storage.ts            stub: save/load the calibration
    validate.ts           stub: measure calibration accuracy
  input/
    confirm.ts            Dwell selection; works with any point source
    suggest.ts            Word completions from a local list
  audio/
    vad.ts                stub: mic + voice activity detection
    speak.ts              stub: text-to-speech
  net/
    protocol.ts           stub: WebSocket message types (the frontend/backend contract)
    socket.ts             stub: connection + reconnect
    useSocket.ts          stub: React hook around socket.ts
  pages/
    Home.tsx, HowItWorks.tsx, About.tsx, Privacy.tsx   informative pages
    Setup.tsx             stub: permissions → face check → calibration → validation
    Demo.tsx              the chat + keyboard demo
  ui/
    Keyboard.tsx, SuggestionBar.tsx, GazeDot.tsx       done
    GazeDebug.tsx         eye-tracking test bench
    CalibrationScreen.tsx stub: calibration dots
    FaceCheck.tsx         stub: "move closer / more light" before calibrating
    ReplySuggestions.tsx, QuickPhrases.tsx, SettingsPanel.tsx, MicToggle.tsx   stubs
  site/                   parts of the informative pages (mouse-driven, not gaze targets)
    Layout.tsx            page frame: Navbar + <Outlet /> + Footer
    Navbar.tsx            page links + "Try the demo"
    Hero.tsx, Section.tsx building blocks for page content
    Footer.tsx            stub: links + privacy note
    site.css              styles for the informative pages

server/
  main.py                 FastAPI app, the /ws endpoint
  transcribe.py           stub: Whisper
  suggest.py              stub: LLM reply suggestions
  session.py              stub: per-connection history and limits
  requirements.txt, Dockerfile
```

## Workstreams

Because `confirm.ts` doesn't care where the point comes from, **you don't need a webcam or a calibration to work on the UI**. Build and test with the mouse; gaze plugs into the same ref later.

| Stream | Files | Depends on | Test with |
| --- | --- | --- | --- |
| **A. Gaze** | GazeProvider, filter, CalibrationScreen, storage, validate, FaceCheck, Setup | nothing | a webcam |
| **B. Server** | main.py, transcribe, session, suggest, requirements, Dockerfile | `protocol.ts` | a Python script that sends a WAV file over the socket |
| **C. Audio frontend** | vad, speak, socket, useSocket, MicToggle | `protocol.ts` | a tiny fake server that replies with a fixed transcript |
| **D. Demo UI** | ReplySuggestions, QuickPhrases, SettingsPanel, settings, Demo.tsx | nothing | the mouse, hardcoded suggestions |
| **E. Site + deploy** | `site/`, Home, HowItWorks, About, Privacy, hosting config | nothing | a browser |

Before the streams start: routing in `App.tsx` and moving `Chat` into `pages/Demo.tsx` gets done first, and `protocol.ts` gets agreed on, so nobody has to change those under everyone else.

### Where streams meet

| Join | What changes |
| --- | --- |
| A + D | In `Demo.tsx`, `useMousePoint()` becomes `useGaze().pointRef` |
| B + C | The real server replaces the fake one; should just work if both follow `protocol.ts` |
| C + D | Transcripts become "them" bubbles; suggestions fill `ReplySuggestions` |
| B + E | Deploy frontend and server; check `wss://` and page refreshes on sub-routes |

## Shared agreements

These are the places where parallel work collides. Change them only after telling everyone.

### 1. The point source

Anything that drives selection is a `RefObject<Point | null>` (`Point` from `confirm.ts`), in **viewport pixels** (`clientX` / `clientY`), with `null` meaning "not pointing at anything". Mouse and gaze both follow this.

### 2. Gaze target ids

Any element with `data-gaze="<id>"` is selectable; use `gazeTarget(id, dwell)` to make one. Ids are one shared namespace:

| Prefix / id | Used by |
| --- | --- |
| single characters, `delete`, `return`, `space`, `shift`, `layer`, `pause` | Keyboard |
| `send` | Composer |
| `sug:<i>` | SuggestionBar (word completions) |
| `reply:<i>` | ReplySuggestions |
| `phrase:<i>` | QuickPhrases |
| `mic` | MicToggle |
| `settings:<name>` | SettingsPanel |

### 3. The WebSocket protocol

Defined in `web/src/net/protocol.ts`. Text frames are JSON with a `type` field; binary frames are always one utterance of Int16 PCM at 16 kHz.

```
client → server
  { type: 'draft', text }            what the user is typing (debounced)
  { type: 'sent', text }             user sent a message
  <binary>                           one utterance from the other person

server → client
  { type: 'transcript', id, text }
  { type: 'suggestions', replies: string[], words?: string[] }
  { type: 'status', state: 'transcribing' | 'idle' }
  { type: 'error', message }
```

The server keeps the conversation history per connection, so the client never resends it. If you change a message, update `protocol.ts` and `server/main.py` in the same PR.

### 4. Every control works by gaze

The user can't use a mouse. Every button in the demo (settings, mic, recalibrate) must be a gaze target. No sliders, no hover menus, no small click targets.

## Running locally

**Frontend**

```sh
cd web
npm install
npm run dev
```

Pages: `/demo` for the demo, `/debug` for the eye-tracking test bench (until routes exist, add `?debug` to the URL).

**Server**

```sh
cd server
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then fill in your own keys
uvicorn main:app --reload --port 8000
```

In dev, Vite will proxy `/ws` to `localhost:8000`, so the frontend uses the same URL locally and in production. In production, set `VITE_WS_URL` (see `web/.env.example`) if the server is on a different host.

Camera and mic only work on `localhost` or HTTPS.

## Code style

- Start each file with a header comment: `// filename.ts`, then `// Goal:` explaining what the file is for. Stubs also have `// Planned:` — replace it with real code and comments as you build.
- Match the code around you: 4-space indentation, single quotes, short comments explaining *why*.
- Keep files small and single-purpose; components get what they need through props or `useGaze()` rather than reaching into other modules.
- Run `npm run lint` and `npm run build` in `web/` before opening a PR.

## Workflow

- Branch off `main`, one branch per stub or feature (`gaze/filter`, `server/transcribe`, `site/home`).
- Small PRs. Mention which stream it belongs to.
- `Demo.tsx` is where streams connect: keep your feature in its own component and keep changes to `Demo.tsx` to the wiring.
- Never commit `.env` files or API keys. Add new variable *names* to the matching `.env.example`.
