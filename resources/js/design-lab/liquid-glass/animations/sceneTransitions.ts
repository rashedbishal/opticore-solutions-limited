import type { SceneId } from '../states/glassMachine';
import gsap from 'gsap';
import { SCENES } from '../states/glassMachine';
import { EASE } from './easing';
import { SEL } from './selectors';
import { SHEET, sheetY } from './shapes';

/*
 * Backdrop changes while paging through the viewer. Enter animations are the
 * video's own cuts between these scenes (#21, #22); studio is the base layer
 * and is never faded.
 */

const LAYERED: Exclude<SceneId, 'studio'>[] = [
    'horizon',
    'dark',
    'dune',
    'flower',
];

function enter(tl: gsap.core.Timeline, id: SceneId) {
    switch (id) {
        case 'horizon':
            tl.to(
                SEL.scene('horizon'),
                { opacity: 1, duration: 0.3, ease: EASE.linear },
                0,
            );
            break;
        case 'dark':
            tl.to(
                SEL.scene('dark'),
                { opacity: 1, duration: 0.5, ease: EASE.ease },
                0,
            ).fromTo(
                SEL.darkGlow,
                { opacity: 0 },
                { opacity: 1, duration: 1.6, ease: 'sine.in' },
                0.4,
            );
            break;
        case 'dune': // #21: the sheet drops in from above while the photo settles
            tl.to(
                SEL.scene('dune'),
                { opacity: 1, duration: 0.25, ease: EASE.linear },
                0,
            )
                .fromTo(
                    SEL.scene('dune'),
                    { scale: 1.12 },
                    { scale: 1, duration: 2.95, ease: 'power2.out' },
                    0,
                )
                .set(SEL.sheet, { autoAlpha: 1 }, 0)
                .fromTo(
                    SEL.sheet,
                    { y: sheetY(SHEET.hiddenBottom) },
                    {
                        y: sheetY(SHEET.restBottom),
                        duration: 2.85,
                        ease: 'power4.out',
                    },
                    0.05,
                );
            break;
        case 'flower': // #22: hard cut, then the flower rises into frame
            tl.set(SEL.scene('flower'), { opacity: 1 }, 0).fromTo(
                SEL.flowerPetals,
                { y: 260 },
                { y: 0, duration: 0.849, ease: EASE.out },
                0,
            );
            break;
    }
}

function leave(tl: gsap.core.Timeline, id: SceneId) {
    switch (id) {
        case 'horizon':
            tl.to(
                SEL.scene('horizon'),
                { opacity: 0, duration: 0.3, ease: EASE.linear },
                0,
            );
            break;
        case 'dark':
            tl.to(
                [SEL.scene('dark'), SEL.darkGlow],
                { opacity: 0, duration: 0.5, ease: EASE.ease },
                0,
            );
            break;
        case 'dune':
            tl.to(
                SEL.sheet,
                { y: sheetY(SHEET.hiddenBottom), duration: 0.5, ease: EASE.in },
                0,
            )
                .set(SEL.sheet, { autoAlpha: 0 }, 0.5)
                .to(
                    SEL.scene('dune'),
                    { opacity: 0, duration: 0.35, ease: EASE.ease },
                    0.15,
                );
            break;
        case 'flower':
            // Hard cut, but only once the incoming layer underneath has faded up.
            tl.set(SEL.scene('flower'), { opacity: 0 }, 0.3);
            break;
    }
}

export function sceneTransition(from: number, to: number) {
    const fromId = SCENES[from].id;
    const toId = SCENES[to].id;
    const tl = gsap.timeline();

    // Paging quickly can interrupt a transition half-way; fade out anything it left behind.
    for (const id of LAYERED) {
        if (id !== fromId && id !== toId) {
            tl.to(SEL.scene(id), { opacity: 0, duration: 0.3 }, 0);
        }
    }

    if (fromId !== 'dune' && toId !== 'dune') {
        tl.to(SEL.sheet, { autoAlpha: 0, duration: 0.3 }, 0);
    }

    if (fromId !== 'dark' && toId !== 'dark') {
        tl.to(SEL.darkGlow, { opacity: 0, duration: 0.3 }, 0);
    }

    leave(tl, fromId);
    enter(tl, toId);

    return tl;
}

/** Put the backdrop layers straight into the resting state for `scene`. */
export function applyScene(scene: number) {
    const active = SCENES[scene].id;

    for (const id of LAYERED) {
        gsap.set(SEL.scene(id), { opacity: id === active ? 1 : 0 });
    }

    gsap.set(SEL.scene('dune'), { scale: 1, transformOrigin: '50% 40%' });
    gsap.set(SEL.darkGlow, { opacity: active === 'dark' ? 1 : 0 });
    gsap.set(SEL.flowerPetals, { y: 0 });
    gsap.set(SEL.sheet, {
        xPercent: -50,
        y: sheetY(active === 'dune' ? SHEET.restBottom : SHEET.hiddenBottom),
        autoAlpha: active === 'dune' ? 1 : 0,
    });
}
