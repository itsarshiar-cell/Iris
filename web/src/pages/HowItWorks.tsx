// HowItWorks.tsx

// Goal: The "How it works" section of Home (#how-it-works). The README's pipeline explanation, written for non-programmers.

// Planned:
// - Webcam -> MediaPipe -> features -> calibration -> keyboard, with simple diagrams
// - Conversation side: mic -> VAD -> Whisper -> context-aware suggestions -> speech
// - Limits: accuracy, lighting, keeping the head still

import { Section } from '../site/Section.tsx'

export function HowItWorks() {
    return <Section id="how-it-works" title="How it works">{null}</Section>
}