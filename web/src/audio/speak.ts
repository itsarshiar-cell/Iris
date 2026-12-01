// speak.ts

// Goal: Say the user's messages out loud with the browser's built-in voices (speechSynthesis),
// so the person they're talking to hears them. Runs entirely in the browser: no server, no key.

import { useEffect, useState } from 'react'

export type SpeakOptions = {
    voice: string | null   // a voice name from useVoices(); null = the browser's default
    rate: number           // 1 = normal speed
    onStart?: () => void   // e.g. pause the mic, so this voice isn't transcribed as "them"
    onEnd?: () => void
    onBlocked?: () => void // the browser refused: no click or key press on the page yet (see Demo's notice)
}

export function speak(text: string, { voice, rate, onStart, onEnd, onBlocked }: SpeakOptions) {
    if (typeof speechSynthesis === 'undefined' || !text.trim()) return
    const u = new SpeechSynthesisUtterance(text)
    const v = speechSynthesis.getVoices().find(v => v.name === voice)
    if (v) u.voice = v
    u.rate = rate
    u.onstart = () => onStart?.()
    u.onend = () => onEnd?.()
    u.onerror = e => { if (e.error === 'not-allowed') onBlocked?.(); onEnd?.() }
    speechSynthesis.speak(u) // queued after anything already being said
}

// The voices the browser offers, English first. Some browsers load them late, hence the event.
export function useVoices() {
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(
        () => typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices())
    useEffect(() => {
        if (typeof speechSynthesis === 'undefined') return
        const update = () => setVoices(speechSynthesis.getVoices())
        speechSynthesis.addEventListener('voiceschanged', update)
        return () => speechSynthesis.removeEventListener('voiceschanged', update)
    }, [])
    const english = voices.filter(v => v.lang.startsWith('en'))
    return english.length ? english : voices
}
