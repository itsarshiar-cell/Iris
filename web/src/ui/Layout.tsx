// Layout.tsx

// Goal: The shared page frame for the informative pages: nav bar, content (<Outlet />), footer.

// Planned:
// - Nav links: Home, How it works, Demo, About, Privacy
// - The demo route probably skips this layout and stays full screen with gaze-only controls

import { Link, Outlet } from 'react-router'

export function Layout() {
    return (
        <>
            <nav>
                <Link to="/">Home</Link> <Link to="/how-it-works">How it works</Link>{' '}
                <Link to="/demo">Demo</Link> <Link to="/about">About</Link>
            </nav>
            <main><Outlet /></main>
        </>
    )

}