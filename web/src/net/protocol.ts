// protocol.ts

// Goal: The messages sent over the WebSocket, in one place. This is the contract between
// the browser and the server. Keep server/main.py in sync with it by hand: change both together.

// Text frames are JSON with a "type" field (the types below).
// Binary frames are always one utterance of the other person: Int16 PCM, 16 kHz, mono.
// Binary frames aren't JSON, so they have no type here.

export type Tone = 'casual' | 'polite' | 'funny' // placeholder list, decided in 5.8

export type Turn = { from: 'them' | 'me'; text: string }

// browser -> server
export type ClientMsg =
    // the user's draft changed in a way that needs new suggestions
    // text: the completed words so far; partial: the half-typed word (only for 5.6, otherwise '')
    // id: increases with each request, so old answers can be ignored
    | { type: 'draft'; id: number; text: string; partial: string; tone: Tone }
    // the user sent a message (so the server's history includes it)
    | { type: 'sent'; text: string }
    // a saved conversation was reopened: here is its history so far
    | { type: 'resume'; history: Turn[] }

// server -> browser
export type ServerMsg =
    // the other person's words, transcribed
    | { type: 'transcript'; id: number; text: string }
    // next words / short phrases, most likely first; id = the draft request they answer
    | { type: 'suggestions'; id: number; candidates: string[] }
    // what the server is busy with (for the mic indicator)
    | { type: 'status'; state: 'transcribing' | 'idle' }
    | { type: 'error'; message: string }
