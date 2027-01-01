/* eslint-disable */
// @ts-nocheck
// The video swarm for weak phones (the full one is in videoSwarm.js). The same mosaic of rounded tiles, but put
// together once, as one picture that holds it twice side by side, and slid along by a CSS animation: the phone's
// compositor loops it by itself, with no WebGL layer and no drawing while it moves.

import { ocClipPool } from '../clipPool.js';
import { clipItems, takeStills } from './stills.js';
import { REDUCE, REST, VIDEOS, underCover } from '../shared.js';
import { createRestVideos } from './restVideos.js';

const SPEED = 40; // drift, px per second (right to left), as the full swarm
const STABLE = 197.5; // same moment as the service buttons
const WARM = 120; // from here it is painted unseeably faintly, so the graphics chip has it before it is wanted
const MOST = 12; // pictures held at once (their download and memory do not grow with the CMS's list)

// a different choice of the list on every visit, in random order as the full swarm has it, so that all of it is seen
function pick(list) {
    const left = [...list];

    return Array.from({ length: Math.min(MOST, left.length) }, () =>
        left.splice(Math.floor(Math.random() * left.length), 1),
    ).flat();
}

// card shapes measured from the user's sample (width x height, in a 1600 x 897 image), as in videoSwarm.js
const CARDS = [
    [358, 356],
    [357, 220],
    [142, 224],
    [306, 480],
    [184, 130],
    [296, 408],
    [155, 146],
    [276, 276],
    [293, 148],
    [218, 230],
    [503, 236],
];
const SAMPLE = Math.sqrt(1600 * 897);

export function initStillSwarm(icon) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    if (!page) return () => {};
    const undo = new AbortController();
    const on = (target, type, fn) =>
        target.addEventListener(type, fn, { signal: undo.signal });

    const canvas = document.createElement('canvas');
    canvas.className = 'oc-swarm oc-swarm-still';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;left:0;top:0;height:100%;pointer-events:none;opacity:0;transition:opacity .35s;will-change:transform,opacity;';
    page.prepend(canvas); // behind the logo, above the background
    const ctx = canvas.getContext('2d');

    // the CMS's swarm items (or the built-in clips), each as one still
    const items =
        VIDEOS.swarm.length > 0
            ? pick(VIDEOS.swarm)
            : clipItems(ocClipPool('swarm'));
    let pictures = items.map(() => null);

    let tiles = [],
        period = 0,
        builtFor = [0, 0],
        drift = null;

    // one tile, drawn in both copies of the mosaic
    function paintTile(tile) {
        const el = pictures[tile.clip];
        for (const x of [tile.x, tile.x + period]) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, tile.y, tile.w, tile.h, tile.radius);
            ctx.clip();
            ctx.fillStyle = '#281e5a';
            ctx.fillRect(x, tile.y, tile.w, tile.h);
            if (el) {
                const w = el.width,
                    h = el.height;
                // cropped to fit, never stretched
                const scale = Math.max(tile.w / w, tile.h / h),
                    sw = tile.w / scale,
                    sh = tile.h / scale;
                ctx.drawImage(
                    el,
                    (w - sw) / 2,
                    (h - sh) / 2,
                    sw,
                    sh,
                    x,
                    tile.y,
                    tile.w,
                    tile.h,
                );
            }
            ctx.restore();
        }
    }

    const paint = () => tiles.forEach(paintTile);

    function build() {
        const vw = page.clientWidth,
            vh = page.clientHeight,
            unit = Math.sqrt(vw * vh),
            gap = Math.max(5, unit * 0.011),
            radius = Math.max(10, unit * 0.025),
            count = items.length;
        builtFor = [vw, vh];
        tiles = [];
        period = 0;
        let next = 0;
        // columns until the pattern is wider than the screen, so that its repeat is never seen twice at once
        while (period < vw * 1.2) {
            const base = CARDS[Math.floor(Math.random() * CARDS.length)];
            const w = Math.round((base[0] / SAMPLE) * unit);
            let y = -Math.random() * 0.45 * ((w * base[1]) / base[0]);
            let card = base;
            while (y < vh) {
                const h = (w * card[1]) / card[0];
                // the pictures in turn, so neighbours differ
                tiles.push({
                    x: period,
                    y,
                    w,
                    h,
                    radius,
                    clip: next++ % count,
                });
                y += h + gap;
                card = CARDS[Math.floor(Math.random() * CARDS.length)];
            }
            period = Math.round(period + w + gap);
        }
        canvas.width = period * 2;
        canvas.height = vh;
        canvas.style.width = `${period * 2}px`;
        paint();
        drift?.cancel();
        drift = REDUCE
            ? null
            : canvas.animate(
                  [
                      { transform: 'translateX(0)' },
                      { transform: `translateX(${-period}px)` },
                  ],
                  {
                      duration: (period / SPEED) * 1000,
                      iterations: Infinity,
                  },
              );
        drift?.pause();
        videos?.reset();
    }

    const videos = REST
        ? createRestVideos(canvas, () => ({
              tiles,
              items,
              period,
              drift,
              width: page.clientWidth,
              height: page.clientHeight,
          }))
        : null;

    let shown = false;
    function show(want, covered, near) {
        // (a fully transparent layer is not painted at all: just short of that, it is ready before it is wanted)
        canvas.style.visibility = covered ? 'hidden' : '';
        const next = want && !covered;
        canvas.style.opacity = next ? '1' : near ? '0.001' : '0';
        videos?.visible(next);

        if (next === shown) return;
        shown = next;
        canvas.dataset.on = shown ? '1' : '';
        if (shown) {
            if (!tiles.length) build();
            drift?.play();
        } else {
            drift?.pause();
        }
    }

    function follow() {
        const f = icon.logoState ? icon.logoState.f : 0;
        videos?.scrolled(f);
        show(f >= STABLE, underCover(f), f >= WARM);
    }

    on(document, 'opticore:logomove', follow);
    on(document, 'opticore:restart', () => show(false, false));
    // put together ahead of the scroll, once the pictures are there
    // each picture is put on its tiles as soon as it is read, without waiting for the rest
    function place(clip, picture) {
        pictures[clip] = picture;

        if (tiles.length) {
            tiles.filter((tile) => tile.clip === clip).forEach(paintTile);
        } else {
            build();
        }

        if (shown) drift?.play();
    }
    const stopStills = takeStills(
        items,
        () => {
            if (tiles.length) return;
            build(); // (none could be read: the tiles are there all the same, for the videos)
            if (shown) drift?.play();
        },
        place,
    );
    on(window, 'resize', () => {
        // (the address bar coming and going is not a new screen)
        if (
            tiles.length &&
            (page.clientWidth !== builtFor[0] ||
                Math.abs(page.clientHeight - builtFor[1]) > 120)
        ) {
            build();
            if (shown) drift?.play();
        }
    });
    follow();

    return function destroy() {
        undo.abort();
        drift?.cancel();
        stopStills();
        videos?.destroy();
        canvas.remove();
    };
}
