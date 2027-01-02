// Weak phones: the reel band (see logoReels.js for the full one). The eight panels are drawn once into one round
// picture, with their glowing edges; scrolling and time only turn it and uncover it. lightLogo.js draws it under the
// crescent and the hole, which trim it to the sky-blue part.

import { ocClipPool } from '../clipPool.js';
import { REDUCE, REST } from '../shared.js';
import { createRestReels } from './restReels.js';
import { clipItems, takeStills } from './stills.js';

const SIZE = 768;
const CX = 702,
    CY = 703,
    R = 679,
    INNER = 356.5; // the drawing's units, as in lightLogo.js
const ARC = Math.PI / 4;
const TURN = 60; // seconds per full turn
const ENTER_AT = 48,
    FADE_FROM = 145,
    FADE_TO = 205,
    LEAVE_BY = 24; // video frames, as in logoReels.js

const smooth = (t) => {
    const k = Math.min(Math.max(t, 0), 1);

    return k * k * (3 - 2 * k);
};

export function createLightReels(icon) {
    const pool = ocClipPool('reels');
    const items = clipItems(pool);
    const count = items.length;
    let pictures = [];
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

    const glow = document.createElement('canvas');
    glow.width = glow.height = SIZE;

    // a panel's picture or video: upright with its top facing outwards, covering the panel
    function panel(i, picture, width, height) {
        ctx.save();
        wedge(i);
        ctx.clip();
        ctx.fillStyle = '#14285a';
        ctx.fillRect(0, 0, SIZE, SIZE);

        if (picture) {
            const w = 2 * outer * Math.sin(ARC / 2),
                top = outer,
                bottom = inner * Math.cos(ARC / 2),
                h = top - bottom,
                scale = Math.max(w / width, h / height);
            ctx.translate(mid, mid);
            ctx.rotate((i + 0.5) * ARC + Math.PI / 2);
            ctx.drawImage(
                picture,
                (-width * scale) / 2,
                -(top + bottom) / 2 - (height * scale) / 2,
                width * scale,
                height * scale,
            );
        }

        ctx.restore();
    }

    // the glow, as in the full version: a bright core line with a wide coloured light spilling in, over the
    // band's two edges and (narrower) between the panels
    function paintGlow() {
        const light = glow.getContext('2d');
        const stroke = (width, colour, draw) => {
            light.lineWidth = (width * SIZE) / 1024;
            light.strokeStyle = colour;
            light.beginPath();
            draw();
            light.stroke();
        };
        light.beginPath();
        light.arc(mid, mid, outer, 0, Math.PI * 2);
        light.arc(mid, mid, inner, 0, Math.PI * 2, true);
        light.clip();
        light.globalCompositeOperation = 'lighter';

        for (const [width, colour] of [
            [110, 'rgba(70, 150, 255, .16)'],
            [56, 'rgba(90, 180, 255, .24)'],
            [26, 'rgba(130, 200, 255, .42)'],
            [8, 'rgba(235, 250, 255, .95)'],
        ]) {
            for (const radius of [outer - 1, inner + 1]) {
                stroke(width, colour, () =>
                    light.arc(mid, mid, radius, 0, Math.PI * 2),
                );
            }

            for (let i = 0; i < 8; i++) {
                const c = Math.cos(i * ARC),
                    n = Math.sin(i * ARC);
                stroke(width * 0.4, colour, () => {
                    light.moveTo(mid + c * inner, mid + n * inner);
                    light.lineTo(mid + c * outer, mid + n * outer);
                });
            }
        }
    }

    function light() {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(glow, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
    }

    function paint() {
        version++;
        ctx.clearRect(0, 0, SIZE, SIZE);

        for (let i = 0; i < 8; i++) {
            const picture = pictures[i % count];
            panel(i, picture, picture?.width, picture?.height);
        }

        light();
    }

    // new pictures for some panels, from their videos
    function repaint(videos) {
        if (!videos.length) {
            return;
        }

        version++;

        for (const [i, video] of videos) {
            panel(i, video, video.videoWidth, video.videoHeight);
            ctx.save();
            wedge(i);
            ctx.clip();
            light();
            ctx.restore();
        }
    }

    const rest = REST ? createRestReels(pool, count, repaint) : null;

    // what restReels.js needs to know about where the band is on screen
    function place(state) {
        if (alpha <= 0.1) {
            return null;
        }

        const k2 = state.r / R,
            turned = (-state.spin * Math.PI) / 180;
        const at = (x, y) => [
            state.x +
                ((x - CX) * Math.cos(turned) - (y - CY) * Math.sin(turned)) *
                    k2,
            state.y +
                ((x - CX) * Math.sin(turned) + (y - CY) * Math.cos(turned)) *
                    k2,
        ];

        return {
            x: state.x,
            y: state.y,
            r: state.r,
            hole: at(722, 702.5),
            holeR: INNER * k2,
            crescent: at(920, 700),
            crescentR: 523 * k2,
            head: ((edgeAt + s) * Math.PI) / 180,
            length: (len * Math.PI) / 180,
        };
    }

    paintGlow();
    paint();
    const stopStills = takeStills(items, (taken) => {
        pictures = taken;
        paint();
    });

    return {
        /** Moves the band on for this moment of the scroll. */
        step(state, dt) {
            const f = state.f;
            const turning = rest?.held ? 0 : dt; // (a touched panel holds the band still)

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
                    s += Math.max(360 / TURN, s < 360 ? slide : 0) * turning;
                    len = Math.min(360, Math.max(len + 200 * turning, s));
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
            rest?.update(f, place(state));
        },
        /** The band is covered. */
        cover() {
            rest?.stop();
        },
        /** Changes whenever the band would look different (in steps of 0.2 degrees). */
        key() {
            return alpha > 0.002
                ? `${Math.round((edgeAt + s) * 5)} ${Math.round(len)} ${alpha.toFixed(2)} ${version}`
                : '';
        },
        /** The band as it is now, for the glass cone (lightLens.js); null while it does not show. */
        now() {
            return alpha > 0.002
                ? {
                      picture: band,
                      version,
                      alpha,
                      head: -((edgeAt + s) * Math.PI) / 180,
                      length: (Math.min(len, 360) * Math.PI) / 180,
                  }
                : null;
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
            stopStills();
            rest?.destroy();
        },
    };
}
