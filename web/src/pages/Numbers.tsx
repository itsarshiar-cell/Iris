// Numbers.tsx

// Goal: The measured numbers on Home (#numbers): how accurate and how fast iris is (PLAN 11.3).

// Each value stays null until it has really been measured; the section only shows the ones that have,
// and stays hidden until there's at least one. Never put an estimate here.

import { Section } from '../site/Section.tsx'

const NUMBERS: { value: string | null; label: string; how: string }[] = [
    { value: null, label: 'average gaze error', how: 'validate.ts, on dots not used for calibration' },
    { value: null, label: 'words per minute', how: 'with suggestions' },
    { value: null, label: 'words per minute', how: 'without suggestions' },
    { value: null, label: 'keystrokes saved', how: 'by suggestions' },
]

export function Numbers() {
    const measured = NUMBERS.filter(n => n.value !== null)
    if (measured.length === 0) return null

    return (
        <Section id="numbers">
            <h3 className="text-5xl mb-6">By the numbers</h3>
            <dl className="numbers-grid">
                {measured.map(n => (
                    <div key={n.label + n.how}>
                        <dt>{n.label}<span>{n.how}</span></dt>
                        <dd>{n.value}</dd>
                    </div>
                ))}
            </dl>
        </Section>
    )
}
