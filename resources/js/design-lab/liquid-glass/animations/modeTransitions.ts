import type { Mode } from '../states/glassMachine';
import gsap from 'gsap';
import { EASE } from './easing';
import { BLURRED, SEL, SHARP } from './selectors';
import { BUD, SHAPES } from './shapes';

/*
 * Transitions between UI modes. Each one replays the choreography the reference
 * video uses for that change (`#n` = row of the motion table in
 * references/animation-spec.md) and always ends on SHAPES[to], so a transition
 * that interrupts another one still settles in the right place.
 */

type Step = {
    vars: gsap.TweenVars;
    duration: number;
    ease?: gsap.EaseString | gsap.EaseFunction;
    at?: number;
};
type Choreography = { steps: Step[]; reveal: number; budAt?: number };

const WOBBLE: Step = {
    vars: { scaleX: 1, scaleY: 1 },
    duration: 0.7,
    ease: 'elastic.out(1, 0.4)',
};
const DROPLET = { width: 230, height: 270, borderRadius: 125 };
const SQUARE = { width: 490, height: 575, borderRadius: 130 };
const FLAT = { width: 570, height: 230, borderRadius: 115, x: -60 };

function choreography(from: Mode, to: Mode): Choreography {
    const S = SHAPES;

    switch (`${from}>${to}`) {
        case 'intro>controls':
        case 'sphere>controls': // #1–#5
            return {
                steps: [
                    {
                        vars: {
                            width: 500,
                            height: 340,
                            borderRadius: 170,
                            rotation: 0,
                        },
                        duration: 0.34,
                        ease: EASE.in,
                    },
                    {
                        vars: { width: 990, height: 330, borderRadius: 165 },
                        duration: 0.53,
                    },
                    { vars: S.controls, duration: 0.728, ease: EASE.spring },
                ],
                reveal: 0.64,
            };
        case 'controls>sphere': // #6–#8: collapse to a tilted blob, rebound
            return {
                steps: [
                    {
                        vars: {
                            width: 520,
                            height: 350,
                            borderRadius: 175,
                            rotation: 9,
                        },
                        duration: 0.38,
                        ease: EASE.ease,
                    },
                    {
                        vars: { ...S.sphere, scaleX: 1.06, scaleY: 0.94 },
                        duration: 0.437,
                    },
                    WOBBLE,
                ],
                reveal: 0,
            };
        case 'controls>menu': // #9–#13: shrink to a droplet, then grow into the menu
            return {
                steps: [
                    { vars: DROPLET, duration: 0.5 },
                    { vars: S.menu, duration: 0.8, ease: EASE.spring },
                ],
                reveal: 0.62,
            };
        case 'menu>controls':
            return {
                steps: [
                    { vars: SQUARE, duration: 0.24, ease: EASE.ease },
                    { vars: S.controls, duration: 0.728, ease: EASE.spring },
                ],
                reveal: 0.45,
            };
        case 'menu>viewer': // #14–#16: rounded square → flat blob → pill, bubble buds off
            return {
                steps: [
                    { vars: SQUARE, duration: 0.24, ease: EASE.ease },
                    { vars: FLAT, duration: 0.15, ease: EASE.in },
                    { vars: S.viewer, duration: 0.772 },
                ],
                reveal: 0.63,
                budAt: 0.47,
            };
        case 'controls>viewer':
            return {
                steps: [
                    { vars: FLAT, duration: 0.3 },
                    { vars: S.viewer, duration: 0.772 },
                ],
                reveal: 0.45,
                budAt: 0.3,
            };
        case 'viewer>sphere': // #17, #18: bubble merges back, blob stretches, settles round
            return {
                steps: [
                    {
                        vars: {
                            width: 720,
                            height: 430,
                            borderRadius: 215,
                            x: 40,
                            rotation: -4,
                        },
                        duration: 0.534,
                        at: 0.06,
                    },
                    {
                        vars: { ...S.sphere, scaleX: 0.95, scaleY: 1.05 },
                        duration: 0.6,
                        ease: EASE.spring,
                    },
                    WOBBLE,
                ],
                reveal: 0,
            };
        case 'menu>sphere':
            return {
                steps: [
                    { vars: DROPLET, duration: 0.5 },
                    {
                        vars: { ...S.sphere, scaleX: 0.95, scaleY: 1.05 },
                        duration: 0.6,
                        ease: EASE.spring,
                    },
                    WOBBLE,
                ],
                reveal: 0,
            };
        default:
            return {
                steps: [{ vars: S[to], duration: 0.6, ease: EASE.spring }],
                reveal: 0.3,
                budAt: 0.1,
            };
    }
}

function hideContent(tl: gsap.core.Timeline, to: Mode, duration: number) {
    if (to !== 'controls') {
        // #7: the icons smear downward as they blur out.
        tl.to(
            SEL.controlIcons,
            {
                ...BLURRED,
                scaleY: 1.4,
                transformOrigin: '50% 100%',
                duration,
                ease: EASE.inOut,
            },
            0,
        );
    }

    if (to !== 'menu') {
        tl.to(
            SEL.menuItems,
            { ...BLURRED, duration: 0.3, stagger: 0.02, ease: EASE.ease },
            0,
        );
    }

    if (to !== 'viewer') {
        tl.to(
            [SEL.pagerIcons, SEL.closeIcon],
            { ...BLURRED, duration: 0.298, ease: EASE.ease },
            0,
        );
    }
}

