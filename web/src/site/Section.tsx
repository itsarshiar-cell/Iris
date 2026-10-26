// Section.tsx

// Goal: A titled content block with consistent width and spacing, so pages stay uniform.

// Planned:
// - Optional id for in-page links (e.g. /how-it-works#conversation)

import type { ReactNode } from 'react'

type Props = {
    title?: string
    id?: string
    children: ReactNode
}

export function Section({ title, id, children }: Props) {
    return (
        <section className="section" id={id}>
            {title && <h2>{title}</h2>}
            {children}
        </section>
    )
}
