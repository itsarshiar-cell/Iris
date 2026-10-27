// QuickPhrases.tsx

// Goal: Common answers that are always one dwell away. Slot i is the gaze target "phrase:i";
// Demo sends (and speaks) phrases[i] right away. The list lives in settings.ts.

import { gazeTarget, type Dwell } from '../input/confirm'

export function QuickPhrases({ phrases, dwell }: { phrases: string[]; dwell: Dwell }) {
    return (
        <div className="phrases">
            {phrases.map((p, i) => (
                <div key={p} className="phrase" {...gazeTarget(`phrase:${i}`, dwell)}>{p}</div>
            ))}
        </div>
    )
}
