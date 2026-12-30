// "?fps=1" in the address: a small readout for trying the page on a real phone. Frames a second over the last half
// second, the longest gap between two frames in it, the moment of the scroll, and whether the light version is on.

import { LITE } from '../shared.js';

export function initFrameCounter() {
    if (!new URLSearchParams(location.search).has('fps')) {
        return () => {};
    }

    const box = document.createElement('div');
    box.style.cssText =
        'position:fixed;right:6px;top:6px;z-index:2147483647;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,.75);color:#fff;font:600 12px/1.4 monospace;white-space:pre;pointer-events:none;';
    document.body.appendChild(box);
    let count = 0,
        worst = 0,
        since = performance.now(),
        last = since,
        frame = 0;

    const tick = (now) => {
        frame = requestAnimationFrame(tick);
        count++;
        worst = Math.max(worst, now - last);
        last = now;

        if (now - since >= 500) {
            const f = document.querySelector('.oc-icon')?.logoState?.f ?? 0;
            box.textContent = `${Math.round((count * 1000) / (now - since))} fps  worst ${Math.round(worst)} ms\nframe ${Math.round(f)}  ${LITE ? 'light' : 'full'}`;
            count = 0;
            worst = 0;
            since = now;
        }
    };
    frame = requestAnimationFrame(tick);

    return () => {
        cancelAnimationFrame(frame);
        box.remove();
    };
}
