// speak.ts

// Goal: Say the user's sent messages out loud, so the person they're talking to can hear them.

// Planned:
// - speak(text) using the browser's speechSynthesis
// - Voice and rate come from settings
// - Pause vad.ts while speaking and resume on end, otherwise the mic picks up the computer
//   and transcribes the user's own reply as "them"
// - "Speak again" for the last message
