/**
 * What is inside a droplet (its label or sign): it floats in the liquid,
 * lagging when the glass moves and overshooting when it stops, and moves
 * aside for another's when two droplets join. Pure, no DOM.
 */

/** Loose enough to slosh, still enough to read within half a second. */
const FREE = { stiffness: 260, zeta: 0.4 };
/** Making room it is better damped, so words don't swing through each other. */
const JOINED = { stiffness: 320, zeta: 0.7 };
/** A panel's text and picture: a small lag and one soft settle. */
export const GENTLE = { stiffness: 300, zeta: 0.62 };
/** Space left between two labels, px. */
const GAP = 8;

/** A label's centre and half size, px. */
export interface Words {
    x: number;
    y: number;
    hw: number;
    hh: number;
}

export class Floating {
    vx = 0;
    vy = 0;

    constructor(
        public x: number,
        public y: number,
    ) {}

    /** Carried along without sloshing (the page scrolled or moved). */
    carry(dx: number, dy: number) {
        this.x += dx;
        this.y += dy;
    }

    step(
        tx: number,
        ty: number,
        joined: boolean,
        dt: number,
        spring = joined ? JOINED : FREE,
    ) {
        const { stiffness, zeta } = spring;
        const c = 2 * zeta * Math.sqrt(stiffness);
        // Small fixed steps, so a slow frame can't make it unstable.
        const steps = Math.max(1, Math.ceil(dt * 120));
        const h = dt / steps;

        for (let i = 0; i < steps; i++) {
            this.vx += (-stiffness * (this.x - tx) - c * this.vx) * h;
            this.vy += (-stiffness * (this.y - ty) - c * this.vy) * h;
            this.x += this.vx * h;
            this.y += this.vy * h;
        }
    }

    /** Never further than this from the glass's centre. */
    keepWithin(cx: number, cy: number, maxX: number, maxY: number) {
        this.x = Math.min(cx + maxX, Math.max(cx - maxX, this.x));
        this.y = Math.min(cy + maxY, Math.max(cy - maxY, this.y));
    }
}

/**
 * Where two labels in joined glass should go so they never cover each other:
 * side by side while the shapes are apart enough to keep their order, one
 * above the other once they are on top of each other. `a` goes above (or
 * left) when neither is clearly so.
 */
export function makeRoom(a: Words, b: Words) {
    const wide = a.hw + b.hw + GAP;
    const tall = a.hh + b.hh + GAP / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;

    if (Math.abs(dx) >= wide || Math.abs(dy) >= tall) {
        return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } };
    }

    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;

    if (Math.abs(dx) > wide * 0.35) {
        const half = (Math.sign(dx) * wide) / 2;

        return { a: { x: x - half, y }, b: { x: x + half, y } };
    }

    const half = ((dy < 0 ? -1 : 1) * tall) / 2;

    return { a: { x, y: y - half }, b: { x, y: y + half } };
}
