// Weak phones: the sprout view (see sproutReveal.js for the full one). The plant video is not played or sought at
// all: 40 small stills cut from it (public/new-home/sprout-frames, made with ffmpeg) are blended one into the next
// by the scroll, and the whole view (words, circle, surround and plant) is one canvas, drawn only when it changes.

import { LOGO_EXTRA_FRAMES } from '../shared.js';

const COUNT = 40; // 00 is the bare ground at the start; 01-39 run from SEED_AT to the end of the clip
// (one pixel for one: it is redrawn on every step, and the pictures are soft)
const DPR = 1;
const WIDTH = 640,
    HEIGHT = 360,
    VIDEO_H = 0.7; // the picture's height as a share of the screen's on wide screens
const BLUE = '#1d3f8f';

const clamp = (v) => Math.min(Math.max(v, 0), 1);

function blank(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    return canvas;
}

/** The soft surround: the first still, tiny, its edge colours stretched out to the screen's edges and blurred. */
function surround(picture, W, H, box) {
    const res = 1 / 6,
        w = Math.max(Math.round(W * res), 1),
        h = Math.max(Math.round(H * res), 1),
        m = 12;
    const tiny = blank(32, 18);
    tiny.getContext('2d').drawImage(picture, 0, 0, 32, 18);
    const wide = blank(w + 2 * m, h + 2 * m);
    const g = wide.getContext('2d');
    const x = box.x * res + m,
        y = box.y * res + m,
        bw = box.w * res,
        bh = box.h * res,
        right = wide.width - x - bw,
        below = wide.height - y - bh;

    // the middle, the four sides and the four corners
    for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [
        [0, 0, 32, 18, x, y, bw, bh],
        [0, 0, 1, 18, 0, y, x, bh],
        [31, 0, 1, 18, x + bw, y, right, bh],
        [0, 0, 32, 1, x, 0, bw, y],
        [0, 17, 32, 1, x, y + bh, bw, below],
        [0, 0, 1, 1, 0, 0, x, y],
        [31, 0, 1, 1, x + bw, 0, right, y],
        [0, 17, 1, 1, 0, y + bh, x, below],
        [31, 17, 1, 1, x + bw, y + bh, right, below],
    ]) {
        if (dw > 0 && dh > 0) {
            g.drawImage(tiny, sx, sy, sw, sh, dx, dy, dw, dh);
        }
    }

    const out = blank(w, h);
    const o = out.getContext('2d');
    o.filter = 'blur(5px)';
    o.drawImage(wide, -m, -m);

    return out;
}

