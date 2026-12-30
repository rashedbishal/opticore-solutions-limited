/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, LOGO_EXTRA_FRAMES } from '../shared.js';
import { initLightReveal } from './lightReveal.js';

// ---- the sprout view, after the user's demo: once the curve has cleared the screen, scrolling on grows a
// circle from a dot in the screen's centre until it covers the screen. Inside it the sprout video is scrubbed
// by the scroll (the plant grows as you scroll on, and back as you scroll back). "Make your" and "sales grow"
// slide in from beyond the left and right edges towards the centre; they are dark blue on the background and
// white where they are over the video. Frames 545-605 of initLogoScroll (about 12 notches).
// The video is embedded above ('/new-home/sprout.mp4', re-encoded with frequent keyframes so that scrubbing is
// smooth). Start Now's and the modal's glass draw this view too (window.ocDrawReveal).
export function initSproutReveal(icon, src) {
    if (LITE) return initLightReveal(icon); // (weak phones: stills instead of the video)
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const start = document.getElementById('startNow');
    if (!page || !start) return () => {};
    const REVEAL = [545 + LOGO_EXTRA_FRAMES, 605 + LOGO_EXTRA_FRAMES]; // (moved on with more than 20 logos, see shared.js)
    const VIDEO_H = 0.7; // the video's fixed height, as a share of the screen's (the user's choice)
    const SEED = [0.475, 0.69],
        SOFT = 30; // where the seed comes up in the clip (fractions), and the smoothing (px)
    const SEED_AT = 1.0; // seconds into the clip where the ground first bulges (the seed comes up)
    const WORDS = ['Make your', 'sales grow'];
    const root = document.createElement('div');
    root.className = 'oc-reveal';
    root.setAttribute('aria-hidden', 'true');
    const say = document.createElement('div');
    say.className = 'oc-say';
    const view = document.createElement('div');
    view.className = 'oc-view';
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    // the file is loaded whole and played from memory, so that it can be scrubbed on any server (also one
    // that can't send parts of a file) and copied into the glass; if that fails (e.g. opened from disk), the
    // file is played directly
    let blobUrl = null,
        gone = false;
    // (it is fetched once the scroll reaches frame 200, a long way before the sprout view at 545, instead of at page load)
    const SPROUT_LOAD_AT = 200;
    let loadStarted = false;
    const loadSprout = () => {
        if (loadStarted || gone) return;
        loadStarted = true;
        fetch(src)
            .then((r) => {
                if (!r.ok) throw r;
                return r.blob();
            })
            .then((b) => {
                if (gone) return;
                blobUrl = URL.createObjectURL(b);
                video.src = blobUrl;
            })
            .catch(() => {
                if (!gone) video.src = src;
            });
    };
    const maybeLoadSprout = () => {
        const state = icon.logoState;
        if (state && state.f >= SPROUT_LOAD_AT) {
            loadSprout();
            document.removeEventListener('opticore:logomove', maybeLoadSprout);
        }
    };
    document.addEventListener('opticore:logomove', maybeLoadSprout);
    maybeLoadSprout();
    const blue = WORDS.map((t) => {
        const e = document.createElement('span');
        e.textContent = t;
        say.appendChild(e);
        return e;
    });
    const fill = document.createElement('canvas');
    fill.className = 'oc-fill'; // (a soft copy of the clip round it, behind it)
    view.append(fill, video);
    const white = WORDS.map((t) => {
        const e = document.createElement('span');
        e.textContent = t;
        view.appendChild(e);
        return e;
    });
    root.append(say, view);
    start.before(root); // above the story's layers, below Start Now

    // scrubbing: seek to the wanted time, one seek at a time
    let want = 0;
    const seek = () => {
        if (video.readyState < 1 || video.seeking) return;
        if (Math.abs(video.currentTime - want) > 0.015)
            video.currentTime = want;
    };
    // the glass copies use the last decoded frame: while the video is seeking (all through a fast scroll) it has
    // no frame ready to copy, though the page still shows the last one; copying nothing then left the glass
    // showing bare waves under the circle until the scroll stopped (the user's report)
    const still = document.createElement('canvas'),
        stillCtx = still.getContext('2d');
    // (it is taken when the browser has actually shown a new frame (requestVideoFrameCallback): at 'seeked' the new
    // frame is not always ready yet in Chrome, so the old picture was kept as if it were new and the glass looked
    // stuck for a moment (the user's report). As a safety net it is also retaken every 150 ms while not seeking.)
    let hasStill = false,
        stillAt = -1e9;
    // the video is shown smaller than the screen (70% of its height, the user's choice), so round it there is a soft
    // fill: a tiny, blurred copy of the clip's first frame drawn where the video is, with its outermost colours
    // stretched out to the screen's edges; the video's edges fade into it. Redrawn (at low resolution) as the video
    // slides, so it always lines up
    const tiny = document.createElement('canvas');
    tiny.width = 32;
    tiny.height = 18;
    let fillReady = false;
    const makeFill = () => {
        tiny.getContext('2d').drawImage(still, 0, 0, 32, 18);
        fillReady = true;
    };
    const drawFill = (g, x, y, w, h, CW, CH) => {
        // the tiny frame at (x, y, w, h), its edges stretched outwards
        const iw = 32,
            ih = 18;
        g.imageSmoothingEnabled = true;
        g.drawImage(tiny, x, y, w, h);
        if (x > 0) g.drawImage(tiny, 0, 0, 1, ih, 0, y, x, h);
        if (x + w < CW)
            g.drawImage(tiny, iw - 1, 0, 1, ih, x + w, y, CW - x - w, h);
        if (y > 0) g.drawImage(tiny, 0, 0, iw, 1, x, 0, w, y);
        if (y + h < CH)
            g.drawImage(tiny, 0, ih - 1, iw, 1, x, y + h, w, CH - y - h);
        for (const [sx, sy, dx, dy, dw, dh] of [
            [0, 0, 0, 0, x, y],
            [iw - 1, 0, x + w, 0, CW - x - w, y],
            [0, ih - 1, 0, y + h, x, CH - y - h],
            [iw - 1, ih - 1, x + w, y + h, CW - x - w, CH - y - h],
        ])
            if (dw > 0 && dh > 0)
                g.drawImage(tiny, sx, sy, 1, 1, dx, dy, dw, dh);
    };
    const fillTmp = document.createElement('canvas');
    const FILL_RES = 1 / 6; // (the fill is soft anyway: a sixth of the screen's resolution)
    const soft = document.createElement('canvas'),
        softCtx = soft.getContext('2d'); // (the still with faded sides, for the glass)
    const keepStill = () => {
        if (!blobUrl || video.readyState < 2 || !video.videoWidth) return;
        if (
            still.width !== video.videoWidth ||
            still.height !== video.videoHeight
        ) {
            still.width = soft.width = video.videoWidth;
            still.height = soft.height = video.videoHeight;
        }
        stillCtx.drawImage(video, 0, 0);
        if (!fillReady) makeFill();
        softCtx.globalCompositeOperation = 'copy';
        softCtx.drawImage(still, 0, 0);
        softCtx.globalCompositeOperation = 'destination-in';
        for (const [x1, y1] of [
            [soft.width, 0],
            [0, soft.height],
        ]) {
            // (fade all four edges, as on the page)
            const fade = softCtx.createLinearGradient(0, 0, x1, y1);
            fade.addColorStop(0, 'rgba(0,0,0,0)');
            fade.addColorStop(0.12, '#000');
            fade.addColorStop(0.88, '#000');
            fade.addColorStop(1, 'rgba(0,0,0,0)');
            softCtx.fillStyle = fade;
            softCtx.fillRect(0, 0, soft.width, soft.height);
        }
        softCtx.globalCompositeOperation = 'source-over';
        hasStill = true;
        stillAt = performance.now();
    };
    const onFrame = () => {
        if (gone) return;
        keepStill();
        video.requestVideoFrameCallback(onFrame);
    };
    const frameCallbacks =
        'requestVideoFrameCallback' in HTMLVideoElement.prototype;
    if (frameCallbacks) video.requestVideoFrameCallback(onFrame);
    video.addEventListener('seeked', () => {
        if (!frameCallbacks) keepStill();
        seek();
    });
    video.addEventListener('loadeddata', keepStill);
    video.addEventListener('loadedmetadata', seek);
    // (some phones only show a paused video's frames after it has played once: do that on the first touch)
    const unlock = () => {
        const p = video.play();
        if (p)
            p.then(() => {
                video.pause();
                seek();
            }).catch(() => {});
    };
    addEventListener('touchstart', unlock, { once: true, passive: true });

    const clamp = (v) => Math.min(Math.max(v, 0), 1);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    let frame = 0,
        state = null;
    function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState,
            f = st ? st.f : 0;
        const t = clamp((f - REVEAL[0]) / (REVEAL[1] - REVEAL[0]));
        if (t <= 0) {
            if (state) {
                root.style.visibility = 'hidden';
                state = null;
                window.ocReveal = null;
            }
            return;
        }
        const W = page.clientWidth,
            H = page.clientHeight,
            cx = W / 2,
            cy = H / 2;
        const r = (Math.hypot(W, H) / 2 + 2) * t * t; // from a dot until it covers the farthest corner
        view.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
        // the video keeps its final, full-screen size (cover) and never zooms (the user's request). While the circle
        // is small it is shifted so that the seed sits where it did when the video was fitted to the circle (a
        // little below the circle's centre); as the circle grows it slides into its final framing, only as fast as
        // the circle's edge needs, so no empty edge ever shows inside the circle (a soft minimum smooths the turn)
        const vW0 = video.videoWidth || 1280,
            vH0 = video.videoHeight || 720;
        // (70% of the height: zoomed out; on portrait screens (phones) the whole picture fits the width instead, the user's choice)
        const kc = W < H ? W / vW0 : (H * VIDEO_H) / vH0,
            Vw = vW0 * kc,
            Vh = vH0 * kc,
            L0 = (W - Vw) / 2,
            T0 = (H - Vh) / 2;
        const softMin = (a, b) => {
            const m = Math.min(a, b);
            return (
                m -
                SOFT *
                    Math.log(
                        Math.exp((m - a) / SOFT) + Math.exp((m - b) / SOFT),
                    )
            );
        };
        const axis = (D, c, lo, hi) => {
            // how far to shift along one axis
            const room = D > 0 ? c - r - lo : hi - (c + r);
            return Math.sign(D) * Math.max(softMin(Math.abs(D), room), 0);
        };
        const want_x = cx + ((SEED[0] - 0.5) * 2 * r * vW0) / vH0,
            want_y = cy + (SEED[1] - 0.5) * 2 * r;
        const dx = 0; // (no sideways slide: it went one way and back as the circle grew,
        // which shook the video horizontally while scrolling, the user's report)
        const dy = 0; // (completely still, the user's choice: no slide at all)
        video.style.left = (L0 + dx).toFixed(1) + 'px';
        video.style.top = (T0 + dy).toFixed(1) + 'px';
        video.style.width = Vw.toFixed(1) + 'px';
        video.style.height = Vh.toFixed(1) + 'px';
        if (fillReady) {
            // the soft fill round it, lined up with it
            const fw = Math.max(Math.round(W * FILL_RES), 1),
                fh = Math.max(Math.round(H * FILL_RES), 1),
                m = 12;
            if (fill.width !== fw || fill.height !== fh) {
                fill.width = fw;
                fill.height = fh;
                fillTmp.width = fw + 2 * m;
                fillTmp.height = fh + 2 * m;
            }
            drawFill(
                fillTmp.getContext('2d'),
                (L0 + dx) * FILL_RES + m,
                (T0 + dy) * FILL_RES + m,
                Vw * FILL_RES,
                Vh * FILL_RES,
                fw + 2 * m,
                fh + 2 * m,
            );
            const fc = fill.getContext('2d'); // (blurred, so the stretched edge colours show no streaks; drawn
            fc.filter = 'blur(5px)';
            fc.drawImage(fillTmp, -m, -m);
            fc.filter = 'none'; // with a margin, so no faded border)
        }
        // the words: from beyond the edges to near the centre (a small gap each side of it)
        const gap = W * (W < H ? 0.04 : 0.09),
            s = easeOut(t);
        const wl = blue[0].offsetWidth,
            wr = blue[1].offsetWidth;
        const xl = -wl + (cx - gap) * s; // left word's left edge: its right edge goes 0 -> cx - gap
        const xr = W + (cx + gap - W) * s; // right word's left edge: W -> cx + gap
        blue[0].style.left = white[0].style.left = xl.toFixed(1) + 'px';
        blue[1].style.left = white[1].style.left = xr.toFixed(1) + 'px';
        root.style.visibility = 'visible';
        // the plant: bare ground until the circle is 27% of the screen's height across (the user's screenshot), then it
        // comes up and grows with the scroll until the circle covers the screen (the clip's first 0.9 s is bare ground)
        const R = Math.hypot(W, H) / 2 + 2,
            t0 = Math.sqrt(Math.min((0.135 * H) / R, 0.9));
        const g = clamp((t - t0) / (1 - t0));
        if (video.duration) {
            want =
                g > 0
                    ? SEED_AT + g * Math.max(video.duration - 0.05 - SEED_AT, 0)
                    : 0;
            seek();
        }
        // then it moves up together with the Clients Success section rising over it, as one page scrolling (frames
        // 605-665, the user's choice)
        const lift = clamp((f - REVEAL[1]) / 60) * H;
        root.style.translate = lift ? `0 ${(-lift).toFixed(1)}px` : '';
        const box = page.getBoundingClientRect();
        state = window.ocReveal = {
            on: true,
            cx: cx + box.left,
            cy: cy + box.top - lift,
            r,
            vbw: Vw,
            vbh: Vh,
            vx: cx + dx + box.left,
            vy: cy + dy + box.top - lift,
            left: box.left,
            top: box.top - lift,
            W,
            H,
        };
    }
    frame = requestAnimationFrame(render);

    // for the glass copies: this view is drawn once per frame into its own canvas (screen-sized, at most 1 px
    // per CSS px), which the glass then copies like any other layer (drawing the video and the words straight
    // into the glass's copy turned it black in Chrome when the circle's edge was near the button)
    const snap = document.createElement('canvas'),
        sctx = snap.getContext('2d');
    let snapAt = -1;
    const drawSnap = (s) => {
        const W = innerWidth,
            H = innerHeight;
        if (snap.width !== W || snap.height !== H) {
            snap.width = W;
            snap.height = H;
        }
        sctx.clearRect(0, 0, W, H);
        const font = () => {
            const cs = getComputedStyle(blue[0]);
            return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        };
        const words = (color) => {
            sctx.font = font();
            sctx.fillStyle = color;
            sctx.textAlign = 'left';
            sctx.textBaseline = 'middle';
            blue.forEach((e) => {
                const b = e.getBoundingClientRect();
                sctx.fillText(e.textContent, b.left, b.top + b.height / 2);
            });
        };
        words(getComputedStyle(blue[0]).color); // the dark blue words (covered inside the circle)
        sctx.save();
        sctx.beginPath();
        sctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
        sctx.clip();
        sctx.clearRect(0, 0, W, H);
        if (!video.seeking && (!hasStill || performance.now() - stillAt > 150))
            keepStill(); // (safety net; while seeking, the last one stays)
        if (hasStill) {
            // (only from memory: a file from disk would block the copy)
            if (fillReady) sctx.drawImage(fill, s.left, s.top, s.W, s.H); // (the soft fill round it, then the video with faded edges)
            sctx.drawImage(
                soft,
                s.vx - s.vbw / 2,
                s.vy - s.vbh / 2,
                s.vbw,
                s.vbh,
            );
        }
        words('#fff'); // and white over the video
        sctx.restore();
    };
    window.ocDrawReveal = (g, ox, oy) => {
        const s = window.ocReveal;
        if (!s || !s.on) return;
        if (snapAt !== frame) {
            snapAt = frame;
            drawSnap(s);
        } // (once per frame, however many glasses copy it)
        g.drawImage(snap, -ox, -oy);
    };

    return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('touchstart', unlock);
        window.ocReveal = null;
        window.ocDrawReveal = null;
        gone = true;
        document.removeEventListener('opticore:logomove', maybeLoadSprout);
        video.removeAttribute('src');
        video.load();
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        root.remove();
    };
}
