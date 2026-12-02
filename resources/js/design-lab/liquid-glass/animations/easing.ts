/**
 * CSS-style cubic-bezier easing for GSAP, so the curves from
 * references/animation-spec.md can be used exactly as measured.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;

    const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
    const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
    const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

    const solveT = (x: number) => {
        let t = x;

        for (let i = 0; i < 8; i++) {
            const err = sampleX(t) - x;

            if (Math.abs(err) < 1e-6) {
                return t;
            }

            const d = slopeX(t);

            if (Math.abs(d) < 1e-6) {
                break;
            }

            t -= err / d;
        }

        // Newton didn't converge: fall back to bisection.
        let lo = 0;
        let hi = 1;
        t = x;

        while (hi - lo > 1e-6) {
            if (sampleX(t) < x) {
                lo = t;
            } else {
                hi = t;
            }

            t = (lo + hi) / 2;
        }

        return t;
    };

    return (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : sampleY(solveT(p)));
}

/** The curves the spec identified. */
export const EASE = {
    ease: cubicBezier(0.25, 0.1, 0.25, 1),
    in: cubicBezier(0.42, 0, 1, 1),
    out: cubicBezier(0, 0, 0.58, 1),
    inOut: cubicBezier(0.42, 0, 0.58, 1),
    spring: cubicBezier(0.34, 1.56, 0.64, 1),
    linear: 'none',
} as const;
