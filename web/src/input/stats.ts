// stats.ts

// Goal: Measure typing speed and keystrokes saved in the demo, for the numbers on Home (Numbers.tsx).
// Each sent message is one run; results go to the console with a running average.

type Run = { chars: number; selections: number; ms: number; suggestionsShown: boolean }

const runs: Run[] = []
let start: number | null = null   // first selection of the message being typed
let selections = 0

// Call on every dwell selection (keys, suggestions, delete, shift... everything that costs a look).
export function countSelection() {
    start ??= performance.now()
    selections++
}

// Call when a message is sent. suggestionsShown = whether the suggestion bar was visible.
export function finishMessage(text: string, suggestionsShown: boolean) {
    if (start === null) return
    const run = { chars: text.length, selections, ms: performance.now() - start, suggestionsShown }
    start = null; selections = 0
    if (run.chars < 2) return
    runs.push(run)

    // Standard text-entry measure: a "word" is 5 characters, timed from the first to the last entry
    const wpm = (r: Run) => (r.chars - 1) / 5 / (r.ms / 60000)
    const saved = (r: Run) => 1 - r.selections / r.chars
    const same = runs.filter(r => r.suggestionsShown === suggestionsShown) // never average with and without together
    const avg = (f: (r: Run) => number) => same.reduce((s, r) => s + f(r), 0) / same.length
    console.log(
        `[iris] ${suggestionsShown ? 'with' : 'without'} suggestions: ${wpm(run).toFixed(1)} wpm, ` +
        `${run.selections} selections for ${run.chars} chars (${(saved(run) * 100).toFixed(0)}% saved). ` +
        `Average over ${same.length} messages: ${avg(wpm).toFixed(1)} wpm, ${(avg(saved) * 100).toFixed(0)}% saved`)
}
