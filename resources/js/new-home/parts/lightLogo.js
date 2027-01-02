// Weak phones: the logo while it is scrolled. The SVG in markup.html is rasterised afresh, gradients and masks and
// all, at every new size and turn; here each of its parts is drawn once into a picture, and a step only puts those
// pictures together again (a few copies on one canvas) and moves the canvas. The reel band is drawn the same way, on
// the same canvas, between the ring and the crescent, which trims it as in the full version.

import { REST, underCover } from '../shared.js';
import { createLightLens } from './lightLens.js';
import { createLightReels } from './lightReels.js';

const SIZE = 768; // the canvas and each picture: the logo's circle, edge to edge
// the drawing's own units (the SVG's viewBox is "23 24 1358 1358")
const BOX = [23, 24, 1358, 1358];
const RING = [702, 703, 679];
const HOLE = [722, 702.5, 356.5];
const BALL = [830, 687, 146];

const radians = (degrees) => (degrees * Math.PI) / 180;

function picture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;

    return canvas;
}

/** One part of the mark, rasterised once. */
function bake(defs, body) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(' ')}" width="${SIZE}" height="${SIZE}">${defs}${body}</svg>`;

    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            const out = picture();
            out.getContext('2d').drawImage(image, 0, 0, SIZE, SIZE);
            resolve(out);
        };
        image.onerror = reject;
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
}

function parts(mark) {
    const xml = new XMLSerializer();
    // as written in markup.html: without the classes and styles the opening and the scroll work with
    const plain = (element) => {
        const copy = element.cloneNode(true);
        [copy, ...copy.querySelectorAll('*')].forEach((node) => {
            node.removeAttribute('style');
            node.removeAttribute('class');
        });

        return xml.serializeToString(copy);
    };
    const defs = xml.serializeToString(mark.querySelector('defs'));
    const find = (selector) => mark.querySelector(selector);
    // (the hole is punched when the parts are put together, and the cone is shown whole: those masks go)
    const ring = find('.oc-ring > g').cloneNode(true);
    ring.removeAttribute('mask');
    const cone = find('.oc-cone').cloneNode(true);
    cone.querySelectorAll('.oc-dim').forEach((node) => node.remove());
    cone.querySelectorAll(':scope > g').forEach((node) =>
        node.removeAttribute('mask'),
    );
    const [bx, by, br] = BALL;

    return Promise.all(
        [
            plain(ring),
            `<g clip-path="url(#ocOuter)">${plain(find('.oc-crescent circle'))}</g>`,
            plain(find('.oc-crescent > path')),
            `<circle cx="${bx}" cy="${by}" r="${br}" fill="url(#ocBall)"/><circle cx="${bx}" cy="686" r="120" fill="url(#ocGlow)" opacity=".2"/>`,
            plain(cone),
        ].map((body) => bake(defs, body)),
    ).then(([ring, crescent, rim, ball, beam]) => ({
        ring,
        crescent,
        rim,
        ball,
        beam,
    }));
}

export function createLightLogo(icon, mark) {
    const canvas = picture();
    canvas.className = 'oc-light-logo';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;transform-origin:0 0;pointer-events:none;z-index:1;will-change:transform;visibility:hidden;`;
    icon.after(canvas);
    const ctx = canvas.getContext('2d');
    const reels = createLightReels(icon);

    let layers = null,
        lens = null, // the glass cone
        pose = null, // how the parts stand: { f, spin, turn, dx, dy, cone }
        drawn = '',
        frame = 0,
        last = performance.now();

    // once the opening has finished (the parts are then as written)
    const prepare = () => {
        if (icon.classList.contains('oc-forming')) {
            frame = requestAnimationFrame(prepare);

            return;
        }

        parts(mark).then(
            (made) => {
                layers = made;
                lens = REST ? createLightLens({ ...made, apex: BALL }) : null; // (mid-range phones only)

                if (lens) {
                    canvas.after(lens.canvas);
                }

                frame = requestAnimationFrame(loop);
            },
            () => {}, // (the SVG itself stays in use)
        );
    };

    const about = (x, y, degrees) => {
        ctx.translate(x, y);
        ctx.rotate(radians(degrees));
        ctx.translate(-x, -y);
    };
    const put = (layer) => ctx.drawImage(layer, ...BOX);

    function compose() {
        const { spin, turn, dx, dy, cone } = pose;
        // as the logo zooms in the coloured cone turns into the glass one, as on a computer
        const zoom = Math.min(Math.max(pose.f / 48, 0), 1);
        const glass = lens && cone > 0.001 ? zoom * zoom * (3 - 2 * zoom) : 0;
        const scale = SIZE / BOX[2];
        ctx.setTransform(scale, 0, 0, scale, -BOX[0] * scale, -BOX[1] * scale);
        ctx.clearRect(...BOX);
        put(layers.ring);
        reels.draw(ctx);

        ctx.save();
        about(RING[0], RING[1], -spin);
        put(layers.crescent);
        // the hole, punched through everything so far
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(HOLE[0], HOLE[1], HOLE[2], 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        put(layers.rim);
        ctx.restore();

        ctx.save();
        ctx.translate(dx, dy);
        put(layers.ball);
        ctx.restore();

        if (cone > 0.001 && glass < 0.999) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(...RING, 0, Math.PI * 2);
            ctx.clip();
            ctx.globalAlpha = cone * (1 - glass);
            ctx.translate(dx, dy);
            about(BALL[0], BALL[1], -turn);
            put(layers.beam);
            ctx.restore();
        }

        if (glass > 0.001) {
            lens.draw(ctx, pose, reels.now(), scale, glass);
        } else {
            lens?.clear();
        }
    }

    // redrawn only when something about it has changed
    function refresh() {
        if (!layers || !pose || canvas.style.visibility === 'hidden') {
            return;
        }

        const key = `${pose.spin.toFixed(1)} ${pose.turn.toFixed(1)} ${pose.cone.toFixed(2)} ${pose.dx.toFixed(0)} ${pose.dy.toFixed(0)} ${Math.min(pose.f, 48).toFixed(0)} ${reels.key()}`;

        if (key !== drawn) {
            drawn = key;
            compose();
        }
    }

    function loop(now) {
        frame = requestAnimationFrame(loop);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const state = icon.logoState;

        if (state && !underCover(state.f)) {
            reels.step(state, dt);
            refresh();
        } else {
            reels.cover();
        }
    }

    frame = requestAnimationFrame(prepare);

    return {
        get ready() {
            return layers !== null;
        },
        /** The circle's centre (within the hero) and radius in screen pixels, and how the parts stand. */
        show(x, y, r, next) {
            pose = { ...next, r };
            canvas.style.transform = `translate3d(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px, 0) scale(${((2 * r) / SIZE).toFixed(4)})`;
            canvas.style.visibility = underCover(next.f) ? 'hidden' : '';
            lens?.follow(canvas.style.transform, !underCover(next.f));
            refresh();
        },
        hide() {
            canvas.style.visibility = 'hidden';
            lens?.follow(canvas.style.transform, false);
        },
        remove() {
            cancelAnimationFrame(frame);
            reels.destroy();
            lens?.remove();
            canvas.remove();
        },
    };
}
