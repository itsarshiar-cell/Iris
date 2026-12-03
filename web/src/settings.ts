// settings.ts

// Goal: User preferences, saved per browser. There is one shared copy: every component
// that calls useSettings() sees the same values and re-renders when one changes.

import { useSyncExternalStore } from 'react'
import { DWELL_MS } from './input/confirm'
import { BETA } from './gaze/filter'
import type { Tone } from './net/protocol'

export type Settings = {
    dwellMs: number                         // how long to look at a key to select it
    inputMode: 'gaze' | 'mouse'
    readAloud: boolean                      // speak sent messages
    voice: string | null                    // browser voice name; null = the browser's default
    rate: number                            // speech speed, 1 = normal
    tone: Tone
    filterBeta: number                      // gaze smoothing (filter.ts); tuned with the slider on /debug
    phrases: string[]                       // quick phrases, sent and spoken with one dwell
    confirmMode: 'dwell' | 'switch'         // dwell = look and wait; switch = press space to confirm (emg stand in)
}

const DEFAULTS: Settings = {
    dwellMs: DWELL_MS,
    inputMode: 'mouse',  
    readAloud: true,
    voice: null,
    rate: 1,
    tone: 'casual',
    filterBeta: BETA,
    phrases: ['Yes', 'No', 'One moment', 'Can you repeat that?'],
    confirmMode: 'dwell',
}

const KEY = 'iris.settings'

function load(): Settings {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
        return { ...DEFAULTS, ...saved } 
    } catch {
        return DEFAULTS 
    }
}

let current = load()
const listeners = new Set<() => void>()


export function updateSettings(change: Partial<Settings>) {
    current = { ...current, ...change }
    try { 
        localStorage.setItem(KEY, JSON.stringify(current)) 
    } catch {/*empty on purpose */}
    listeners.forEach(l => l())
}

// The current values without subscribing, for code that runs every frame outside React
export const getSettings = () => current

function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

export function useSettings() {
    return useSyncExternalStore(subscribe, () => current)
}
