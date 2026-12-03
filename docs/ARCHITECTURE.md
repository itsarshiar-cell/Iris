# iris architecture

A map of the whole application: what it is, the parts it is made of (L0, L1), and the core functions inside each part. For the maths of the gaze pipeline in detail, see [gaze-pipeline.md](gaze-pipeline.md).

---

## Summary

**iris lets someone who cannot speak hold a face-to-face conversation by typing with their eyes, using only an ordinary webcam.**

- **Eye typing.** The webcam feed goes through MediaPipe in the browser. iris measures where each iris sits inside the eye and how the head is posed, then a per-user calibration (ridge regression) turns those measurements into a screen pixel. The user selects a key by looking at it for a set time (*dwell*) or by looking at it and pressing a switch (Space stands in for one).
- **Hearing the other person.** The microphone listens all the time. A voice-activity detector (Silero VAD, in the browser) cuts out each thing the other person says and sends the clip to Whisper (on Groq). The text appears as a "them" message.
- **Typing less.** Above the keyboard, a suggestion bar offers the next word or short phrase. Gemini makes the predictions from the whole conversation, the draft and a chosen tone (casual, polite or funny). A local phrase model fills in instantly, and keeps working when the backend is unavailable.
- **Speaking for them.** Sent messages are read aloud with the browser's built-in voices. The mic pauses while the computer speaks, so it doesn't transcribe its own voice as the other person.
- **Privacy by design.** Camera frames never leave the browser. Only the other person's speech clips and the conversation text go to the backend, and the API keys stay on the server.

**Stack:** React 19 + TypeScript + Vite frontend, deployed on Vercel. Two Vercel serverless functions (`web/api/`) are the whole backend. The `server/` folder (Python) is an earlier plan and is still only stubs.

---

## L0: System context

iris as a single box, with the people and outside services it talks to.

```mermaid
flowchart LR
    user(["👁️ User<br/>cannot speak, types with eyes"])
    partner(["🗣️ Conversation partner<br/>speaks normally"])

    subgraph browser["Browser"]
        iris["<b>iris web app</b><br/>React + TypeScript"]
        ls[("localStorage<br/>settings + calibration")]
    end

    subgraph vercel["Vercel"]
        api["Serverless functions<br/>/api/suggest, /api/transcribe"]
    end

    cdn["CDNs<br/>MediaPipe + VAD models"]
    gemini["Google Gemini<br/>next-word prediction"]
    groq["Groq Whisper<br/>speech to text"]

    user -- "gaze via webcam,<br/>Space switch, or mouse" --> iris
    iris -- "screen + synthesized voice" --> user
    iris -- "synthesized voice" --> partner
    partner -- "speech via microphone" --> iris

    iris <--> ls
    cdn -- "model + WASM files at startup" --> iris
    iris -- "WAV clip / conversation JSON" --> api
    api -- "transcript / candidates" --> iris
    api --> gemini
    api --> groq
```

| Actor or system | Role |
|---|---|
| User | Looks at the screen. The webcam (MediaPipe) turns their gaze into a pointer. |
| Conversation partner | Talks. The mic picks them up, and they hear the user's messages read aloud. |
| iris web app | All tracking, calibration, selection, UI and text-to-speech. Runs entirely in the browser. |
| localStorage | Saves settings (`iris.settings`) and the calibration model (`iris.calibration`). |
| Vercel functions | Keep the API keys secret, rate-limit each visitor, and check requests before forwarding them. |
| Gemini / Groq | Third-party AI: word prediction and speech recognition. |

---

## L1: Core components

The app broken into its main subsystems and how data moves between them.

