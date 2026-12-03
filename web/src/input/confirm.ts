// confirm.ts

// Goal: Turn a moving point (the mouse for now, gaze later) into selections by dwelling:
// keep the point on the same target long enough and it gets selected.

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { onTrigger } from './trigger'
import type { Settings } from '../settings'

export type Point = { x: number; y: number }
export type Dwell = { id: string | null; progress: number; pressed: string | null }

export const DWELL_MS = 800  // how long to hold on a target to select it
const PRESS_FLASH_MS = 150   // how long a selected target shows as "pressed"
const STICK = 16             // px the point must move past the current target's edge before switching (stops flicker on borders)
const MAX_GAP = 40           // px; farther than this from every target = pointing at nothing

// Any element with data-gaze="<id>" is a target. Returns the nearest one, favoring the current one.
export function targetAt(p: Point, current: string | null, accept: (id: string) => boolean = () => true) {
    let best: string | null = null, bestD = Infinity
    for (const el of document.querySelectorAll<HTMLElement>('[data-gaze]')) {
        const id = el.dataset.gaze!
        if (!accept(id)) continue
        const r = el.getBoundingClientRect()
        // distance from the point to the rectangle (0 when inside)
        const dx = Math.max(r.left - p.x, 0, p.x - r.right), dy = Math.max(r.top - p.y, 0, p.y - r.bottom)
        const d = Math.hypot(dx, dy) - (id === current ? STICK : 0)
        if (d < bestD) { bestD = d; best = id }
    }
    return bestD <= MAX_GAP ? best : null
}

// Dwell timer. Call once per frame with the current target; hold=true freezes it (e.g. during a blink).
// "fired" is the id that just got selected, if any. Holding longer selects again (for double letters).
export function createDweller(dwellMs: number) {
    let id: string | null = null, elapsed = 0, last = 0
    return (next: string | null, now: number, hold = false) => {
        const dt = last ? now - last : 0
        last = now
        let fired: string | null = null
        if (next !== id) { id = next; elapsed = 0 }
        else if (id && !hold) {
            elapsed += dt
            if (elapsed >= dwellMs) { fired = id; elapsed = 0 }
        }
        return { id, progress: id ? elapsed / dwellMs : 0, fired }
    }
}

// Runs targetAt + the dwell timer every frame on whatever point pointRef holds.
export function useDwell( pointRef: RefObject<Point | null>, onSelect: (id: string) => void, accept?: (id: string) => boolean, dwellMs=DWELL_MS, confirmMode: Settings['confirmMode'] = 'dwell' ): Dwell {
    const [state, setState] = useState<Dwell>({ id: null, progress: 0, pressed: null })
    const cb = useRef({ onSelect, accept })
    useEffect(() => { cb.current = { onSelect, accept } }) // always call the latest callbacks

    useEffect(() => {
        const step = createDweller(dwellMs)
        let raf = 0, current: string | null = null, pressed: string | null = null, pressedUntil = 0
        let triggered = false // Space was not pressed.
        
        const off = confirmMode === 'switch'
            ? onTrigger(() => { triggered = true })   // switch mode: join, and keep the "leave" function
            : () => {}                                // dwell mode: don't join; a "leave" function that does nothing
    
        const loop = (now: number) => {
            const p = pointRef.current
            const s = step(p ? targetAt(p, current, cb.current.accept) : null, now)
            current = s.id
            // which key gets selected this frame (null = none)
            const fired = confirmMode === 'switch'
                ? (triggered ? current : null)   // switch: only if Space was pressed, the key you're looking at
                : s.fired                        // dwell: whatever the timer says, as before
            triggered = false                    // the note has been read; throw it away

            if (fired) { cb.current.onSelect(fired); pressed = fired; pressedUntil = now + PRESS_FLASH_MS }
            const next = { id: s.id, progress: confirmMode === 'switch' ? 0 : s.progress, pressed: now < pressedUntil ? pressed : null }
            setState(prev => prev.id === next.id && prev.progress === next.progress && prev.pressed === next.pressed ? prev : next)
            raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
        return () => {
            cancelAnimationFrame(raf) 
            off()
        }
    }, [pointRef, dwellMs, confirmMode])

    return state
}

// Props that make an element a target and let CSS show its state: data-state="target" | "pressed", --p = dwell progress 0..1
export function gazeTarget(id: string, d: Dwell) {
    return {
        'data-gaze': id,
        'data-state': d.pressed === id ? 'pressed' : d.id === id ? 'target' : undefined,
        style: { '--p': d.id === id ? d.progress : 0 } as CSSProperties,
    }
}

// Stand-in for gaze: the mouse position, or null when it leaves the window.
export function useMousePoint() {
    const ref = useRef<Point | null>(null)
    useEffect(() => {
        const move = (e: MouseEvent) => { ref.current = { x: e.clientX, y: e.clientY } }
        const leave = () => { ref.current = null }
        window.addEventListener('mousemove', move)
        document.documentElement.addEventListener('mouseleave', leave)
        return () => {
            window.removeEventListener('mousemove', move)
            document.documentElement.removeEventListener('mouseleave', leave)
        }
    }, [])
    return ref
}
