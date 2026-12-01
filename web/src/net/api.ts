// api.ts

// Goal: Call the backend (the Vercel functions in web/api/), typed with protocol.ts.
// The backend only exists under `vercel dev` (locally) or on Vercel; with plain `npm run dev`
// these calls fail with a hint, and the rest of the demo keeps working.

import type { ErrorResponse, SuggestRequest, SuggestResponse, TranscribeResponse } from './protocol'

const TIMEOUT_MS = 15_000

async function post<T>(path: string, body: BodyInit, contentType: string, signal?: AbortSignal): Promise<T> {
    const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body,
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 404) throw new Error('Backend not running (start the site with `vercel dev`)')
    const data = await res.json().catch(() => null) as T | ErrorResponse | null
    if (!res.ok || !data) throw new Error((data as ErrorResponse | null)?.error ?? `Request failed (${res.status})`)
    return data as T
}

// One utterance (16 kHz samples, -1..1, from vad.ts) → what was said ('' if it was just noise)
export async function transcribe(audio: Float32Array) {
    const { text } = await post<TranscribeResponse>('/api/transcribe', encodeWav(audio), 'audio/wav')
    return text
}

// Next-word / phrase candidates, most likely first. Pass a signal to cancel a request that's no longer needed.
export async function suggest(req: SuggestRequest, signal?: AbortSignal) {
    const { candidates } = await post<SuggestResponse>('/api/suggest', JSON.stringify(req), 'application/json', signal)
    return candidates
}

// A WAV file: 44-byte header, then the samples as 16-bit integers (what Whisper expects, and half the size of floats)
function encodeWav(samples: Float32Array, sampleRate = 16000) {
    const buffer = new ArrayBuffer(44 + samples.length * 2)
    const v = new DataView(buffer)
    const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)) }
    text(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE')
    text(12, 'fmt '); v.setUint32(16, 16, true)  // format chunk, 16 bytes long
    v.setUint16(20, 1, true)                      // PCM
    v.setUint16(22, 1, true)                      // mono
    v.setUint32(24, sampleRate, true)
    v.setUint32(28, sampleRate * 2, true)         // bytes per second
    v.setUint16(32, 2, true)                      // bytes per sample
    v.setUint16(34, 16, true)                     // bits per sample
    text(36, 'data'); v.setUint32(40, samples.length * 2, true)
    for (let i = 0; i < samples.length; i++) {
        const s = Math.max(-1, Math.min(1, samples[i]))
        v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    }
    return new Blob([buffer], { type: 'audio/wav' })
}
