

import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useGaze } from '../gaze/gazeContext'
import { gazeFeatures, isBlinking, type EyeState } from '../gaze/features'
import { TARGETS, fit, type Sample } from '../gaze/calibration'
import { useSettings } from '../settings'

const COUNTDOWN_S = 3    // seconds of instructions before the first dot
const SETTLE_MS = 700    // the eyes need time to land on a new dot; nothing is recorded during this
const COLLECT_MS = 1000  // how long to record at each dot
const MIN_SAMPLES = 10   // fewer than this (face lost, blinking): show the same dot again

export function CalibrationScreen() {
    const { inputMode } = useSettings()
    const { eyeRef, setModel } = useGaze()
    const navigate = useNavigate()
    const [count, setCount] = useState(COUNTDOWN_S) // seconds left before the dots start
    const [dot, setDot] = useState(-1)              // index into TARGETS; -1 = still counting down

    useEffect(() => {
        if (inputMode !== 'gaze') return
        const samples: Sample[] = []
        let i = 0                                             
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
                const eye = eyeRef.current
                // the camera gives ~30 frames/s but this loop runs ~60 times/s: record each camera frame once
                if (t > SETTLE_MS && eye && eye !== last && !isBlinking(eye)) {
                    last = eye
                    samples.push({ f: gazeFeatures(eye), x: TARGETS[i].x * window.innerWidth, y: TARGETS[i].y * window.innerHeight })
                    got++
                }
                if (t > SETTLE_MS + COLLECT_MS) {
                    console.log('dot', i, 'samples', got, 'eye', eyeRef.current) // TEMP: debugging calibration
                    if (got >= MIN_SAMPLES) i++ // enough samples: next dot; otherwise show this one again
                    got = 0
                    dotStart = now
                    if (i === TARGETS.length) {
                        setModel(fit(samples))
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

    const target = dot >= 0 ? TARGETS[dot] : null
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--bg)' }}>
            {target ? (
                <div style={{
                    position: 'absolute', left: `${target.x * 100}%`, top: `${target.y * 100}%`,
                    width: 28, height: 28, borderRadius: '50%', transform: 'translate(-50%, -50%)',
                    background: 'var(--accent)', boxShadow: '0 0 0 8px var(--dwell-fill)',
                }} />
            ) : (
                <p style={{ position: 'absolute', top: '45%', width: '100%', textAlign: 'center', fontSize: 22 }}>
                    Keep your head still and look at each dot until it moves.<br />
                    Starting in {count}…
                </p>
            )}
        </div>
    )
}
