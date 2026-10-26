// Hero.tsx

// Goal: The full-screen intro at the top of Home: what iris is, with "Try the demo" and "How it works".

// Planned:
// - Background clip of someone typing by gaze (web/public/hero.mp4) plus a poster frame for slow loads
// - On mobile: swap "Try the demo" for a note that the demo needs a desktop browser with a webcam

import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function Hero() {
    return (
        <section className="relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-slate-950 px-6 py-24 text-center text-white">
            {/* decorative only, and hidden for people who prefer reduced motion */}
            <video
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
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-slate-950/50" />

            <div className="mx-auto flex max-w-4xl flex-col items-center">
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
