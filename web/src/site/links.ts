// links.ts

// Goal: The page links shared by the navbar and the footer.
// In its own file because a .tsx file that exports a component may only export components (react-refresh lint rule).

// Sections of Home, not separate pages. Plain <a> so the browser scrolls to the id (React Router's Link doesn't)
export const LINKS = [
    { to: '/#about', label: 'About' },
    { to: '/#how-it-works', label: 'How it works' },
    { to: '/#privacy', label: 'Privacy' },
]
