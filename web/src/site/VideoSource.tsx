// VideoSource.tsx

// Goal: A small glass label pinned to the bottom-right corner of a video, saying where the clip came from.
// The parent needs `position: relative`. Same look as the glass Button variant, but it's a <p>: it isn't clickable.

import type { ReactNode } from 'react'

export function VideoSource({ children }: { children: ReactNode }) {
    return (
        <p className="absolute right-3 bottom-3 rounded-lg border border-white/25 bg-white/10 px-2 py-1 text-xs text-white shadow-sm backdrop-blur-md">
            {children}
        </p>
    )
}
