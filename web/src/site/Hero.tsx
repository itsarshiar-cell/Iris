// Hero.tsx

// Goal: The full-screen intro at the top of Home: what iris is, with "Try the demo" and "How it works".

// Planned:
// - Background clip of someone typing by gaze (web/public/hero.mp4) plus a poster frame for slow loads
// - On mobile: swap "Try the demo" for a note that the demo needs a desktop browser with a webcam

import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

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

export function Hero() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const textRef = useRef<SVGTextElement>(null)
    const trackRef = useRef<HTMLElement>(null)
    const blurRef = useRef<SVGFEGaussianBlurElement>(null)
    const wallRef = useRef<SVGTextElement>(null)

    // Sync the text to the video's own clock (once per decoded frame), so it stays in step even if playback stalls
    useEffect(() => {
        const video = videoRef.current
        if (!video) return

        // 0 = window shut (hazy), 1 = open (sharp)
        const setOpen = (amount: number) => {
            blurRef.current?.setAttribute('stdDeviation', String(SHUT_BLUR * (1 - amount)))
            textRef.current?.setAttribute('opacity', String(SHUT_OPACITY + (1 - SHUT_OPACITY) * amount))
        }

        let id = 0
        const tick = () => {
            const p = Math.min(Math.max((video.currentTime - OPEN_START) / (OPEN_END - OPEN_START), 0), 1)
            setOpen(p * p * (3 - 2 * p)) // smoothstep: eases in and out
            id = video.requestVideoFrameCallback(tick)
        }
        id = video.requestVideoFrameCallback(tick)

        // If the browser blocks autoplay (e.g. iOS Low Power Mode), the video freezes on its first frame,
        // so show the text sharp rather than leave it hazy forever
        video.play().catch(() => setOpen(1))

        return () => video.cancelVideoFrameCallback(id)
    }, [])

        useEffect(() => {
        const track = trackRef.current
        if (!track) return

        let raf = 0
        const update = () => {
            raf = 0
            const { top, height } = track.getBoundingClientRect()
            const p = Math.min(Math.max(-top / (height - innerHeight), 0), 1)  // 0 = top of the section, 1 = end of the pinned part
            const eased = p * p * (3 - 2 * p)
            wallRef.current?.setAttribute('transform', `translate(${-900 * (1 - eased)} 0)`)  // starts 900px left, behind the curtain
        }
        const onScroll = () => { raf ||= requestAnimationFrame(update) }

        update()
        addEventListener('scroll', onScroll, { passive: true })
        return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
    }, [])


    return (
        <section className="relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-slate-950 px-6 py-24 text-center text-white">
            {/* decorative only, and hidden for people who prefer reduced motion */}
            <video
                ref={videoRef}
                aria-hidden="true"
                autoPlay
                muted
                loop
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
                    {/* start just right of the curtain's last fold, at the same slant as "iris"; the scroll effect slides the text along that slant */}
                    <g transform={`translate(2960 600) skewY(${TEXT_TILT})`}>
                        {/* SVG text never wraps, so each line is its own tspan: x="0" returns to the left edge, dy moves down one line */}
                        <text ref={wallRef} fontSize="140" className="fill-white/85 font-gothic tracking-tight">
                            <tspan x="0">They say</tspan>
                            <tspan x="0" dy="1em">the eyes</tspan>
                            <tspan x="0" dy="1em">are a</tspan>
                            <tspan x="0" dy="1em">window</tspan>
                            <tspan x="0" dy="1em">to the</tspan>
                            <tspan x="0" dy="1em">soul.</tspan>
                            <tspan x="0" dy="1.9em" fontSize="100">We may have</tspan>
                            <tspan x="0" dy="1.2em" fontSize="100">taken that</tspan>
                            <tspan x="0" dy="1.2em" fontSize="100">literally.</tspan>
                        </text>
                    </g>
                </g>

                {/*<polygon points={WALL} fill="none" stroke="red" strokeWidth="8" /> */}
            </svg>

        
        </section>
    )
}
