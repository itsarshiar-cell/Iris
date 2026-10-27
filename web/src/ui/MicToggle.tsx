// MicToggle.tsx

// Goal: Show what the mic is doing, and mute / unmute it by gaze (target id "mic").
// The state comes from useMic (audio/useMic.ts); Demo turns a "mic" selection into toggleMute().

import { Mic, MicOff } from 'lucide-react'
import { gazeTarget, type Dwell } from '../input/confirm'
import type { MicState } from '../audio/useMic'

const LABELS: Record<MicState, string> = {
    starting: 'Starting mic…',
    listening: 'Listening',
    hearing: 'Hearing them…',
    transcribing: 'Writing it down…',
    speaking: 'Speaking…', // the mic is paused meanwhile
    muted: 'Mic off',
    error: 'No mic',
}

export function MicToggle({ state, dwell }: { state: MicState; dwell: Dwell }) {
    const off = state === 'muted' || state === 'error'
    return (
        // data-mic lets App.css style each state (e.g. a pulsing icon while hearing)
        <div className="demo-button mic-toggle" data-mic={state} {...gazeTarget('mic', dwell)}>
            {off ? <MicOff aria-hidden /> : <Mic aria-hidden />}
            {LABELS[state]}
        </div>
    )
}
