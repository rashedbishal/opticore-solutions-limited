/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import {
    LITE,
    PHONE,
    BRAND_LOGOS,
    LOGO_COLS,
    LOGO_EXTRA_FRAMES,
} from '../shared.js';

/**
 * The brand story, after the purple circle has covered the screen (the user's sample):
 * - the headline "Writing the Best Chapter of your / Brand Story" (thin then bold, pink-magenta)
 *   appears in the middle of the screen the moment the cover completes, each word rising out of a
 *   soft blur in turn (by time); it leaves the same way, in reverse, when scrolled back;
 * - scrolling on, a large curve rises from the bottom (about 8 notches): below it the purple opens
 *   onto our live wave background, and "friends" (heavy black) rides up inside it, while the headline
 *   glides up to sit above the curve as in the sample;
 * - then (about 5 notches) "friends" moves up and disappears behind the curve's edge.
 * The curve is a window drawn on its own canvas above the logo and its layers, below Start Now, by
 * copying the wave canvas inside the curve each frame. Everything follows the scroll both ways.
 * Returns a cleanup function.
 */
export function initBrandStory(icon, backdrop) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const start = document.getElementById('startNow');
    if (!page || !start || !backdrop) return () => {};
    // (the headline shrinks, turns pink and moves up into its final place first; only then does the curve come)
    const BUILD = [245, 265],
        SHRINK = [265, 295],
        CURVE = [295, 375],
        FRIENDS = [375, 425],
        LOGOS_UP = [425, 525 + LOGO_EXTRA_FRAMES]; // (longer with more than 20 logos, see shared.js)
    const CLEAR = [525 + LOGO_EXTRA_FRAMES, 545 + LOGO_EXTRA_FRAMES]; // at the end the curve rises on and sweeps the purple and headline away   // frames (see initLogoScroll)
    // the logos: a grid of the brands' logos from the CMS (Admin > Brands, newest first), in the cells of the sample's
    // imaginary grid below the curve (columns across the middle 83% of the width; rows 24% of the height apart, the
    // first centred 63.7% down). As many rows as the logos need; a last row that is not full is centred.
    const LOGOS = BRAND_LOGOS;
    const COLS = LOGO_COLS,
        GRID_X = [0.083, 0.917],
        ROW_1 = 0.637,
        ROW_PITCH = 0.242;
    // the headline appears large and white (its first line ~85% of the screen's width) and, over the rest
    // and the curve's rise, gradually shrinks to the sample's size and turns the sample's pink-magenta
    // (it stays white: under Overlay the sample's pink #ff5cf7 looked the same as no blend once it had landed on the
    // light purple, so the user chose white, which visibly takes on the purple behind it all the way)
    const START_WIDTH = 0.85,
        // (weak phones: no Overlay blend, which is costly over a whole screen, so the pink it makes is used directly)
        FROM_RGB = LITE ? [255, 112, 240] : [255, 255, 255],
        TO_RGB = FROM_RGB;
    // the curve's shape and final place, from the sample (1563 x 880): its top ends 35.8% down the
    // screen and it drops 24.4% of the height to the side edges; the headline's centre ends at 23.3%
    const TOP_END = 0.358,
        SAG = 0.244,
        HEAD_TOP = 0.135;

    const canvas = document.createElement('canvas');
    canvas.className = 'oc-curve';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    const ctx = canvas.getContext('2d');
    const story = document.createElement('div');
    story.className = 'oc-story';
    const head = document.createElement('h2');
    head.className = 'oc-headline';
    head.setAttribute('aria-hidden', 'true');
    const lines = [
        ['oc-l1', 'Writing the Best Chapter of your'],
        ['oc-l2', 'Brand Story'],
    ];
    const words = [];
    lines.forEach(([cls, text]) => {
        const line = document.createElement('span');
        line.className = cls;
        text.split(' ').forEach((word, i, all) => {
            const w = document.createElement('span');
            w.className = 'oc-w';
            w.textContent = word;
            line.appendChild(w);
            words.push(w);
            if (i < all.length - 1)
                line.appendChild(document.createTextNode(' '));
        });
        head.appendChild(line);
    });
    const friends = document.createElement('div');
    friends.className = 'oc-friends';
    friends.setAttribute('aria-hidden', 'true');
    friends.textContent = 'friends';
    const dots = document.createElement('canvas'); // the particles that form and scatter the headline
    dots.className = 'oc-dots'; // (the glass copies draw it too)
    dots.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;' +
        (LITE ? '' : 'mix-blend-mode:overlay;'); // (Overlay, like the text)
    const dctx = dots.getContext('2d');
    // the brands' logos (WebP files made by the CMS); with none, the strip stays empty
    const logos = document.createElement('div');
    logos.className = 'oc-logos';
    logos.setAttribute('aria-hidden', 'true');
    const rows = LITE ? document.createElement('div') : logos; // (weak phones: see below)
    if (LITE) {
        rows.style.cssText = 'position:absolute;inset:0;will-change:transform;';
        logos.appendChild(rows);
    }
    let laid = '';
    const logoImgs = LOGOS.map((brand) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.alt = '';
        img.draggable = false;
        img.src = brand.logo;
        rows.appendChild(img);
        return img;
    });
    story.append(dots, head, logos, friends);
    start.before(canvas, story); // above the logo and its layers, below Start Now

    const clamp = (v) => Math.min(Math.max(v, 0), 1);
    let shown = false,
        drawn = false,
        frame = 0,
        painted = '', // (weak phones: the moment last drawn)
        // What the headline measured at this screen size, and what was last written to it. Measuring (offsetHeight,
        // offsetWidth) right after writing a style makes the browser lay the page out again, on every frame, even
        // while the headline cannot be seen; now it measures once per screen size and writes only what changed.
        metricsFor = '',
        headHeight = 0,
        line1Width = 1,
        dotsBlank = '', // (the size at which the dots canvas was last left empty and hidden: nothing to clear again)
        headWrote = {},
        curveDrawn = ''; // (and the curve's shape last copied)
    // ---- the particle text effect (after the user's reference), driven by the scroll: each fine dot has a
    // starting point well outside the screen and a place in the headline, and travels between them as the
    // scroll moves through BUILD (about 4 notches), slowing as it arrives; the dots set off a little apart,
    // so the text gathers organically. The crisp text fades in at the end as the dots fade. Scrolling back
    // plays it in reverse: the text breaks back into dots that fly away, notch by notch. ----
    const DOT = 2,
        STEP = LITE ? 4 : 3;
    let COLOR = '#fff'; // (follows the headline's colour)
    let parts = null,
        sampled = null, // (the headline's points, read ahead of the first dot)
        partsFor = '';
    // the headline's shape as points, relative to its centre (drawn off-screen exactly as laid out)
    function samplePoints() {
        const hb = head.getBoundingClientRect();
        const w = Math.ceil(hb.width) + 8,
            h = Math.ceil(hb.height) + 8;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const o = off.getContext('2d');
        o.fillStyle = '#fff';
        o.textAlign = 'center';
        o.textBaseline = 'alphabetic';
        head.querySelectorAll('.oc-l1, .oc-l2').forEach((line) => {
            const ls = getComputedStyle(line),
                lb = line.getBoundingClientRect();
            const sc = lb.width / (line.offsetWidth || lb.width); // (the headline is scaled)
            o.font = `${ls.fontWeight} ${parseFloat(ls.fontSize) * sc}px ${ls.fontFamily}`;
            // drawn exactly as the page lays it out (so the crisp text lands right on the dots): the same
            // letter spacing, and on the font's own baseline within the line box (half the leading above)
            o.letterSpacing =
                ls.letterSpacing === 'normal'
                    ? '0px'
                    : `${parseFloat(ls.letterSpacing) * sc}px`;
            const m = o.measureText(line.textContent);
            const asc = m.fontBoundingBoxAscent,
                desc = m.fontBoundingBoxDescent;
            const base = lb.top - hb.top + (lb.height - (asc + desc)) / 2 + asc;
            o.fillText(
                line.textContent,
                lb.left - hb.left + lb.width / 2 + 4,
                base + 4,
            );
        });
        const data = o.getImageData(0, 0, w, h).data,
            pts = [];
        for (let y = 0; y < h; y += STEP)
            for (let x = 0; x < w; x += STEP)
                if (data[(y * w + x) * 4 + 3] > 128)
                    pts.push([x - 4 - hb.width / 2, y - 4 - hb.height / 2]);
        return pts;
    }
    // travelling through space: everything is seen through a perspective camera looking down the z axis,
    // with the text on the plane z = 0 (a point at depth z appears scaled by FOCAL / (FOCAL + z), so it
    // shrinks and gathers towards the centre as it goes deeper). The text's dots start close to the viewer,
    // big and spread out round the screen, and fly away into the distance, shrinking and converging until
    // they land on the letters; "space dust" comes from behind the viewer and streams away into the depths
    // towards the centre (the user asked for this, the opposite of the dots rushing in). Scrolling back
    // plays it in reverse.
    let FOCAL = 1000,
        dust = [],
        lastBuilt = 0;
    function makeParts(W, H, points = samplePoints()) {
        FOCAL = Math.max(W, H) * 0.9;
        dust = Array.from({ length: LITE ? 300 : 1500 }, () => {
            const a = Math.random() * Math.PI * 2,
                m = (0.08 + Math.random()) * Math.max(W, H) * 0.9;
            return {
                x: Math.cos(a) * m,
                y: Math.sin(a) * m,
                z0: FOCAL * (2 + Math.random() * 10),
                delay: Math.random() * 0.3,
            };
        });
        // each text dot starts near the viewer (seen 1.6-5 times larger) and beyond the screen's edges, roughly in
        // the direction of its place in the text (with some spread), so they sweep in from all sides and nothing
        // pops up on screen (the user's choice)
        const out = Math.hypot(W, H) / 2; // (half the diagonal: just off screen in any direction)
        return points.map(([tx, ty]) => {
            const k0 = 1.6 + Math.random() * 3.4;
            const a = Math.atan2(ty, tx || 1e-3) + (Math.random() - 0.5) * 1.2,
                R = (out * (1.05 + Math.random() * 0.5)) / k0;
            return {
                tx,
                ty,
                sz: FOCAL * (1 / k0 - 1),
                sx: Math.cos(a) * R,
                sy: Math.sin(a) * R,
                delay: Math.random() * 0.3,
            };
        });
    }
    const easeInOut = (t) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    function drawDots(b, cx, cy) {
        const W = page.clientWidth,
            H = page.clientHeight,
            dpr = LITE ? 1 : Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        // nothing built yet and the canvas already left empty and hidden at this size: nothing to do
        if (b <= 0 && lastBuilt <= 0 && dotsBlank === `${W}x${H}`) return;
        if (
            dots.width !== Math.round(W * dpr) ||
            dots.height !== Math.round(H * dpr)
        ) {
            dots.width = Math.round(W * dpr);
            dots.height = Math.round(H * dpr);
        }
        dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dctx.clearRect(0, 0, W, H);
        const crisp = Math.min(Math.max((b - 0.9) / 0.1, 0), 1);
        head.style.setProperty('--crisp', crisp.toFixed(3));
        head.setAttribute('aria-hidden', crisp > 0.5 ? 'false' : 'true');
        const moving = Math.min(Math.abs(b - lastBuilt) * 60, 1); // how fast the scroll is carrying us
        const was = lastBuilt;
        lastBuilt = b;
        const fade = 1 - Math.min(Math.max((b - 0.93) / 0.07, 0), 1); // the dots give way to the crisp text
        dots.style.visibility = b <= 0 || fade <= 0 ? 'hidden' : '';
        dotsBlank = b <= 0 ? `${W}x${H}` : '';
        if (b <= 0 || fade <= 0) return;
        const key = `${W}x${H}`;
        if (!parts || partsFor !== key) {
            parts = makeParts(W, H);
            partsFor = key;
        } // (made once, at the large size)
        dctx.strokeStyle = dctx.fillStyle = COLOR;
        dctx.lineCap = 'round';
        const vx = W / 2,
            vy = H / 2; // the point we are flying towards
        const project = (x, y, z) => {
            const k = FOCAL / (FOCAL + z);
            return [vx + x * k, vy + y * k, k];
        };
        const plot = (p0, p1, alpha) => {
            // a dot, or a streak while moving
            const [x, y, k] = p1,
                size = Math.min(1.6 * k, 6);
            if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || alpha <= 0.01)
                return;
            dctx.globalAlpha = alpha;
            dctx.fillRect(x - size / 2, y - size / 2, size, size); // (dots only, no streaks: the user's choice)
        };
        // the space dust: from behind the viewer, streaming away into the depths (towards the centre)
        const dustA =
            fade *
            Math.min(b * 6, 1) *
            (1 - Math.min(Math.max((b - 0.7) / 0.25, 0), 1));
        for (const d of dust) {
            const zAt = (bb) =>
                -FOCAL * 0.95 +
                (d.z0 + FOCAL * 0.95) *
                    easeInOut(Math.min(Math.max((bb - d.delay) / 0.7, 0), 1));
            const z = zAt(b);
            if (z < -FOCAL * 0.9) continue;
            const p1 = project(d.x, d.y, z),
                p0 =
                    moving > 0.02
                        ? project(
                              d.x,
                              d.y,
                              zAt(
                                  was +
                                      (b - was) * 0 -
                                      Math.sign(b - was) * 0.03,
                              ),
                          )
                        : null;
            plot(p0, p1, dustA * Math.min(p1[2], 1));
        }
        // the text's dots: from near the viewer, flying away into the distance to land on the letters
        const ox = cx - vx,
            oy = cy - vy;
        for (const p of parts) {
            const tAt = (bb) =>
                easeInOut(Math.min(Math.max((bb - p.delay) / 0.7, 0), 1));
            const at = (t) =>
                project(
                    ox + p.sx + (p.tx - p.sx) * t,
                    oy + p.sy + (p.ty - p.sy) * t,
                    p.sz * (1 - t),
                );
            const t = tAt(b);
            const p1 = at(t),
                p0 =
                    moving > 0.02 && t < 1
                        ? at(Math.max(t - 0.06 * Math.sign(b - was || 1), 0))
                        : null;
            plot(p0, p1, fade * Math.min(0.3 + 0.7 * p1[2], 1));
        }
        dctx.globalAlpha = 1;
    }
    const remeasure = () => {
        metricsFor = '';
        painted = '';
    };
    document.fonts?.addEventListener?.('loadingdone', remeasure);
    function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState,
            f = st ? st.f : 0;
        const built = clamp((f - BUILD[0]) / (BUILD[1] - BUILD[0])); // how far the dots have built the headline
        const c = clamp((f - CURVE[0]) / (CURVE[1] - CURVE[0])),
            q = clamp((f - FRIENDS[0]) / (FRIENDS[1] - FRIENDS[0]));
        const W = page.clientWidth,
            H = page.clientHeight;
        // weak phones: the waves hold still, so without a scroll nothing on screen changes
        const moment = `${f} ${W} ${H}`;
        if (LITE && moment === painted) return;
        painted = moment;
        // large and white at first; then it shrinks to the sample's size and colour and glides up from the
        // middle to its final place, before the curve comes
        const k = clamp((f - SHRINK[0]) / (SHRINK[1] - SHRINK[0]));
        // clearing: the curve's top rises from its place to above the screen (past the point where the whole
        // screen is inside it), and the headline is carried up and away with the purple
        const z = clamp((f - CLEAR[0]) / (CLEAR[1] - CLEAR[0]));
        // (on portrait screens the curve stops higher, just under the headline)
        const portrait = W < H,
            topEnd = portrait ? 0.24 : TOP_END;
        const lift = z * (topEnd * H + 0.12 * H);
        // (its final place is set by its top edge, 13.5% down as on desktop, so a smaller headline on a phone
        // still rises as far up; the centre then follows from its own height)
        // (phones: centred between the top of the screen and the top of the curve, which stops at 24% there)
        if (metricsFor !== `${W}x${H}`) {
            headHeight = head.offsetHeight;
            line1Width = head.querySelector('.oc-l1').offsetWidth || 1;
            metricsFor = `${W}x${H}`;
        }
        const setHead = (prop, value) => {
            if (headWrote[prop] !== value) {
                head.style[prop] = value;
                headWrote[prop] = value;
            }
        };
        const endY = W < H ? (H * 0.24) / 2 : H * HEAD_TOP + headHeight / 2;
        const headY = H * 0.5 + (endY - H * 0.5) * k - lift;
        setHead('top', headY.toFixed(1) + 'px');
        const l1 = line1Width;
        const big = Math.max(((W < H ? 0.92 : START_WIDTH) * W) / l1, 1); // (phones: starts at 92% of the width)
        setHead('scale', (big + (1 - big) * k).toFixed(4));
        const rgb = FROM_RGB.map((v, i) => Math.round(v + (TO_RGB[i] - v) * k));
        COLOR = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
        setHead('color', COLOR);
        // The dots' starting points take about 30 ms to work out (the headline is drawn and read back). They are made a
        // little before the first dot is wanted, in the frames just ahead of it, with the headline in the very state it
        // has when the dots begin (it does not change before frame 265), so they are the same dots, only not made in the
        // middle of the frame in which the purple arrives.
        // (in two frames: first the headline is read, then the dots are worked out from it)
        if (!parts && f >= BUILD[0] - 24 && f < BUILD[0]) {
            if (!sampled) {
                sampled = samplePoints();
            } else if (f >= BUILD[0] - 16) {
                parts = makeParts(W, H, sampled);
                partsFor = `${W}x${H}`;
                sampled = null;
            }
        }
        drawDots(built, W / 2, headY);
        // (kept once it has swept the screen, too: scrolling back, the big ball returns from another loop a frame
        // before this one could put the curve back over it)
        canvas.style.visibility = c <= 0 ? 'hidden' : '';
        if (c <= 0) {
            window.ocCurve = null;
            friends.style.visibility = 'hidden';
            logos.style.visibility = 'hidden';
            if (drawn) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                drawn = false;
            }
            return;
        }
        // the curve: a large circle whose top rises from the bottom edge to its place
        // (never curvier than the desktop arc relative to the width, so on a narrow phone it stays the same
        // gentle arc rather than becoming a small circle; while clearing it also widens out, so that at the end
        // the whole screen is inside it whatever the screen's shape)
        const sag = SAG * H,
            half = W / 2;
        const r0 = Math.max((half * half + sag * sag) / (2 * sag), 0.977 * W);
        const r = r0 * Math.pow((4 * Math.max(W, H)) / r0, z);
        const top = H + (topEnd * H - H) * c - lift,
            cx = W / 2,
            cy = top + r;
        const pageBox = page.getBoundingClientRect();
        window.ocCurve = {
            on: true,
            cx: cx + pageBox.left,
            cy: cy + pageBox.top,
            r,
        };
        const dpr = LITE ? 1 : Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (
            canvas.width !== Math.round(W * dpr) ||
            canvas.height !== Math.round(H * dpr)
        ) {
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
        }
        const curveKey = `${top.toFixed(1)} ${r.toFixed(0)} ${W} ${H}`;
        const same = LITE && drawn && curveKey === curveDrawn;
        curveDrawn = curveKey;
        if (!same) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, W, H);
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.clip();
            const b = backdrop.getBoundingClientRect(); // the live waves, inside the curve only
            if (b.width && backdrop.width)
                ctx.drawImage(
                    backdrop,
                    b.left - pageBox.left,
                    b.top - pageBox.top,
                    b.width,
                    b.height,
                );
            ctx.restore();
        }
        drawn = true;
        // "friends" rides just inside the curve's top; then it moves up and slips behind the edge
        const fh = friends.offsetHeight;
        const y = top + H * 0.017 - q * (fh * 1.15 + H * 0.017);
        if (LITE)
            friends.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
        else friends.style.top = y.toFixed(1) + 'px';
        friends.style.visibility = 'visible';
        const fr = friends.getBoundingClientRect(); // (where it has just been put)
        const lx = cx + pageBox.left - fr.left,
            ly = cy + pageBox.top - fr.top;
        friends.style.clipPath = `circle(${r.toFixed(1)}px at ${lx.toFixed(1)}px ${ly.toFixed(1)}px)`;
        // the logos rise from below while "friends" leaves (the first two rows reach their cells as it goes),
        // then rise on, row after row, until all have slipped behind the curve like "friends"
        const u = clamp((f - LOGOS_UP[0]) / (LOGOS_UP[1] - LOGOS_UP[0]));
        const lastRow = Math.ceil(LOGOS.length / COLS) - 1;
        const enter = (H * (1 - ROW_1) + H * 0.1) * (1 - q); // below the screen -> in place
        const leave =
            (H * ROW_1 + lastRow * H * ROW_PITCH - H * (topEnd - 0.08)) * u; // in place -> all behind the curve
        const shift = enter - leave - lift; // (and up with the curve as it clears, so they stay behind it)
        if (q > 0) {
            logos.style.visibility = 'visible';
            logoImgs.forEach((img, i) => {
                const col = i % COLS,
                    row = Math.floor(i / COLS);
                // (a last row that is not full is centred)
                const inRow = Math.min(COLS, logoImgs.length - row * COLS);
                const x =
                    W *
                    (GRID_X[0] +
                        ((GRID_X[1] - GRID_X[0]) *
                            (col + (COLS - inRow) / 2 + 0.5)) /
                            COLS);
                const y = H * (ROW_1 + row * ROW_PITCH) + (LITE ? 0 : shift);
                if (LITE && laid === `${W}x${H}`) return;
                img.style.left = x.toFixed(1) + 'px';
                img.style.top = y.toFixed(1) + 'px';
            });
            if (LITE) {
                // weak phones: placed once, then the rows move together
                laid = `${W}x${H}`;
                rows.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
            }
            logos.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`; // (behind the curve's edge)
        } else logos.style.visibility = 'hidden';
    }
    frame = requestAnimationFrame(render);

    return function destroy() {
        document.fonts?.removeEventListener?.('loadingdone', remeasure);
        cancelAnimationFrame(frame);
        window.ocCurve = null;
        canvas.remove();
        story.remove();
    };
}
