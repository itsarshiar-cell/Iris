// Layout.tsx

// Goal: The shared page frame for the informative pages: nav bar, content (<Outlet />), footer.

// Planned:
// - The demo route probably skips this layout and stays full screen with gaze-only controls

import { Outlet } from 'react-router'
import { Navbar } from './Navbar.tsx'
import { Footer } from './Footer.tsx'
import './site.css'

export function Layout() {
    return (
        <div className="site">
            <Navbar />
            <main><Outlet /></main>
            <Footer />
        </div>
    )
}
