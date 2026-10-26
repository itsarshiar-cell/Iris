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
    yaw: number   // head turned left/right, radians (0 = facing the camera)
    pitch: number // head tilted up/down, radians
    hx: number    // head position sideways, as a fraction of its distance from the camera
    hy: number    // head position up/down, same
}

// Head pose from MediaPipe's facial transformation matrix (4x4, column-major).
// Where you look = where the eyes point inside the head + where the head points, so with these
// in FEATURES, calibration can learn how much head movement shifts the gaze point.
// Signs and exact conventions don't matter: calibration learns a weight for each, including its sign.
function headPose(m: number[] | null) {
    if (!m || m.length < 16) return { yaw: 0, pitch: 0, hx: 0, hy: 0 }
    const fx = m[8], fy = m[9], fz = m[10]     // the face's forward axis (third column)
    const tx = m[12], ty = m[13]               // face position (fourth column), in cm
    const d = Math.abs(m[14]) || 1             // distance from the camera, cm (guard against 0)
    return {
        yaw: Math.atan2(fx, fz),
        pitch: Math.atan2(-fy, Math.hypot(fx, fz)),
        hx: tx / d,
        hy: ty / d,
    }
}

export function eyeState(lm: Landmark[], bs: Blend = [], pose: number[] | null = null): EyeState {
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
    return { ex: ex/2, ey: ey/2, eyc: eyc/2, ly, open: open/2, blink, ...headPose(pose) }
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
    ['yaw',   s => s.yaw],
    ['pitch', s => s.pitch],
    ['hx',    s => s.hx],
    ['hy',    s => s.hy],
    // ['eyc',   s => s.eyc],
    // ['open',  s => s.open],
]

// Features that can only be learned if they actually varied during calibration. If the head barely
// moved, a weight for it would just fit noise and then swing the point wildly as soon as the head
// does move, so calibration leaves a feature out when its spread (standard deviation) is below this.
export const MIN_SPREAD: Record<string, number> = {
    yaw: 0.03,   // radians, about 1.7°
    pitch: 0.03,
    hx: 0.01,    // about 0.6 cm at 60 cm away
    hy: 0.01,
}

export function gazeFeatures(s: EyeState) {
    return FEATURES.map(([, fn]) => fn(s))
}
