import type { GlassBodyHandle, Sheet } from '../renderer/GlassEngine';
import type { RefObject } from 'react';
import { useEffect } from 'react';
import { useEngineStatus, useGlassEngine } from './GlassStage';
import { contentRoot, drawPanel } from './panelInk';

/** The page's blur (px) that the glass shows at full softness. */
const FULL_BLUR = 11;

/**
 * How visible the page has an element right now: its opacity and blur with
 * those of everything around it, so the glass's copy fades the same way.
 */
function seen(element: Element) {
    let alpha = 1;
    let blur = 0;

    for (
        let el: Element | null = element;
        el && !el.classList.contains('gl-stage');
        el = el.parentElement
    ) {
        const style = getComputedStyle(el);
        alpha *= style.opacity === '' ? 1 : Number(style.opacity);
        blur = Math.max(
            blur,
            Number(/blur\(([\d.]+)px\)/.exec(style.filter)?.[1] ?? 0),
        );
    }

    if (getComputedStyle(element).visibility === 'hidden') {
        alpha = 0;
    }

    return { alpha, soft: Math.min(1, blur / FULL_BLUR) };
}

/**
 * Lets droplet glass draw a panel's contents itself. Returns whether it does,
 * so the page's own copy can be hidden. Reduced motion and the CSS fallback
 * keep ordinary page content.
 */
export function usePanelInk(
    ref: RefObject<HTMLElement | null>,
    handle: RefObject<GlassBodyHandle | null>,
    wanted: boolean,
) {
    const engine = useGlassEngine();
    const status = useEngineStatus(engine);
    const inked =
        wanted && engine.droplet && status === 'webgl' && !engine.isCalm();

    useEffect(() => {
        const panel = ref.current;

        if (!inked || !panel) {
            return;
        }

        const glass = handle.current;
        const sheet: Sheet = {
            canvas: document.createElement('canvas'),
            width: 1,
            height: 1,
            alpha: 0,
            soft: 0,
            version: 0,
            pinned: true,
        };
        sheet.canvas.width = 0;
        let queued = 0;
        let root: HTMLElement | null = null;

        const draw = () => {
            queued = 0;
            drawPanel(sheet, panel);
            glass?.setSheet(sheet);
        };
        // After the page has laid out (and painted any pictures).
        const redraw = () => {
            queued ||= requestAnimationFrame(draw);
        };
        const sizes =
            typeof ResizeObserver === 'undefined'
                ? null
                : new ResizeObserver(redraw);
        const watch = () => {
            const next = contentRoot(panel);

            if (next !== root) {
                root = next;
                sizes?.disconnect();
                sizes?.observe(next);
            }

            redraw();
        };
        const changes = new MutationObserver(watch);
        changes.observe(panel, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        watch();
        document.fonts?.ready.then(redraw);

        const stop = engine.onFrame(() => {
            const now = seen(root ?? panel);
            sheet.alpha = now.alpha;
            sheet.soft = now.soft;
        });

        return () => {
            cancelAnimationFrame(queued);
            // A late font load must not bring the sheet back.
            queued = -1;
            changes.disconnect();
            sizes?.disconnect();
            stop();
            glass?.setSheet(null);
        };
    }, [inked, engine, ref, handle]);

    return inked;
}
