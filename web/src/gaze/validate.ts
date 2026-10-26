// validate.ts

// Goal: Measure how accurate a calibration is, using fresh dots that weren't used to fit it.
// The mean error is the "average gaze error" number on Home (Numbers.tsx).

// Where the validation dots appear, as fractions of the viewport. None of them are calibration TARGETS.
export const VALIDATION_TARGETS = [
    { x: 0.16, y: 0.22 },
    { x: 0.84, y: 0.22 },
    { x: 0.5, y: 0.45 },
    { x: 0.38, y: 0.74 },
    { x: 0.62, y: 0.86 },
]

// One frame: where the model said the user was looking, and where the dot really was (px).
export type Hit = { px: number; py: number; tx: number; ty: number }

export type Score = { mean: number; worst: number; meanX: number; meanY: number; frames: number }

// Mean and worst distance between prediction and dot, over every frame, plus the x and y parts.
export function score(hits: Hit[]): Score {
    let sum = 0, sx = 0, sy = 0, worst = 0
    for (const h of hits) {
        const dx = Math.abs(h.px - h.tx), dy = Math.abs(h.py - h.ty)
        const d = Math.hypot(dx, dy)
        sum += d; sx += dx; sy += dy
        worst = Math.max(worst, d)
    }
    const n = hits.length || 1
    return { mean: sum / n, worst, meanX: sx / n, meanY: sy / n, frames: hits.length }
}
