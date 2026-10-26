// Navbar.tsx

// Goal: Top bar on every informative page: logo/name on the left, page links, "Try the demo" button.

// Planned:
// - Highlight the section in view (IntersectionObserver on the section ids)
// - Collapse into a menu button on narrow screens

import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'

// Sections of Home, not separate pages. Plain <a> so the browser scrolls to the id (React Router's Link doesn't)
export const LINKS = [
    { to: '/#about', label: 'About' },
    { to: '/#how-it-works', label: 'How it works' },
    { to: '/#privacy', label: 'Privacy' },
]

export function Navbar() {
    const barRef = useRef<HTMLDivElement>(null)
    const [overHero, setOverHero] = useState(true)
    const { pathname } = useLocation()

    // Over the hero video: white text on a dark gradient. Anywhere else: black text, no gradient.
    // "Over" = the hero's bottom edge is still below the bar's.
    useEffect(() => {
        let frame = 0
        const update = () => {
            frame = 0
            const hero = document.getElementById('hero')
            const bar = barRef.current
            setOverHero(!!hero && !!bar && hero.getBoundingClientRect().bottom > bar.offsetHeight)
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
    }, [pathname])  // re-check on a new page, which may not have a hero

    return (
        <div
            ref={barRef}
            className={`fixed inset-x-0 top-0 z-50 w-full px-6 py-6 transition-colors duration-500 ${overHero ? 'text-white delay-300' : 'text-black'}`}
        >
            {/* two background layers, since a gradient can't transition but opacity can:
                the gradient over the hero, solid white everywhere else so page content doesn't show through.
                A transition uses the timing of the state it's going to, so the overHero classes set the scroll-up timing:
                the white clears first (300ms), then the gradient and white text come in from transparent.
                Scrolling down, both fade at once. */}
            <div
                aria-hidden
                className={`absolute inset-0 -z-10 bg-white transition-opacity ${overHero ? 'opacity-0 duration-300' : 'opacity-100 duration-500'}`}
            />
            <div
                aria-hidden
                className={`absolute inset-0 -z-10 bg-linear-to-b from-black to-transparent transition-opacity duration-500 ${overHero ? 'opacity-100 delay-300' : 'opacity-0'}`}
            />

            {/* same max width as .about-grid in site.css, so the logo and button line up with the About cards */}
            <div className="mx-auto flex max-w-[60rem] items-center justify-between">
                <Link to="/" className="font-catamaran text-3xl tracking-tight">
                    iris
                </Link>
                <Button>
                    <Link to="/demo">Try the demo</Link>
                </Button>
            </div>

            <nav
                aria-label="Main navigation"
                className="text-m absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-6 font-medium md:flex"
            >
                {LINKS.map(l => (
                    <a key={l.to} href={l.to} className="transition-opacity hover:opacity-70">
                        {l.label}
                    </a>
                ))}
            </nav>
        </div>
    )
}
