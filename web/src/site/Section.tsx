// Section.tsx

// Goal: A titled content block with consistent width and spacing, so pages stay uniform.

// id is the anchor the navbar links to (e.g. /#privacy)
// Fades and slides up the first time it scrolls into view (the .revealed styles in site.css)

import { useEffect, useRef, useState, type ReactNode } from 'react'

type Props = {
    title?: string
    id?: string
    children: ReactNode
}

export function Section({ title, id, children }: Props) {
    const ref = useRef<HTMLElement>(null)
    const [revealed, setRevealed] = useState(false)

    // Reveal once 20% of the section is on screen, then stop watching so it doesn't hide again on scroll up
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return
            setRevealed(true)
            observer.disconnect()
        }, { threshold: 0.2 })
        observer.observe(el)
        return () => observer.disconnect()
    }, [])

    return (
        <section ref={ref} className={revealed ? 'section revealed' : 'section'} id={id}>
            {title && <h2>{title}</h2>}
            {children}
        </section>
    )
}
