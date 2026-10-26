// Hero.tsx

// Goal: The full-screen intro at the top of Home: what iris is, with "Try the demo" and "How it works".

// Planned:
// - Background clip of someone typing by gaze (web/public/hero.mp4) plus a poster frame for slow loads

// On phones and tablets (touch-only), the navbar hides "Try the demo" and this shows a note in its place

import { useEffect, useRef } from 'react'
import { buildKeys, ease, typeWithGaze } from './gazeTyping.ts'
import { VideoSource } from './VideoSource.tsx'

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
// The typing runs on its own clock (gazeTyping.ts), since a paused video has no frames to sync to.
const HOLD_AT = OPEN_END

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

        const keys = buildKeys(WALL_LINES)
        let stopTyping = () => {}
        let cancelled = false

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
                stopTyping = typeWithGaze(keys, dot, ring, showUpTo)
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
            stopTyping()
        }
    }, [])


    return (
        <section id="hero" className="relative isolate flex h-svh items-center justify-center overflow-hidden bg-slate-950 px-6 py-24 text-center text-white">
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
            <VideoSource>Source: 8Percent Media</VideoSource>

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

            <p className="absolute inset-x-6 bottom-10 mx-auto hidden max-w-sm rounded-xl bg-black/50 px-5 py-3 font-catamaran text-lg backdrop-blur pointer-coarse:block">
                The iris demo needs a desktop or laptop browser with a webcam. Open this page there to try it.
            </p>
        </section>
    )
}
