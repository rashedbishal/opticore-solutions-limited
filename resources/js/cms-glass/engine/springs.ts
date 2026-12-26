// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.
import type { PointerState, Spring, Springs } from './types';

export const sp = (): Spring => ({ x: 0, v: 0 });
export const stepSpring = (
    s: Spring,
    target: number,
    k: number,
    c: number,
    dt: number,
) => {
    s.v += ((target - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
};

export const newSprings = (): Springs => ({
    gx: sp(),
    gy: sp(),
    wob: sp(),
    pullX: sp(),
    pullY: sp(),
    squash: sp(),
    swell: sp(),
    bodyX: sp(),
    bodyY: sp(),
    slosh: sp(),
    grabX: sp(),
    grabY: sp(),
    longX: sp(),
    longY: sp(),
    jiggle: sp(),
    hover: sp(),
    blur: sp(),
    mouseX: sp(),
    mouseY: sp(),
    grow: sp(),
});
export const newState = (): PointerState => ({
    over: false,
    down: false,
    id: null,
    sx: 0,
    sy: 0,
    mx: 0,
    my: 0,
    cancelled: false,
    tapUntil: 0,
    wobbleFrom: -1e9,
});
