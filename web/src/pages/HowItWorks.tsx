// HowItWorks.tsx

// Goal: The "How it works" section of Home (#how-it-works). The README's pipeline explanation, written for non-programmers.

// Planned:
// - Conversation side (mic -> VAD -> speech-to-text -> context-aware suggestions) once it's built
// - Limits (accuracy, lighting, keeping the head still) belong on /setup, before calibration

// How the scroll works (same idea as About): .how-scroll is several screens tall and .how-sticky is pinned inside it.
// Scroll progress picks the stage (the carousel slides to it) and how far through that stage you are (t, 0..1).
// The bottom scene is the demo's real composer, suggestion bar and keyboard, drawn from sceneAt(stage, t),
// so scrolling forward plays it and scrolling back rewinds it.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Volume2 } from 'lucide-react'
import { Section } from '@/site/Section'
import { Keyboard } from '@/ui/Keyboard'
import { SuggestionBar } from '@/ui/SuggestionBar'

const STAGES = [
    { title: 'It sees where you look', text: 'A regular webcam and a quick calibration are all iris needs. Your video never leaves your computer.' },
    { title: 'Look at a key to type it', text: 'Hold your gaze and the key fills. When it\'s full, the letter is typed.' },
    { title: 'Let iris finish the thought', text: 'Suggestions save you spelling out every word.' },
    { title: 'Say it out loud', text: 'Send it, and your computer speaks for you.' },
]

const WANDER = ['t', 'g', 'n', 'k']               // keys the dot drifts over in the first stage
const SUGGESTIONS = ['hi', 'hello', 'how are you?']
const MESSAGE = 'how are you? '

const clamp = (x: number) => Math.min(Math.max(x, 0), 1)

// What the scene shows at a point in a stage. look = the gaze id the dot is on (data-gaze in Keyboard / SuggestionBar).
type Scene = { look: string | null; fill: number; pressed: boolean; text: string; suggestions: string[]; said: boolean }

function sceneAt(stage: number, t: number): Scene {
    // In the stages that select something, the target fills over the first 70% of the stage, then flashes "pressed" and takes effect
    const fill = clamp((t - 0.15) / 0.55)
    const done = t >= 0.7
    const flash = done && t < 0.8
    switch (stage) {
        case 0:
            return { look: WANDER[Math.min(Math.floor(t * WANDER.length), WANDER.length - 1)], fill: 0, pressed: false, text: '', suggestions: [], said: false }
        case 1:
            return { look: 'h', fill: done ? 0 : fill, pressed: flash, text: done ? 'h' : '', suggestions: done ? SUGGESTIONS : [], said: false }
        case 2:
            return { look: 'sug:2', fill: done ? 0 : fill, pressed: flash, text: done ? MESSAGE : 'h', suggestions: SUGGESTIONS, said: false }
        default:
            return { look: 'return', fill: done ? 0 : fill, pressed: flash, text: done ? '' : MESSAGE, suggestions: [], said: done }
    }
}

export function HowItWorks() {
    const scrollRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<HTMLDivElement>(null)
    const dotRef = useRef<HTMLDivElement>(null)
    const [stage, setStage] = useState(0)
    const [t, setT] = useState(0)

    const scene = sceneAt(stage, t)
    const dwell = { id: scene.look, progress: scene.fill, pressed: scene.pressed ? scene.look : null }

    // Scroll progress through .how-scroll: 0..STAGES.length, whole part = stage, fraction = t
    useEffect(() => {
        const scroller = scrollRef.current
        if (!scroller) return

        let frame = 0
        const update = () => {
            frame = 0
            const rect = scroller.getBoundingClientRect()
            const p = clamp(-rect.top / (rect.height - innerHeight)) * STAGES.length
            const s = Math.min(Math.floor(p), STAGES.length - 1)
            setStage(s)
            setT(Math.round((p - s) * 100) / 100)  // hundredths are smooth enough and skip re-renders for tiny scrolls
        }
        // at most one update per frame, however many scroll events fire
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }

        update()
        addEventListener('scroll', onScroll, { passive: true })
        addEventListener('resize', onScroll)
        return () => {
            cancelAnimationFrame(frame)
            removeEventListener('scroll', onScroll)
            removeEventListener('resize', onScroll)
        }
    }, [])

    // Put the dot on the center of whatever it's looking at; the CSS transition makes it hop there
    useLayoutEffect(() => {
        const box = sceneRef.current
        const dot = dotRef.current
        if (!box || !dot) return

        const place = () => {
            const target = scene.look && box.querySelector<HTMLElement>(`[data-gaze="${CSS.escape(scene.look)}"]`)
            dot.style.opacity = target ? '1' : '0'
            if (!target) return
            const b = box.getBoundingClientRect()
            const r = target.getBoundingClientRect()
            dot.style.translate = `${r.left - b.left + r.width / 2}px ${r.top - b.top + r.height / 2}px`
        }

        place()
        addEventListener('resize', place)
        return () => removeEventListener('resize', place)
    }, [scene.look])

    // How full each progress pip is: stages before this one are done, this one fills with t
    const pip = (i: number) => (i < stage ? 1 : i === stage ? t : 0)

    return (
        <Section id="how-it-works">
            <div ref={scrollRef} className="how-scroll" style={{ '--stages': STAGES.length } as CSSProperties}>
                <div className="how-sticky">
                    <h2 className="how-heading">How it works</h2>

                    {/* the carousel: every slide side by side in one track, slid left one slide-width per stage */}
                    <div className="how-carousel">
                        <div className="how-track" style={{ '--stage': stage } as CSSProperties}>
                            {STAGES.map((s, i) => (
                                <div key={s.title} className="how-slide" data-active={i === stage || undefined}>
                                    <span className="how-number">0{i + 1}</span>
                                    <h3>{s.title}</h3>
                                    <p>{s.text}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="how-pips" aria-hidden>
                        {STAGES.map((s, i) => (
                            <span key={s.title}><span style={{ scale: `${pip(i)} 1` }} /></span>
                        ))}
                    </div>

                    {/* the demo's own UI, played by scrolling; a picture of iris, so hidden from screen readers */}
                    <div ref={sceneRef} className="how-scene" aria-hidden>
                        <div className="how-said" data-on={scene.said || undefined}>
                            <Volume2 />
                            How are you?
                        </div>

                        <div className="composer-field">
                            <span className="composer-text">{scene.text}<span className="caret" /></span>
                        </div>

                        <div className="keyboard-area">
                            <SuggestionBar labels={scene.suggestions} dwell={dwell} />
                            <Keyboard caps={false} symbols={false} paused={false} dwell={dwell} />
                        </div>

                        <div ref={dotRef} className="gaze-dot" />
                    </div>
                </div>
            </div>
        </Section>
    )
}
