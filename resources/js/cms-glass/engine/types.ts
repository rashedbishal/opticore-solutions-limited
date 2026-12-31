// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.

/** How a mark is painted into the map the rims reflect: a colour area, a real line of text, or an icon. */
export type MarkLook = {
    c: string;
    a: number;
    /** a line of text, drawn in its own font */
    t?: string;
    f?: string;
    ls?: string;
    /** an icon, as the serialised svg */
    svg?: string;
    /** corner radius of a coloured area */
    r?: number;
    /** the element a line of text, an icon or a coloured area belongs to */
    el?: HTMLElement | SVGElement;
};

/** A mark on a glass piece: its place and size in pixels from the piece's top-left corner, at scale 1. */
export type Spot = MarkLook & {
    dx: number;
    dy: number;
    dw: number;
    dh: number;
};

/** A mark on the page itself (outside any glass piece), in page coordinates. */
export type PageSpot = MarkLook & {
    x: number;
    y: number;
    w: number;
    h: number;
};

export type Item = {
    el: HTMLElement;
    kind: 'ctl' | 'panel';
    radius: number;
    nested: boolean;
    clips: HTMLElement[];
    draggable: boolean;
    /** a whole card that behaves like the demo's modal sheet: press anywhere, drag, jelly release */
    sheet: boolean;
    /** a table card: not draggable, drawn frosted and milky so the page behind hardly shows through it */
    solid?: boolean;
    /** how milky it is drawn: a table card 1, any other card 0.6 (hazy, still see-through) */
    milk?: number;
    /** extra blur of what is behind it: a card 1 (hazy, cloudy), a table card 0 */
    haze?: number;
    /** a table card (kept as it was) */
    tableCard?: boolean;
    /** a field or button inside a hazy card: it sees the card's own tone, not the waves behind the card */
    inCard?: boolean;
    fading?: boolean;
    /** a modal whose own animation is fading it out */
    leaving?: boolean;
    /** how much of the glass is still shown while the modal is fading out */
    fadeA?: number;
    /** when its way out began, and how much of its size it still has */
    leaveAt?: number;
    leaveK?: number;
    /** the colour (0..1 rgb and strength) a primary or destructive control is tinted with, from --gl-tint */
    tint?: [number, number, number, number];
    /** where the tint is heading (1 on, 0 off) and how far it has got: the colour fades in and out */
    tintGoal?: number;
    tintK?: number;
    /** Light/dark: 1 when the ground under a small control is dark (the glass and its text turn dark), eased */
    flip?: number;
    flipTarget?: number;
    flipDark?: boolean;
    /** how busy (text, icons) the page is under the piece's shadow, smoothed: 0 plain, 1 full of text */
    busy?: number;
    busyTarget?: number;
    /** coloured parts of the piece (icon tiles, text, badges), used to paint what its neighbours reflect */
    spots?: Spot[];
    spotsAt?: number;
    /** where the piece is this frame, for working out what lies under it */
    rect?: {
        l: number;
        t: number;
        w: number;
        h: number;
        sx: number;
        sy: number;
    };
    /** the size of the piece (at scale 1) when its marks were read; a different size means read them again */
    capSize?: { w: number; h: number };
    /** label effects currently applied (motion blur, skew, fingertip fade) */
    fx?: boolean;
    /** the modal's bloom out of the control that opened it, then its contents swim into focus */
    enter?: {
        x: Spring;
        y: Spring;
        w: Spring;
        h: Spring;
        show: Spring;
        since: number;
        kicked: boolean;
    };
    /** its own size at rest, and whether it is leaning (skewed) this frame */
    size?: { w: number; h: number };
    lean?: boolean;
    /** when the ground under it was last looked at */
    busyAt?: number;
    groundAt?: number;
    S: Springs;
    st: PointerState;
    base: { cx: number; cy: number; w: number; h: number };
    dom: { tx: number; ty: number; sx: number; sy: number; on: boolean };
};

export type Spring = { x: number; v: number };

export type Springs = Record<
    | 'pullX'
    | 'pullY'
    | 'squash'
    | 'swell'
    | 'bodyX'
    | 'bodyY'
    | 'slosh'
    | 'gx'
    | 'gy'
    | 'wob'
    | 'grabX'
    | 'grabY'
    | 'longX'
    | 'longY'
    | 'jiggle'
    | 'hover'
    | 'blur'
    | 'mouseX'
    | 'mouseY'
    | 'grow',
    Spring
>;

export type PointerState = {
    over: boolean;
    down: boolean;
    id: number | null;
    sx: number;
    sy: number;
    mx: number;
    my: number;
    cancelled: boolean;
    tapUntil: number;
    wobbleFrom: number;
};