```mermaid
flowchart TB
    subgraph gaze["1 · Gaze tracking  (src/gaze)"]
        ft["faceTracker<br/>camera + MediaPipe"]
        feat["features<br/>eye + head measurements"]
        cal["calibration<br/>ridge regression"]
        filt["filter<br/>One Euro smoothing"]
        gp["GazeProvider<br/>per-frame loop, blink hold"]
        store["storage<br/>save / load model"]
        val["validate<br/>accuracy score"]
    end

    subgraph input["2 · Selection  (src/input)"]
        mouse["useMousePoint"]
        dwell["useDwell<br/>targetAt + dweller"]
        trig["trigger<br/>Space switch"]
        stats["stats<br/>wpm, keystrokes saved"]
    end

    subgraph sug["3 · Suggestions  (src/input)"]
        us["useSuggestions<br/>merge + cache"]
        local["suggest<br/>local phrase model"]
    end

    subgraph audio["4 · Audio  (src/audio)"]
        vad["vad<br/>Silero speech detection"]
        mic["useMic<br/>queue, mute, hold"]
        tts["speak<br/>speechSynthesis"]
    end

    subgraph net["5 · Network  (src/net + web/api)"]
        apic["api.ts<br/>typed fetch + WAV encode"]
        proto["protocol.ts<br/>shared types"]
        fsug["/api/suggest → Gemini"]
        ftr["/api/transcribe → Groq"]
    end

    subgraph ui["6 · Conversation UI  (src/pages/Demo + src/ui)"]
        demo["Demo<br/>wiring + select()"]
        kb["Keyboard · SuggestionBar ·<br/>QuickPhrases · SettingsPanel ·<br/>MicToggle · GazeDot"]
        calui["CalibrationScreen"]
    end

    settings["7 · settings.ts<br/>shared preferences store"]
    site["8 · Marketing site<br/>Home, Hero, About, How it works, Privacy"]

    ft --> feat --> cal --> filt --> gp
    store --> gp
    calui -- "samples → fit()" --> cal
    calui --> store
    calui --> val

    gp -- "pointRef (gaze)" --> dwell
    mouse -- "pointRef (mouse)" --> dwell
    trig --> dwell
    dwell -- "onSelect(id)" --> demo
    demo --> stats
    demo --> kb

    demo -- "draft + history + tone" --> us
    us --> local
    us --> apic
    apic --> fsug
    vad --> mic --> apic
    apic --> ftr
    mic -- "transcript → 'them' bubble" --> demo
    demo --> tts
    tts -- "hold(true/false)" --> mic

    settings -.-> gp
    settings -.-> dwell
    settings -.-> demo
```

### 1. Gaze tracking: `web/src/gaze/`
Turns webcam frames into a smoothed screen point. Runs only in gaze mode, and shares one camera between `/calibrate` and `/demo` through `GazeProvider`.

### 2. Selection: `web/src/input/confirm.ts`, `trigger.ts`, `stats.ts`
Turns any moving point (gaze or mouse) into selections. Any DOM element with `data-gaze="<id>"` is a target. There are two confirm modes: **dwell** (look until the ring fills) and **switch** (look, then press Space, which stands in for an EMG or accessibility switch).

### 3. Suggestions: `web/src/input/useSuggestions.ts`, `suggest.ts`
Fills the three slots above the keyboard. The first slot is the literal partial word, then Gemini's candidates, then the local model's.

### 4. Audio: `web/src/audio/`
The partner's side (VAD, then transcription, then a "them" message) and the user's voice (browser TTS). The two are coupled so the mic never transcribes the TTS.

### 5. Network: `web/src/net/` and `web/api/`
A thin typed client, plus two serverless functions that hold the API keys, rate-limit, validate and clean up responses. `protocol.ts` is imported by both sides, so request and response types can't drift apart.

### 6. Conversation UI: `web/src/pages/Demo.tsx`, `web/src/ui/`
The `/demo` screen: top bar, chat bubbles, quick phrases, composer, suggestion bar, keyboard, settings panel and gaze dot. Every interactive element is a gaze target. `Demo.select()` is the one place where a selection id becomes an action.

### 7. Settings: `web/src/settings.ts`
A single external store, saved to localStorage. React components subscribe with `useSettings()`. Per-frame code reads it without re-rendering through `getSettings()`.

### 8. Marketing site: `web/src/site/`, `web/src/pages/`
The landing page at `/`, made of Hero, About, HowItWorks, Numbers and Privacy sections. The hero's "typed by a gaze dot" animation is in `gazeTyping.ts`.

### Routes (`web/src/App.tsx`)

| Route | Screen | Camera |
|---|---|---|
| `/` | Landing page (inside `Layout`: navbar + footer) | no |
| `/calibrate` | `CalibrationScreen` | shared `GazeProvider` |
| `/demo` | `Demo`: the conversation app. Redirects to `/calibrate` in gaze mode with no model. | shared `GazeProvider` |
| `/debug` | `GazeDebug`: live landmarks, feature values, raw vs. smoothed jitter, smoothing slider | its own tracker |
| `/setup` | Placeholder for a guided setup flow | n/a |
| `*` | Redirects to `/` | n/a |

