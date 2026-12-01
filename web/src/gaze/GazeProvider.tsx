

import { useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { startFaceTracker } from './faceTracker'
import { eyeState, gazeFeatures, isBlinking, type EyeState } from './features'
import { predict, type Model } from './calibration'
import { GazeContext } from './gazeContext'
import { useMousePoint, type Point } from '../input/confirm'
import { getSettings, useSettings } from '../settings'
import { createPointFilter } from './filter'
import { loadModel } from './storage'

const BLINK_REWIND_MS = 150
const BLINK_HOLD_MS = 100

export function GazeProvider() {
    const {inputMode} = useSettings()
    const videoRef = useRef<HTMLVideoElement>(null)
    const mouseRef = useMousePoint()
    const gazeRef = useRef<Point | null>(null)
    const blinkRef = useRef(false)
    const eyeRef = useRef<EyeState | null>(null)
    const [model, setModel] = useState<Model | null>(loadModel) 
    
    // the frame loop below runs for as long as the camera is on; it reads the model through
    // a ref so that calibrating doesn't restart the camera
    const modelRef = useRef(model)
    useEffect(() => { modelRef.current = model }, [model])

    // camera + MediaPipe, only in gaze mode
    useEffect(() => {
        if (inputMode !== 'gaze') return
        const ac = new AbortController()
        let stop: (() => void) | undefined
        const history: { t: number; p: Point }[] = [] 
        let holdUntil = 0   
        const smooth = createPointFilter(undefined, () => getSettings().filterBeta)                         
        startFaceTracker(videoRef.current!, frame => {
            if (!frame) { eyeRef.current = null; gazeRef.current = null; return } // no face
            const now = performance.now()
            const eye = eyeState(frame.lm, frame.bs, frame.pose)
            eyeRef.current = eye
            blinkRef.current = isBlinking(eye)

            if (blinkRef.current) {
                if (now >= holdUntil) {
                    const before = history.find(h => h.t >= now - BLINK_REWIND_MS)
                    if (before) gazeRef.current = before.p
                }
                holdUntil = now + BLINK_HOLD_MS 
                return
            }
            if (now < holdUntil) return 

            const m = modelRef.current
            if (!m) { gazeRef.current = null; return }
            const p = smooth(predict(m, gazeFeatures(eye)), now)
            gazeRef.current = p
            history.push({ t: now, p })
            while (history[0].t < now - 500) history.shift() 
        }, ac.signal)
            .then(s => { if (ac.signal.aborted) s(); else stop = s }) 
            .catch(err => console.error('Face tracker failed to start:', err)) // shown on screen in 8.4
        return () => { ac.abort(); stop?.(); gazeRef.current = null; eyeRef.current = null }
    }, [inputMode])

    const pointRef = inputMode === 'gaze' ? gazeRef : mouseRef

    return (
        <GazeContext.Provider value={{ pointRef, blinkRef, eyeRef, model, setModel }}>
            {/* the camera feed MediaPipe reads; not shown on screen */}
            <video ref={videoRef} playsInline muted
                style={{ position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
            <Outlet />
        </GazeContext.Provider>
    )
}
