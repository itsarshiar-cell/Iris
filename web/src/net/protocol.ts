// protocol.ts

// Goal: The message types sent over the WebSocket, in one place.
// Keep in sync with server/main.py by hand.

// Planned:
// Text frames are JSON with a "type" field. Binary frames are always one utterance (Int16 PCM, 16 kHz).
//
// client -> server
//   { type: 'draft', text }   what the user is typing (debounced, for next-word suggestions)
//   { type: 'sent', text }    the user sent a message (so the server's history includes it)
//   <binary>                  audio of one thing the other person said
//
// server -> client
//   { type: 'transcript', id, text }
//   { type: 'suggestions', replies: string[], words?: string[] }
//   { type: 'status', state: 'transcribing' | 'idle' }
//   { type: 'error', message }
//
// - ClientMsg / ServerMsg union types
