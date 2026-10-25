// GazeProvider.tsx

// Goal: Run one face tracker for the whole app and share its output, so the camera and
// MediaPipe start once instead of restarting on every page (calibration, demo).

// Planned:
// - Owns a hidden <video> and calls startFaceTracker once when mounted
// - Each frame: eyeState -> isBlinking -> gazeFeatures -> predict (if calibrated) -> filter
// - Context value: pointRef (Point | null, same shape useDwell expects), blinkRef (feeds
//   useDwell's hold), latest EyeState (for calibration and FaceCheck), model + setModel
// - While blinking, keep the last point instead of jumping
// - Viewport coordinates (clientX/Y), because targetAt uses getBoundingClientRect
// - useGaze() hook to read the context
// - Input mode from settings: 'gaze' uses this, 'mouse' falls back to useMousePoint

