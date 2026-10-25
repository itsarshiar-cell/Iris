# iris

Type with your eyes using a regular webcam. The user keeps their head still and looks at an on-screen keyboard; iris works out which key they're looking at.

## How it works

Every video frame goes through the same pipeline:

```
webcam frame
  → MediaPipe        → 478 face landmarks + blendshape scores
  → features.ts      → 7 numbers describing "what the eyes look like right now"
  → calibration.ts   → screen pixel (x, y)
  → keyboard UI      → which key that pixel is on
```

### 1. MediaPipe: find the eyes

MediaPipe's FaceLandmarker does the actual tracking. For each frame it returns 478 points on the face (including eye corners, eyelids, and iris centers) and a set of *blendshapes*: 0–1 scores like `eyeLookDownLeft`, originally meant for animating avatars.

### 2. `web/src/gaze/features.ts`: turn points into numbers

Takes one frame's landmarks and blendshapes and returns a feature vector:

| Feature | Meaning |
| --- | --- |
| `1` | Constant, lets calibration add a fixed offset |
| `ex` | Iris left/right position inside the eye, divided by eye width (so leaning closer doesn't change it) |
| `ey` | Iris up/down position inside the eye, same scaling |
| `ly` | Blendshape up/down score: about −1 looking up, +1 looking down. Picks up eyelid movement, which helps where `ey` is weak |
| `ex*ey`, `ex²`, `ey²` | Let calibration fit a curved mapping, since the eye rotates rather than slides |

These numbers don't mean anything in pixels yet. How far `ex` moves for a given spot on screen depends on the person, their distance from the screen, and the camera.

### 3. `web/src/gaze/calibration.ts`: turn numbers into pixels

Learns the conversion from feature vector to screen pixel for this specific user and setup. Think of an unmarked thermometer: you dip it in ice water and boiling water to mark 0° and 100°, then you can read any temperature.

1. Show a dot at each of 16 known screen positions (`TARGETS`, a 4×4 grid).
2. While the user looks at each dot, record the feature vector each frame, paired with the dot's pixel position.
3. `fit()` runs a ridge regression over all those pairs to find weights: how much each feature counts toward screen x and screen y.
4. `predict()` applies the weights to each new frame to get the pixel being looked at.

Because every dot is on the screen, the fitted weights automatically stretch the small range of eye movement within the screen to cover the full width and height. Recalibrate whenever the user or their position changes.

### 4. Keyboard UI

Webcam gaze is typically accurate to roughly 100–200 px, and worse vertically, so the keyboard uses large keys and few rows. It snaps to the nearest key and relies on dwell or confirmation plus word suggestions to make up for imprecise aim.

## Project layout

```
web/                    React + TypeScript + Vite frontend
  src/gaze/
    faceTracker.ts      Camera + MediaPipe setup, shared per-frame loop (planned)
    features.ts         Landmarks → feature vector
    calibration.ts      Feature vector → screen pixel (ridge regression)
    filter.ts           Smoothing of the gaze point (planned)
  src/ui/
    GazeDebug.tsx       Test bench: shows eye landmarks and live feature values
    CalibrationScreen.tsx  Shows calibration dots and collects samples (planned)
    Keyboard.tsx, GazeDot.tsx, SuggestionBar.tsx  Typing UI (planned)
  src/input/confirm.ts  Key selection by dwell/confirmation (planned)
  src/net/socket.ts     Connection to the server (planned)
server/                 Python backend (planned)
```

## Running

```sh
cd web
npm install
npm run dev
```
