// GazeDot.tsx

// Goal: Show where the point (mouse or gaze) is.
// Moves the element directly every frame instead of re-rendering through React.

import { useEffect, useRef, type RefObject } from 'react'
import type { Point } from '../input/confirm'

export function GazeDot({ pointRef }: { pointRef: RefObject<Point | null> }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        let raf = 0
        const loop = () => {
            const p = pointRef.current, el = ref.current!
            el.style.opacity = p ? '1' : '0'
            if (p) el.style.transform = `translate(${p.x}px, ${p.y}px)`
            raf = requestAnimationFrame(loop)
        }
        loop()
        return () => cancelAnimationFrame(raf)
    }, [pointRef])
    return <div ref={ref} className="gaze-dot" />
}
