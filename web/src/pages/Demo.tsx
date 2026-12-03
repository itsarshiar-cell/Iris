// Demo.tsx

// Goal: "/demo". The conversation demo: top bar, chat bubbles, quick phrases, composer, keyboard, suggestions,
// settings, all selected by dwell. Keep this file to wiring: each feature lives in its own component. Styles: App.css.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Settings as SettingsIcon, Smile } from 'lucide-react'
import '../App.css'
import { Keyboard } from '../ui/Keyboard.tsx'
import { SuggestionBar } from '../ui/SuggestionBar.tsx'
import { GazeDot } from '../ui/GazeDot.tsx'
import { MicToggle } from '../ui/MicToggle.tsx'
import { QuickPhrases } from '../ui/QuickPhrases.tsx'
import { SettingsPanel } from '../ui/SettingsPanel.tsx'
import { gazeTarget, useDwell } from '../input/confirm'
import { useSuggestions } from '../input/useSuggestions'
import { countSelection, finishMessage } from '../input/stats'
import { updateSettings, useSettings } from '../settings'
import type { Message } from '../conversation'
import type { Tone } from '../net/protocol'
import { useGaze } from '../gaze/gazeContext'
import { useMic } from '../audio/useMic'
import { speak, useVoices } from '../audio/speak'

const now = Date.now()
const START: Message[] = [
    { from: 'them', text: 'Coffee at Juniper tomorrow?', at: now },
    { from: 'me', text: 'Absolutely. Does 10 work?', at: now },
    { from: 'them', text: 'Recording Response...', at: now },
]

const TONES: Tone[] = ['casual', 'polite', 'funny'] // the tone button cycles through these
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

// selections that aren't typing, so the typing stats (stats.ts) skip them
const NOT_TYPING = /^(pause|mic|tone|again|settings|phrase:)/

