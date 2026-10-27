# iris build plan

The working plan for the MVP: every chunk of work, in order, with the decisions that still need to be made.
Check items off as they're done. Decisions still open are marked **⚖️ Decide** under the step they affect.

## What we're building

An eye-typing app for someone who **cannot speak**, used in a face-to-face conversation:

- The user types on an on-screen keyboard with their **eyes** (webcam) or the **mouse**.
- The mic is **always listening** to the other person. A VAD cuts out each thing they say, it gets transcribed, and it shows up as a "them" message.
- **Gemini** suggests the next word or short phrase (1–3 words) **live** while the user types, using the whole conversation plus everything typed so far. Dwelling on a suggestion inserts it into the composer for editing. No full-reply suggestions: the user stays the author.
- A **tone** button (casual / polite / funny…) steers the suggestions.
- What the user sends can be **read aloud** (toggle). The mic pauses while it speaks so it doesn't transcribe itself.
- **Saved conversations**: each conversation is its own chat that can be reopened later.
- Hosted: frontend on **Vercel**, Python server on a separate free host. Judges get a video plus a live URL.

## Decisions already made

- The user cannot speak, so any speech the mic hears (other than our own text-to-speech) is "them".
- Mouse and gaze both supported.
- Gemini for suggestions, called through an API key that lives only on the server.
- Suggestions are words / short phrases, fetched when the context changes and filtered in the browser on every letter.
- Dwelling a suggestion puts it in the composer to edit; it does not send.
- No full-reply suggestions.
- If the other person speaks mid-sentence: keep the draft, refresh suggestions using the new history + the draft.
- Saved chats are built **alongside** the other chunks (see the 💾 steps), not as a separate phase at the end.
- Tone selector is part of the MVP (5.8).
- Speech-to-text must be free.

## Not in the MVP (after it's finished)

- QR-code partner screen
- Emergency board
- Self-improving calibration (learning from every key selection)
- Cloned / banked voice
- The full calibration experience: validation dots, saving the calibration, face check, guided setup flow (see "After the MVP" at the bottom)
- Updating README / CONTRIBUTING to match this plan

## Order

0 first. Then 1 (gaze) can run in parallel with 2 → 3 (server). Then 4, 5, 6, 8. 9 any time. Do a first pass of 10 right after 2 works, so hosting problems show up early. 💾 steps are done as part of the chunk they sit in.

---

## Chunk 0: Foundations

### 0.1 Routing
- [x] Replace the `?debug` switch in `App.tsx` with `<Routes>`
- [x] Routes with the nav bar (`Layout`): `/` Home, `/how-it-works`, `/about`, `/privacy`
- [x] Full-screen routes, no nav: `/demo`, `/debug` (conversations route added in 💾 7.3 when the page exists)
- [x] `Layout.tsx` working enough to navigate (polished in Chunk 9)
- [x] Unknown URLs redirect to `/`

### 0.2 Move the demo out of App.tsx
- [x] Move `Chat` into `pages/Demo.tsx`; `App.tsx` only holds routes
- [x] Fake starting messages: **kept for now** (revisit when saved chats land, since a new conversation would normally start empty)

### 0.3 Settings
- [x] `useSettings()` hook in `settings.ts`, saved per browser
- [x] Values: dwell time, input mode, read-aloud on/off, voice, speech rate, tone
- [x] `useDwell` reads dwell time from settings instead of the fixed 800 ms

Decided: read-aloud is **on by default**, with a toggle.

Decided: input mode is a **toggle** (gaze *or* mouse), not both at once.

### 0.4 Message types (`protocol.ts`)
- [x] Write `ClientMsg` / `ServerMsg` types for the revised design (the comments in the file are outdated)
- [x] Shared `Tone` and `Turn` types; `settings.ts` uses `Tone`
- [x] Client → server: `draft` (completed words, partial word, request id, tone), `sent`, `resume` (history when reopening a saved chat 💾), binary audio
- [x] Server → client: `transcript`, `suggestions` (echoes the request id; candidate words/phrases, no full replies), `status`, `error`

> ⚖️ **Decide:** Whether partial-word requests exist (5.6). Leave room for the field either way.

### 0.5 Clean-up
- [x] Delete or repurpose `ReplySuggestions.tsx` (full replies are dropped)
- [x] Remove unused `ml-matrix` from `package.json`
- [x] `npm run lint` and `npm run build` pass

Decided: **keep** `QuickPhrases` ("Yes", "No", "One moment", "Can you repeat that?"). Built in 8.3; position decided in 8.1.

