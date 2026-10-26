// gazeTyping.ts

// Goal: The "typed by a gaze dot" animation, shared by Hero (wall text) and About (title).
// The caller renders the letters (all hidden) and a dot + ring, measures where each dwell lands, then calls typeWithGaze.

// Seconds from one letter landing to the next: the dot hops over, then dwells until its ring fills
const TYPE_LETTER = 0.1     // next letter in the same word
const TYPE_SPACE = 0.2      // first letter of the next word: a longer hop
const TYPE_LINE = 0.25      // first letter of the next line
const TYPE_BEAT = 1.0       // the pause before the punchline
const TYPE_JITTER = 0.02    // ± random, so the rhythm feels human
// Share of each gap spent hopping (the rest is the dwell)
const HOP_SHARE = 0.35
// Words longer than this many letters + 1 are "predicted": type this many, then the rest appears at once, like iris's suggestions
const PREDICT_AFTER = 2
// How long the dot takes to fade after the last letter (seconds)
const DOT_FADE = 0.4

// beat = pause before this line, for the punchline
export type TypedLine = { text: string; beat?: boolean }

// One dwell of the gaze dot: at `at` seconds after typing starts, letters [from, to) appear.
// x, y = center of letter `from`, where the dot dwells; the caller fills these in once the font has loaded.
export type Key = { at: number; from: number; to: number; x: number; y: number }

export const ease = (p: number) => p * p * (3 - 2 * p)  // smoothstep: eases in and out

// Letter indexes count spaces but not line breaks, so they match one hidden element per character, line after line
export function buildKeys(lines: TypedLine[]): Key[] {
    const keys: Key[] = []
    let t = 0
    let i = 0  // index of the current letter across the whole text (spaces included, line breaks not)
    lines.forEach((line, l) => {
        line.text.split(' ').forEach((word, w) => {
            if (w > 0) i += 1  // the space
            const typed = word.length > PREDICT_AFTER + 1 ? PREDICT_AFTER : word.length
            for (let c = 0; c < typed; c++) {
                const gap = c > 0 ? TYPE_LETTER
                    : w > 0 ? TYPE_SPACE
                    : l === 0 ? TYPE_LETTER
                    : line.beat ? TYPE_BEAT
                    : TYPE_LINE
                t += gap + (Math.random() * 2 - 1) * TYPE_JITTER
                const last = c === typed - 1
                keys.push({ at: t, from: i + c, to: last ? i + word.length : i + c + 1, x: 0, y: 0 })
            }
            i += word.length
        })
    })
    return keys
}

// Runs the typing: moves the dot (an SVG <g>, via transform) between the keys, fills the ring (pathLength 1) while it dwells,
// and calls showUpTo(n) to reveal letters [0, n). onDone runs once the dot has faded. Returns a cancel function.
export function typeWithGaze(
    keys: Key[],
    dot: SVGGElement,
    ring: SVGCircleElement,
    showUpTo: (n: number) => void,
    onDone?: () => void,
) {
    let k = 0       // the key the dot is hopping to / dwelling on
    let raf = 0
    const start = performance.now()

    const type = (now: number) => {
        const t = (now - start) / 1000
        while (k < keys.length && keys[k].at <= t) showUpTo(keys[k++].to)

        if (k === keys.length) {
            const fade = (t - keys[k - 1].at) / DOT_FADE
            dot.style.opacity = String(Math.max(1 - fade, 0))
            if (fade < 1) raf = requestAnimationFrame(type)
            else onDone?.()
            return
        }

        // Hop from the last letter to this one, then fill the ring while dwelling on it
        const key = keys[k]
        const prev = keys[k - 1] ?? key
        const from = k > 0 ? prev.at : 0
        const p = (t - from) / (key.at - from)
        const hop = ease(Math.min(p / HOP_SHARE, 1))
        const dwell = Math.max((p - HOP_SHARE) / (1 - HOP_SHARE), 0)
        dot.setAttribute('transform', `translate(${prev.x + (key.x - prev.x) * hop} ${prev.y + (key.y - prev.y) * hop})`)
        ring.style.strokeDashoffset = String(1 - dwell)
        raf = requestAnimationFrame(type)
    }

    dot.style.opacity = '1'
    raf = requestAnimationFrame(type)
    return () => cancelAnimationFrame(raf)
}
