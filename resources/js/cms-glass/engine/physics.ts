/**
 * How a piece of CMS glass moves. The laws are those of the home page's Start Now droplet (a body on springs, held
 * back like a rubber band, drawn out toward the finger, swinging free when it is let go); the measures are the CMS's
 * own. Its pieces are small and close together and carry text people are reading, so:
 *  - a large piece is heavier than a small one: it travels less and answers more slowly;
 *  - glass is a liquid: what it gains in length it loses in height, its volume stays the same;
 *  - growing and stretching are counted in pixels, so a wide button or a whole table never balloons.
 */
export type Body = {
    /** the furthest it follows a finger sideways and up or down, in px */
    reachX: number;
    reachY: number;
    /** how far one side is drawn out into a drop, in px */
    drawX: number;
    drawY: number;
    /** the distance at which it has given half of what it can give */
    half: number;
    /** how much of the full stretch its width can take (1: a small button) */
    supple: number;
    /** growth while the pointer rests on it, and while it is pressed */
    hover: number;
    press: number;
    /** 1: a small button; heavier pieces are slower */
    mass: number;
};

export function bodyOf(w: number, h: number, sheet: boolean): Body {
    if (sheet) {
        const small = Math.min(1, 360 / Math.max(w, h, 1));

        return {
            reachX: 16 + 26 * small,
            reachY: 12 + 18 * small,
            drawX: 12,
            drawY: 12,
            half: 220,
            supple: Math.min(1, 320 / Math.max(w, 1)),
            hover: 0,
            press: Math.min(0.02, 8 / Math.max(w, 1)),
            mass: 1.5 - 0.3 * small,
        };
    }

    const thick = Math.min(h, 56);

    return {
        reachX: 12 + thick * 0.55,
        reachY: 9 + thick * 0.4,
        drawX: thick * 0.2,
        drawY: thick * 0.26,
        half: thick * 1.35,
        supple: Math.min(1, 130 / Math.max(w, 1)),
        hover: Math.min(0.035, 5 / Math.max(w, 1)),
        press: Math.min(0.09, 11 / Math.max(w, 1)),
        mass: 1 + 0.35 * Math.min(1, Math.max(w - 120, 0) / 400),
    };
}

/** A rubber band: it follows closely at first and ever more reluctantly, never past `limit`. */
export const band = (d: number, limit: number) =>
    Math.sign(d) * limit * (1 - 1 / ((Math.abs(d) * 0.75) / limit + 1));
