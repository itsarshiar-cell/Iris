let lastFire = 0
const listeners = new Set<() => void>()

const REFRACTORY_MS = 250 // after a fire, ignore triggers this long (real sensors double-fire)

export function onTrigger(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

export function fireTrigger() {
    const now = performance.now()
    if (now - lastFire < REFRACTORY_MS) return
    lastFire = now
    listeners.forEach(listener => listener())
}

window.addEventListener('keydown', e => {
    if (e.code !== 'Space') return      // only the space bar is a trigger
    if (listeners.size === 0) return    // nobody in switch mode: leave Space alone (scrolling etc.)
    e.preventDefault()                  // stop Space from scrolling or clicking a focused button
    if (e.repeat) return                // holding Space down: one press = one fire
    fireTrigger()
})