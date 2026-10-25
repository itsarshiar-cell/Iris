// Privacy.tsx

// Goal: "/privacy". What is and isn't collected.

// Planned:
// - Camera: processed in the browser, never uploaded
// - Mic: clips sent to the server for transcription, then discarded (not stored)
// - Transcript text is sent to an LLM for suggestions
// - The other person's voice is recorded: tell them / get consent
// - Calibration and settings stay in this browser (localStorage)

export function Privacy() {
    return <h1>Privacy</h1>
}