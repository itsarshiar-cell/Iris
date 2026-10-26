// HowItWorks.tsx

// Goal: The "How it works" section of Home (#how-it-works). The README's pipeline explanation, written for non-programmers.

// Planned:
// - Webcam -> MediaPipe -> features -> calibration -> keyboard, with simple diagrams
// - Conversation side: mic -> VAD -> Whisper -> context-aware suggestions -> speech
// - Limits: accuracy, lighting, keeping the head still

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Section } from '@/site/Section'
import { Keyboard } from '@/ui/Keyboard'
import type { Dwell } from '@/input/confirm'

// Frozen dwell state: "h" shown 60% of the way to being selected. Nothing updates it, so the keyboard stays still.
const STILL: Dwell = { id: 'h', progress: 0.6, pressed: null }

export function HowItWorks() {
    return (
        <Section id="how-it-works">
            <div className="how-grid">
                <Card>
                    <CardHeader>
                        <CardTitle>Typing with your eyes</CardTitle>
                    </CardHeader>
                    <CardContent>
                        Filler yap yap yap
                    </CardContent>
                </Card>

                <Card>
                    <CardContent>
                        {/* a picture of the keyboard, not a working one */}
                        <div className="how-still" aria-hidden>
                            <Keyboard caps={false} symbols={false} paused={false} dwell={STILL} />
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent>
                        <ol className="how-notes">
                            <li>Look at a key to start selecting it</li>
                            <li>Keep looking until it fills to type it</li>
                        </ol>
                    </CardContent>
                </Card>
            </div>
        </Section>
    )
}
