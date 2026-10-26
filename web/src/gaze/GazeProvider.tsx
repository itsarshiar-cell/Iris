

import { useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { startFaceTracker } from './faceTracker'
import { eyeState, gazeFeatures, isBlinking, type EyeState } from './features'
import { predict, type Model } from './calibration'
import { GazeContext } from './gazeContext'
import { useMousePoint, type Point } from '../input/confirm'
import { useSettings } from '../settings'

export function GazeProvider() {
    const { inputMode } = useSettings()
    const videoRef = useRef<HTMLVideoElement>(null)
    const mouseRef = useMousePoint()
    const gazeRef = useRef<Point | null>(null)
    const blinkRef = useRef(false)
    const eyeRef = useRef<EyeState | null>(null)
    const [model, setModel] = useState<Model | null>(null)

    // the frame loop below runs for as long as the camera is on; it reads the model through
    // a ref so that calibrating doesn't restart the camera
    const modelRef = useRef(model)
    useEffect(() => { modelRef.current = model }, [model])

    // camera + MediaPipe, only in gaze mode
    useEffect(() => {
        if (inputMode !== 'gaze') return
        const ac = new AbortController()
        let stop: (() => void) | undefined
        startFaceTracker(videoRef.current!, frame => {
            if (!frame) { eyeRef.current = null; gazeRef.current = null; return } // no face
            const eye = eyeState(frame.lm, frame.bs)
            eyeRef.current = eye
            blinkRef.current = isBlinking(eye)
            if (blinkRef.current) return // keep the last point while the eyes are closed
            const m = modelRef.current
            gazeRef.current = m ? predict(m, gazeFeatures(eye)) : null
        }, ac.signal)
            .then(s => { if (ac.signal.aborted) s(); else stop = s }) // left the page while starting: stop now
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
