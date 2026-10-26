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

// When the inner sash slides out of the pane in hero.mp4 (seconds). The text sharpens over this span.
const OPEN_START = 3.0
const OPEN_END = 3.6
// How hazy the text is while the window is shut, in video pixels, and how faint
const SHUT_BLUR = 40
const SHUT_OPACITY = 0.4

export function Hero() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const textRef = useRef<SVGTextElement>(null)
    const blurRef = useRef<SVGFEGaussianBlurElement>(null)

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
                        transform="translate(2352 948) skewY(-6) rotate(-90)"
                        textAnchor="middle"
                        dominantBaseline="central"
                        textLength="1500"
                        lengthAdjust="spacingAndGlyphs"
                        fontSize="520"
                        className="fill-white font-serif italic"
                    >
                        iris
                    </text>
                </g>

                {/*<polygon points={PANE} fill="none" stroke="red" strokeWidth="8" /> alignment check for text mask*/}
            </svg>

            <div className="mx-auto flex max-w-4xl flex-col items-center">
                <div></div>
                <h1 className="flex flex-col gap-2">
                    <span className="text-5xl">Type with your eyes</span>
                    <span className="font-serif text-6xl italic sm:text-7xl">using just a webcam</span>
                </h1>
                <p className="mt-6 max-w-xl text-lg text-white/80">
                    iris turns an ordinary webcam into an eye-typing keyboard, with reply suggestions and
                    speech, so you can keep up with a conversation in person.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Button variant="glass" size="xl" nativeButton={false} render={<Link to="/demo" />}>
                        Try the demo
                    </Button>
                    <Button
                        variant="ghost"
                        size="xl"
                        className="text-white hover:bg-white/10 hover:text-white"
                        nativeButton={false}
                        render={<Link to="/how-it-works" />}
                    >
                        How it works
                    </Button>
                </div>
            </div>
        </section>
    )
}
