// features.ts

// Goal: Compute the iris position relative to the corners of the eyes.

// Landmark indices from MediaPipe's 478-point face mesh
export const EYES = [
    { outer: 33, inner: 133, top: 159, bottom: 145, iris: 468 },
    { outer: 263, inner: 362, top: 386, bottom: 374, iris: 473 }
]

// "lm" is the array of landmarks. Each landmark has a x and y value across the video frame.
export type Landmark = { x: number; y: number }
export type Blend = { categoryName: string; score: number }[]

// Everything we measure about the eyes in one frame. Not all of it goes into the feature vector.
export type EyeState = {
    ex: number    // iris left/right relative to the eye's center, / eye width
    ey: number    // iris up/down relative to the eyelid midpoint, / eye width
    eyc: number   // iris up/down relative to the eye-corner line (corners don't move with the lids)
    ly: number    // blendshapes: look down - look up, about -1..1
    open: number  // eyelid gap / eye width; shrinks when looking down or blinking
    blink: number // blendshapes: blink score, 0..1
}

export function eyeState(lm: Landmark[], bs: Blend = []): EyeState {
    let ex = 0, ey = 0, eyc = 0, open = 0
    for (const e of EYES) {
        const o = lm[e.outer], n = lm[e.inner], c = lm[e.iris], t = lm[e.top], b = lm[e.bottom]
        const w = Math.hypot(n.x - o.x, n.y - o.y)
        ex += (c.x - (o.x + n.x)/2) / w
        ey += (c.y - (t.y + b.y)/2) / w
        eyc += (c.y - (o.y + n.y)/2) / w
        open += Math.hypot(t.x - b.x, t.y - b.y) / w
    }
    const s = (name: string) => bs.find(b => b.categoryName === name)?.score ?? 0
    const ly = (s('eyeLookDownLeft') + s('eyeLookDownRight') - s('eyeLookUpLeft') - s('eyeLookUpRight')) / 2
    const blink = (s('eyeBlinkLeft') + s('eyeBlinkRight')) / 2
    // ex, ey, eyc, open were summed over both eyes; halve to average
    return { ex: ex/2, ey: ey/2, eyc: eyc/2, ly, open: open/2, blink }
}

// Blinking frames should be skipped (calibration) or ignored (keyboard dwell). Tune the threshold.
export const BLINK_THRESHOLD = 0.4
export const isBlinking = (s: EyeState) => s.blink > BLINK_THRESHOLD

// The feature vector given to calibration. Comment lines in/out to experiment;
// calibration adapts to however many there are. Keep '1' first (calibration doesn't penalize it).
// Recalibrate after changing this list.
export const FEATURES: [name: string, fn: (s: EyeState) => number][] = [
    ['1',     () => 1],
    ['ex',    s => s.ex],
    ['ey',    s => s.ey],
    ['ly',    s => s.ly],
    ['ex*ey', s => s.ex * s.ey],
    ['ex²',   s => s.ex ** 2],
    ['ey²',   s => s.ey ** 2],
    // ['eyc',   s => s.eyc],
    // ['open',  s => s.open],
]

export function gazeFeatures(s: EyeState) {
    return FEATURES.map(([, fn]) => fn(s))
}
