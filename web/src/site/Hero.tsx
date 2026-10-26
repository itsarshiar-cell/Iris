// Hero.tsx

// Goal: The full-screen intro at the top of Home: what iris is, with "Try the demo" and "How it works".

// Planned:
// - Background clip of someone typing by gaze (web/public/hero.mp4) plus a poster frame for slow loads
// - On mobile: swap "Try the demo" for a note that the demo needs a desktop browser with a webcam

import { useEffect, useRef } from 'react'

// Corners of the right window pane's glass, in hero.mp4's pixel space (3834x2160, origin top-left).
// Each pair is "x,y"; the polygon connects them in this order and closes back to the first.
const PANE = [
    '2100,290', // top-left:     x = left edge of the glass, y = top edge at the left (lower than the right: perspective)
    '2560,210', // top-right:    x = right edge at the top, y = top edge at the right
    '2565,1565', // bottom-right: x = right edge at the bottom, y = bottom edge at the right
    '2150,1580', // bottom-left:  x = left edge at the bottom, y = bottom edge at the left
].join(' ')

// Wall and jackets right of the curtain, from near the ceiling to near the floor, same pixel space.
// Each edge is parallel to the matching edge of PANE, so the wall reads as the same wall in perspective:
// top rises 80px per 460px, left leans right 50px per 1290px, right 5px per 1355px, bottom rises 15px per 415px.
// The left edge starts against the curtain's last fold.
const WALL = [
    '2835,185', // top-left:     x = against the last fold, y = on the pane's top-edge slope from the top-right corner
    '3640,45', // top-right:    x = right edge, kept in from the frame so wide screens' cropping doesn't cut it, y = top edge at the right
    '3647,2003', // bottom-right: x = on the pane's right-edge slope, y = on the pane's bottom-edge slope from the bottom-left
    '2907,2030', // bottom-left:  x = on the pane's left-edge slope from the top-left, y = bottom edge at the left (~130px above the video's bottom)
].join(' ')
// How much the window and wall text slant (skewY, degrees), shared so the two stay parallel
const TEXT_TILT = -6

// When the inner sash slides out of the pane in hero.mp4 (seconds). The text sharpens over this span.
const OPEN_START = 3.0
const OPEN_END = 3.6
// How hazy the text is while the window is shut, in video pixels, and how faint
const SHUT_BLUR = 40
const SHUT_OPACITY = 0.4

// The wall text, typed out by a gaze dot. SVG text never wraps, so each line is its own tspan:
// x="0" returns to the left edge, dy moves down. beat = pause before this line, for the punchline.
const WALL_LINES: { text: string; dy?: string; size?: number; beat?: boolean }[] = [
    { text: 'They say' },
    { text: 'the eyes', dy: '1em' },
    { text: 'are a', dy: '1em' },
    { text: 'window', dy: '1em' },
    { text: 'to the', dy: '1em' },
    { text: 'soul.', dy: '1em' },
    { text: 'We may have', dy: '1.9em', size: 100, beat: true },
    { text: 'taken that', dy: '1.2em', size: 100 },
    { text: 'literally.', dy: '1.2em', size: 100 },
]

// When the video freezes on the open window (seconds into hero.mp4) and the typing starts.
// The typing runs on its own clock, since a paused video has no frames to sync to.
const HOLD_AT = OPEN_END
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

// One dwell of the gaze dot: at `at` seconds after typing starts, letters [from, to) appear.
// x, y = center of letter `from`, where the dot dwells; filled in once the font has loaded.
type Key = { at: number; from: number; to: number; x: number; y: number }

