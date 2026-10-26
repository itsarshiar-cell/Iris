// Demo.tsx

// Goal: "/demo". The conversation demo: top bar, chat bubbles, composer, keyboard, suggestions, all selected by dwell.
// Keep this file to wiring: each feature lives in its own component. Styles: App.css.

import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Eye, MousePointer2, ScanEye } from 'lucide-react'
import '../App.css'
import { Keyboard } from '../ui/Keyboard.tsx'
import { SuggestionBar } from '../ui/SuggestionBar.tsx'
import { GazeDot } from '../ui/GazeDot.tsx'
import { gazeTarget, useDwell } from '../input/confirm'
import { suggest } from '../input/suggest'
import { countSelection, finishMessage } from '../input/stats'
import { updateSettings, useSettings } from '../settings'
import type { Message } from '../conversation'
import { useGaze } from '../gaze/gazeContext'

const now = Date.now()
const START: Message[] = [
    { from: 'them', text: 'Coffee at Juniper tomorrow?', at: now },
    { from: 'me', text: 'Absolutely. Does 10 work?', at: now },
    { from: 'them', text: 'Recording Response...', at: now },
]

export function Demo() {
    const [messages, setMessages] = useState(START)
    const [text, setText] = useState('')
    const [shift, setShift] = useState(true)
    const [symbols, setSymbols] = useState(false)
    const [paused, setPaused] = useState(false)
    const noSug = useSearchParams()[0].has('nosug') // /demo?nosug hides suggestions, to measure typing without them
    const sugs = noSug ? [] : suggest(text, messages.map(m => m.text))
    const { dwellMs, inputMode } = useSettings()
    const navigate = useNavigate()

    // shift turns itself on at the start of a sentence and off after one letter
    const write = (next: string) => { setText(next); setShift(next === '' || /[.?!] $/.test(next)) }
    const send = () => {
        if (!text.trim()) return
        finishMessage(text.trim(), !noSug)
        setMessages(m => [...m, { from: 'me', text: text.trim(), at: Date.now() }])
        write('')
    }

    const select = (id: string) => {
        if (id !== 'pause' && id !== 'mode' && id !== 'recalibrate') countSelection() // only typing counts
        if (id === 'pause') return setPaused(p => !p)
        if (id === 'recalibrate') return navigate('/calibrate')
        // switching to gaze without a calibration lands on /calibrate (the redirect below)
        if (id === 'mode') return updateSettings({ inputMode: inputMode === 'gaze' ? 'mouse' : 'gaze' })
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

    const { pointRef, model } = useGaze() // mouse or gaze, depending on the inputMode setting
    const dwell = useDwell(pointRef, select, id => !paused || id === 'pause', dwellMs) // while paused, only "resume" works

    // keep the newest message in view
    const listRef = useRef<HTMLDivElement>(null)
    useEffect(() => { listRef.current!.scrollTop = listRef.current!.scrollHeight }, [messages])

    // gaze mode needs a calibration before anything can be selected
    if (inputMode === 'gaze' && !model) return <Navigate to="/calibrate" replace />

    const gaze = inputMode === 'gaze'
    return (
        <div className={paused ? 'app paused' : 'app'}>
            <header className="demo-bar">
                {/* for mouse users; same wordmark as the site's navbar */}
                <Link to="/" className="demo-logo">iris</Link>
                <span className="demo-status">{paused ? 'Paused' : gaze ? 'Eye control' : 'Mouse control'}</span>
                <div className="demo-actions">
                    <div className="demo-button" {...gazeTarget('mode', dwell)}>
                        {gaze ? <MousePointer2 aria-hidden /> : <Eye aria-hidden />}
                        {gaze ? 'Use mouse' : 'Use eyes'}
                    </div>
                    {gaze && (
                        <div className="demo-button" {...gazeTarget('recalibrate', dwell)}>
                            <ScanEye aria-hidden />
                            Recalibrate
                        </div>
                    )}
                </div>
            </header>
            <div ref={listRef} className="messages">
                {messages.map((m, i) => <div key={i} className={`bubble ${m.from}`}>{m.text}</div>)}
            </div>
            <div className="composer">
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
            <GazeDot pointRef={pointRef} progress={dwell.progress} />
        </div>
    )
}
