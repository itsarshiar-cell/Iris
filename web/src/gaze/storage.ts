import type { Model } from './calibration'
import { FEATURES } from './features'

const KEY = 'iris.calibration'

type Saved = {
    model: Model
    features: string[]  // e.g. ['1', 'ex', 'ey', ...]
    width: number       // window size when it was fitted
    height: number
    savedAt: number     // Date.now(), useful later for "calibrated 2 days ago"
}

// The names of the features currently in use
const featureNames = () => FEATURES.map(([name]) => name)


export function saveModel(model: Model) {
    const saved: Saved = {
        model,
        features: featureNames(),
        width: window.innerWidth,
        height: window.innerHeight,
        savedAt: Date.now(),
    }
    try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* this comment is needed */ }
}

export function loadModel(): Model | null {
    try {
        const saved: Saved | null = JSON.parse(localStorage.getItem(KEY) ?? 'null')
        if (!saved) return null
        if (saved.features.join() !== featureNames().join()) return null 
        if (saved.width !== window.innerWidth || saved.height !== window.innerHeight) return null 
        return saved.model
    } catch {
        return null // corrupted or unreadable
    }
}
