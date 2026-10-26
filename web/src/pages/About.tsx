// About.tsx

// Goal: The "About" section of Home (#about).

// Planned:
// - Team and motivation (PLAN 9.4)
// - Left square: text for now, may split into smaller tiles
// - Right: a clip of iris in use (hero.mp4 is a stand-in until we have one)

// How the scroll works: .about-scroll is several screens tall and .about-sticky is pinned to the screen inside it.
// While it's pinned, scrolling only changes how far through .about-scroll you are, which picks the stage shown.

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Section } from '../site/Section.tsx'
import { buildKeys, typeWithGaze } from '../site/gazeTyping.ts'
import { VideoSource } from '../site/VideoSource.tsx'

// One per scroll stage. The title is typed by the gaze dot whenever it differs from the last stage's;
// the text cross-fades in the same spot under it once the title is done.
const STAGES = [
    { title: 'Our journey started with a question.', text: 'For many people living with ALS, the eyes keep moving long after speech and hand control fade. Iris is built around that fact.' },
    { title: 'What is iris?', text: 'Iris is an eye-gaze communication tool designed to help people with ALS say what they mean, faster.' },
    { title: 'How it helps', text: 'You look at what you want to select, confirm with whatever signal your body can still give reliably, and Iris predicts your next word or phrase so you spend less time spelling and more time talking.' },
    { title: 'Why it matters', text: 'Our ability to communicate is fundamentally the backbone of who we are.' },
]

// Start typing once the section's top is this far up the screen (share of its height)
const TYPE_AT = 0.5

// No typing animation for people who prefer reduced motion: titles show in full (site.css) and the text never waits
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches

export function About() {
    const scrollRef = useRef<HTMLDivElement>(null)
    const headingRef = useRef<HTMLHeadingElement>(null)
    const dotRef = useRef<SVGGElement>(null)
    const ringRef = useRef<SVGCircleElement>(null)
    const [stage, setStage] = useState(0)
    const [reached, setReached] = useState(false)  // scrolled far enough to start typing
    const [typedTitle, setTypedTitle] = useState<string | null>(null)  // the last title the dot finished typing

    const title = STAGES[stage].title
    const typed = REDUCED || typedTitle === title  // the stage text stays hidden until its title is typed

    // Scroll progress through .about-scroll (0 = just pinned, 1 = about to unpin), split evenly between the stages
    useEffect(() => {
        const scroller = scrollRef.current
        if (!scroller) return

        let frame = 0
        const update = () => {
            frame = 0
            const rect = scroller.getBoundingClientRect()
            if (rect.top < innerHeight * TYPE_AT) setReached(true)
            const p = -rect.top / (rect.height - innerHeight)
            setStage(Math.min(Math.max(Math.floor(p * STAGES.length), 0), STAGES.length - 1))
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

    // Type the title each time it changes. Scrolling on mid-word cancels it and starts the next title.
    useEffect(() => {
        const heading = headingRef.current
        const dot = dotRef.current
        const ring = ringRef.current
        if (!reached || REDUCED || !heading || !dot || !ring) return

        // fresh spans for each title (keyed by it below), so they all start transparent
        const letters = heading.querySelectorAll<HTMLSpanElement>('.about-letter')
        let shown = 0
        const showUpTo = (n: number) => {
            for (; shown < n; shown++) letters[shown].style.opacity = '1'
        }

        let cancelled = false
        let stopTyping = () => {}
        // Measure each dwell's letter once the font has loaded, relative to the heading (the dot's SVG covers it)
        document.fonts.ready.then(() => {
            if (cancelled) return
            const keys = buildKeys([{ text: title }])
            const box = heading.getBoundingClientRect()
            for (const key of keys) {
                const r = letters[key.from].getBoundingClientRect()
                key.x = r.left - box.left + r.width / 2
                key.y = r.top - box.top + r.height / 2
            }
            stopTyping = typeWithGaze(keys, dot, ring, showUpTo, () => setTypedTitle(title))
        })

        return () => {
            cancelled = true
            stopTyping()
            dot.style.opacity = '0'  // don't leave a half-done dot behind while the next title waits for fonts
        }
    }, [reached, title])

    return (
        <Section id="about">
            <div ref={scrollRef} className="about-scroll" style={{ '--stages': STAGES.length } as CSSProperties}>
                <div className="about-sticky">
                    <div className="about-grid">
                        <div className="about-square">
                            {/* one span per letter, all transparent until typed; screen readers get the whole title from aria-label */}
                            <h1 ref={headingRef} aria-label={title} className="about-title">
                                <span key={title}>
                                    {[...title].map((ch, i) => <span key={i} aria-hidden className="about-letter">{ch}</span>)}
                                </span>

                                {/* the gaze dot, same as the hero's but sized for this title */}
                                <svg aria-hidden className="about-dot">
                                    <g ref={dotRef} style={{ opacity: 0 }}>
                                        <circle r="4" className="fill-current" />
                                        <circle
                                            ref={ringRef}
                                            r="14"
                                            transform="rotate(-90)"
                                            pathLength="1"
                                            strokeDasharray="1"
                                            strokeDashoffset="1"
                                            strokeWidth="2"
                                            className="fill-none stroke-current"
                                        />
                                    </g>
                                </svg>
                            </h1>

                            <div className="about-stages">
                                {STAGES.map((s, i) => (
                                    <p key={i} data-active={(typed && i === stage) || undefined}>{s.text}</p>
                                ))}
                            </div>
                        </div>

                        {/* decorative, so muted and hidden from screen readers; muted is also what lets it autoplay */}
                        <div className="about-media">
                            <video className="about-video" src="/about.mp4" autoPlay muted loop playsInline aria-hidden />
                            <VideoSource>Source: cottonbro studio</VideoSource>
                        </div>
                    </div>
                </div>
            </div>
        </Section>
    )
}