---

## Core functions (technical)

### Gaze tracking

| Function | File | What it does |
|---|---|---|
| `startFaceTracker(video, onFrame, signal)` | [faceTracker.ts](../web/src/gaze/faceTracker.ts) | Loads the MediaPipe WASM runtime and the FaceLandmarker model from a CDN, opens the camera (1280×720 @ 30 fps), and calls `onFrame({lm, bs, pose})` once per **new** video frame (or `null` when there's no face). Returns `stop()`. |
| `eyeState(lm, bs, pose)` | [features.ts](../web/src/gaze/features.ts) | For each eye: `ex`/`ey` = iris offset from the eye's center ÷ eye width (so distance to the screen cancels out), plus lid opening. Averages both eyes. Adds blendshape look-up/down (`ly`) and blink, and head yaw/pitch/position from the 4×4 face matrix. |
| `isBlinking(s)` | features.ts | `blink > 0.4`. Blink frames are skipped in calibration and held in tracking. |
| `gazeFeatures(s)` | features.ts | Builds the feature vector from `FEATURES`: `[1, ex, ey, ly, ex·ey, ex², ey², yaw, pitch, hx, hy]`. Comment entries in or out to experiment. |
| `fit(samples, use, λ)` | [calibration.ts](../web/src/gaze/calibration.ts) | Ridge regression: solves `(FᵀF + λI)w = Fᵀt` separately for x and y. The bias isn't penalized. Features marked `use[i] = false` are forced to weight 0. |
| `spread(samples, i)` | calibration.ts | Standard deviation of feature *i*. Head-pose features below `MIN_SPREAD` are left out, so a head that barely moved during calibration can't produce wild weights later. |
| `predict(model, f)` | calibration.ts | Dot product of the features and the weights, giving `{x, y}` in viewport pixels. |
| `solve(A, b)` | calibration.ts | Gaussian elimination with partial pivoting. |
| `createPointFilter(minCutoff, beta)` | [filter.ts](../web/src/gaze/filter.ts) | A One Euro filter on x and y: heavy smoothing while the gaze is still, little lag when it jumps. `beta` is read live from settings (tuned on `/debug`). |
| `score(hits)` | [validate.ts](../web/src/gaze/validate.ts) | Mean, worst, mean-x and mean-y pixel error on 5 validation dots that weren't used in fitting. |
| `saveModel` / `loadModel` | [storage.ts](../web/src/gaze/storage.ts) | Saves the model with its feature names and window size. A saved model is ignored if either has changed. |
| `GazeProvider` | [GazeProvider.tsx](../web/src/gaze/GazeProvider.tsx) | Owns the hidden `<video>` and the frame loop: features → blink handling → `predict` → filter → `gazeRef`. During a blink it **rewinds** to the point from about 150 ms earlier, because the eyes drift down as the lid closes, and **holds** it for 100 ms after. Exposes `pointRef` (gaze or mouse, depending on the mode) through `useGaze()`. |

**Per-frame gaze loop:**

```mermaid
sequenceDiagram
    participant Cam as Webcam
    participant FT as faceTracker
    participant GP as GazeProvider
    participant F as features
    participant C as calibration
    participant Fi as One Euro filter
    participant D as useDwell (rAF)

    Cam->>FT: new video frame
    FT->>FT: detectForVideo → 478 landmarks, blendshapes, pose
    FT->>GP: onFrame(frame | null)
    GP->>F: eyeState(lm, bs, pose)
    alt blinking
        GP->>GP: gazeRef = point from ~150 ms ago, hold 100 ms
    else eyes open
        GP->>F: gazeFeatures(eye)
        GP->>C: predict(model, features)
        GP->>Fi: smooth(point, now)
        GP->>GP: gazeRef = smoothed point
    end
    D->>GP: read pointRef every animation frame
```

**Calibration flow** ([CalibrationScreen.tsx](../web/src/ui/CalibrationScreen.tsx)):

```mermaid
flowchart LR
    A["3 s countdown"] --> B["Dot i appears<br/>(glides from the last one)"]
    B --> C["650 ms settle<br/>(nothing recorded)"]
    C --> D["900 ms collect<br/>one sample per camera frame,<br/>blinks skipped"]
    D --> E{"≥ 10 samples?"}
    E -- no --> B
    E -- "yes, more of the 31 dots" --> B
    E -- "31 calibration dots done" --> F["Drop head features with low spread<br/>fit() → model"]
    F --> G["5 validation dots<br/>predict vs. true position"]
    G --> H["score() → console<br/>setModel + saveModel"]
    H --> I["/demo"]
```

The 31 dots are placed where the UI is: 6 sparse dots across the messages and composer area, and a dense 5×5 grid over the suggestion bar and key rows (the bottom half of the screen).

### Selection

| Function | File | What it does |
|---|---|---|
| `targetAt(p, current, accept)` | [confirm.ts](../web/src/input/confirm.ts) | Finds the nearest `[data-gaze]` element by distance to its rectangle. The current target gets a 16 px bonus (*stickiness*, which stops flicker on borders). Nothing within 40 px means no target. `accept` limits which ids can be chosen (for example, only the settings panel while it's open). |
| `createDweller(ms)` | confirm.ts | The timer. Progress resets when the target changes, and the target fires at 100%. Holding longer fires again, which is how you type double letters. |
| `useDwell(pointRef, onSelect, accept, ms, mode)` | confirm.ts | An rAF loop that combines the two functions above. In `switch` mode, the dwell timer is ignored and the target under the gaze fires when the trigger is pressed. Returns `{id, progress, pressed}` for the UI. |
| `gazeTarget(id, dwell)` | confirm.ts | Props that make an element a target: `data-gaze`, `data-state` (target or pressed) and the CSS variable `--p` (dwell progress) for the ring and fill. |
| `useMousePoint()` | confirm.ts | Mouse position as a point ref, used for mouse mode and testing. |
| `onTrigger` / `fireTrigger` | [trigger.ts](../web/src/input/trigger.ts) | Space-bar switch with a 250 ms refractory period (real sensors double-fire). Space is only captured while something is subscribed. |
| `countSelection` / `finishMessage` | [stats.ts](../web/src/input/stats.ts) | Per message: words per minute (5 chars = 1 word) and keystrokes saved (`1 − selections / chars`), averaged separately with and without suggestions (`/demo?nosug`). |

### Suggestions

| Function | File | What it does |
|---|---|---|
| `useSuggestions(text, history, tone, enabled)` | [useSuggestions.ts](../web/src/input/useSuggestions.ts) | Asks Gemini **only when the context changes**: a finished word, a new message or a new tone. Letters of the word being typed just filter the cached candidates, so typing doesn't send a request per keystroke. A newer context aborts the older request. Merges: literal word, then Gemini, then local. Removes duplicates and applies sentence casing (including "I"). |
| `suggest(text, history)` | [suggest.ts](../web/src/input/suggest.ts) | Offline fallback: an n-gram index built from about 70 chat phrases plus the current conversation (weighted ×2), keyed by the previous one or two words. Also completes words from a frequency list. Holds back phrases that start with the same word as one already picked, to keep the three slots varied. |
| `POST /api/suggest` | [api/suggest.ts](../web/api/suggest.ts) | Validates and trims the request (last 40 turns, 500 characters each), builds the prompt (conversation, draft, tone, "1–3 words, JSON array"), calls Gemini Flash-Lite with a JSON schema and low thinking effort, then `clean()`s the output: strings only, ≤ 3 words, no duplicates, must match the partial word. Limit: 30 requests per minute per IP. |

### Audio

| Function | File | What it does |
|---|---|---|
| `startVad(callbacks)` | [vad.ts](../web/src/audio/vad.ts) | Silero VAD v5 in the browser (ONNX). It only reports speech that lasts at least 400 ms, so coughs and clicks are dropped and Whisper doesn't invent words from them. Returns 16 kHz float samples for each utterance. |
| `useMic(onTranscript)` | [useMic.ts](../web/src/audio/useMic.ts) | Queues clips so transcripts arrive in the order they were said. Combines VAD phase, in-flight count, mute and speaking into one `MicState` for `MicToggle`. `hold(true/false)` pauses the VAD while the computer speaks and resumes it 400 ms after (for room echo). |
| `speak(text, opts)` | [speak.ts](../web/src/audio/speak.ts) | Browser `speechSynthesis` with the chosen voice and rate. Its `onStart`/`onEnd` call `mic.hold`. Reports `not-allowed` so the demo can ask for one click (browsers block audio until the user interacts with the page). |
| `useVoices()` | speak.ts | Lists the available voices, English first. Updates when the browser loads more. |
| `POST /api/transcribe` | [api/transcribe.ts](../web/api/transcribe.ts) | Takes a WAV of up to 15 s and sends it to Groq `whisper-large-v3-turbo` (English, temperature 0). Drops typical silence hallucinations ("thank you", "you", "bye"). Limit: 20 requests per minute per IP. |

### Network client

| Function | File | What it does |
|---|---|---|
| `post(path, body, type, signal)` | [api.ts](../web/src/net/api.ts) | `fetch` with a 15 s timeout combined with the caller's abort signal. A 404 becomes "Backend not running (use `vercel dev`)", so the demo still works offline with plain `npm run dev`. |
| `transcribe(audio)` / `suggest(req)` | api.ts | Typed wrappers for the two endpoints. |
| `encodeWav(samples)` | api.ts | Float32 → 16-bit PCM mono WAV (a 44-byte header). Half the size of float samples, and the format Whisper expects. |

### Conversation UI

| Function | File | What it does |
|---|---|---|
| `Demo` | [Demo.tsx](../web/src/pages/Demo.tsx) | Wires everything together: messages, draft, shift/symbols/pause, mic, suggestions, TTS, dwell. Redirects to `/calibrate` in gaze mode without a model. |
| `select(id)` | Demo.tsx | The one dispatcher for every selection: characters, `space`, `delete`, `shift`, `layer`, `send`/`return`, `sug:N` (replaces the partial word), `phrase:N` (sends and speaks immediately), `again` (repeats your last message), `tone`, `mic`, `pause`, `settings` / `settings:*`. |
| `accept(id)` | Demo.tsx | Modal gating: only `settings:*` ids while the settings panel is open, and only `pause` while paused. |
| `write(next)` | Demo.tsx | Sets the draft and turns shift on automatically at the start of a sentence. |
| `Keyboard`, `SuggestionBar`, `QuickPhrases`, `SettingsPanel`, `MicToggle`, `GazeDot` | [ui/](../web/src/ui/) | Presentational only. Each renders gaze targets with `gazeTarget()`. `GazeDot` draws the pointer with its dwell ring. |

### Settings

| Function | File | What it does |
|---|---|---|
| `useSettings()` / `getSettings()` / `updateSettings(change)` | [settings.ts](../web/src/settings.ts) | One shared store, saved as `iris.settings`: `inputMode` (gaze or mouse), `confirmMode` (dwell or switch), `dwellMs` (400–2000), `readAloud`, `voice`, `rate`, `tone`, `filterBeta`, `phrases`. |

---

## Key tuning constants

| Constant | Value | Where | Effect |
|---|---|---|---|
| `DWELL_MS` | 800 ms | confirm.ts | Default time to select (can be changed in settings) |
| `STICK` / `MAX_GAP` | 16 px / 40 px | confirm.ts | Target stickiness / how far from every target still counts as nothing |
| `BLINK_THRESHOLD` | 0.4 | features.ts | Blendshape score that counts as a blink |
| `BLINK_REWIND_MS` / `BLINK_HOLD_MS` | 150 / 100 ms | GazeProvider.tsx | Blink compensation |
| `MIN_CUTOFF` / `BETA` | 0.27 Hz / 0.0005 | filter.ts | Smoothing at rest / responsiveness to fast movement |
| `SETTLE_MS` / `COLLECT_MS` | 650 / 900 ms | CalibrationScreen.tsx | Time per calibration dot |
| `MIN_SPREAD` | 0.03 rad, 0.01 | features.ts | Minimum head movement before head-pose features are used |
| `MIN_SPEECH_MS` | 400 ms | vad.ts | Shortest sound treated as speech |
| `RESUME_AFTER_MS` | 400 ms | useMic.ts | Mic delay after TTS ends |
| Rate limits | 30 / 20 per min | api/*.ts | Suggest / transcribe, per IP, per function instance |

---

## Not built yet

- **`server/`** (Python, WebSocket) and **`src/net/socket.ts` / `useSocket.ts`**: stubs from the original plan. The Vercel functions replaced them.
- **`/setup`**: the guided permissions → face check → calibration → validation flow. `FaceCheck.tsx` is a placeholder.
- **Saved conversations**: `conversation.ts` defines the type. The demo still starts with sample messages and doesn't save chats.
- **Numbers section**: hidden until real measurements (from `validate.ts` and `stats.ts`) are filled in.
