import { useEffect, useRef, useState } from 'react' //useEffect --> start camera + model, useRef --> reference to video and canvas elements, useState --> stores values that should redraw the screen when they change
import { EYES, eyeState, isBlinking, type EyeState, type Landmark } from '../gaze/features'
import { startFaceTracker } from '../gaze/faceTracker'

//Value of 0.1 moves the dot 60px
const SCALE = 600 // pixels per unit of ex/ey in the joystick box; tune it
const LY_SCALE = 90 // ly is roughly -1..1

const ZERO: EyeState = { ex: 0, ey: 0, eyc: 0, ly: 0, open: 0, blink: 0, yaw: 0, pitch: 0, hx: 0, hy: 0 }

export function GazeDebug() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [eye, setEye] = useState<EyeState | null>(null)

    useEffect(() => {
        const ac = new AbortController()
        let stop: (() => void) | undefined
        startFaceTracker(videoRef.current!, frame => {
            if (!frame) return setEye(null)
            drawEyes(canvasRef.current!, videoRef.current!, frame.lm)
            setEye(eyeState(frame.lm, frame.bs, frame.pose))
        }, ac.signal).then(s => { if (ac.signal.aborted) s(); else stop = s }) // unmounted while starting: stop right away
        return () => { ac.abort(); stop?.() }
    }, [])

    const { ex, ey, eyc, ly, open, blink, yaw, pitch, hx, hy } = eye ?? ZERO
    return (
        <div style ={{ display: 'flex', gap: 16 }}>
            {/* mirror video and canvas together so it feels like a mirror */}
            <div style ={{ position: 'relative', transform: 'scaleX(-1)' }}>
                <video ref={videoRef} playsInline muted style={{width: 640}} />
                <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: "100%" }} />
            </div>
            <div>
                <div style={{ position: 'relative', width: 200, height: 200, border: '1px solid #888'}}>
                    <div style={{ position: 'absolute', left: 99, top: 0, bottom: 0, width: 1, background: '#555'}} />
                    <div style={{ position: 'absolute', top: 99, left: 0, right: 0, height: 1, background: '#555'}} />
                    {/* -ex because the view is mirrored: the dot moves the way you look */}
                    <div style={{ position: 'absolute', width: 10, height: 10, borderRadius: 5, background: 'red',
                        left: 95 - ex*SCALE, top: 95 + ly*LY_SCALE }} />
                </div>
                <pre>{[
                    eye ? (isBlinking(eye) ? 'BLINK' : 'tracking') : 'no face',
                    `ex    = ${ex.toFixed(4)}`,
                    `ey    = ${ey.toFixed(4)}`,
                    `eyc   = ${eyc.toFixed(4)}`,
                    `ly    = ${ly.toFixed(4)}`,
                    `open  = ${open.toFixed(4)}`,
                    `blink = ${blink.toFixed(4)}`,
                    `yaw   = ${yaw.toFixed(4)}`,
                    `pitch = ${pitch.toFixed(4)}`,
                    `hx    = ${hx.toFixed(4)}`,
                    `hy    = ${hy.toFixed(4)}`,
                ].join('\n')}</pre>
            </div>
        </div>
    )
}

function drawEyes(cv: HTMLCanvasElement, video: HTMLVideoElement, lm: Landmark[]) {
  cv.width = video.videoWidth; cv.height = video.videoHeight
  const ctx = cv.getContext('2d')!
  const P = (i: number) => [lm[i].x * cv.width, lm[i].y * cv.height] as const
  const dot = (x: number, y: number, c: string, r = 2.5) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  for (const e of EYES) {
    const [ox, oy] = P(e.outer), [nx, ny] = P(e.inner), [cx, cy] = P(e.iris)
    const [tx, ty] = P(e.top), [bx, by] = P(e.bottom)
    const mx = (ox + nx) / 2, my = (ty + by) / 2
    ctx.strokeStyle = 'lime'; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(nx, ny); ctx.stroke()
    dot(ox, oy, 'lime'); dot(nx, ny, 'lime')
    dot(tx, ty, 'yellow'); dot(bx, by, 'yellow')
    dot(mx, my, 'cyan', 3)
    dot(cx, cy, 'red', 3)
    // offset vector, exaggerated 4x so small movements are visible
    ctx.strokeStyle = 'magenta'; ctx.beginPath(); ctx.moveTo(mx, my)
    ctx.lineTo(mx + (cx - mx) * 4, my + (cy - my) * 4); ctx.stroke()
  }
}
