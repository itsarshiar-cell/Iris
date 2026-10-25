// Setup.tsx

// Goal: "/setup". The steps before the demo: permissions -> face check -> calibration -> validation.

// Planned:
// - Ask for camera (and mic) permission with an explanation first; handle "denied"
// - FaceCheck until the face is centered and well lit
// - Enter fullscreen (calibration is in viewport pixels; a resized window breaks it)
// - CalibrationScreen, then validation (validate.ts); offer to recalibrate if error is high
// - Skip straight to the demo when storage.ts has a usable saved model
// - Then navigate to /demo

export function Setup() {
    return <h1>Setup</h1>
}