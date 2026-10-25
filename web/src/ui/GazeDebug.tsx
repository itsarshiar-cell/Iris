import { useEffect, useRef, useState } from 'react' //useEffect --> start camera + model, useRef --> reference to video and canvas elements, useState --> stores values that should redraw the screen when they change
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision' //FilesetResolver loads WebAssembly runtime, MediaPipe's compiled C++ code, FaceLandmarker is the model that finds the 478 face points
import { EYES, gazeFeatures } from '../gaze/features' 

type LM = { x: number; y: number }[]

//Value of 0.1 moves the dot 60px
const SCALE = 600 // pixels per unit of ex/ey in the joystick box; tune it
const LY_SCALE = 90 // ly is roughtly -1..1

export function GazeDebug() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [feat, setFeat] = useState<number[]>([])

    useEffect(() => {
        let cancelled = false, raf = 0
        let landmarker: FaceLandmarker | undefined
        let stream: MediaStream | undefined
        ;(async () => {
            const files = await FilesetResolver.forVisionTasks(
                'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm') // match package.json
            landmarker = await FaceLandmarker.createFromOptions(files, {
                baseOptions: { modelAssetPath: 
                    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' },
                runningMode: 'VIDEO', numFaces: 1,
                outputFaceBlendshapes: true,
            })
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); landmarker.close(); return }
        const video = videoRef.current! 
        video.srcObject = stream 
        await video.play()
        const loop = () => {
            const res = landmarker!.detectForVideo(video, performance.now())
            const lm = res.faceLandmarks[0], bs = res.faceBlendshapes[0]?.categories
            if (lm) { drawEyes(canvasRef.current!, video, lm); setFeat(gazeFeatures(lm, bs)) }
            raf = requestAnimationFrame(loop)
        }
        loop()
    })()
    return () => {
        cancelled = true
        cancelAnimationFrame(raf)
        stream?.getTracks().forEach(t => t.stop())
        landmarker?.close()
    }
}, [])

const [, ex = 0, ey = 0, ly = 0] = feat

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
                <div style={{ position: 'absolute', top: 99, left: 0, right: 0, height: 1, background: '#555'}} />                {/* -ex because the view is mirrored: the dot moves the way you look */}
                <div style={{ position: 'absolute', width: 10, height: 10, borderRadius: 5, background: 'red',
                    left: 95 - ex*SCALE, top: 95 + ly*LY_SCALE }} />
            </div>
            <pre>{`ex = ${ex.toFixed(4)}\ney = ${ey.toFixed(4)}\nly = ${ly.toFixed(4)}`}</pre>
        </div>
    </div>
    )
}

function drawEyes(cv: HTMLCanvasElement, video: HTMLVideoElement, lm: LM) {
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