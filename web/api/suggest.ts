// suggest.ts (Vercel function: POST /api/suggest)

// Goal: Ask Gemini for the next words / short phrases the user is likely to type, given the conversation
// and what they've typed so far. Runs on Vercel's servers, so GEMINI_API_KEY never reaches the browser.
// The browser (Chunk 5) calls this when the context changes (space, new transcript, sent message)
// and filters the candidates itself on every letter.

import type { ErrorResponse, SuggestRequest, SuggestResponse, Turn } from '../src/net/protocol.ts'

// The lightest model. GEMINI_MODEL in the environment overrides it (model names change between versions)
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`
const COUNT = 12          // candidates to ask for
const MAX_WORDS = 3       // per candidate
const MAX_TURNS = 40      // most recent turns sent to Gemini (the conversation is short; this is a safety cap)
const MAX_CHARS = 500     // per turn / per draft
const TIMEOUT_MS = 8_000

const SYSTEM = `You help a person who cannot speak hold a face-to-face conversation. They type their replies with
their eyes, one letter at a time, so every letter is slow. Predict what they will type next so they can pick it
instead of spelling it. Write as them: first person, natural spoken English, matching the requested tone.`

// Protects the free Gemini quota: at most LIMIT requests per minute from one visitor (approximate, per instance)
const LIMIT = 30
const hits = new Map<string, number[]>()
function overLimit(request: Request) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
    const now = Date.now()
    const recent = (hits.get(ip) ?? []).filter(t => now - t < 60_000)
    recent.push(now)
    hits.set(ip, recent)
    return recent.length > LIMIT
}

const reply = (body: SuggestResponse | ErrorResponse, status = 200) => Response.json(body, { status })

function buildPrompt({ history, text, partial, tone }: SuggestRequest) {
    const lines = history.map(t => `${t.from === 'me' ? 'Me' : 'Them'}: ${t.text}`).join('\n') || '(nothing yet)'
    const typed = `${text} ${partial}`.trim()
    return [
        `Conversation so far, oldest first:\n${lines}`,
        `What I have typed of my next message so far: "${typed}"`,
        `Tone: ${tone}`,
        `Give the ${COUNT} most likely continuations of what I'm typing, most likely first.`,
        `Each one is only the next 1 to ${MAX_WORDS} words, not the whole sentence. Mix single words and short phrases.`,
        partial
            ? `I'm in the middle of the word "${partial}": every continuation must start by completing that word.`
            : text ? 'Each continuation follows directly after what I typed.' : 'These are the first words of my reply.',
        'Return only a JSON array of strings.',
    ].join('\n\n')
}

// Keep only usable candidates: strings, short, no duplicates, matching the half-typed word
function clean(raw: unknown, partial: string) {
    if (!Array.isArray(raw)) return []
    const seen = new Set<string>()
    const out: string[] = []
    for (const c of raw) {
        if (typeof c !== 'string') continue
        const s = c.trim().replace(/^["']|["']$/g, '')
        const key = s.toLowerCase()
        if (!s || seen.has(key) || s.split(/\s+/).length > MAX_WORDS) continue
        if (partial && !key.startsWith(partial.toLowerCase())) continue
        seen.add(key)
        out.push(s)
    }
    return out.slice(0, COUNT)
}

export async function POST(request: Request) {
    const key = process.env.GEMINI_API_KEY
    if (!key) return reply({ error: 'GEMINI_API_KEY is not set on the server' }, 500)
    if (overLimit(request)) return reply({ error: 'Too many requests, wait a moment' }, 429)

    let body: SuggestRequest
    try {
        const b = await request.json() as Partial<SuggestRequest>
        body = {
            history: (Array.isArray(b.history) ? b.history : []).slice(-MAX_TURNS)
                .filter((t): t is Turn => (t?.from === 'me' || t?.from === 'them') && typeof t.text === 'string')
                .map(t => ({ from: t.from, text: t.text.slice(0, MAX_CHARS) })),
            text: String(b.text ?? '').slice(0, MAX_CHARS),
            partial: String(b.partial ?? '').slice(0, 40),
            tone: b.tone === 'polite' || b.tone === 'funny' ? b.tone : 'casual',
        }
    } catch {
        return reply({ error: 'Body must be JSON' }, 400)
    }

    try {
        const res = await fetch(URL, {
            method: 'POST',
            headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(TIMEOUT_MS),
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: SYSTEM }] },
                contents: [{ role: 'user', parts: [{ text: buildPrompt(body) }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                    responseSchema: { type: 'ARRAY', items: { type: 'STRING' } },
                    thinkingConfig: { thinkingLevel: 'low' }, // Gemini 3 thinks a lot by default; low = fast
                },
            }),
        })
        if (!res.ok) return reply({ error: `Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}` }, 502)
        const data = await res.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
        const out = data.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text ?? '').join('') ?? ''
        let parsed: unknown = []
        try { parsed = JSON.parse(out) } catch { parsed = out.match(/\[[\s\S]*\]/) ? JSON.parse(out.match(/\[[\s\S]*\]/)![0]) : [] }
        return reply({ candidates: clean(parsed, body.partial) })
    } catch {
        return reply({ error: 'Suggestions failed or timed out' }, 504)
    }
}
