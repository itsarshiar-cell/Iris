# The gaze pipeline

How one webcam frame becomes "the user is looking at pixel (x, y)", and how the calibration model that does the last step is built.

```
webcam frame
  → MediaPipe FaceLandmarker   478 landmarks + 52 blendshape scores      faceTracker.ts
  → eyeState()                 ex, ey, eyc, ly, open, blink               features.ts
  → isBlinking()               skip the frame if the eyes are closed     features.ts
  → gazeFeatures()             [1, ex, ey, ly, ex·ey, ex², ey²]           features.ts
  → predict(model, features)   { x, y } in screen pixels                 calibration.ts
  → pointRef                   read by useDwell (keys) and GazeDot       GazeProvider.tsx
```

The model used by `predict` comes from calibration: `CalibrationScreen.tsx` collects samples and `fit()` in `calibration.ts` turns them into weights.

---

## 1. What MediaPipe gives us for each frame

### Landmarks

478 points on the face. Each has `x` and `y` as **fractions of the video image** (0 = left/top edge, 1 = right/bottom edge) and a rough depth `z`. The numbering is fixed: the same index is always the same spot on the face.

The ones iris uses, from `EYES` in `features.ts`:

| Point | One eye | The other eye |
|---|---|---|
| Outer corner | 33 | 263 |
| Inner corner | 133 | 362 |
| Upper eyelid (middle) | 159 | 386 |
| Lower eyelid (middle) | 145 | 374 |
| Iris center | 468 | 473 |

### Blendshapes

52 scores from 0 to 1, each describing one facial movement. iris uses six:

| Name | Meaning |
|---|---|
| `eyeLookUpLeft`, `eyeLookUpRight` | how much each eye looks up |
| `eyeLookDownLeft`, `eyeLookDownRight` | how much each eye looks down |
| `eyeBlinkLeft`, `eyeBlinkRight` | how closed each eye is |

---

## 2. Measurements: landmarks → eye numbers (`eyeState` in `features.ts`)

Everything is computed for **each eye separately, then averaged** over the two eyes. That reduces noise, since one eye's landmarks are often a bit off.

### Eye width: the ruler

```
w = distance(outer corner, inner corner)
  = √((inner.x − outer.x)² + (inner.y − outer.y)²)
```

Every other measurement is **divided by `w`**. When the user leans closer to the camera, the whole eye gets bigger in the image: the iris moves farther in absolute terms, but the eye width grows by the same factor. Dividing cancels that out, so the numbers mostly describe *where the eye points*, not *how close the face is*.

### `ex`: iris left/right

```
eye center x = (outer.x + inner.x) / 2
ex = (iris.x − eye center x) / w
```

Example with real-shaped values (one eye):

```
outer corner 33   x = 0.3812
inner corner 133  x = 0.4301
iris 468          x = 0.4049

eye center x = (0.3812 + 0.4301) / 2              = 0.40565
w            ≈ distance(point 33, point 133)      ≈ 0.0489
ex = (0.4049 − 0.40565) / 0.0489                  ≈ −0.015
```

`ex ≈ 0` means the iris is centered between the corners. Negative and positive mean it has moved toward one side or the other of the image. Typical range when looking across a laptop screen: about −0.05 to +0.05.

### `ey`: iris up/down, measured against the eyelids

```
eyelid midpoint y = (top.y + bottom.y) / 2
ey = (iris.y − eyelid midpoint y) / w
```

Image `y` grows downward, so a positive `ey` means the iris sits lower. Vertical eye movement is much smaller than horizontal, and the eyelids partly cover the iris when looking down, which is why vertical accuracy is always worse.

### `eyc`: iris up/down, measured against the eye corners

```
corner line y = (outer.y + inner.y) / 2
eyc = (iris.y − corner line y) / w
```

Same idea as `ey`, but against the corners, which don't move when the eyelids do. Computed but **not currently used** in the feature vector (commented out in `FEATURES`), so it can be tried later.

### `open`: how open the eye is

```
open = distance(top eyelid, bottom eyelid) / w
```

It shrinks when looking down or blinking. Also computed but **not currently used** in the feature vector.

### `ly`: up/down from blendshapes

```
ly = (eyeLookDownLeft + eyeLookDownRight − eyeLookUpLeft − eyeLookUpRight) / 2
```

Roughly −1 (looking up) to +1 (looking down). It comes from MediaPipe's own model of the eye region, which also picks up eyelid movement, so it helps exactly where `ey` is weakest.

