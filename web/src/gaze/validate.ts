// validate.ts

// Goal: Measure how accurate a calibration is, using fresh dots that weren't used to fit it.

// Planned:
// - VALIDATION_TARGETS: about 5 positions (fractions of the viewport) different from calibration's TARGETS
// - score(samples, model): mean and worst error in px, overall and separately for x and y
// - A threshold for "good enough", otherwise prompt to recalibrate
// - The mean error is a real number to quote on the How it works page
