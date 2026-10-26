// Privacy.tsx

// Goal: The "Privacy" section of Home (#privacy). What is and isn't collected.

// Planned:
// - Name the speech-to-text provider once Chunk 3 picks it (set STT below), and what it and Gemini keep (PLAN 9.5)

import { Section } from '../site/Section.tsx'

// Who turns speech into text, as it should read in a sentence ("sent to ___").
// null until Chunk 3 picks one; the answer below falls back to "our server".
const STT: string | null = null

const QUESTIONS = [
    { q: 'Does my camera video leave my computer?', a: 'No. Eye tracking runs in your browser and the video is never uploaded.' },
    {
        q: 'What happens to what I hear?',
        a: `While the mic is on, each thing the other person says is sent to ${STT ?? 'our server'} to be turned into text. The audio isn't stored.`,
    },
    {
        q: 'Should I tell the person I\'m talking to?',
        a: 'Yes, before you start. While the mic is on, iris records and transcribes their voice. Ask if they\'re okay with it, and turn the mic off if they aren\'t. In some places recording someone without their consent is against the law.',
    },
    { q: 'Where do the suggestions come from?', a: 'The conversation so far and what you\'ve typed are sent to Google\'s Gemini, which suggests the next word or phrase.' },
    { q: 'What is saved?', a: 'Your chats, calibration and settings, only in this browser. There are no accounts, and clearing your browser data deletes them.' },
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
