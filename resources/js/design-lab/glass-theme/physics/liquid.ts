/**
 * The neck between two droplets of glass. It jumps across when they come
 * close, thins as they part, and snaps. Pure geometry, no DOM.
 */

/** Gap at which a neck jumps across, and at which it snaps, px. */
export const JOIN_AT = 18;
export const BREAK_AT = 30;

/** A glass shape's centre and half size, px. */
export interface Drop {
    x: number;
    y: number;
    hw: number;
    hh: number;
}

export interface Neck {
    /** Where it starts and ends: inside each shape. */
    ax: number;
    ay: number;
    bx: number;
    by: number;
    /** Half thickness at each end, and the space between the surfaces. */
    ra: number;
    rb: number;
    gap: number;
}

/** The nearest point of a shape's core line to (x, y). */
function core(d: Drop, x: number, y: number) {
    const r = Math.min(d.hw, d.hh);

    return {
        x: Math.min(d.x + d.hw - r, Math.max(d.x - d.hw + r, x)),
        y: Math.min(d.y + d.hh - r, Math.max(d.y - d.hh + r, y)),
    };
}

/** The shortest neck between two capsules or circles. */
export function neck(a: Drop, b: Drop): Neck {
    let from = core(a, b.x, b.y);
    const to = core(b, from.x, from.y);
    from = core(a, to.x, to.y);
    const ra = Math.min(a.hw, a.hh);
    const rb = Math.min(b.hw, b.hh);

    return {
        ax: from.x,
        ay: from.y,
        bx: to.x,
        by: to.y,
        ra,
        rb,
        gap: Math.hypot(to.x - from.x, to.y - from.y) - ra - rb,
    };
}

/** Whether a neck holds, given whether it held a moment ago. */
export function holds(gap: number, held: boolean) {
    return gap < (held ? BREAK_AT : JOIN_AT);
}

/** The waist's thickness as a share of the smaller shape's, 0-1. */
export function waist(gap: number) {
    const left = Math.min(1, Math.max(0, 1 - gap / BREAK_AT));

    return Math.max(0.22, left ** 1.2);
}

/**
 * The neck's curved side: a circle that touches both ends from outside and
 * leaves the given half width at the waist, so the outline never has a
 * corner. Given as (x along the neck from its start, y out from its axis,
 * radius); null where the ends already cover it.
 */
export function fillet(n: Neck, half: number) {
    const length = Math.hypot(n.bx - n.ax, n.by - n.ay);

    if (length < 1) {
        return null;
    }

    const w = Math.min(half, Math.min(n.ra, n.rb) - 0.4);
    const a = (length ** 2 + n.ra ** 2 - n.rb ** 2) / (2 * length);
    const b = (n.ra - n.rb) / length;
    const B = a * b + w - n.ra;
    const C = a ** 2 + w ** 2 - n.ra ** 2;
    const root = B ** 2 - b ** 2 * C;
    const below = -B + Math.sqrt(Math.max(0, root));

    if (C <= 0 || root < 0 || below <= 0) {
        return null;
    }

    const radius = C / below;

    return { x: a + b * radius, y: w + radius, radius };
}

/**
 * How widely two overlapping shapes flow into each other, px: not at all for
 * matching pills in line (their outlines run together, and blending would
 * swell them), more the more they differ.
 */
export function flow(n: Neck) {
    const unlike = Math.abs(n.ra - n.rb) + Math.abs(n.ay - n.by);

    return Math.min(44, unlike * 2);
}
