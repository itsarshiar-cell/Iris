// Home.tsx

// Goal: Landing page at "/". What iris is, who it's for, and a "Try the demo" button.

import { Hero } from '../site/Hero.tsx'
import { HowItWorks } from './HowItWorks.tsx'
import { About } from './About.tsx'
import { Numbers } from './Numbers.tsx'
import { Privacy } from './Privacy.tsx'

// One long page: the hero, then each section in normal flow below it. The navbar links jump to their ids.
export function Home() {
    return (
        <>
            <Hero />
            <About />
            <HowItWorks />
            <Numbers />
            <Privacy />
        </>
    )
}