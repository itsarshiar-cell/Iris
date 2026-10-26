// suggest.ts

// Goal: Placeholder word and phrase suggestions until the server provides real ones.
// Looks at the last word or two before the cursor and offers 1–3 word continuations,
// learned from a small list of common chat phrases plus the conversation so far.

// Common words, roughly most frequent first
const WORDS = [...new Set(`
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she
or an will my one all would there their what so up out if about who get which go me when make can like time no
just him know take people into year your good some could them see other than then now look only come its over
think also back after use two how our work first well way even new want because any these give day most us
is are was were been has had did does going thanks thank yes okay sure maybe later today tomorrow tonight
morning afternoon evening week weekend coffee lunch dinner meet meeting call text talk home work school class
table tables time sounds great love miss see soon here there where why what when how much many please sorry
again still already almost always never sometimes really very little big small long short right left help
need needs grab grabbing let lets free busy late early ready leaving leave come coming wait waiting minute
minutes hour hours place places drive driving walk walking food eat eating hungry tired fine nice cool awesome
`.trim().split(/\s+/))]

// Short chat phrases. A suggestion never runs past the end of its line, so keep each line a natural unit.
const PHRASES = `
sounds good
sounds great
sounds like a plan
see you soon
see you later
see you there
see you tomorrow
talk to you later
thank you
thank you so much
thanks so much
no problem
no worries
of course
i think so
i don't think so
i don't know
i'm not sure
i'm on my way
i'm running late
i'll be there soon
i'll let you know
i need to go
i need a minute
i would love to
i love you
i miss you
let me know
let me think
on my way
how are you
how was your day
what time works
what do you think
what about you
are you free
are you coming
can you help me
can you call me
can we talk later
do you want to
did you get my message
that sounds fun
that works for me
that's fine
that's great
works for me
me too
yes please
no thanks
maybe later
not right now
in a minute
in a few minutes
at home
at work
at the moment
for a while
right now
give me a minute
good morning
good night
have a good day
happy birthday
love you too
miss you too
want to grab coffee
want to grab lunch
want to get dinner
tomorrow morning
tomorrow afternoon
tomorrow night
this weekend
next week
`.trim().split('\n')

const MAX_WORDS = 3

export type Suggestion = { label: string; word: string }

// context ("^" = sentence start, "w", or "w1 w2") -> continuation -> score
type Index = Map<string, Map<string, number>>

const tokens = (s: string) => s.match(/[A-Za-z0-9']+/g) ?? []
const lower = (ws: string[]) => ws.map(w => w.toLowerCase())

// Every way to continue each line, keyed by the one or two words before it.
// Scores: a two-word context is a stronger hint than one word.
function addLine(index: Index, line: string, weight: number) {
    const ws = tokens(line)
    const keys = lower(ws)
    for (let i = 0; i < ws.length; i++) {
        const next = ws.slice(i, i + MAX_WORDS).join(' ')
        const contexts: [string, number][] = i === 0 ? [['^', 1]] : [[keys[i - 1], 1]]
        if (i >= 2) contexts.push([`${keys[i - 2]} ${keys[i - 1]}`, 3])
        for (const [ctx, boost] of contexts) {
            const m = index.get(ctx) ?? new Map<string, number>()
            m.set(next, (m.get(next) ?? 0) + weight * boost)
            index.set(ctx, m)
        }
    }
}

const BASE: Index = new Map()
PHRASES.forEach(p => addLine(BASE, p, 1))

// The conversation is split at punctuation, so a suggestion never crosses a sentence.
// It counts double: what was just said is the best hint for what comes next.
function conversationIndex(history: string[]): Index {
    const index: Index = new Map()
    for (const msg of history) for (const part of msg.split(/[.?!,;:]+/)) addLine(index, part, 2)
    return index
}

// Ranked continuations after these words, from every index
function continuations(before: string, indexes: Index[]): string[] {
    const ws = lower(tokens(before))
    const keys = ws.length === 0 || /[.?!]\s*$/.test(before) ? ['^']
        : ws.length === 1 ? [ws[0]]
        : [ws.slice(-2).join(' '), ws[ws.length - 1]]
    const scores = new Map<string, number>()
    const shown = new Map<string, string>() // lowercased -> how to show it (keeps "Juniper" capitalized)
    for (const index of indexes) for (const key of keys) {
        for (const [next, s] of index.get(key) ?? []) {
            const k = next.toLowerCase()
            scores.set(k, (scores.get(k) ?? 0) + s)
            if (!shown.has(k) || next !== k) shown.set(k, next)
        }
    }
    return [...scores].sort((a, b) => b[1] - a[1]).map(([k]) => shown.get(k)!)
}

// Without a partial word: up to three predicted continuations.
// With one: the typed word as-is, then continuations whose first word starts with it, then plain word completions.
export function suggest(text: string, history: string[] = []): Suggestion[] {
    const typed = text.match(/\S*$/)![0]
    const before = text.slice(0, text.length - typed.length)
    const part = typed.toLowerCase()

    const atStart = !/\S/.test(before) || /[.?!]\s*$/.test(before)

    // each phrase is followed by its first word alone, so "you" is offered next to "you soon"
    // (not for a sentence opener with nothing typed: a lone "Want" isn't much of a suggestion)
    const phrases = continuations(before, [BASE, conversationIndex(history)])
        .flatMap(p => p.includes(' ') && (part || !atStart) ? [p, p.split(' ')[0]] : [p])
    const candidates = part
        ? [...phrases, ...WORDS].filter(c => c.toLowerCase().startsWith(part))
        : phrases

    const capitalize = part ? typed[0] !== typed[0].toLowerCase() : atStart
    const cased = (p: string) => {
        const fixed = p.replace(/\bi\b/g, 'I').replace(/\bi'/g, "I'")
        return capitalize ? fixed[0].toUpperCase() + fixed.slice(1) : fixed
    }

    // pick in rank order, but hold back a phrase that starts like one already picked
    // ("you later" after "you soon") until nothing else is left
    const slots = part ? 2 : 3
    const seen = new Set([part])
    const picked: string[] = []
    const heldBack: string[] = []
    const heads = new Set<string>()
    for (const c of candidates) {
        const k = c.toLowerCase()
        if (seen.has(k)) continue
        seen.add(k)
        const head = k.split(' ')[0]
        if (k.includes(' ') && heads.has(head)) { heldBack.push(c); continue }
        if (k.includes(' ')) heads.add(head)
        picked.push(c)
    }
    const out = [...picked, ...heldBack].slice(0, slots).map(cased).map(p => ({ label: p, word: p }))
    return part ? [{ label: `"${typed}"`, word: typed }, ...out] : out
}
