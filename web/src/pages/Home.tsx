// Home.tsx

// Goal: Landing page at "/". What iris is, who it's for, and a "Try the demo" button.

// Planned:
// - Short explanation, a clip or GIF of typing by gaze
// - Key numbers once measured: calibration error (validate.ts), words per minute
// - Note that video never leaves the browser
// - On mobile: say the demo needs a desktop browser with a webcam

import { Hero } from '../site/Hero.tsx'
import { HowItWorks } from './HowItWorks.tsx'
import { About } from './About.tsx'
import { Privacy } from './Privacy.tsx'

// One long page: the hero, then each section in normal flow below it. The navbar links jump to their ids.
export function Home() {
    return (
        <>
            <Hero />
            <HowItWorks />
            <About />
            <Privacy />
        </>
    )
}