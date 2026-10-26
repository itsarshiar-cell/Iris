// Privacy.tsx

// Goal: The "Privacy" section of Home (#privacy). What is and isn't collected.

// Planned:
// - Camera: processed in the browser, never uploaded
// - Mic: clips sent to the server for transcription, then discarded (not stored)
// - Transcript text is sent to an LLM for suggestions
// - The other person's voice is recorded: tell them / get consent
// - Calibration and settings stay in this browser (localStorage)
// - Name the speech-to-text and LLM providers and what they keep, once chosen (PLAN 9.5)

import { Section } from '../site/Section.tsx'

// Filler answers from the plan above; reword once the providers are picked
const QUESTIONS = [
    { q: 'Does my camera video leave my computer?', a: 'No. Eye tracking runs in your browser and the video is never uploaded.' },
    { q: 'What happens to what I hear?', a: 'Short audio clips are sent to our server to turn speech into text, then discarded.' },
    { q: 'Where do the suggestions come from?', a: 'The conversation text is sent to an AI model, which suggests replies.' },
    { q: 'Should I tell the person I\'m talking to?', a: 'Yes. iris listens to their voice, so let them know and get their consent.' },
    { q: 'What is saved?', a: 'Only your calibration and settings, and only in this browser.' },
]

export function Privacy() {
    return (
        <Section id="privacy">
            <h3 className="text-5xl mb-6">Privacy</h3>
            <div className="privacy-list">
                {/* native dropdowns: the browser handles open/close and keyboard; the shared name keeps one open at a time */}
                {QUESTIONS.map(({ q, a }) => (
                    <details key={q} name="privacy">
                        <summary>{q}</summary>
                        <p className="font-catamaran text-lg">{a}</p>
                    </details>
                ))}
            </div>
        </Section>
    )
}
