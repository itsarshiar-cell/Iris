// Hero.tsx

// Goal: The big intro block at the top of a page: title, one-sentence subtitle, optional buttons.

// Planned:
// - Home uses it with "Try the demo" + "How it works" buttons and the typing-by-gaze clip
// - Other pages can reuse it with just a title and subtitle

import type { ReactNode } from 'react'

type Props = {
    title: string
    subtitle?: string
    children?: ReactNode // buttons / media
}

export function Hero({ title, subtitle, children }: Props) {
    return (
        <section className="hero">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
            {children}
        </section>
    )
}
