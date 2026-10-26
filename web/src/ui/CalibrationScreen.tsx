// CalibrationScreen.tsx

// Goal: "/calibrate". Show dots one at a time, record the eye features while the user looks
// at each one, then fit the calibration model, save it and go to the demo.
// Styles: the "calibration" section of App.css.

import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useGaze } from '../gaze/gazeContext'
import { FEATURES, MIN_SPREAD, gazeFeatures, isBlinking, type EyeState } from '../gaze/features'
import { TARGETS, fit, predict, spread, type Model, type Sample } from '../gaze/calibration'
import { VALIDATION_TARGETS, score, type Hit } from '../gaze/validate'
import { saveModel } from '../gaze/storage'
import { useSettings } from '../settings'
import '../App.css'

const COUNTDOWN_S = 3    // seconds of instructions before the first dot
const SETTLE_MS = 650    // the eyes need time to land on a new dot; nothing is recorded during this
const COLLECT_MS = 900   // how long to record at each dot
const MIN_SAMPLES = 10   // fewer than this (face lost, blinking): show the same dot again

// Calibration dots first, then validation dots that are scored against the fitted model
const DOTS = [...TARGETS, ...VALIDATION_TARGETS]

export function CalibrationScreen() {
    const { inputMode } = useSettings()
    const { eyeRef, setModel } = useGaze()
    const navigate = useNavigate()
    const [count, setCount] = useState(COUNTDOWN_S) // seconds left before the dots start
    const [dot, setDot] = useState(-1)              // index into DOTS; -1 = still counting down
    const ringRef = useRef<SVGCircleElement>(null)  // the ring around the dot, filled while recording

    useEffect(() => {
        if (inputMode !== 'gaze') return
        const samples: Sample[] = []
        const hits: Hit[] = []
        let model: Model | null = null                        // fitted once the calibration dots are done
        let i = 0                                             // current dot
        let dotStart = performance.now() + COUNTDOWN_S * 1000 // when the current dot appeared
        let got = 0                                           // samples recorded at the current dot
        let last: EyeState | null = null
        let raf = 0

        const loop = (now: number) => {
            if (now < dotStart) {
                setCount(Math.ceil((dotStart - now) / 1000))
            } else {
                setDot(i)
                const t = now - dotStart
                // fill the ring while recording; set directly on the element, since this runs every frame
                const recorded = Math.min(Math.max((t - SETTLE_MS) / COLLECT_MS, 0), 1)
                ringRef.current?.style.setProperty('stroke-dashoffset', String(1 - recorded))

                const eye = eyeRef.current
                // the camera gives ~30 frames/s but this loop runs ~60 times/s: record each camera frame once
                if (t > SETTLE_MS && eye && eye !== last && !isBlinking(eye)) {
                    last = eye
                    const f = gazeFeatures(eye)
                    const tx = DOTS[i].x * window.innerWidth, ty = DOTS[i].y * window.innerHeight
                    if (model) {
                        const p = predict(model, f)
                        hits.push({ px: p.x, py: p.y, tx, ty })
                    } else {
                        samples.push({ f, x: tx, y: ty })
                    }
                    got++
                }
                if (t > SETTLE_MS + COLLECT_MS) {
                    if (got >= MIN_SAMPLES) i++ // enough samples: next dot; otherwise show this one again
                    got = 0
                    dotStart = now
                    if (i === TARGETS.length && !model) {
                        // head-pose features only count if the head actually moved during calibration (MIN_SPREAD in features.ts)
                        const use = FEATURES.map(([name], f) => !(name in MIN_SPREAD) || spread(samples, f) >= MIN_SPREAD[name])
                        console.info('Calibration features used:', FEATURES.filter((_, f) => use[f]).map(([name]) => name).join(', '))
                        model = fit(samples, use)
                    }
                    if (i === DOTS.length && model) {
                        const s = score(hits)
                        console.log(`[iris] gaze error: mean ${s.mean.toFixed(0)} px (x ${s.meanX.toFixed(0)}, y ${s.meanY.toFixed(0)}), worst ${s.worst.toFixed(0)} px, ${s.frames} frames, screen ${window.innerWidth}x${window.innerHeight}`)
                        setModel(model)   // use it now (GazeProvider starts predicting)
                        saveModel(model)  // and remember it for the next visit
                        navigate('/demo', { replace: true })
                        return
                    }
                }
            }
            raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(raf)
    }, [inputMode, eyeRef, setModel, navigate])

    // calibration only means something in gaze mode
    if (inputMode !== 'gaze') return <Navigate to="/demo" replace />

    const target = dot >= 0 ? DOTS[dot] : null
    return (
        <div className="calibration">
            {target ? (
                <>
                    {/* glides from dot to dot (CSS transition on left/top), so the eyes can follow it */}
                    <div className="calibration-target" style={{ left: `${target.x * 100}%`, top: `${target.y * 100}%` }}>
                        <svg viewBox="-30 -30 60 60" aria-hidden="true">
                            <circle r="24" className="calibration-track" />
                            {/* pathLength 1: the dash offset runs 1 (empty) .. 0 (full); rotate so it fills from the top */}
                            <circle ref={ringRef} r="24" pathLength="1" transform="rotate(-90)" className="calibration-ring" />
                            <circle r="6" className="calibration-point" />
                        </svg>
                    </div>
                    <div className="calibration-progress" aria-label={`Dot ${dot + 1} of ${DOTS.length}`}>
                        <span style={{ width: `${(dot / DOTS.length) * 100}%` }} />
                    </div>
                </>
            ) : (
                <div className="calibration-intro">
                    <span className="calibration-heading">Calibration</span>
                    <h1>Follow the dot with your eyes</h1>
                    {/* natural head movement on purpose: it lets calibration learn how head movement shifts the gaze */}
                    <p>
                        Look at the center of each dot the way you naturally would.
                        You don't need to hold your head still.
                        The ring fills while it learns, then the dot moves on. It takes under a minute.
                    </p>
                    <span className="calibration-count">{count}</span>
                </div>
            )}
        </div>
    )
}
