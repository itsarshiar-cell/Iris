// transcribe.ts (Vercel function: POST /api/transcribe)

// Goal: Turn one utterance of the other person (a WAV clip from audio/vad.ts) into text with Groq's Whisper.
// Runs on Vercel's servers, so GROQ_API_KEY never reaches the browser.
// Each file in api/ is deployed on its own, so the small rate limiter is repeated in suggest.ts on purpose.

import type { ErrorResponse, TranscribeResponse } from '../src/net/protocol.ts'

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'
const MODEL = 'whisper-large-v3-turbo'
const MAX_SECONDS = 15
const MAX_BYTES = 44 + 16000 * 2 * MAX_SECONDS // WAV header + 16 kHz 16-bit mono samples
const TIMEOUT_MS = 10_000

// What Whisper tends to invent from silence or noise (compared lowercase, without punctuation)
const HALLUCINATIONS = new Set(['you', 'thank you', 'thanks', 'thanks for watching', 'thank you for watching', 'bye'])

// Protects the free Groq quota: at most LIMIT requests per minute from one visitor.
// Kept in this function instance's memory, so it's approximate (Vercel may run several instances).
const LIMIT = 20
const hits = new Map<string, number[]>()
function overLimit(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
    const now = Date.now()
    const recent = (hits.get(ip) ?? []).filter(t => now - t < 60_000)
    recent.push(now)
    hits.set(ip, recent)
    return recent.length > LIMIT
}

const reply = (body: TranscribeResponse | ErrorResponse, status = 200) => Response.json(body, { status })

export async function POST(request: Request) {
    const key = process.env.GROQ_API_KEY
    if (!key) return reply({ error: 'GROQ_API_KEY is not set on the server' }, 500)
    if (overLimit(request)) return reply({ error: 'Too many requests, wait a moment' }, 429)

    const audio = await request.arrayBuffer()
    if (audio.byteLength <= 44) return reply({ text: '' }) // an empty WAV: nothing to transcribe
    if (audio.byteLength > MAX_BYTES) return reply({ error: `Clip longer than ${MAX_SECONDS} s` }, 413)

    // Groq's API takes the same multipart form as OpenAI's
    const form = new FormData()
    form.append('file', new Blob([audio], { type: 'audio/wav' }), 'clip.wav')
    form.append('model', MODEL)
    form.append('language', 'en')  // faster and more accurate than detecting the language
    form.append('response_format', 'json')
    form.append('temperature', '0')

    try {
        const res = await fetch(GROQ_URL, {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}` },
            body: form,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (!res.ok) return reply({ error: `Groq error ${res.status}: ${(await res.text()).slice(0, 200)}` }, 502)
        const { text = '' } = await res.json() as { text?: string }
        const clean = text.trim()
        const bare = clean.toLowerCase().replace(/[.,!?]/g, '').trim()
        return reply({ text: !bare || HALLUCINATIONS.has(bare) ? '' : clean })
    } catch {
        return reply({ error: 'Transcription failed or timed out' }, 504)
    }
}
