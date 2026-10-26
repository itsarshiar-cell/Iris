// SuggestionBar.tsx

// Goal: Three word / short-phrase suggestions above the keyboard. Slot i is the gaze target "sug:i".

import { gazeTarget, type Dwell } from '../input/confirm'

export function SuggestionBar({ labels, dwell }: { labels: string[]; dwell: Dwell }) {
    return (
        <div className="suggestions">
            {[0, 1, 2].map(i => labels[i]
                ? <div key={i} className="suggestion" {...gazeTarget(`sug:${i}`, dwell)}>{labels[i]}</div>
                : <div key={i} className="suggestion" />)}
        </div>
    )
}
