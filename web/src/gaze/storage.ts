// storage.ts

// Goal: Save and load the calibration Model, so reloading the page doesn't force recalibration.

// Planned:
// - saveModel(model) / loadModel(): Model | null, in localStorage wrapped in try/catch
// - Store alongside it: FEATURES names, window.innerWidth/innerHeight, timestamp
// - loadModel returns null if the feature list or window size changed (the weights no longer apply)
