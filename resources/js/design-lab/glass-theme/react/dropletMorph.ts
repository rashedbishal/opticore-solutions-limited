/**
 * The toolbar becoming a menu, as a droplet (the reference clip at 22 s):
 * the pill squeezes into a drop at the pressed icon, rises as a teardrop
 * whose tail points back there, swells into a blob and settles. Closing
 * plays it backwards, a little faster.
 */

export const OPEN_MS = 560;
export const CLOSE_MS = 380;

interface Shape {
    left: number;
    bottom: number;
    width: number;
    height: number;
    radius: number;
}

export interface Morph {
    /** The pill and the menu, and the room both sit in. */
    pill: { width: number; height: number };
    menu: { width: number; height: number };
    radius: number;
    /** The pressed icon's centre, from the room's left edge, px. */
    icon: number;
}

/** The glass's box at each point of the opening. */
export function menuKeyframes({ pill, menu, radius, icon }: Morph): Keyframe[] {
    const centre = menu.width / 2;
    const rising = icon + (centre - icon) * 0.4;
    const shapes: [number, Shape][] = [
        [
            0,
            {
                left: centre - pill.width / 2,
                bottom: 0,
                ...pill,
                radius,
            },
        ],
        [
            0.18,
            { left: icon - 30, bottom: 2, width: 60, height: 52, radius: 30 },
        ],
        [
            0.4,
            {
                left: rising - 58,
                bottom: 40,
                width: 116,
                height: 140,
                radius: 58,
            },
        ],
        [
            0.64,
            {
                left: -8,
                bottom: 14,
                width: menu.width + 16,
                height: menu.height - 20,
                radius: 96,
            },
        ],
        [
            0.82,
            {
                left: -3,
                bottom: -2,
                width: menu.width + 6,
                height: menu.height + 8,
                radius: 40,
            },
        ],
        [1, { left: 0, bottom: 0, ...menu, radius }],
    ];

    return shapes.map(([offset, s]) => ({
        offset,
        left: `${s.left}px`,
        bottom: `${s.bottom}px`,
        width: `${s.width}px`,
        height: `${s.height}px`,
        borderRadius: `${s.radius}px`,
    }));
}

/** The rows: unseen in the drop, then blurred and warped until it settles. */
export function rowKeyframes(): Keyframe[] {
    const at = (
        offset: number,
        opacity: number,
        blur: number,
        x: number,
        y: number,
    ) => ({
        offset,
        opacity,
        filter: `blur(${blur}px)`,
        transform: `translateX(-50%) scale(${x}, ${y})`,
    });

    return [
        at(0, 0, 8, 0.25, 0.25),
        at(0.2, 0, 8, 0.3, 0.3),
        at(0.4, 0.6, 6, 0.55, 0.65),
        at(0.64, 1, 4, 1.04, 0.92),
        at(0.82, 1, 1.5, 1.01, 1.02),
        at(1, 1, 0, 1, 1),
    ];
}

/** How far the tail still reaches back at progress p (0 closed, 1 open). */
export function tailReach(p: number) {
    if (p < 0.12 || p > 0.62) {
        return 0;
    }

    return p < 0.4 ? Math.min(1, (p - 0.12) / 0.12) : (0.62 - p) / 0.22;
}

/** How long the content takes to sharpen after the shape arrives, ms. */
export const SHARPEN_MS = 200;

function ramp(x: number, from: number, to: number) {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));

    return t * t * (3 - 2 * t);
}

/**
 * The content `ms` into a change (the clip at 21-23 s): what was there blurs
 * and fades as the glass gathers into a drop; what is coming appears soft
 * inside the drop, spreads with the glass and sharpens last.
 */
export function contentAt(ms: number, open: boolean) {
    const shape = open ? OPEN_MS : CLOSE_MS;
    const p = ms / shape;
    // The old content leaves and the new arrives around the smallest drop.
    const swap = open ? 0.18 : 0.6;
    const done = ms >= shape + SHARPEN_MS;

    if (p < swap) {
        return {
            arriving: false,
            alpha: 1 - ramp(p, swap * 0.4, swap),
            soft: ramp(p, 0, swap * 0.7),
            done,
        };
    }

    // Soft while the shape still moves; the last of it clears afterwards.
    const settled = ramp(ms, shape, shape + SHARPEN_MS);

    return {
        arriving: true,
        alpha: ramp(p, swap, swap + (open ? 0.25 : 0.3)),
        soft: (1 - 0.7 * ramp(p, swap, 1)) * (1 - settled),
        done,
    };
}
