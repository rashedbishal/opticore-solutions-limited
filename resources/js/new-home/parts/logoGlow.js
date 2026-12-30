/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, PHONE } from '../shared.js';

// ---- a soft glow round the logo's borders once it has reached its final position (frame 205), after the user's
// request: the outer edge of the U shape and the rim of its hole each glow in the colour right at that spot (sky
// blue on the sides, purple over the top, ...); not the ball or the cone. A soft halo (no hard line), still, about
// 12 px wide, fading in over 0.6 s at the position and out when scrolling back, all as the user chose. It is a
// canvas just behind the logo (above the video swarm), so only the light spilling outwards and into the hole shows.
export function initLogoGlow(icon) {
    if (LITE) return () => {}; // (a blurred light redrawn every frame)
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const mark = icon && icon.querySelector('.oc-mark');
    if (!page || !mark) return () => {};
    const AT = 205,
        UNTIL = 245; // frames (see initLogoScroll): at the position, until covered by the ball
    const FADE = 0.6,
        LINE = 8,
        BLUR = 6,
        PASSES = 2; // seconds; the glowing line's width, its blur (px), layers (for strength)
    const N = 180; // colour samples round each edge
    const canvas = document.createElement('canvas');
    canvas.className = 'oc-edge-glow'; // (not 'oc-glow': that is the ball's light in the logo, which breathes)
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    hero.before(canvas); // above the swarm, below the logo
    const ctx = canvas.getContext('2d');
    const canBlur = 'filter' in ctx;
    if (!canBlur) canvas.style.filter = `blur(${BLUR}px)`;
    // the edge colours: a picture of the logo (without the ball, its glow and the cone), sampled just inside each edge
    let colours = null,
        sampling = false;
    function sample(spin) {
        if (sampling) return;
        sampling = true;
        const clone = mark.cloneNode(true);
        const live = mark.querySelectorAll('*'),
            copy = clone.querySelectorAll('*');
        live.forEach((el, i) => {
            if (!el.getAttribute('class')) return;
            const style = getComputedStyle(el);
            for (const key of [
                'opacity',
                'transform',
                'transform-origin',
                'transform-box',
                'fill',
                'stroke',
                'stroke-width',
                'stroke-linecap',
                'stroke-dasharray',
                'stroke-dashoffset',
            ])
                copy[i].style.setProperty(key, style.getPropertyValue(key));
        });
        clone
            .querySelectorAll('.oc-cone, .oc-ball, .oc-follow')
            .forEach((el) => {
                const wrap = el.classList.contains('oc-cone')
                    ? el.parentNode
                    : el;
                if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
            });
        const S = 512;
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.removeAttribute('class');
        clone.setAttribute('width', S);
        clone.setAttribute('height', S);
        const img = new Image();
        img.onload = () => {
            const c = document.createElement('canvas');
            c.width = c.height = S;
            const g = c.getContext('2d', { willReadFrequently: true });
            g.drawImage(img, 0, 0, S, S);
            const data = g.getImageData(0, 0, S, S).data;
            const px = (ux, uy) => {
                // the colour at a point in the logo's own units
                const x = Math.round(((ux - 23) / 1358) * S),
                    y = Math.round(((uy - 24) / 1358) * S);
                if (x < 0 || y < 0 || x >= S || y >= S) return null;
                const i = (y * S + x) * 4;
                return data[i + 3] > 128
                    ? [data[i], data[i + 1], data[i + 2]]
                    : null;
            };
            const a = (-spin * Math.PI) / 180,
                ca = Math.cos(a),
                sa = Math.sin(a);
            const hx = 702 + (20 * ca - -0.5 * sa),
                hy = 703 + (20 * sa + -0.5 * ca); // the hole's centre, turned (722, 702.5)
            const ring = (cx, cy, rad, step) => {
                const out = [];
                for (let k = 0; k < N; k++) {
                    const t = (k / N) * Math.PI * 2;
                    let col = null;
                    for (let d = 0; d < 6 && !col; d++)
                        col = px(
                            cx + Math.cos(t) * (rad + step * d),
                            cy + Math.sin(t) * (rad + step * d),
                        );
                    out.push(col);
                }
                for (let k = 0; k < N; k++)
                    if (!out[k]) {
                        // (any gap takes its nearest neighbour's colour)
                        for (let d = 1; d < N; d++) {
                            const c2 = out[(k + d) % N] || out[(k - d + N) % N];
                            if (c2) {
                                out[k] = c2;
                                break;
                            }
                        }
                    }
                return out;
            };
            colours = {
                outer: ring(702, 703, 679 * 0.985, -4),
                inner: ring(hx, hy, 356.5 * 1.04, 4),
            };
            sampling = false;
        };
        img.onerror = () => {
            sampling = false;
        };
        img.src =
            'data:image/svg+xml;charset=utf-8,' +
            encodeURIComponent(new XMLSerializer().serializeToString(clone));
    }
    const conic = (cx, cy, list) => {
        // a gradient round (cx, cy) through the sampled colours
        const grad = ctx.createConicGradient(0, cx, cy);
        list.forEach((c, k) =>
            grad.addColorStop(k / list.length, `rgb(${c[0]},${c[1]},${c[2]})`),
        );
        grad.addColorStop(1, `rgb(${list[0][0]},${list[0][1]},${list[0][2]})`);
        return grad;
    };
    let alpha = 0,
        last = performance.now(),
        frame = 0,
        arrived = false;
    function render(now) {
        frame = requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const st = icon.logoState,
            f = st ? st.f : 0;
        const at = st && f >= AT - 0.01 && f < UNTIL;
        if (at && !arrived) {
            arrived = true;
            colours = null;
            sample(st.spin);
        } // (fresh colours each time it arrives)
        if (!at) arrived = false;
        alpha = Math.min(
            Math.max(alpha + (at && colours ? dt : -dt) / FADE, 0),
            1,
        );
        paint();
    }
    // drawn where the logo is right now: also straight after each scroll step moves the logo ('opticore:logomove'
    // comes right after it), so it never lags a frame behind the edge (it looked as if it jumped, the user's report)
    function paint() {
        const st = icon.logoState;
        const W = page.clientWidth,
            H = page.clientHeight,
            dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (
            alpha <= 0 ||
            !colours ||
            !st ||
            typeof ctx.createConicGradient !== 'function'
        ) {
            if (canvas.dataset.on) {
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                canvas.dataset.on = '';
            }
            return;
        }
        if (
            canvas.width !== Math.round(W * dpr) ||
            canvas.height !== Math.round(H * dpr)
        ) {
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.globalAlpha = alpha;
        if (canBlur) ctx.filter = `blur(${BLUR}px)`;
        ctx.lineWidth = LINE;
        // the outer edge, round the ring's centre, and the hole's rim, round the hole's (turned) centre
        const k = st.r / 679,
            a = (-st.spin * Math.PI) / 180,
            ca = Math.cos(a),
            sa = Math.sin(a);
        const hx = st.x + (20 * ca - -0.5 * sa) * k,
            hy = st.y + (20 * sa + -0.5 * ca) * k;
        for (const [cx, cy, rad, list] of [
            [st.x, st.y, st.r, colours.outer],
            [hx, hy, 356.5 * k, colours.inner],
        ]) {
            ctx.strokeStyle = conic(cx, cy, list);
            for (let n = 0; n < PASSES; n++) {
                ctx.beginPath();
                ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
        canvas.dataset.on = '1';
    }
    frame = requestAnimationFrame(render);
    document.addEventListener('opticore:logomove', paint);
    return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('opticore:logomove', paint);
        canvas.remove();
    };
}