export function Demo() {
    const [messages, setMessages] = useState(START)
    const [text, setText] = useState('')
    const [shift, setShift] = useState(true)
    const [symbols, setSymbols] = useState(false)
    const [paused, setPaused] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const noSug = useSearchParams()[0].has('nosug') // /demo?nosug hides suggestions, to measure typing without them
    const settings = useSettings()
    const { dwellMs, inputMode, tone, readAloud, voice, rate, phrases } = settings
    const navigate = useNavigate()
    const voices = useVoices()

    // the other person: each thing they say becomes a "them" bubble (PLAN 4.4; saved with the chat in Chunk 7)
    const mic = useMic(heard => setMessages(m => [...m, { from: 'them', text: heard, at: Date.now() }]))

    // suggestions: Gemini first, the local list as backup (useSuggestions.ts)
    const history = useMemo(() => messages.map(m => ({ from: m.from, text: m.text })), [messages])
    const sugs = useSuggestions(text, history, tone, !noSug)

    // your latest message: looking at it says it again
    const lastMineIndex = messages.findLastIndex(m => m.from === 'me')
    const lastMine = messages[lastMineIndex] as Message | undefined

    // Browsers only allow speech after a click or key press on the page; dwelling doesn't count.
    // Arriving from the homepage's "Try the demo" link counts; typing the URL or reloading doesn't.
    const [soundBlocked, setSoundBlocked] = useState(() =>
        !(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive)
    useEffect(() => {
        if (!soundBlocked) return
        const unlock = () => setSoundBlocked(false)
        addEventListener('pointerdown', unlock, { once: true })
        addEventListener('keydown', unlock, { once: true })
        return () => { removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock) }
    }, [soundBlocked])

    // read a message aloud; the mic pauses meanwhile so it doesn't transcribe the computer's voice
    const say = (msg: string) => speak(msg, {
        voice, rate,
        onStart: () => mic.hold(true),
        onEnd: () => mic.hold(false),
        onBlocked: () => setSoundBlocked(true),
    })

    // shift turns itself on at the start of a sentence and off after one letter
    const write = (next: string) => { setText(next); setShift(next === '' || /[.?!] $/.test(next)) }
    const post = (msg: string) => {
        setMessages(m => [...m, { from: 'me', text: msg, at: Date.now() }])
        if (readAloud) say(msg)
    }
    const send = () => {
        if (!text.trim()) return
        finishMessage(text.trim(), !noSug)
        post(text.trim())
        write('')
    }

    // settings panel actions ("settings:<name>")
    const voiceIndex = Math.max(voices.findIndex(v => v.name === voice), 0)
    const changeSetting = (name: string) => {
        if (name === 'close') return setSettingsOpen(false)
        if (name === 'dwell-down' || name === 'dwell-up')
            return updateSettings({ dwellMs: clamp(dwellMs + (name === 'dwell-up' ? 100 : -100), 400, 2000) })
        if (name === 'rate-down' || name === 'rate-up')
            return updateSettings({ rate: Math.round(clamp(rate + (name === 'rate-up' ? 0.1 : -0.1), 0.6, 1.6) * 10) / 10 })
        if (name === 'read') return updateSettings({ readAloud: !readAloud })
        if (name === 'confirm') return updateSettings({ confirmMode: settings.confirmMode === 'switch' ? 'dwell' : 'switch' })
        if ((name === 'voice-prev' || name === 'voice-next') && voices.length) {
            const next = voices[(voiceIndex + (name === 'voice-next' ? 1 : voices.length - 1)) % voices.length]
            updateSettings({ voice: next.name })
            speak('This is how I sound.', { voice: next.name, rate }) // a sample
            return
        }
        if (name === 'mode') { setSettingsOpen(false); return updateSettings({ inputMode: inputMode === 'gaze' ? 'mouse' : 'gaze' }) }
        if (name === 'recalibrate') return navigate('/calibrate')
    }

    const select = (id: string) => {
        if (!NOT_TYPING.test(id)) countSelection() // only typing counts
        if (id === 'pause') return setPaused(p => !p)
        if (id === 'mic') return mic.toggleMute()
        if (id === 'settings') return setSettingsOpen(true)
        if (id.startsWith('settings:')) return changeSetting(id.slice(9))
        if (id === 'tone') return updateSettings({ tone: TONES[(TONES.indexOf(tone) + 1) % TONES.length] })
        if (id === 'again') return say(lastMine?.text ?? '')
        if (id.startsWith('phrase:')) return post(phrases[Number(id.slice(7))])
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

    // what can be selected right now: only the panel while settings are open, only "resume" while paused
    const accept = (id: string) => settingsOpen ? id.startsWith('settings:') : !paused || id === 'pause'
    const { pointRef, model } = useGaze() // mouse or gaze, depending on the inputMode setting
    const dwell = useDwell(pointRef, select, accept, dwellMs, settings.confirmMode)

    // keep the newest message in view
    const listRef = useRef<HTMLDivElement>(null)
    useEffect(() => { listRef.current!.scrollTop = listRef.current!.scrollHeight }, [messages, mic.pending])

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
                    <MicToggle state={mic.state} dwell={dwell} />
                    {/* cycles casual → polite → funny; Gemini's suggestions follow it */}
                    <div className="demo-button" {...gazeTarget('tone', dwell)}>
                        <Smile aria-hidden />
                        <span className="tone-label">{tone}</span>
                    </div>
                    <div className="demo-button" {...gazeTarget('settings', dwell)}>
                        <SettingsIcon aria-hidden />
                        Settings
                    </div>
                </div>
            </header>
            {/* problems with the mic or the backend; typing keeps working regardless */}
            {mic.error && <p className="demo-notice" role="status">{mic.error}</p>}
            {readAloud && soundBlocked && (
                <p className="demo-notice" role="status">Click anywhere once to let iris speak (browsers block sound until you do)</p>
            )}
            <div ref={listRef} className="messages">
                {messages.map((m, i) => i === lastMineIndex
                    // your latest message: look at it to hear it again
                    ? <div key={i} className="bubble me" title="Look here to say it again" {...gazeTarget('again', dwell)}>{m.text}</div>
                    : <div key={i} className={`bubble ${m.from}`}>{m.text}</div>)}
                {/* they're talking, or it's being written down: a "typing" bubble until the transcript arrives */}
                {mic.pending && (
                    <div className="bubble them pending" aria-label="Listening">
                        <span /><span /><span />
                    </div>
                )}
            </div>
            <QuickPhrases phrases={phrases} dwell={dwell} />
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
            {settingsOpen && <SettingsPanel dwell={dwell} voiceName={voices[voiceIndex]?.name ?? 'Default'} gaze={gaze} />}
            <GazeDot pointRef={pointRef} progress={dwell.progress} />
        </div>
    )
}