### 💾 0.6 Saved chats: data shape
- [x] Define what a conversation is: id, title, created/updated time, list of messages (speaker, text, time) (`src/conversation.ts`)
- [x] Use this same message shape in `Demo.tsx`, so saving later is just "write what's already there"

Decided: chats are saved **in the browser** (local history, no accounts).

---

## Chunk 1: Gaze input (minimal: just enough for eyes to drive the pointer)

Gaze can't move the pointer without *some* calibration, so a bare-bones version is here. The polished calibration experience is after the MVP.

Order changed: 1.1/1.2 → 1.5 → 1.3 → 1.4 → 1.6, so gaze is visible as early as possible.

### 1.1 GazeProvider
- [x] Split into `gazeContext.ts` (context + `useGaze`) and `GazeProvider.tsx` (component, used as a layout route around `/demo`)
- [x] One face tracker for the whole app, with a hidden `<video>`; runs only on `/demo` and `/debug`
- [x] Every frame: eye state → blink check → features → screen position (once calibrated) → `pointRef` (smoothing added in 1.4)
- [x] Shares: `pointRef`, `blinkRef`, `eyeRef` (null = face lost), model + `setModel`
- [x] `useGaze()` hook to read it
- [x] Camera runs only on pages inside the provider route (not Home etc.)

### 1.2 Input mode switch
- [x] `useGaze().pointRef` gives the mouse or the gaze point depending on the setting
- [x] `Demo.tsx` swaps `useMousePoint()` for it

### 1.3 Pause dwell during blinks
- [ ] Pass the blink state into `useDwell` so a blink freezes the dwell timer instead of resetting it or jumping the pointer
- [ ] Check `BLINK_THRESHOLD` (0.4) on real faces

### 1.4 Smoothing (`filter.ts`)
- [x] One Euro filter for x and y, with tuning settings (`MIN_CUTOFF`, `BETA` in `filter.ts`)
- [ ] Reset when the face is lost or after a big jump
- [x] Blinks: the point rewinds to just before the blink and holds briefly after (`BLINK_REWIND_MS`, `BLINK_HOLD_MS` in `GazeProvider.tsx`)

> ⚖️ **Decide:** Tuning values, found by testing (steady but laggy vs. responsive but jittery).

