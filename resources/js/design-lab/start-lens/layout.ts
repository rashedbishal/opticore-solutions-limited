/**
 * Where everything sits, worked out from the size of the stage. Two states
 * (all services, one service) and two shapes (wide, upright). The CSS only
 * animates between the numbers.
 */
export interface Box {
    w: number;
    h: number;
}

const clamp = (v: number, min: number, max: number) =>
    Math.min(Math.max(v, min), max);

export function layout({ w, h }: Box, count: number, active: number) {
    const wide = w / h > 1.1;

    if (active < 0) {
        const room = h - 44; // the line of text at the bottom
        const R = Math.min(
            clamp(Math.min(w * 0.17, h * 0.18), 44, 190) * 1.7,
            room / 2 - 40,
            w / 2 - (w < 560 ? 72 : 190),
        );

        return {
            wide,
            cx: w / 2,
            cy: room / 2,
            r: Math.min(clamp(Math.min(w * 0.17, h * 0.18), 44, 190), R - 24),
            R,
            angles: Array.from(
                { length: count },
                (_, i) => -90 + (i * 360) / count,
            ),
            panel: { left: 0, top: 0 },
        };
    }

    if (wide) {
        const r = clamp(Math.min(h * 0.24, w * 0.095), 40, 230);
        const R = r + Math.max(22, r * 0.3);
        const cx = R + clamp(w * 0.12, 124, 260); // room for a name
        const step = 34;
        const half = Math.floor(count / 2);

        return {
            wide,
            cx,
            cy: h / 2,
            r,
            R,
            // the chosen one at nine o'clock, the rest above and below it
            angles: Array.from(
                { length: count },
                (_, i) =>
                    180 +
                    (((i - active + count + half) % count) - half) * -step,
            ),
            panel: { left: cx + r + clamp(w * 0.035, 20, 120), top: 0 },
        };
    }

    const r = clamp(Math.min(w * 0.14, h * 0.085), 36, 110);
    const R = Math.min(w / 2 - 58, r + Math.max(52, r * 0.7));
    const cy = h - r - 4;

    return {
        wide,
        cx: w / 2,
        cy,
        r,
        R,
        // a fan over the lens; the panel stands above it
        angles: Array.from(
            { length: count },
            (_, i) => 180 + (i * 180) / (count - 1),
        ),
        panel: { left: 0, top: cy - R - 30 },
    };
}