function revealContent(tl: gsap.core.Timeline, to: Mode, at: number) {
    if (to === 'controls') {
        tl.to(
            SEL.controlIcons,
            { ...SHARP, scaleY: 1, duration: 0.45, ease: EASE.out },
            at,
        ).fromTo(
            SEL.controlIcons,
            { y: 24 },
            { y: 0, duration: 0.58, ease: EASE.linear }, // #5
            at + 0.3,
        );
    } else if (to === 'menu') {
        tl.fromTo(
            SEL.menuItems,
            { y: 24 },
            { ...SHARP, y: 0, duration: 0.35, stagger: 0.05, ease: EASE.out },
            at,
        );
    } else if (to === 'viewer') {
        tl.to(
            [SEL.pagerIcons, SEL.closeIcon],
            { ...SHARP, duration: 0.3, ease: EASE.out },
            at,
        );
    }
}

/** The close bubble buds off the pill's right end, joined by a shrinking liquid neck. */
function budOut(tl: gsap.core.Timeline, at: number) {
    const pillRightEdge = SHAPES.viewer.x + SHAPES.viewer.width / 2;
    tl.set(SEL.bud, { opacity: 1 }, at)
        .fromTo(
            SEL.bud,
            { x: pillRightEdge - BUD.size / 2, scale: 0.3 },
            { x: BUD.x, scale: 1, duration: 0.8, ease: EASE.spring },
            at,
        )
        .fromTo(
            SEL.bridge,
            { opacity: 1, height: 190, width: 150 },
            { opacity: 0, height: 40, width: 60, duration: 0.4, ease: EASE.in },
            at + 0.01,
        );
}

/** The bubble slides back into the pill and disappears into it. */
function budIn(tl: gsap.core.Timeline) {
    tl.to(SEL.bud, { x: 60, scale: 0.45, duration: 0.2, ease: EASE.in }, 0)
        .to(SEL.bud, { opacity: 0, duration: 0.08 }, 0.12)
        .set(SEL.bridge, { opacity: 0 }, 0);
}

export function modeTransition(from: Mode, to: Mode) {
    const tl = gsap.timeline({ defaults: { ease: EASE.inOut } });

    // Leftovers from an interrupted intro, plus the studio light that swings while the menu is open.
    tl.to(SEL.grid, { opacity: 0, duration: 0.6 }, 0).to(
        SEL.studioLight,
        { opacity: to === 'menu' ? 0.6 : 0, duration: 1.2, ease: 'sine.inOut' },
        0,
    );

    hideContent(tl, to, from === 'controls' && to === 'sphere' ? 0.484 : 0.3);

    if (from === 'viewer' && to !== 'viewer') {
        budIn(tl);
    }

    const { steps, reveal, budAt } = choreography(from, to);
    let t = 0;

    for (const step of steps) {
        const at = step.at ?? t;
        tl.to(
            SEL.blob,
            {
                ...step.vars,
                duration: step.duration,
                ease: step.ease ?? EASE.inOut,
            },
            at,
        );
        t = at + step.duration;
    }

    if (to === 'viewer' && from !== 'viewer') {
        budOut(tl, budAt ?? 0.3);
    }

    revealContent(tl, to, reveal);

    return tl;
}

/** Opening sequence: construction grid, sphere swells into place (#8). */
export function introTransition() {
    return gsap
        .timeline()
        .fromTo(
            SEL.grid,
            { opacity: 0 },
            { opacity: 1, duration: 0.8, ease: EASE.out },
            0.2,
        )
        .fromTo(
            SEL.blob,
            { scaleX: 0.74, scaleY: 0.74, opacity: 0 },
            {
                scaleX: 1.06,
                scaleY: 0.94,
                opacity: 1,
                duration: 0.437,
                ease: EASE.inOut,
            },
            0.3,
        )
        .to(
            SEL.blob,
            {
                scaleX: 1,
                scaleY: 1,
                duration: 0.7,
                ease: 'elastic.out(1, 0.4)',
            },
            0.737,
        )
        .to(SEL.grid, { opacity: 0, duration: 0.9, ease: EASE.inOut }, 2.4);
}

/** Put every element straight into its resting state for `mode` (mount, HMR, remount). */
export function applyMode(mode: Mode) {
    gsap.set([SEL.blob, SEL.bud, SEL.bridge], {
        xPercent: -50,
        yPercent: -50,
        transformOrigin: '50% 50%',
    });
    gsap.set(SEL.blob, SHAPES[mode]);
    gsap.set(
        SEL.controlIcons,
        mode === 'controls'
            ? { ...SHARP, y: 0, scaleY: 1 }
            : { ...BLURRED, y: 0 },
    );
    gsap.set(
        SEL.menuItems,
        mode === 'menu' ? { ...SHARP, y: 0 } : { ...BLURRED, y: 0 },
    );
    gsap.set(
        [SEL.pagerIcons, SEL.closeIcon],
        mode === 'viewer' ? SHARP : BLURRED,
    );
    gsap.set(SEL.bud, {
        width: BUD.size,
        height: BUD.size,
        borderRadius: BUD.size / 2,
        x: BUD.x,
        scale: 1,
        opacity: mode === 'viewer' ? 1 : 0,
    });
    gsap.set(SEL.bridge, { x: 175, opacity: 0, height: 0 });
    gsap.set(SEL.grid, { opacity: 0 });
    gsap.set(SEL.studioLight, { opacity: mode === 'menu' ? 0.6 : 0 });
}
