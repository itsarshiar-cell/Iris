// GazeDot.tsx

// Goal: Show where the point (mouse or gaze) is: a dot, and a ring that fills while it dwells on a target
// (the same cursor as the hero's). Moves the element directly every frame instead of re-rendering through React.

import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { Point } from '../input/confirm'

type Props = {
    pointRef: RefObject<Point | null>
    progress?: number // dwell progress on the current target, 0..1 (useDwell's progress)
}

export function GazeDot({ pointRef, progress = 0 }: Props) {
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
    return (
        <div ref={ref} className="gaze-cursor" style={{ '--p': progress } as CSSProperties} aria-hidden="true">
            <svg viewBox="-22 -22 44 44">
                <circle r="17" className="gaze-cursor-track" />
                {/* pathLength 1 so the dash offset is just 1 - progress; rotate so it fills from the top */}
                <circle r="17" pathLength="1" transform="rotate(-90)" className="gaze-cursor-ring" />
                <circle r="5" className="gaze-cursor-point" />
            </svg>
        </div>
    )
}
