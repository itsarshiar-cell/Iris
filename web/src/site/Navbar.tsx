// Navbar.tsx

// Goal: Top bar on every informative page: logo/name on the left, page links, "Try the demo" button.

// Planned:
// - Highlight the section in view (IntersectionObserver on the section ids)
// - Collapse into a menu button on narrow screens

import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

// Sections of Home, not separate pages. Plain <a> so the browser scrolls to the id (React Router's Link doesn't)
const LINKS = [
    { to: '/#how-it-works', label: 'How it works' },
    { to: '/#about', label: 'About' },
    { to: '/#privacy', label: 'Privacy' },
]

export function Navbar() {
    return (
        <div className="fixed inset-x-0 top-0 z-50 w-full bg-linear-to-b from-black to-transparent px-4 py-6 text-white">
            <div className="mx-auto flex max-w-6xl items-center justify-between sm:px-6 lg:px-8">
                <Link to="/" className="font-catamaron text-3xl tracking-tight text-white">
                    Iris
                </Link>
                <Button>
                    <Link to="/demo">Try the demo</Link>
                </Button>
            </div>

            <nav
                aria-label="Main navigation"
                className="text-m absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-6 font-medium text-white md:flex"
            >
                {LINKS.map(l => (
                    <a key={l.to} href={l.to} className="hover:text-white/70">
                        {l.label}
                    </a>
                ))}
            </nav>
        </div>
    )
}
