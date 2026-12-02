import type { Mode } from '../states/glassMachine';

/** The source video's frame, in px. Every value here is in this space. */
export const STAGE_W = 1839;
export const STAGE_H = 988;

type Shape = {
    width: number;
    height: number;
    borderRadius: number;
    x: number;
    y: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    opacity: number;
};

const rest = { y: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1 };

/** Resting glass shape for each mode, measured from the reference frames. */
export const SHAPES: Record<Mode, Shape> = {
    intro: { width: 650, height: 650, borderRadius: 325, x: 0, ...rest },
    sphere: { width: 650, height: 650, borderRadius: 325, x: 0, ...rest },
    controls: { width: 930, height: 356, borderRadius: 178, x: 0, ...rest },
    menu: { width: 580, height: 735, borderRadius: 100, x: 0, ...rest },
    // The action pill sits left of centre so the pill + close bubble group is centred.
    viewer: { width: 660, height: 350, borderRadius: 175, x: -197, ...rest },
};

/** The detached close bubble in the viewer. */
export const BUD = { size: 310, x: 372 };

/** Glass sheet in the dune scene, positioned by the y of its bottom edge. */
export const SHEET = {
    width: 1408,
    height: 1300,
    radius: 115,
    restBottom: 850,
    hiddenBottom: -60,
};
export const sheetY = (bottom: number) => bottom - SHEET.height;
