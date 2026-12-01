// calibration.ts

// Goal: Learn a mapping from gaze features (gazeFeatures output) to screen pixels.

// Where the calibration dots appear, as fractions of screen width/height (4x4 grid).
// const POS = [0.1, 0.37, 0.63, 0.9]
// const XS = [0.05, 0.27, 0.5, 0.73, 0.95]          // 5 columns, closer to the edges (the keyboard is full width)
// const YS = [0.1, 0.35, 0.55, 0.68, 0.8, 0.92]     // 6 rows, 4 of them in the lower half
// export const TARGETS = YS.flatMap(y => XS.map(x => ({ x, y })))   // 30 dots

const TOP_ROWS = [0.15, 0.42]                    // messages; quick phrases + composer
const KEY_ROWS = [0.54, 0.63, 0.72, 0.82, 0.92]  // suggestion bar + the 4 key rows (keyboard = bottom 50%, App.css)
const SPARSE_COLS = [0.1, 0.5, 0.9]
const DENSE_COLS = [0.05, 0.27, 0.5, 0.73, 0.95] // the keyboard spans the full width

const grid = (ys: number[], xs: number[]) => ys.flatMap(y => xs.map(x => ({ x, y })))
export const TARGETS = [...grid(TOP_ROWS, SPARSE_COLS), ...grid(KEY_ROWS, DENSE_COLS)] // 6 + 25 = 31 dots



// One frame of data: the features we saw, and the pixel the user was looking at.
export type Sample = { f: number[]; x: number; y: number }

// One weight per feature, for each screen axis.
export type Model = { wx: number[]; wy: number[] }

// Ridge regression: find weights w so that (features · w) ≈ target pixel.
// Solves (FᵀF + λI) w = Fᵀt. λ (lambda) keeps weights small so the fit doesn't go wild.
// use[i] = false leaves feature i out (its weight is 0), e.g. head pose when the head didn't move.
export function fit(samples: Sample[], use?: boolean[], lambda = 1e-3): Model {
    const n = samples[0].f.length
    const A = Array.from({ length: n }, () => new Array(n).fill(0)) // FᵀF
    const bx = new Array(n).fill(0), by = new Array(n).fill(0)      // Fᵀx, Fᵀy
    for (const s of samples) {
        for (let i = 0; i < n; i++) {
            bx[i] += s.f[i] * s.x
            by[i] += s.f[i] * s.y
            for (let j = 0; j < n; j++) A[i][j] += s.f[i] * s.f[j]
        }
    }
    for (let i = 1; i < n; i++) A[i][i] += lambda // skip i = 0, the constant 1 (offset shouldn't be penalized)
    // a left-out feature: replace its equation with "w[i] = 0" and remove it from the others
    for (let i = 0; i < n; i++) {
        if (use?.[i] !== false) continue
        for (let j = 0; j < n; j++) { A[i][j] = 0; A[j][i] = 0 }
        A[i][i] = 1
        bx[i] = 0
        by[i] = 0
    }
    return { wx: solve(A, bx), wy: solve(A, by) }
}

// Standard deviation of feature i over all samples: how much it varied during calibration.
export function spread(samples: Sample[], i: number) {
    const mean = samples.reduce((sum, s) => sum + s.f[i], 0) / samples.length
    return Math.sqrt(samples.reduce((sum, s) => sum + (s.f[i] - mean) ** 2, 0) / samples.length)
}

// Apply the model to a new frame's features -> screen pixel.
export function predict(m: Model, f: number[]) {
    let x = 0, y = 0
    for (let i = 0; i < f.length; i++) { x += m.wx[i] * f[i]; y += m.wy[i] * f[i] }
    return { x, y }
}

// Solve A w = b with Gaussian elimination (fine for a 7x7 system).
function solve(A: number[][], b: number[]): number[] {
    const n = b.length
    const M = A.map((row, i) => [...row, b[i]]) // copy into augmented matrix [A | b]
    for (let c = 0; c < n; c++) {
        // pivot: swap in the row with the biggest value in this column, for numerical stability
        let p = c
        for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
        ;[M[c], M[p]] = [M[p], M[c]]
        // eliminate this column from every row below
        for (let r = c + 1; r < n; r++) {
            const k = M[r][c] / M[c][c]
            for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]
        }
    }
    // back-substitute from the last row up
    const w = new Array(n).fill(0)
    for (let i = n - 1; i >= 0; i--) {
        let s = M[i][n]
        for (let j = i + 1; j < n; j++) s -= M[i][j] * w[j]
        w[i] = s / M[i][i]
    }
    return w
}
