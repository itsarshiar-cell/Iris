// vad.ts

// Goal: Listen to the mic and hand over one audio clip per thing the other person says.

// Planned:
// - Wrap MicVAD from @ricky0123/vad-web (Silero VAD running in the browser)
// - onSpeechStart -> show a "listening..." bubble; onSpeechEnd(Float32Array @ 16 kHz) -> send to server
// - Drop clips that are too short (noise makes Whisper invent "Thank you." / "you")
// - pause() / resume(), so speak.ts can mute it while the computer is talking
// - getUserMedia audio with echoCancellation: true
