// Demo.tsx

// Goal: "/demo". The conversation demo: chat bubbles, composer, keyboard, suggestions, all selected by dwell.

// Planned:
// - Swap useMousePoint() for useGaze().pointRef once calibration is wired in (send to /setup first if there's no saved model)
// - "Them" messages from transcripts, ReplySuggestions, QuickPhrases, MicToggle, SettingsPanel
// - Keep this file to wiring: each feature lives in its own component

import { useEffect, useRef, useState } from 'react'
import { Keyboard } from '../ui/Keyboard.tsx'
import { SuggestionBar } from '../ui/SuggestionBar.tsx'
import { GazeDot } from '../ui/GazeDot.tsx'
import { gazeTarget, useDwell, useMousePoint } from '../input/confirm'
import { suggest } from '../input/suggest'

type Message = { from: 'them' | 'me'; text: string }
const START: Message[] = [
    { from: 'them', text: 'Coffee at Juniper tomorrow?' },
    { from: 'me', text: 'Absolutely. Does 10 work?' },
    { from: 'them', text: 'Recording Response...' },
]

export function Demo() {
    const [messages, setMessages] = useState(START)
    const [text, setText] = useState('')
    const [shift, setShift] = useState(true)
    const [symbols, setSymbols] = useState(false)
    const [paused, setPaused] = useState(false)
    const sugs = suggest(text)

    // shift turns itself on at the start of a sentence and off after one letter
    const write = (next: string) => { setText(next); setShift(next === '' || /[.?!] $/.test(next)) }
    const send = () => {
        if (!text.trim()) return
        setMessages(m => [...m, { from: 'me', text: text.trim() }])
        write('')
    }

    const select = (id: string) => {
        if (id === 'pause') return setPaused(p => !p)
        if (id === 'shift') return setShift(s => !s)
        if (id === 'layer') return setSymbols(s => !s)
        if (id === 'delete') return write(text.slice(0, -1))
        if (id === 'space') return write(text + ' ')
        if (id === 'return' || id === 'send') return send()
        if (id.startsWith('sug:')) {
            const s = sugs[Number(id.slice(4))]
            if (s) write(text.replace(/\S*$/, s.word) + ' ') // replace the word being typed
            return
        }
        write(text + (shift ? id.toUpperCase() : id))
    }

    const pointRef = useMousePoint() // swap for the gaze point once calibration is wired in
    const dwell = useDwell(pointRef, select, id => !paused || id === 'pause') // while paused, only "resume" works

    // keep the newest message in view
    const listRef = useRef<HTMLDivElement>(null)
    useEffect(() => { listRef.current!.scrollTop = listRef.current!.scrollHeight }, [messages])

    return (
        <div className={paused ? 'app paused' : 'app'}>
            <header className="chat-header">
                <strong>Iris</strong>
                <span>Demo</span>
            </header>
            <div ref={listRef} className="messages">
                {messages.map((m, i) => <div key={i} className={`bubble ${m.from}`}>{m.text}</div>)}
            </div>
            <div className="composer">
                <svg className="composer-plus" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                </svg>
                <div className="composer-field">
                    <span className="composer-text">{text}<span className="caret" /></span>
                    <div className="send" {...gazeTarget('send', dwell)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
                    </div>
                </div>
            </div>
            <div className="keyboard-area">
                <SuggestionBar labels={sugs.map(s => s.label)} dwell={dwell} />
                <Keyboard caps={shift} symbols={symbols} paused={paused} dwell={dwell} />
            </div>
            <GazeDot pointRef={pointRef} />
        </div>
    )
}