function buildKeys(): Key[] {
    const keys: Key[] = []
    let t = 0
    let i = 0  // index of the current letter across the whole text (spaces included, line breaks not)
    WALL_LINES.forEach((line, l) => {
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

export function Hero() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const textRef = useRef<SVGTextElement>(null)
    const blurRef = useRef<SVGFEGaussianBlurElement>(null)
    const wallRef = useRef<SVGTextElement>(null)
    const dotRef = useRef<SVGGElement>(null)
    const ringRef = useRef<SVGCircleElement>(null)

    // Sync the text to the video's own clock (once per decoded frame), so it stays in step even if playback stalls
    useEffect(() => {
        const video = videoRef.current
        const wall = wallRef.current
        const dot = dotRef.current
        const ring = ringRef.current
        if (!video || !wall || !dot || !ring) return

        // 0 = window shut (hazy), 1 = open (sharp)
        const setOpen = (amount: number) => {
            blurRef.current?.setAttribute('stdDeviation', String(SHUT_BLUR * (1 - amount)))
            textRef.current?.setAttribute('opacity', String(SHUT_OPACITY + (1 - SHUT_OPACITY) * amount))
        }

        // The wall text's letters in reading order, the same order as getExtentOfChar's indexes
        const letters = wall.querySelectorAll<SVGTSpanElement>('tspan tspan')
        let shown = 0
        const showUpTo = (n: number) => {
            for (; shown < n; shown++) letters[shown].style.fillOpacity = '1'  // fill-opacity, not opacity: tspans ignore opacity
        }

        const keys = buildKeys()
        let k = 0       // the key the dot is hopping to / dwelling on
        let start = 0   // performance.now() when typing began
        let raf = 0
        let cancelled = false

        const ease = (p: number) => p * p * (3 - 2 * p)  // smoothstep: eases in and out

        const type = (now: number) => {
            const t = (now - start) / 1000
            while (k < keys.length && keys[k].at <= t) showUpTo(keys[k++].to)

            if (k === keys.length) {
                const fade = (t - keys[k - 1].at) / DOT_FADE
                dot.style.opacity = String(Math.max(1 - fade, 0))
                if (fade < 1) raf = requestAnimationFrame(type)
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

        // Measure where each dwell lands once the gothic font has loaded (the fallback font's letters sit elsewhere), then type
        let started = false
        const startTyping = () => {
            started = true
            document.fonts.ready.then(() => {
                if (cancelled) return
                for (const key of keys) {
                    const box = wall.getExtentOfChar(key.from)
                    key.x = box.x + box.width / 2
                    key.y = box.y + box.height / 2
                }
                start = performance.now()
                dot.style.opacity = '1'
                raf = requestAnimationFrame(type)
            })
        }

        let id = 0
        const tick = () => {
            const p = Math.min(Math.max((video.currentTime - OPEN_START) / (OPEN_END - OPEN_START), 0), 1)
            setOpen(ease(p))
            // Hold on the open window and type over it. Pausing stops these frame callbacks, so this is the last tick.
            if (!started && video.currentTime >= HOLD_AT) {
                video.pause()
                startTyping()
            }
            id = video.requestVideoFrameCallback(tick)
        }
        id = video.requestVideoFrameCallback(tick)

        // If the browser blocks autoplay (e.g. iOS Low Power Mode), the video freezes on its first frame,
        // so show both texts in full rather than leave them hazy and empty forever
        video.play().catch(() => { setOpen(1); showUpTo(letters.length) })

        return () => {
            cancelled = true
            video.cancelVideoFrameCallback(id)
            cancelAnimationFrame(raf)
        }
    }, [])


    return (
        <section className="relative isolate flex h-svh items-center justify-center overflow-hidden bg-slate-950 px-6 py-24 text-center text-white">
            {/* decorative only, and hidden for people who prefer reduced motion */}
            <video
                ref={videoRef}
                aria-hidden="true"
                autoPlay
                muted
                playsInline
                preload="metadata"
                className="absolute inset-0 -z-20 size-full object-cover motion-reduce:hidden"
            >
                <source src="/hero.mp4" type="video/mp4" />
            </video>
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-slate-950/10" />

            <svg 
                aria-hidden="true"
                viewBox="0 0 3834 2160"
                preserveAspectRatio="xMidYMid slice"
                className="pointer-events-none absolute inset-0 -z-10 size-full motion-reduce:hidden"
            >
                <defs>
                    <clipPath id="hero-pane">
                        <polygon points={PANE} />
                    </clipPath>
                    {/* the haze behind the shut window; the effect above animates stdDeviation down to 0 */}
                    <filter id="hero-haze" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur ref={blurRef} stdDeviation={SHUT_BLUR} />
                    </filter>
                </defs>

                <g clipPath="url(#hero-pane)" className="mix-blend-overlay">
                    {/* read right to left: move to the pane's center, tilt to the window's slant, turn to run up the pane */}
                    <text
                        ref={textRef}
                        filter="url(#hero-haze)"
                        opacity={SHUT_OPACITY}
                        transform={`translate(2352 948) skewY(${TEXT_TILT}) rotate(-90)`}
                        textAnchor="middle"
                        dominantBaseline="central"
                        textLength="1500"
                        lengthAdjust="spacingAndGlyphs"
                        fontSize="520"
                        className="fill-white font-gothic tracking-tight"
                    >
                        iris
                    </text>
                </g>
                
                <clipPath id="hero-wall"><polygon points={WALL} /></clipPath>
                <g clipPath="url(#hero-wall)">
                    {/* start just right of the curtain's last fold, at the same slant as "iris"; the dot and letters share this slant */}
                    <g transform={`translate(2960 600) skewY(${TEXT_TILT})`}>
                        {/* one tspan per letter, all transparent until typed; whitespace-pre keeps the spaces as letters, so indexes line up */}
                        <text ref={wallRef} fontSize="140" className="fill-white/85 font-gothic tracking-tight whitespace-pre">
                            {WALL_LINES.map((line, l) => (
                                <tspan key={l} x="0" dy={line.dy} fontSize={line.size}>
                                    {[...line.text].map((ch, c) => (
                                        <tspan key={c} style={{ fillOpacity: 0 }} className="transition-[fill-opacity] duration-100">{ch}</tspan>
                                    ))}
                                </tspan>
                            ))}
                        </text>

                        {/* the gaze dot: a point, and a ring that fills while it dwells (starts at the top, hence rotate) */}
                        <g ref={dotRef} style={{ opacity: 0 }}>
                            <circle r="12" className="fill-white" />
                            <circle
                                ref={ringRef}
                                r="40"
                                transform="rotate(-90)"
                                pathLength="1"
                                strokeDasharray="1"
                                strokeDashoffset="1"
                                strokeWidth="6"
                                className="fill-none stroke-white/80"
                            />
                        </g>
                    </g>
                </g>

                {/*<polygon points={WALL} fill="none" stroke="red" strokeWidth="8" /> */}
            </svg>
        </section>
    )
}
