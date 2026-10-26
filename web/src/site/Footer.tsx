// Footer.tsx

// Goal: Bottom of every informative page.

import { Link } from 'react-router'
import { LINKS } from './Navbar.tsx'

const REPO = 'https://github.com/itsarshiar-cell/Iris'

export function Footer() {
    return (
        <footer className="footer">
            {/* same max width as the navbar and .about-grid, so the wordmark lines up with the navbar logo */}
            <div className="footer-inner">
                <div>
                    <Link to="/" className="footer-logo">iris</Link>
                    <a href="/#privacy" className="footer-note">Camera video never leaves your browser.</a>
                </div>

                <nav aria-label="Footer navigation" className="footer-links">
                    {LINKS.map(l => <a key={l.to} href={l.to}>{l.label}</a>)}
                    <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>
                </nav>
            </div>
        </footer>
    )
}
