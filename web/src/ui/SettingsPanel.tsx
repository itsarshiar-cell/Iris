// SettingsPanel.tsx

// Goal: Change settings.ts values. A full-screen overlay laid out like the homepage's About cards.
// Every control is a big dwell target ("settings:<name>"), no sliders: the user may only have their eyes.
// Demo turns each selection into the change (see its select()) and only accepts settings targets while this is open.

import type { ReactNode } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { gazeTarget, type Dwell } from '../input/confirm'
import { useSettings } from '../settings'

type Props = {
    dwell: Dwell
    voiceName: string  // the voice in use, for display
    gaze: boolean      // eye control on (recalibrating only applies then)
}

// "Microsoft Aria Online (Natural) - English (United States)" → "Aria"
const shortVoice = (name: string) =>
    name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*(Online|\(Natural\)|-).*$/, '').trim() || name

export function SettingsPanel({ dwell, voiceName, gaze }: Props) {
    const { dwellMs, readAloud, rate, confirmMode } = useSettings()

    const button = (id: string, content: ReactNode, wide = false) => (
        <div className={wide ? 'settings-button wide' : 'settings-button'} {...gazeTarget(`settings:${id}`, dwell)}>
            {content}
        </div>
    )
    const card = (label: string, value: string, hint: string, controls: ReactNode) => (
        <div className="settings-card">
            <span className="settings-label">{label}</span>
            <span className="settings-value">{value}</span>
            <p className="settings-hint">{hint}</p>
            <div className="settings-controls">{controls}</div>
        </div>
    )

    return (
        <div className="settings" role="dialog" aria-label="Settings">
            <div className="settings-top">
                <div>
                    <span className="settings-heading">Settings</span>
                    <h2 className="settings-title">Make iris yours</h2>
                </div>
                <div className="demo-button settings-done" {...gazeTarget('settings:close', dwell)}>
                    <Check aria-hidden /> Done
                </div>
            </div>

            <div className="settings-grid">
                {card('Dwell time', `${(dwellMs / 1000).toFixed(1)} s`, 'How long to look at something to select it.',
                    <>{button('dwell-down', <Minus aria-label="Shorter" />)}{button('dwell-up', <Plus aria-label="Longer" />)}</>)}

                {card('Read aloud', readAloud ? 'On' : 'Off', 'Speak each message out loud when it’s sent.',
                    button('read', readAloud ? 'Turn off' : 'Turn on', true))}

                {card('Voice', shortVoice(voiceName), 'Plays a sample each time it changes.',
                    <>{button('voice-prev', 'Previous', true)}{button('voice-next', 'Next', true)}</>)}

                {card('Speaking speed', `${rate.toFixed(1)}×`, 'How fast messages are read out.',
                    <>{button('rate-down', <Minus aria-label="Slower" />)}{button('rate-up', <Plus aria-label="Faster" />)}</>)}

                {card('Control', gaze ? 'Eyes' : 'Mouse', 'What moves the pointer.',
                    button('mode', gaze ? 'Use the mouse' : 'Use my eyes', true))}

                {card('Calibration', gaze ? 'Saved' : 'Not needed',
                    gaze ? 'Redo it after moving your seat or a change in lighting.' : 'Only used with eye control.',
                    gaze ? button('recalibrate', 'Recalibrate', true) : null)}

                {card('Selecting', confirmMode === 'switch' ? 'Press Space' : 'Dwell',
                    'Dwell: look and wait. Press space: look, then press (stands in for the EMG sensor).',
                    button('confirm', confirmMode === 'switch' ? 'Use dwell' : 'Use Space', true))}
            </div>
        </div>
    )
}
