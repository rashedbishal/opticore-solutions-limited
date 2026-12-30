/* eslint-disable */
// @ts-nocheck
// The video swarm for weak phones (the full one is in videoSwarm.js). The same mosaic of rounded tiles, but put
// together once, as one picture that holds it twice side by side, and slid along by a CSS animation: the phone's
// compositor loops it by itself, with no WebGL layer and no drawing while it moves.

import { ocClipPool } from '../clipPool.js';
import { createSwarmPool } from '../swarmPool.js';
import { REDUCE, VIDEOS, underCover } from '../shared.js';

const SPEED = 40; // drift, px per second (right to left), as the full swarm
const STABLE = 197.5; // same moment as the service buttons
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
        'position:absolute;left:0;top:0;height:100%;pointer-events:none;visibility:hidden;';
    page.prepend(canvas); // behind the logo, above the background
    const ctx = canvas.getContext('2d');

    // the same players as the full swarm: each stops on its first picture (see holdStill)
    const spool = VIDEOS.swarm.length > 0 ? createSwarmPool() : null;
    const pool = spool || ocClipPool('swarm');
    const sources = spool
        ? () => spool.slots.map((slot) => (slot.ready ? slot.el : null))
        : () => pool.videos.map((v) => (v.readyState >= 2 ? v : null));
    const players = spool
        ? spool.slots.flatMap((slot) => [slot.video, slot.img])
        : pool.videos;

    let tiles = [],
        period = 0,
        builtFor = [0, 0],
        drift = null;

    // one tile, drawn in both copies of the mosaic
    function paintTile(tile, list) {
        const el = list[tile.clip];
        for (const x of [tile.x, tile.x + period]) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, tile.y, tile.w, tile.h, tile.radius);
            ctx.clip();
            ctx.fillStyle = '#281e5a';
            ctx.fillRect(x, tile.y, tile.w, tile.h);
            const w = el && (el.videoWidth || el.naturalWidth),
                h = el && (el.videoHeight || el.naturalHeight);
            if (w && h) {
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

    function paint() {
        const list = sources();
        tiles.forEach((tile) => paintTile(tile, list));
    }

    function build() {
        const vw = page.clientWidth,
            vh = page.clientHeight,
            unit = Math.sqrt(vw * vh),
            gap = Math.max(5, unit * 0.011),
            radius = Math.max(10, unit * 0.025),
            count = sources().length;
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
    }

    let shown = false;
    function show(want, hidden) {
        canvas.style.visibility = hidden || !want ? 'hidden' : '';
        if (want === shown && !hidden) return;
        shown = want && !hidden;
        canvas.dataset.on = shown ? '1' : '';
        pool.use('swarm', shown);
        if (shown) {
            if (!tiles.length) build();
            drift?.play();
        } else {
            drift?.pause();
        }
    }

    function follow() {
        const f = icon.logoState ? icon.logoState.f : 0;
        if (f >= 6) pool.load(); // (they start downloading with the first notches of scroll, as the reels' do)
        show(f >= STABLE, underCover(f));
    }

    on(document, 'opticore:logomove', follow);
    on(document, 'opticore:restart', () => show(false, false));
    // a picture has arrived: put it in its tiles
    players.forEach((el) => {
        on(el, el.tagName === 'VIDEO' ? 'playing' : 'load', () => {
            if (tiles.length) paint();
        });
    });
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
        pool.use('swarm', false);
        canvas.remove();
    };
}
