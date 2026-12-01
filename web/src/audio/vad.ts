// vad.ts

// Goal: Listen to the mic and hand over one audio clip per thing the other person says.
// Wraps MicVAD from @ricky0123/vad-web: Silero VAD, a small speech-detection model running in the browser.
// The mic is opened with echo cancellation (the library's default), so the computer's own speech is reduced.

import { MicVAD } from '@ricky0123/vad-web'

// Like MediaPipe's, the model and runtime files load from a CDN. Keep the versions in step with package.json
const ASSETS = 'https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.31/dist/'
const ONNX = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/'

// Shorter than this is a cough, a click or a door: dropped, never sent (noise makes Whisper invent words)
export const MIN_SPEECH_MS = 400

export type VadCallbacks = {
    onSpeechStart: () => void                // they're talking (for "listening…")
    onSpeech: (audio: Float32Array) => void  // they finished: 16 kHz samples, -1..1
    onMisfire: () => void                    // it turned out to be too short to count
}

// Starts listening right away. The result has pause() (stop listening), start() (resume) and destroy().
export function startVad(cb: VadCallbacks) {
    return MicVAD.new({
        baseAssetPath: ASSETS,
        onnxWASMBasePath: ONNX,
        model: 'v5',
        minSpeechMs: MIN_SPEECH_MS,
        startOnLoad: true,
        onSpeechRealStart: cb.onSpeechStart, // "real": only once it's lasted MIN_SPEECH_MS, so noise doesn't flash the UI
        onSpeechEnd: cb.onSpeech,
        onVADMisfire: cb.onMisfire,
    })
}