export function initLightReveal(icon) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const start = document.getElementById('startNow');

    if (!page || !start) {
        return () => {};
    }

    const from = 545 + LOGO_EXTRA_FRAMES,
        to = 605 + LOGO_EXTRA_FRAMES;
    const root = document.createElement('div');
    root.className = 'oc-reveal';
    root.setAttribute('aria-hidden', 'true');
    const probe = document.createElement('span'); // (the words' font, as the stylesheet sizes it)
    const canvas = blank(1, 1);
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    root.append(canvas, probe);
    probe.style.visibility = 'hidden';
    start.before(root);
    const ctx = canvas.getContext('2d');

    // the plant of this moment, its four edges faded into the surround
    const plant = blank(WIDTH, HEIGHT);
    const pg = plant.getContext('2d');
    const fades = [
        [WIDTH, 0],
        [0, HEIGHT],
    ].map(([x, y]) => {
        const fade = pg.createLinearGradient(0, 0, x, y);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(0.12, '#000');
        fade.addColorStop(0.88, '#000');
        fade.addColorStop(1, 'rgba(0,0,0,0)');

        return fade;
    });

    // (a still counts only when it is fully fetched AND unpacked: drawing one that is not yet is how a half picture shows)
    const decoded = new Set();
    let frames = [],
        planted = -1,
        soft = null,
        softFor = '',
        drawn = '';

    const ready = (i) =>
        decoded.has(i) &&
        frames[i] &&
        frames[i].complete &&
        frames[i].naturalWidth > 0;

    function load() {
        if (frames.length) {
            return;
        }

        frames = Array.from({ length: COUNT }, (_, i) => {
            const image = new Image();
            const done = () => {
                decoded.add(i);
                drawn = planted = '';
                update();
            };
            image.src = `/new-home/sprout-frames/${String(i).padStart(2, '0')}.webp`;

            if (image.decode) {
                image.decode().then(done, () => {}); // (unpacked ahead, not on the step that first shows it)
            } else {
                image.onload = done;
            }

            return image;
        });
    }

    /** `at` counts in stills: 3.25 is a quarter of the way from the fourth to the fifth. */
    function grow(at) {
        const key = Math.round(at * 8) / 8;

        if (key === planted) {
            return;
        }

        const i = Math.floor(key),
            part = key - i;

        if (!ready(i)) {
            return; // (the last one stays)
        }

        planted = key;

        try {
            pg.globalCompositeOperation = 'source-over';
            pg.globalAlpha = 1;
            pg.clearRect(0, 0, WIDTH, HEIGHT);
            pg.drawImage(frames[i], 0, 0, WIDTH, HEIGHT);

            if (part > 0 && ready(i + 1)) {
                pg.globalAlpha = part;
                pg.drawImage(frames[i + 1], 0, 0, WIDTH, HEIGHT);
                pg.globalAlpha = 1;
            }

            pg.globalCompositeOperation = 'destination-in';
            fades.forEach((fade) => {
                pg.fillStyle = fade;
                pg.fillRect(0, 0, WIDTH, HEIGHT);
            });
        } catch {
            // (nothing half drawn is ever shown: start this one again on the next step)
            pg.clearRect(0, 0, WIDTH, HEIGHT);
            planted = -1;
        } finally {
            pg.globalCompositeOperation = 'source-over';
            pg.globalAlpha = 1;
        }
    }

    /** Where the picture sits on this screen. */
    function place(W, H) {
        const scale = W < H ? W / WIDTH : (H * VIDEO_H) / HEIGHT;

        return {
            w: WIDTH * scale,
            h: HEIGHT * scale,
            x: (W - WIDTH * scale) / 2,
            y: (H - HEIGHT * scale) / 2,
        };
    }

    function prepare(W, H) {
        soft = surround(frames[0], W, H, place(W, H));
        softFor = `${W}x${H}`;
    }

    function paint() {
        const f = icon.logoState?.f ?? 0;

        const t = clamp((f - from) / (to - from));

        if (t <= 0) {
            const W = page.clientWidth,
                H = page.clientHeight;

            if (ready(0) && softFor !== `${W}x${H}`) {
                prepare(W, H);
            }

            root.style.visibility = 'hidden';

            return;
        }

        const W = page.clientWidth,
            H = page.clientHeight,
            cx = W / 2,
            cy = H / 2;
        root.style.visibility = 'visible';
        // then it moves up and away, as one page scrolling
        const lift = clamp((f - to) / 60) * H;
        canvas.style.transform = lift
            ? `translate3d(0, ${(-lift).toFixed(1)}px, 0)`
            : '';

        const key = `${t.toFixed(4)} ${W} ${H} ${planted}`;

        if (key === drawn) {
            return;
        }

        drawn = key;
        const dpr = DPR;

        if (
            canvas.width !== Math.round(W * dpr) ||
            canvas.height !== Math.round(H * dpr)
        ) {
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
        }

        const box = place(W, H);
        const R = Math.hypot(W, H) / 2 + 2,
            r = R * t * t;
        // the plant comes up once the circle is large enough, then grows with the scroll
        const t0 = Math.sqrt(Math.min((0.135 * H) / R, 0.9)),
            g = clamp((t - t0) / (1 - t0));
        grow(g > 0 ? 1 + g * (COUNT - 2) : 0);

        if (ready(0) && softFor !== `${W}x${H}`) {
            prepare(W, H);
        }

        const font = getComputedStyle(probe);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
        ctx.letterSpacing =
            font.letterSpacing === 'normal' ? '0px' : font.letterSpacing;
        ctx.textBaseline = 'middle';
        // "Make your" and "sales grow", from beyond the edges to near the centre
        const gap = W * (W < H ? 0.04 : 0.09),
            eased = 1 - Math.pow(1 - t, 3),
            left = ctx.measureText('Make your').width;
        const words = (colour) => {
            ctx.fillStyle = colour;
            ctx.fillText('Make your', -left + (cx - gap) * eased, cy);
            ctx.fillText('sales grow', W + (cx + gap - W) * eased, cy);
        };
        words(BLUE); // dark blue on the page...
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#d4d4d4';
        ctx.fillRect(0, 0, W, H);

        if (soft) {
            ctx.drawImage(soft, 0, 0, W, H);
            ctx.drawImage(plant, box.x, box.y, box.w, box.h);
        }

        words('#fff'); // ...and white where they are over the picture
        ctx.restore();
    }

    /** One step. If drawing fails half-way, nothing half drawn is kept: the canvas starts clean and the step is repeated. */
    function update() {
        try {
            paint();
        } catch {
            const w = canvas.width;
            canvas.width = 0; // (this, and back, also drops any clip or saved state the failed step left behind)
            canvas.width = w;
            drawn = '';
        }
    }

    document.addEventListener('opticore:logomove', update);
    window.addEventListener('resize', update);
    // the stills are tiny (about 170 KB for all 40): fetched as soon as the page starts, so the circle is never empty
    load();
    update();

    return function destroy() {
        document.removeEventListener('opticore:logomove', update);
        window.removeEventListener('resize', update);
        root.remove();
    };
}
