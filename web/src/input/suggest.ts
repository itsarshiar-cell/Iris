// suggest.ts

// Goal: Placeholder word suggestions until the server provides real ones.

// Common words, roughly most frequent first
const WORDS = `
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
`.trim().split(/\s+/)

export type Suggestion = { label: string; word: string }

// First slot: what's typed so far, kept as-is. Next two: common words that start with it.
export function suggest(text: string): Suggestion[] {
    const typed = text.match(/\S*$/)![0]
    if (!typed) return []
    const lower = typed.toLowerCase()
    const more = [...new Set(WORDS)].filter(w => w.startsWith(lower) && w !== lower).slice(0, 2)
    // match the typed word's capitalization ("Tom" -> "Tomorrow")
    const cased = (w: string) => typed[0] === typed[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w
    return [{ label: `"${typed}"`, word: typed }, ...more.map(w => ({ label: cased(w), word: cased(w) }))]
}
