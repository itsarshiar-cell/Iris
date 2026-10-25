// Keyboard.tsx

// Goal: The on-screen keyboard. Every key is a gaze target; App decides what a selection does.

import { gazeTarget, type Dwell } from '../input/confirm'

// id = what App receives when the key is selected. Character keys use the character itself.
type Key = { id: string; label: string; grow?: number; action?: boolean }

const ch = (c: string): Key => ({ id: c, label: c })
const action = (id: string, label: string, grow: number): Key => ({ id, label, grow, action: true })

const DELETE = action('delete', '⌫', 1.5)
const RETURN = action('return', 'return', 1.75)

const LETTERS: Key[][] = [
    [...[...'qwertyuiop'].map(ch), DELETE],
    [...[...'asdfghjkl'].map(ch), RETURN],
    [...'zxcvbnm,.?'].map(ch),
]
const SYMBOLS: Key[][] = [
    [...[...'1234567890'].map(ch), DELETE],
    [...[...'-/:;()$&@'].map(ch), RETURN],
    [...`!'"#%*+,.?`].map(ch),
]

type Props = { caps: boolean; symbols: boolean; paused: boolean; dwell: Dwell }

export function Keyboard({ caps, symbols, paused, dwell }: Props) {
    const rows = [...(symbols ? SYMBOLS : LETTERS), [
        action('layer', symbols ? 'ABC' : '123', 1.5),
        action('shift', '⇧', 1.5),
        action('space', 'space', 6),
        action('pause', paused ? 'resume' : 'pause', 1.75),
    ]]
    return (
        <div className="keyboard">
            {rows.map((row, r) => (
                <div key={r} className="key-row">
                    {row.map(k => {
                        const t = gazeTarget(k.id, dwell)
                        return (
                            <div key={k.id} {...t} className={k.action ? 'key action' : 'key'}
                                data-on={(k.id === 'shift' && caps) || undefined}
                                style={{ ...t.style, flexGrow: k.grow ?? 1 }}>
                                {caps && !k.action ? k.label.toUpperCase() : k.label}
                            </div>
                        )
                    })}
                </div>
            ))}
        </div>
    )
}
