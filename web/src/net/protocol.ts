// protocol.ts

// Goal: The shapes of the requests and responses between the browser (net/api.ts) and the
// backend (the Vercel functions in web/api/). Both sides import these types, so they can't drift apart.

export type Tone = 'casual' | 'polite' | 'funny' // placeholder list, decided in 5.8

// One line of the conversation
export type Turn = { from: 'them' | 'me'; text: string }

// POST /api/transcribe
// Request body: one utterance of the other person as a WAV file (16 kHz, mono, 16-bit), Content-Type audio/wav
export type TranscribeResponse = { text: string } // '' when it was only noise

// POST /api/suggest
export type SuggestRequest = {
    history: Turn[]  // the conversation so far, oldest first
    text: string     // the user's completed words so far
    partial: string  // the half-typed word ('' unless asking to complete a word, PLAN 5.6)
    tone: Tone
}
export type SuggestResponse = { candidates: string[] } // next words / short phrases, most likely first

// Any endpoint, when something goes wrong (with a 4xx/5xx status)
export type ErrorResponse = { error: string }
