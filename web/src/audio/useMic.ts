// useMic.ts

// Goal: The other person's side of the conversation. Listens (vad.ts), transcribes each utterance
// (/api/transcribe), and hands the text to the demo. Also owns mute, and the state MicToggle shows.

import { useEffect, useRef, useState } from 'react'
import { startVad } from './vad'
import { transcribe } from '../net/api'

export type MicState = 'starting' | 'listening' | 'hearing' | 'transcribing' | 'speaking' | 'muted' | 'error'

// After the computer stops talking, wait this long before listening again: the room still echoes briefly
const RESUME_AFTER_MS = 400

type Vad = Awaited<ReturnType<typeof startVad>>

export function useMic(onTranscript: (text: string) => void) {
    const [phase, setPhase] = useState<'starting' | 'listening' | 'hearing' | 'error'>('starting')
    const [working, setWorking] = useState(0)                // clips sent and not yet transcribed
    const [muted, setMuted] = useState(false)
    const [error, setError] = useState<string | null>(null)  // last problem, shown in the demo
    const [speaking, setSpeaking] = useState(false)          // the computer is reading a message aloud
    const vadRef = useRef<Vad | null>(null)
    const mutedRef = useRef(muted)
    const holdRef = useRef(false)                            // paused while speaking
    const resumeTimer = useRef(0)
    const cb = useRef(onTranscript)
    useEffect(() => { cb.current = onTranscript })           // always call the latest callback

    useEffect(() => {
        let cancelled = false
        let queue = Promise.resolve()
        startVad({
            onSpeechStart: () => setPhase('hearing'),
            onMisfire: () => setPhase('listening'),
            onSpeech: audio => {
                setPhase('listening')
                setWorking(n => n + 1)
                // one clip at a time, so transcripts appear in the order they were said
                queue = queue.then(async () => {
                    try {
                        const text = await transcribe(audio)
                        if (text && !cancelled) cb.current(text)
                        setError(null)
                    } catch (e) {
                        setError(e instanceof Error ? e.message : 'Transcription failed')
                    } finally {
                        setWorking(n => n - 1)
                    }
                })
            },
        })
            .then(vad => {
                if (cancelled) { vad.destroy(); return } // left the page while it was starting
                vadRef.current = vad
                if (mutedRef.current || holdRef.current) vad.pause() // muted or speaking before it finished starting
                setPhase('listening')
            })
            .catch(e => {
                if (cancelled) return
                setPhase('error')
                setError(e instanceof DOMException && e.name === 'NotAllowedError'
                    ? 'Microphone blocked: allow it in the address bar, then reload'
                    : 'Microphone unavailable')
            })
        return () => { cancelled = true; vadRef.current?.destroy(); vadRef.current = null }
    }, [])

    // muting pauses the detector: nothing is recorded or sent until unmuted
    const toggleMute = () => {
        const next = !mutedRef.current
        mutedRef.current = next
        setMuted(next)
        if (next) vadRef.current?.pause()
        else if (!holdRef.current) vadRef.current?.start()
        if (next && phase === 'hearing') setPhase('listening')
    }

    // While the computer reads a message aloud (speak.ts), stop listening, so its own voice
    // isn't transcribed as the other person. Call hold(true) when speech starts, hold(false) when it ends.
    const hold = (on: boolean) => {
        clearTimeout(resumeTimer.current)
        if (on) {
            holdRef.current = true
            setSpeaking(true)
            vadRef.current?.pause()
            if (phase === 'hearing') setPhase('listening')
            return
        }
        resumeTimer.current = window.setTimeout(() => {
            holdRef.current = false
            setSpeaking(false)
            if (!mutedRef.current) vadRef.current?.start()
        }, RESUME_AFTER_MS)
    }

    const state: MicState = phase === 'error' ? 'error' : muted ? 'muted' : speaking ? 'speaking'
        : phase === 'hearing' ? 'hearing' : working > 0 ? 'transcribing' : phase
    // the other person is talking, or what they said is still being written down
    const pending = !muted && !speaking && (phase === 'hearing' || working > 0)

    return { state, pending, error, toggleMute, hold }
}
