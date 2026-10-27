// useSuggestions.ts

// Goal: The suggestions above the keyboard (PLAN Chunk 5). Gemini's predictions (/api/suggest) come first;
// the local list (suggest.ts) fills the gaps, and covers the moment before Gemini answers or when the
// backend isn't running. Gemini is asked only when the context changes (a word finished, a new message,
// the tone); each letter of the word being typed just filters what it already returned.

import { useEffect, useRef, useState } from 'react'
import { suggest as localSuggest, type Suggestion } from './suggest'
import { suggest as askGemini } from '../net/api'
import type { Tone, Turn } from '../net/protocol'

const SLOTS = 3 // matches SuggestionBar

export function useSuggestions(text: string, history: Turn[], tone: Tone, enabled: boolean): Suggestion[] {
    const typed = text.match(/\S*$/)![0]                // the word being typed
    const before = text.slice(0, text.length - typed.length)
    // everything Gemini's answer depends on. Letters of the current word aren't in it, so typing them
    // doesn't trigger a request; going back across a space returns to an earlier key, which is cached
    const key = JSON.stringify([history.length, history.at(-1)?.text, before.trim(), tone])

    const [cache, setCache] = useState(() => new Map<string, string[]>())
    // the effect below needs the latest values but should only rerun when the key changes
    const latest = useRef({ history, before, tone })
    useEffect(() => { latest.current = { history, before, tone } })

    useEffect(() => {
        if (!enabled || cache.has(key)) return
        const ac = new AbortController() // a newer context cancels this request
        const { history, before, tone } = latest.current
        askGemini({ history, text: before.trim(), partial: '', tone }, ac.signal)
            .then(candidates => setCache(c => new Map(c).set(key, candidates)))
            .catch(() => {}) // cancelled, offline, or no backend: the local list still works
        return () => ac.abort()
    }, [key, enabled, cache])

    if (!enabled) return []

    // same casing rules as suggest.ts: capital at the start of a sentence, or if the word was typed with one
    const atStart = !/\S/.test(before) || /[.?!]\s*$/.test(before)
    const capitalize = typed ? typed[0] !== typed[0].toLowerCase() : atStart
    const cased = (p: string) => {
        const fixed = p.replace(/\bi\b/g, 'I').replace(/\bi'/g, "I'")
        return capitalize ? fixed[0].toUpperCase() + fixed.slice(1) : fixed
    }

    const part = typed.toLowerCase()
    const fromGemini = (cache.get(key) ?? [])
        .filter(c => c.toLowerCase().startsWith(part) && c.toLowerCase() !== part)
        .map(c => ({ label: cased(c), word: cased(c) }))
    const local = localSuggest(text, history.map(t => t.text))
    const literal = local.filter(s => s.label.startsWith('"')) // what's typed so far, kept as-is (always first)

    const seen = new Set([part])
    const rest = [...fromGemini, ...local.filter(s => !s.label.startsWith('"'))].filter(s => {
        const k = s.word.toLowerCase()
        if (seen.has(k)) return false
        seen.add(k)
        return true
    })
    return [...literal, ...rest].slice(0, SLOTS)
}
