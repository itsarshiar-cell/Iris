// Navbar.tsx

// Goal: Top bar on every informative page: logo/name on the left, page links, "Try the demo" button.

// Planned:
// - Highlight the current page (NavLink sets .active)
// - Collapse into a menu button on narrow screens

import { Link, NavLink } from 'react-router'

const LINKS = [
    { to: '/how-it-works', label: 'How it works' },
    { to: '/about', label: 'About' },
    { to: '/privacy', label: 'Privacy' },
]

export function Navbar() {
    return (
        <nav className="navbar">
            <Link to="/" className="navbar-brand">Iris</Link>
            <div className="navbar-links">
                {LINKS.map(l => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
            </div>
            <Link to="/demo" className="navbar-cta">Try the demo</Link>
        </nav>
    )
}
