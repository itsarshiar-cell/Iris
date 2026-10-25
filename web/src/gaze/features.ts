// features.ts 

// Goal: Compute the iris position relative to the corners of the eyes.

// Landmark indices from MediaPipe's 478-point face mesh
export const EYES = [
    { outer: 33, inner: 133, top: 159, bottom: 145, iris: 468 },
    { outer: 263, inner: 362, top: 386, bottom: 374, iris: 473 }
]

type Blend = { categoryName: string; score: number }[]

// "lm" is the array of landmarks. Each landmark has a x and y value across the video frame.
// Essentially, each landmark has a coordinate that we're trying to break apart and use.
export function gazeFeatures(lm: {x:number;y:number}[], bs: Blend = []) {
    const f: number[] = [];
    for (const e of EYES) {
        const o = lm[e.outer], n = lm[e.inner], c = lm[e.iris];
        const w = Math.hypot(n.x - o.x, n.y - o.y);
        const midX = (o.x + n.x)/2, midY = (lm[e.top].y + lm[e.bottom].y)/2;
        f.push((c.x - midX)/ w, (c.y - midY)/w);
    }
    const ex = (f[0] + f[2])/2, ey = (f[1] + f[3])/2;
    const s = (name: string) => bs.find(b => b.categoryName === name)?.score ?? 0;
    const ly = (s('eyeLookDownLeft') + s('eyeLookDownRight') - s('eyeLookUpLeft') - s('eyeLookUpRight')) / 2;
    return [1, ex, ey, ly, ex*ey, ex*ex, ey*ey];
}