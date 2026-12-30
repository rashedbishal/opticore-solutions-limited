// Weak phones: the reel band (see logoReels.js for the full one). The eight panels are drawn once into one round
// picture, with their glowing edges; scrolling and time only turn it and uncover it. lightLogo.js draws it under the
// crescent and the hole, which trim it to the sky-blue part.

import { ocClipPool } from '../clipPool.js';
import { REDUCE } from '../shared.js';

const SIZE = 1024;
const CX = 702,
    CY = 703,
    R = 679,
    INNER = 356.5; // the drawing's units, as in lightLogo.js
const ARC = Math.PI / 4;
const TURN = 60; // seconds per full turn
const LOAD_AT = 6,
    ENTER_AT = 48,
    FADE_FROM = 145,
    FADE_TO = 205,
    LEAVE_BY = 24; // video frames, as in logoReels.js

const smooth = (t) => {
    const k = Math.min(Math.max(t, 0), 1);

    return k * k * (3 - 2 * k);
};

export function createLightReels(icon) {
    const pool = ocClipPool('reels');
    const count = pool.videos.length;
    const band = document.createElement('canvas');
    band.width = band.height = SIZE;
    const ctx = band.getContext('2d');
    const k = SIZE / (2 * R),
        mid = SIZE / 2,
        outer = R * k,
        inner = INNER * k;

    let s = 0, // how far the band's front end has travelled (degrees) from the screen's right edge
        len = 0, // how much of the ring it covers behind its front end
        edgeAt = 66,
        alpha = 0,
        version = 0;

    // slot 0 is the band's front end; the slots follow it clockwise on screen
    const wedge = (i) => {
        ctx.beginPath();
        ctx.arc(mid, mid, outer, i * ARC, (i + 1) * ARC);
        ctx.arc(mid, mid, inner, (i + 1) * ARC, i * ARC, true);
        ctx.closePath();
    };

    const stroke = (width, colour, draw) => {
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        draw();
        ctx.stroke();
    };

    const wedgeRing = () => {
        ctx.beginPath();
        ctx.arc(mid, mid, outer, 0, Math.PI * 2);
        ctx.arc(mid, mid, inner, 0, Math.PI * 2, true);
    };

    function paint() {
        version++;
        ctx.clearRect(0, 0, SIZE, SIZE);

        for (let i = 0; i < 8; i++) {
            const video = pool.videos[i % count];
            ctx.save();
            wedge(i);
            ctx.clip();
            ctx.fillStyle = '#14285a';
            ctx.fillRect(0, 0, SIZE, SIZE);

            if (video && video.readyState >= 2) {
                // upright with its top facing outwards, covering the panel
                const w = 2 * outer * Math.sin(ARC / 2),
                    top = outer,
                    bottom = inner * Math.cos(ARC / 2),
                    h = top - bottom,
                    scale = Math.max(
                        w / video.videoWidth,
                        h / video.videoHeight,
                    );
                ctx.translate(mid, mid);
                ctx.rotate((i + 0.5) * ARC + Math.PI / 2);
                ctx.drawImage(
                    video,
                    (-video.videoWidth * scale) / 2,
                    -(top + bottom) / 2 - (video.videoHeight * scale) / 2,
                    video.videoWidth * scale,
                    video.videoHeight * scale,
                );
            }

            ctx.restore();
        }

        // the glow, as in the full version: a bright core line with a wide coloured light spilling in, over the
        // band's two edges and (narrower) between the panels
        ctx.save();
        wedgeRing();
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        for (const [width, colour] of [
            [110, 'rgba(70, 150, 255, .16)'],
            [56, 'rgba(90, 180, 255, .24)'],
            [26, 'rgba(130, 200, 255, .42)'],
            [8, 'rgba(235, 250, 255, .95)'],
        ]) {
            for (const radius of [outer - 1, inner + 1]) {
                stroke(width, colour, () =>
                    ctx.arc(mid, mid, radius, 0, Math.PI * 2),
                );
            }

            for (let i = 0; i < 8; i++) {
                const c = Math.cos(i * ARC),
                    n = Math.sin(i * ARC);
                stroke(width * 0.4, colour, () => {
                    ctx.moveTo(mid + c * inner, mid + n * inner);
                    ctx.lineTo(mid + c * outer, mid + n * outer);
                });
            }
        }

        ctx.restore();
    }

    const events = ['loadeddata', 'playing'];
    pool.videos.forEach((video) =>
        events.forEach((name) => video.addEventListener(name, paint)),
    );
    paint();

    return {
        /** Moves the band on for this moment of the scroll. */
        step(state, dt) {
            const f = state.f;

            if (f >= LOAD_AT) {
                pool.load();
            }

            if (f >= ENTER_AT) {
                if (s === 0) {
                    // it starts where the ring's inner edge meets the right edge of the screen
                    const edge = (state.r * INNER) / R;
                    const width = icon.closest('main').clientWidth;
                    edgeAt =
                        (Math.acos(
                            Math.max(-1, Math.min(1, (width - state.x) / edge)),
                        ) *
                            180) /
                            Math.PI -
                        4;
                }

                if (REDUCE) {
                    s = Math.max(s, 360);
                    len = 360;
                } else {
                    const slide = 200 * (1 - s / 250);
                    s += Math.max(360 / TURN, s < 360 ? slide : 0) * dt;
                    len = Math.min(360, Math.max(len + 200 * dt, s));
                }
            } else if (s > 0) {
                if (f <= LEAVE_BY) {
                    s = len = 0;
                } else if (!REDUCE) {
                    s += (360 / TURN) * dt;
                }
            }

            alpha =
                s > 0
                    ? smooth(1 - (f - FADE_FROM) / (FADE_TO - FADE_FROM)) *
                      smooth((f - LEAVE_BY) / (ENTER_AT - LEAVE_BY))
                    : 0;
            pool.use('reels', alpha > 0.002);
        },
        /** Changes whenever the band would look different (in steps of 0.2 degrees). */
        key() {
            return alpha > 0.002
                ? `${Math.round((edgeAt + s) * 5)} ${Math.round(len)} ${alpha.toFixed(2)} ${version}`
                : '';
        },
        draw(target) {
            if (alpha <= 0.002) {
                return;
            }

            const head = -((edgeAt + s) * Math.PI) / 180; // (canvas angles run clockwise)
            target.save();
            target.globalAlpha = alpha;
            target.translate(CX, CY);
            target.rotate(head);

            if (len < 359.5) {
                target.beginPath();
                target.moveTo(0, 0);
                target.arc(0, 0, R, 0, (len * Math.PI) / 180);
                target.closePath();
                target.clip();
            }

            target.drawImage(band, -R, -R, 2 * R, 2 * R);
            target.restore();
        },
        destroy() {
            pool.videos.forEach((video) =>
                events.forEach((name) =>
                    video.removeEventListener(name, paint),
                ),
            );
            pool.use('reels', false);
        },
    };
}
