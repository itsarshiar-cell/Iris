
import type { Point } from '../input/confirm'


export const MIN_CUTOFF = 0.27 // Hz; lower value = steadier than when still (but slower to settle)
export const BETA = 0.0005 // higher = less lag when the eyes jump to a new spot

const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt))

// beta is read on every frame, so it can be changed live (the slider on /debug)
function oneEuro(minCutoff: number, beta: () => number, dCutoff = 1) {
    let x: number | null = null // last smoothed value (null until the first value)
    let dx = 0                  // last smoothed speed, units per second
    return (value: number, dt: number) => {
        if (x === null) { x = value; return x }      // first value: nothing to smooth against yet
        const speed = (value - x) / dt
        dx += alpha(dCutoff, dt) * (speed - dx)      // smooth the speed too, so jitter doesn't look like movement
        const cutoff = minCutoff + beta() * Math.abs(dx)
        x += alpha(cutoff, dt) * (value - x)         // move a fraction of the way toward the new value
        return x
    }
}


export function createPointFilter(minCutoff = MIN_CUTOFF, beta: () => number = () => BETA) {
    const fx = oneEuro(minCutoff, beta)
    const fy = oneEuro(minCutoff, beta)
    let lastTime: number | null = null
    return (p: Point, now: number): Point => {
        const dt = lastTime === null ? 1 / 30 : Math.max((now - lastTime) / 1000, 0.001) // seconds
        lastTime = now
        return { x: fx(p.x, dt), y: fy(p.y, dt) }
    }
}