### 1.5 Basic calibration
- [x] `/calibrate` page (`ui/CalibrationScreen.tsx`) inside the `GazeProvider` route
- [x] 3-second countdown with instructions, then starts by itself (gaze can't select a button before calibration)
- [x] 31 dots, most of them on the keyboard rows (`TARGETS` in `calibration.ts`); per dot: settle, record, repeat if too few samples
- [x] `fit()` → `setModel` → go to `/demo`
- [x] In gaze mode with no model, `/demo` sends the user to `/calibrate`
- [x] Redo from the demo: "Recalibrate" gaze button in the demo's top bar
- [x] Restyled to match the site (ring fills while recording, dot glides, progress bar)
- [ ] Measure the real keyboard row positions and update `KEY_ROWS` (currently estimates)

Decided: 16 dots; auto countdown; its own page `/calibrate`; `/demo` redirects there when uncalibrated in gaze mode.

### 1.7 Save the calibration (moved into the MVP)
- [x] `gaze/storage.ts`: `saveModel()` / `loadModel()` in localStorage, like settings
- [x] Store alongside the model: feature names and window size; `loadModel` returns null if either changed
- [x] `GazeProvider` starts with the saved model; `CalibrationScreen` saves after `fit()`
- [x] New browser / cleared storage / different window size → calibrate again

Decided: calibration is saved per browser so users don't recalibrate on every visit (same idea as saved chats).

For now: a "Use eyes / Use mouse" gaze button in the demo's top bar switches modes (defaults to mouse).

> ⚖️ **Decide:** Whether first-time visitors also get an explicit "eyes or mouse?" choice before the demo.

### 1.8 Head-movement compensation (only if 1.4, 3 and 4 aren't enough)
- [x] Turn on MediaPipe's facial transformation matrix in `faceTracker.ts`; pass it with each frame (`Frame.pose`)
- [x] Extract head yaw / pitch / position (`hx`, `hy`) in `features.ts`; add them to `FEATURES`
- [x] Calibration instructions: "look at the dots naturally; you don't need to keep your head still"
- [x] Guard: a head feature is left out of the fit if it barely varied during calibration (`MIN_SPREAD` in `features.ts`, `fit(samples, use)`)
- [x] `/debug` shows yaw / pitch / hx / hy
- [ ] Test: does the dot stay on target when you turn or shift your head after calibrating?

> ⚖️ **Decide (after testing):** Natural head movement alone, or also a few dots where the user is asked to turn their head slightly? The console prints which features calibration used; if the head features keep getting left out, natural movement is too small.

### 1.6 Tune the keyboard for real gaze
- [ ] Retune key sizes, `MAX_GAP`, `STICK`, default dwell time, row spacing (vertical accuracy is worst)
- [ ] Pause key works by gaze alone

> ⚖️ **Decide:** Whether the keyboard layout changes (fewer / bigger rows) if accuracy is poor.

---

## Chunk 2: Backend as Vercel functions

Decided: **Vercel serverless functions (TypeScript)** instead of a Python server. Everything deploys as one Vercel project.
The backend only holds the API keys and calls Groq / Gemini; it keeps no memory. The browser sends what each request needs
(the audio clip, or the history + draft), so no WebSocket. The `server/` folder is no longer used.

### 2.1 Local setup
- [ ] Vercel account; Vercel CLI (`npm i -g vercel`), `vercel login`, `vercel link` in `web/` (project root = `web`)
- [x] `web/.env.local` with `GROQ_API_KEY` and `GEMINI_API_KEY` (no `VITE_` prefix: those would be sent to the browser); `.env.example` lists the names
- [ ] `vercel dev` runs the site and the `/api` functions together locally (test it)
- [x] `vercel.json` rewrite so refreshing `/demo` works (skips `/api`); Vite's old `/ws` proxy removed; `api/` type-checked via `tsconfig.node.json`

### 2.2 Endpoints (`web/api/`)
- [x] `POST /api/transcribe`: WAV clip in → `{ text }` out (Groq `whisper-large-v3-turbo`)
- [x] `POST /api/suggest`: `{ history, text, partial, tone }` in → `{ candidates }` out (Gemini `gemini-3.5-flash-lite`, thinking low; `GEMINI_MODEL` overrides)
- [x] Bad input → a clear error status instead of a crash

### 2.3 Message types
- [x] Rewrite `net/protocol.ts` as the request/response types of the two endpoints (imported by both sides)

### 2.4 Abuse limits
- [x] Clips up to 15 s; history capped at 40 turns / 500 chars each; per visitor 20 transcriptions and 30 suggestion requests per minute (in-memory per function instance: approximate)

### 2.5 Leftovers to delete (by hand)
- [ ] `server/` (whole folder), `web/src/net/socket.ts`, `web/src/net/useSocket.ts`; update CONTRIBUTING.md (still describes the Python server)

---

## Chunk 3: Speech-to-text

Decided: **Groq Whisper** (free tier, fast, accurate). Check Groq's data policy for the Privacy page (9.5).

### 3.1 `api/transcribe.ts`
- [x] Receive the clip (WAV, made in the browser), send it to Groq Whisper with a timeout, return the text
- [x] Drop known noise hallucinations ("Thank you.", "you") and empty results

### 3.2 In the browser
- [x] Clip → "transcribing…" → transcript becomes a "them" bubble (new suggestions: Chunk 5)
- [x] Clips handled in order, even if two arrive close together
- [x] Errors show a small message; typing keeps working

### 3.3 Testing
- [ ] Try clear, noisy, very short and silent clips; check accuracy and time taken

---

## Chunk 4: Mic, VAD and connection (frontend)

### 4.1 `net/api.ts` (replaces `socket.ts` / `useSocket.ts`)
- [x] `transcribe(clip)` and `suggest(...)`: small typed `fetch` wrappers for the two endpoints, with timeouts
- [x] Turn the VAD's audio into a WAV file before sending

### 4.2 `vad.ts` + `useMic.ts`
- [x] `@ricky0123/vad-web` 0.0.31 (Silero v5); model files from a CDN like MediaPipe's
- [x] Mic with echo cancellation, always on while the demo is open
- [x] On speech start: tell the UI. On speech end: drop clips under 400 ms, convert, send
- [ ] `pause()` / `resume()` hooks for Chunk 6 (the VAD has them; useMic needs to expose a "hold while speaking")
- [ ] Tune sensitivity in a noisy room if needed

### 4.3 Mic toggle (`MicToggle.tsx`)
- [x] Shows: starting / listening / hearing / writing it down / off / no mic
- [x] Gaze button `mic` mutes and unmutes (decided: indicator + mute)

### 4.4 Wiring in the demo
- [x] Three-dot "they're talking" bubble while hearing / transcribing, replaced by the transcript
- [ ] 💾 Each transcript is saved to the current conversation as it arrives (Chunk 7)

### 4.5 Failure states
- [x] Mic blocked / unavailable, backend not running, Groq errors: a quiet line under the top bar; typing keeps working

---

## Chunk 5: Live word suggestions (the core feature)

**Built (2026-10-26):** `api/suggest.ts` (Gemini) + `input/useSuggestions.ts`: asks Gemini when the context changes
(word finished, new message, tone), caches per context (backspace is instant), filters per letter; the local list
(`suggest.ts`) fills gaps and covers no-backend. 3 slots, 1–3 words, tone button in the top bar (casual / polite / funny).
No partial-word requests (5.6 skipped). Still to check: suggestion quality and speed in real use; measuring (5.10).

### 5.1 `suggest.py`: the prompt
- [ ] Inputs: conversation history, completed draft words, tone, number of candidates (N), max words per candidate
- [ ] Ask Gemini for a ranked JSON list
- [ ] Server checks and cleans the output (bad JSON, duplicates, too long); short timeout

Decided: the lightest Gemini model (current Flash-Lite; confirm the exact model name in Google AI Studio when setting up).
> ⚖️ **Decide:** N (about 15–20) and max phrase length (1–3 words).
> ⚖️ **Decide:** A history safety cap for very long conversations (the plan sends the full current conversation).

### 5.2 Matching requests to responses
- [ ] Each request carries an id; the server echoes it; the browser ignores responses for an old context

### 5.3 Suggestion engine in the browser
- [ ] Context = history + completed words; when it changes, request new candidates
- [ ] Every keystroke: filter candidates by the partial word
- [ ] Fill the slots in order: (1) the exact text typed, (2) Gemini's candidates, (3) words from the conversation, (4) the local word list
- [ ] Remove duplicates, match capitalization
- [ ] The bar is never empty and never waits for the network

### 5.4 Cache and backspace
- [ ] Remember results per context; backspace across a space reuses the old list
- [ ] Backspace inside a word only re-filters

### 5.5 When to request
- [ ] Space; new transcript (keep the draft, refresh); sent message (empty composer → likely first words); tone change; 💾 reopening a chat

### 5.6 Partial-word fallback (optional)
- [ ] If nothing matches the letters typed, ask Gemini to complete the partial word

> ⚖️ **Decide:** Include it? More requests, but helps with unusual words and names.

### 5.7 Selecting a suggestion
- [ ] Replaces the partial word in the composer; the user keeps editing
- [ ] Multi-word phrases, spacing and punctuation come out right

### 5.8 Tone
- [ ] One cycling gaze button (`tone`)
- [ ] Stored in settings, sent with each draft, turned into a line in the prompt
- [ ] Changing it triggers a refresh

> ⚖️ **Decide:** Which tones (casual, polite, funny, maybe "short").
> ⚖️ **Decide:** Where the button sits on the demo screen (decided with 8.1).

### 5.9 SuggestionBar layout
- [ ] Slots fit 1–3 word phrases and stay large enough for gaze

> ⚖️ **Decide:** 3 slots (current) vs. 4, based on gaze accuracy from 1.6.

### 5.10 Measuring
- [ ] Log suggestion speed and count keystrokes saved (a key number for the video)

---

## Chunk 6: Speaking aloud

**Built (2026-10-26):** `audio/speak.ts` (browser voices) reads sent messages and quick phrases aloud when read-aloud is on
(default); the mic pauses while it speaks and resumes 0.4 s after (`useMic` `hold`). "Speak again" = dwell on your latest bubble.
Voice, speed and read-aloud live in the settings panel.

### 6.1 `speak.ts`
- [ ] Browser speech with the chosen voice and rate; queue if already speaking; report start and end

### 6.2 Mute the mic while speaking
- [ ] Pause the VAD on start; resume a short moment after the end (room echo)

### 6.3 Controls
- [ ] Read-aloud on/off gaze button; "speak again" for the last message

> ⚖️ **Decide:** Where "speak again" lives (dwell on your own latest bubble, or a button).

### 6.4 Voice choice
- [ ] Pick a browser voice in settings with previous/next buttons and a preview
- [ ] Handle voices that load late or differ between operating systems

---

## 💾 Chunk 7: Saved conversations (finishing the pieces built along the way)

Earlier 💾 steps: data shape (0.6), server resume (2.3), saving transcripts (4.4), refresh on reopen (5.5). Storage is in the browser (decided).

### 7.1 Storage layer
- [ ] Conversations stored in the browser database (IndexedDB): create, list, load, add a message, delete

### 7.2 Auto-save
- [ ] Every transcript and sent message saved as it happens; nothing lost on refresh

### 7.3 Conversations screen
- [ ] List of past chats + New, Open, Delete (with a confirm step); all gaze buttons
- [ ] Pages instead of scrolling (scrolling by gaze is hard)

> ⚖️ **Decide:** Separate route vs. an overlay inside the demo.
> ⚖️ **Decide:** What the app opens to: the last conversation, or a new one.

### 7.4 Resume
- [ ] Opening a chat shows its messages and sends a `resume` to the server; suggestions refresh

### 7.5 Titles
> ⚖️ **Decide:** Date and time, the first message, or a short Gemini-generated title (one extra request per chat).

---

## Chunk 8: Demo screen and settings

**Built (2026-10-26):** top bar = Mic, Tone, Settings. `ui/SettingsPanel.tsx`: full-screen overlay styled like the homepage
(dwell time, read aloud, voice, speed, eyes/mouse, recalibrate, Done); while open only its targets can be selected.
`ui/QuickPhrases.tsx`: "Yes", "No", "One moment", "Can you repeat that?" (from `settings.phrases`) above the composer,
sent and spoken in one dwell. Still open: 8.4 edge cases (face lost, tab hidden, resize); 8.5 mouse-visitor note.

### 8.1 Final demo layout
- [ ] Fit, with gaze-sized targets and no overlaps: messages, composer + send, suggestion bar, tone button, keyboard, mic indicator, read-aloud, pause, settings, conversations

> ⚖️ **Decide:** What's always visible vs. tucked into settings (every visible button costs keyboard space). Includes where the tone button goes.

### 8.2 Settings panel (`SettingsPanel.tsx`)
- [ ] Full-screen overlay, all gaze buttons (no sliders), clear close button
- [ ] Dwell time −/+, input mode, read-aloud, voice, speech rate −/+, recalibrate

### 8.3 Quick phrases
- [ ] Fixed phrase buttons that send and speak immediately

### 8.4 Edge cases
- [ ] Face lost: overlay + freeze dwell
- [ ] Tab hidden, window resized (calibration no longer fits)
- [ ] Server down mid-conversation: typing and speaking keep working; only suggestions and transcripts stop

### 8.5 Mouse-mode visitors
- [ ] Judges without a webcam go straight to a working demo, with a note that it's built for eyes

---

## Chunk 9: Website pages

- [ ] **9.1 Layout:** nav, footer, consistent style
- [ ] **9.2 Home:** what iris is, who it's for, "Try the demo", a clip/GIF, measured numbers, "needs a desktop with a webcam" on phones
- [ ] **9.3 How it works:** the pipeline for non-programmers with simple diagrams; honest limits (lighting, keeping the head still)
- [ ] **9.4 About:** team and motivation
- [ ] **9.5 Privacy:** camera never leaves the device; audio goes to the speech-to-text provider and text to Gemini (named, with what they keep); chats stored in the browser; tell the other person they're being recorded

> ⚖️ **Decide:** Visual style and branding.
> ⚖️ **Decide:** Privacy wording depends on the Chunk 3 provider; check each free tier's data policy (some may use data for training).

---

## Chunk 10: Deployment

### 10.1 One Vercel project (site + `/api` functions)
- [ ] Root directory `web`; production build; rewrite rule so refreshing `/demo` doesn't 404 (without catching `/api`)
- [ ] `GROQ_API_KEY` and `GEMINI_API_KEY` as Vercel environment variables (never in the code)

### 10.4 Production checks
- [ ] Camera, mic, VAD files and MediaPipe load on the live URL
- [ ] Test in Chrome, plus Edge / Safari / Firefox as far as they work

> ⚖️ **Decide:** Which browsers are officially supported (probably Chrome/Edge on desktop).

---

## Chunk 11: Testing, numbers and the submission

- [ ] **11.1 Real use:** full conversations with a second person; different lighting, glasses, distances; long sessions (drift)
- [ ] **11.2 Gaze-only check:** every screen without touching the mouse
- [ ] **11.3 Numbers:** calibration error, words per minute with and without suggestions, keystrokes saved, suggestion speed
- [ ] **11.4 Demo video:** script, shots, record a real two-person conversation
- [ ] **11.5 Submission:** live URL working, submission form

> ⚖️ **Decide:** The deadline, which sets what gets cut. Suggested cut order: partial-word requests → chat titles → voice selection.

---

## After the MVP

- **Full calibration experience:** validation dots + error score (`validate.ts`), face check (`FaceCheck.tsx`), guided setup flow (`Setup.tsx`: permissions → face check → fullscreen → calibrate → validate), recalibration prompts
- QR-code partner screen
- Emergency board
- Self-improving calibration
- Cloned / banked voice
- README / CONTRIBUTING updated to match