### `blink`

```
blink = (eyeBlinkLeft + eyeBlinkRight) / 2
isBlinking = blink > 0.4          (BLINK_THRESHOLD; tune by testing)
```

Blinking frames are useless for gaze (the iris is hidden), so:
- calibration skips them
- `GazeProvider` keeps the last gaze point instead of updating it
- later (step 1.3) the dwell timer pauses

### Result of `eyeState`

```ts
{ ex: −0.015, ey: 0.012, eyc: 0.020, ly: −0.31, open: 0.27, blink: 0.03 }
```

---

## 3. The feature vector (`gazeFeatures` in `features.ts`)

The calibration math takes a fixed list of numbers per frame:

```
f = [ 1,  ex,  ey,  ly,  ex·ey,  ex²,  ey² ]
```

| Feature | Why it's there |
|---|---|
| `1` | a constant, so the model can add a fixed offset (the `b` in `mx + b`) |
| `ex`, `ey` | the main left/right and up/down signals |
| `ly` | extra up/down signal where `ey` is weak |
| `ex·ey`, `ex²`, `ey²` | let the mapping **curve**. The eye rotates in its socket rather than sliding, so equal steps across the screen don't produce equal steps in `ex`, especially near the edges. |

Example: `ex = −0.015, ey = 0.012, ly = −0.31` gives

```
f = [1, −0.015, 0.012, −0.31, −0.00018, 0.000225, 0.000144]
```

The list is defined in `FEATURES`. Lines can be commented in or out to experiment; calibration adapts to however many there are. Recalibrate after changing it.

None of these numbers mean anything in pixels. How far `ex` moves for a given distance on screen depends on the person, their distance from the screen, the screen size and the camera position. That's what calibration measures.

---

## 4. Linear regression: `y = m·x + b`

### The one-feature version

Take only `ex` and only screen x:

```
screenX = m · ex + b
```

| Symbol | In `y = mx + b` | In iris |
|---|---|---|
| input | `x` | `ex`, the eye number from features.ts |
| output | `y` | `screenX`, the pixel the user is looking at |
| `m` | slope | how many pixels the gaze moves per unit of `ex` (depends on person, distance, camera) |
| `b` | intercept | the pixel the user looks at when `ex = 0` (iris centered) |

### The points it fits

Calibration shows dots at **known** pixel positions. Every camera frame recorded while the user looks at a dot becomes one point:

- horizontal axis: the `ex` measured on that frame
- vertical axis: the dot's pixel position

```
screenX (px)
1728 ┤                                   ●  (0.051, 1728)
     │
1210 ┤                         ●  (0.021, 1210)
     │
 710 ┤              ●  (−0.010, 710)
     │
 192 ┤   ●  (−0.040, 192)
     └──┬──────────┬──────────┬──────────┬──→ ex
      −0.04      −0.01      0.02       0.05
```

The four pixel values are the four calibration columns (10 %, 37 %, 63 %, 90 % of a 1920 px wide screen). In reality there are about 30 points per dot, scattered around each column because eye measurements are noisy.

### What "fitting" means

Choose `m` and `b` so the line passes as close as possible to all points:

1. For each point: error = (where the line says) − (where the dot actually was).
2. Square each error, so negatives don't cancel positives and big misses count extra.
3. Add them up.
4. The best `m` and `b` give the **smallest total squared error**. This is **least squares**.

---

## 5. How `fit()` builds the model, step by step

### The samples (collected by `CalibrationScreen.tsx`)

Using the same four points and one feature:

```ts
samples = [
  { f: [1, −0.040], x: 192  },   // f = [constant 1, ex]; x = the dot's screen pixel
  { f: [1, −0.010], x: 710  },
  { f: [1,  0.021], x: 1210 },
  { f: [1,  0.051], x: 1728 },
]
```

