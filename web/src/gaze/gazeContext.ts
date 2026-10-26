

import { createContext, useContext, type RefObject } from 'react'
import type { Point } from '../input/confirm'
import type { EyeState } from './features'
import type { Model } from './calibration'

export type Gaze = {
    pointRef: RefObject<Point | null>    // where the user is pointing, in viewport pixels; null = nowhere
    blinkRef: RefObject<boolean>         // true while the eyes are closed (gaze mode only)
    eyeRef: RefObject<EyeState | null>   // latest eye measurements; null = no face (gaze mode only)
    model: Model | null                  // the calibration; null = not calibrated yet
    setModel: (m: Model | null) => void
}

export const GazeContext = createContext<Gaze | null>(null)

export function useGaze() {
    const gaze = useContext(GazeContext)
    if (!gaze) throw new Error('useGaze() must be used inside <GazeProvider>')
    return gaze
}