(Each real sample also has `y`, the dot's vertical pixel, and `f` has all 7 features.)

### Solving by hand with the least-squares formula

```
average ex     = (−0.040 − 0.010 + 0.021 + 0.051) / 4 = 0.0055
average screen = (192 + 710 + 1210 + 1728) / 4        = 960

m = Σ (ex − avg ex)(screen − avg screen) / Σ (ex − avg ex)²
  = 77.638 / 0.004621  ≈ 16801

b = avg screen − m · avg ex = 960 − 16801 · 0.0055 ≈ 868
```

**The model is those two numbers**: `m = 16801`, `b = 868`.

How well it fits:

| ex | dot was at | line predicts | error |
|---|---|---|---|
| −0.040 | 192 | 196 | +4 |
| −0.010 | 710 | 700 | −10 |
| 0.021 | 1210 | 1220 | +10 |
| 0.051 | 1728 | 1725 | −3 |

No other `m` and `b` give a smaller sum of squared errors.

**Using it** (this is `predict`): a new frame with `ex = 0.000` gives `screenX = 16801 · 0 + 868 = 868 px`.

### What `fit()` does with the same data

`fit()` uses an equivalent method that works for any number of features: build a small table of sums, then solve a system of equations.

**Step 1: add up products over all samples** (the loops in `fit`):

```
A[i][j] += f[i] · f[j]        for every sample
bx[i]   += f[i] · x           for every sample
by[i]   += f[i] · y           for every sample
```

For the four samples above:

```
A  = [ Σ 1·1    Σ 1·ex  ]  =  [ 4       0.022    ]        bx = [ Σ 1·screenX  ]  =  [ 3840   ]
     [ Σ ex·1   Σ ex·ex ]     [ 0.022   0.004742 ]             [ Σ ex·screenX ]     [ 98.758 ]
```

**Step 2: solve `A · w = bx`**, here two equations with two unknowns, `b` and `m`:

```
4·b     + 0.022·m    = 3840
0.022·b + 0.004742·m = 98.758
```

`solve(A, bx)` does this with Gaussian elimination (row reduction) and returns:

```
wx = [868, 16801]        // wx[0] = b (weight on the constant 1), wx[1] = m (weight on ex)
```

That's the same answer as the formula. These are called the **normal equations** of least squares: `(Fᵀ F) · w = Fᵀ x`, where `F` is the table of all feature vectors. `A` is `Fᵀ F` and `bx` is `Fᵀ x`.

### Scaling up to what the real code does

| Toy example | Real calibration |
|---|---|
| 2 features `[1, ex]` | 7 features `[1, ex, ey, ly, ex·ey, ex², ey²]` |
| `A` is 2×2 | `A` is 7×7 |
| 2 weights (`b`, `m`) | 7 weights per axis |
| a line through points on a flat graph | a curved surface in 7 dimensions; same rule: smallest total squared error |
| 4 samples | 16 dots × ~30 frames ≈ 480 samples |
| screen x only | two separate solves with the same `A`: `bx → wx` for screen x, `by → wy` for screen y |

**Ridge (`lambda`).** `fit` adds a tiny number (`1e-3`) to the diagonal of `A` for every feature except the constant. This penalizes very large weights. Without it, features that carry nearly the same information (for example `ex` and `ex·ey` when `ey` barely changes) can produce huge weights that cancel each other on the calibration data but go wild on new frames. The constant isn't penalized, because a large offset is normal (screen pixels are in the hundreds).

**The model:**

```ts
type Model = { wx: number[]; wy: number[] }   // 7 + 7 = 14 numbers, nothing else
```

### `predict(model, f)`

Multiply each feature by its weight and add them up, once for x and once for y:

```
x = wx[0]·1 + wx[1]·ex + wx[2]·ey + wx[3]·ly + wx[4]·ex·ey + wx[5]·ex² + wx[6]·ey²
y = wy[0]·1 + wy[1]·ex + wy[2]·ey + wy[3]·ly + wy[4]·ex·ey + wy[5]·ex² + wy[6]·ey²
```

Result: `{ x, y }` in viewport pixels. This is the same coordinate system as mouse `clientX`/`clientY`, which is why `useDwell` can treat gaze and mouse the same.

---

## 6. Calibration targets

`TARGETS` in `calibration.ts` is a 4×4 grid at 10 %, 37 %, 63 % and 90 % of the screen width and height (16 dots). Each dot is converted to pixels with the current window size when the sample is recorded. So the model is only valid for that window size: resizing the window means recalibrating.

Per dot, `CalibrationScreen.tsx` waits about 0.7 s for the eyes to land on it, then records about 1 s of frames (skipping blinks). A dot with fewer than 10 usable frames is shown again.

---

## 7. Accuracy to expect

Webcam gaze is typically accurate to about 100–200 px, and worse vertically. That's why the keyboard uses large keys, snaps to the nearest one, uses dwell to confirm, and has word suggestions to reduce the number of selections.
