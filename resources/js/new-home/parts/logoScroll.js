/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import Lenis from 'lenis-osl-demo';
import { LOGO_EXTRA_FRAMES, LITE } from '../shared.js';
import { createGrowBall } from './growBall.js';
import { createLightLogo } from './lightLogo.js';

/**
 * Scroll-driven logo animation, following the reference video frame by frame (measured from it).
 * There is no real scrolling and no scrollbar: the wheel, touchpad, touch swipes and the keyboard
 * move a progress value (0 to 1), which eases smoothly towards its target. It starts working
 * once the logo intro has finished, and is ignored while the modal is open.
 * Along the scroll: the name fades away, the mark zooms towards the lower right, the ball and the
 * purple crescent turn round the ring's centre, and the cone turns round the ball's centre.
 * Start Now and the background are untouched. Returns a cleanup function.
 */
export function initLogoScroll(hero, modal) {
    const icon = hero && hero.querySelector('.oc-icon');
    const mark = icon && icon.querySelector('.oc-mark');
    const name = hero && hero.querySelector('.oc-name');
    if (!icon || !mark || !name) return () => {};
    const page = hero.parentElement;
    const spins = [...mark.querySelectorAll('.oc-spin')];
    const ball = mark.querySelector('.oc-ball'),
        follow = mark.querySelector('.oc-follow');
    const cone = mark.querySelector('.oc-cone');
    // (weak phones: see lightLogo.js and growBall.js)
    const light = LITE ? createLightLogo(icon, mark) : null;
    const growBall = LITE ? createGrowBall(hero) : null;

    // ---- the video's tracks, sampled every 5 frames (frame 0 to 205, 30 fps) ----
    // zoom: 0 = the logo where it rests, 1 = large at the lower right (frames 0-50)
    const ZOOM = [
        0, 0.008, 0.035, 0.077, 0.143, 0.239, 0.382, 0.575, 0.803, 0.981, 1,
    ];
    // final move: 0 = lower right, 1 = bottom centre (frames 145-205)
    const MOVE = [
        0.039, 0.107, 0.202, 0.314, 0.437, 0.563, 0.681, 0.791, 0.885, 0.953,
        0.995, 1,
    ];
    // ball and crescent: degrees turned round the ring's centre (anticlockwise +)
    const SPIN = [
        0, -1.2, -5.8, -11, -16.9, -24, -30.1, -35.6, -40.2, -42.1, -43.4,
    ];
    const SPIN_END = [
        -37.1, -29.8, -19.3, -5.4, 9.9, 26.7, 44.5, 61, 74.9, 86.4, 92.1, 93.7,
    ];
    // the cone's direction from the ball (degrees, anticlockwise from pointing right; 180 = as it rests)
    const CONE = [
        180, 178.7, 174.1, 168, 161.5, 153, 143.1, 133.3, 127.2, 122.5, 120.4,
        121, 121.9, 123.2, 125.1, 127, 129.1, 131.1, 133.4, 136.3, 138.5, 140.8,
        143, 144.9, 146.8, 148.1, 149.5, 150.5, 150.7, 151.5, 156.4, 163.4,
        175.2, 187.8, 202.8, 214.3, 225.5, 236.7, 249.2, 259.9, 270, 270,
    ];
    const fill = (head, n, value, tail) => [
        ...head,
        ...Array(n).fill(value),
        ...tail,
    ];
    const zoomT = fill(ZOOM, 31, 1, []); // 42 samples: frames 0..205
    const moveT = fill([], 30, 0, MOVE);
    const spinT = fill(SPIN, 19, -43.4, SPIN_END);
    const VIDEO_END = 205; // the reference video ends here
    const BALL_END = 245; // then the ball grows over the screen (frames 205-245)
    // (with more than 20 logos the logos' part is longer, and every frame after it moves on by this much; see shared.js)
    const EXTRA = LOGO_EXTRA_FRAMES;
    const FRAMES = 665 + EXTRA; // (the sprout view grows from a dot in the centre, 545-605, then the page scrolls up and away, 605-665)
    // where the ring's centre and radius go, as fractions of the screen (width for x and size, height for y)
    const HOLD = { x: 0.891, y: 0.83, r: 0.349 },
        END = { x: 0.509, y: 0.96, r: 0.35 };
    const NAME_GONE = 45; // frame by which the name has faded away
    // how the scroll is shared out: the zoom (frames 0-48) and the final move (145-205) keep the video's
    // pace, while the hold between them, where only the cone creeps round, is shortened, so the motion
    // feels equally quick all the way through. Seconds each part takes at full speed:
    // after the video's end, scrolling on makes the ball grow until it covers the screen (about 4 more
    // notches, at the same speed per notch as the rest)
    // ([205, 0.69]: a rest of about 3 notches at the video's end, where nothing changes, before the ball grows)
    // (ball: about 10 notches; then the curve rises over about 8 and "friends" leaves over about 5)
    // ([245, 0.69]: a rest of about 3 notches with only the headline showing, before the curve rises)
    const BASE_PARTS = [
        [48, 2.74],
        [145, 1.0],
        [205, 2.0],
        [205, 0.69],
        [245, 2.3],
        [265, 1.38],
        [295, 1.15],
        [375, 1.84],
        [425, 1.15],
        [525, 2.3],
        [545, 0.69],
        [605, 2.76],
        [665, 1.38],
        [725, 1.38],
        [785, 1.38],
    ]; // ([725, 1.38]: kept as timed: the pace of the wheel and touch is measured against this whole table)   // (last: the sprout view, about 12 notches)
    // The logos' part ([525, 2.3], frames 425-525) grows with the extra frames at the same pace per frame, and every part
    // after it ends EXTRA frames later; with no extra frames this is exactly the table above.
    const SHIFTED = BASE_PARTS.filter(([to]) => to <= 605).map(([to, secs]) =>
        to === 525
            ? [to + EXTRA, (secs * (100 + EXTRA)) / 100]
            : to > 525
              ? [to + EXTRA, secs]
              : [to, secs],
    );
    // after "Make your sales grow" the page scrolls up and away, then starts again
    const PARTS = [...SHIFTED, [665 + EXTRA, 1.38]];
    const BASE_PLAY_TIME = BASE_PARTS.reduce((t, p) => t + p[1], 0);
    const PLAY_TIME = PARTS.reduce((t, p) => t + p[1], 0); // (the parts' total, used to share the scroll out)
    const upTo = (n) =>
        PARTS.slice(0, n).reduce((t, p) => t + p[1], 0) / PLAY_TIME;
    const BALL_FROM = upTo(4),
        BALL_TO = upTo(5); // where the ball grows (progress)
    const frameAt = (p) => {
        // scroll progress (0-1) to a video frame
        let t = p * PLAY_TIME,
            from = 0;
        for (const [to, secs] of PARTS) {
            if (t <= secs) return from + ((to - from) * t) / secs;
            t -= secs;
            from = to;
        }
        return FRAMES;
    };

    const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
    // smooth curve through the samples (Catmull-Rom), so the motion has no corners
    const track = (table, f) => {
        const x = clamp(f / 5, 0, table.length - 1),
            i = Math.min(Math.floor(x), table.length - 2),
            t = x - i;
        const p0 = table[Math.max(i - 1, 0)],
            p1 = table[i],
            p2 = table[i + 1],
            p3 = table[Math.min(i + 2, table.length - 1)];
        return (
            p1 +
            0.5 *
                t *
                (p2 -
                    p0 +
                    t *
                        (2 * p0 -
                            5 * p1 +
                            4 * p2 -
                            p3 +
                            t * (3 * (p1 - p2) + p3 - p0)))
        );
    };

    // ---- input: progress moves towards a target, and eases there ----
    const TOUCH_SCREENS = (7.24 * PLAY_TIME) / BASE_PLAY_TIME; // a finger travels this many screen heights for the whole way
    const LERP = LITE ? 0.22 : 0.1; // (weak phones follow sooner) share of the remaining way covered each 60 fps frame (as Lenis on otisbay.studio)
    // (the share of the scroll from which a rest means the end: the sprout view has lifted away, only the waves are left)
    const RESTART_AT = 0.985;
    const WHEEL_TOTAL = Math.round((10200 * PLAY_TIME) / BASE_PLAY_TIME); // (10200 for 20 logos or fewer; longer pages scale it, so a notch of the wheel moves the page as far as it always did)
    // (for 20 logos or fewer: about 102 mouse-wheel notches: 25 for the video (12 of them the zoom), 3 at rest, 10 for the ball, 37 for the story, 12 for the sprout view — notches counted for the whole page)
    let target = 0,
        progress = 0,
        ready = false,
        frame = 0,
        last = performance.now();
    const open = () => modal && !modal.hidden;
    let lenis = null; // (set below when the Lenis library has loaded)
    const nudge = (d) => {
        if (!ready || open()) return;
        if (lenis) {
            lenis.scrollTo(
                clamp(lenis.targetScroll / (lenis.limit || WHEEL_TOTAL) + d) *
                    (lenis.limit || WHEEL_TOTAL),
            );
            return;
        }
        target = clamp(target + d);
        wake();
    };
    const onWheel = (e) => {
        if (open()) return;
        e.preventDefault();
        const unit =
            e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
        nudge((e.deltaY * unit) / WHEEL_TOTAL);
    };
    // touch follows the finger directly while it is down (as on otisbay.studio, the user's example), and after
    // it lifts keeps the swipe's speed, slowing down naturally (like a phone's own scrolling)
    let touchY = null,
        touchAt = 0,
        dragging = false,
        fling = 0;
    const onTouchStart = (e) => {
        // a press on Start Now (or anything you can use) keeps its own drag
        touchY =
            e.touches.length === 1 &&
            !e.target.closest(
                'button, a, input, select, textarea, [role="dialog"]',
            )
                ? e.touches[0].clientY
                : null;
        touchAt = performance.now();
        fling = 0;
        dragging = touchY !== null;
        if (dragging) target = progress; // (a touch catches it where it is, as a phone's scrolling does)
    };
    const onTouchMove = (e) => {
        if (touchY === null) return;
        const y = e.touches[0].clientY,
            now = performance.now();
        const d = (touchY - y) / (TOUCH_SCREENS * innerHeight); // about fifteen swipes for the whole way
        const dt = Math.max((now - touchAt) / 1000, 0.008); // (screens report moves every 8-16 ms)
        fling = clamp(fling * 0.6 + (d / dt) * 0.4, -1.5, 1.5); // (the swipe's speed, smoothed and capped)
        nudge(d);
        touchY = y;
        touchAt = now;
    };
    const onTouchEnd = () => {
        if (touchY !== null && performance.now() - touchAt > 120) fling = 0; // (held still before lifting: no throw)
        touchY = null;
        dragging = false;
        if (fling) wake();
    };
    const onKey = (e) => {
        if (
            !ready ||
            open() ||
            e.defaultPrevented ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey
        )
            return;
        if (
            e.target.closest &&
            e.target.closest(
                'button, a, input, select, textarea, [role="dialog"]',
            )
        )
            return;
        const step = {
            ArrowDown: 0.05,
            ArrowUp: -0.05,
            PageDown: 0.125,
            PageUp: -0.125,
            ' ': e.shiftKey ? -0.125 : 0.125,
        }[e.key];
        if (step !== undefined) {
            e.preventDefault();
            nudge(step);
        } else if (e.key === 'Home') {
            e.preventDefault();
            nudge(-1);
        } else if (e.key === 'End') {
            e.preventDefault();
            nudge(1);
        }
    };
    // ---- Lenis (the user's choice, as on otisbay.studio): it smooths an invisible scroller exactly WHEEL_TOTAL px
    // long and listens to the whole window; its position is the animation's progress. lerp 0.1 for the wheel; a
    // finger moves it directly and throws it on when lifted (syncTouch). Without it, our own easing below ----
    let scroller = null,
        modalWatch = null;
    const shield = (e) => {
        // (a touch on Start Now, a service button, a link or the sheet keeps its own drag)
        const el =
            e.target.closest &&
            e.target.closest(
                'button, a, input, select, textarea, [role="dialog"]',
            );
        if (el && !el.hasAttribute('data-lenis-prevent-touch'))
            el.setAttribute('data-lenis-prevent-touch', '');
    };
    // Phones: the page moves a little less than before for the same drag, and the throw after lifting is worked out
    // here from the finger's own speed, with a ceiling. Lenis threw on 35 times its last frame's movement, which
    // hung on when the finger happened to lift: the same flick could stop dead or run through several scenes.
    const PHONE = matchMedia(
        '(max-width: 639px), (max-height: 500px) and (pointer: coarse)',
    ).matches;
    const DRAG = PHONE ? 0.85 : 1;
    const THROW_MS = 110; // the throw is where the finger's speed would take it in this long...
    const THROW_MAX = 0.25; // ...and never further than this share of the screen's height
    const SETTLE = LITE ? 0.16 : 0.09; // share of the remaining way covered each frame while a throw comes to rest
    const touchMul = () => (DRAG * WHEEL_TOTAL) / (TOUCH_SCREENS * innerHeight);
    if (typeof Lenis === 'function') {
        scroller = document.createElement('div');
        scroller.className = 'oc-scroller';
        scroller.setAttribute('aria-hidden', 'true');
        scroller.style.cssText =
            'position:fixed;inset:0;overflow-x:hidden;overflow-y:scroll;opacity:0;pointer-events:none;z-index:-1;scrollbar-width:none;';
        const track = document.createElement('div');
        track.style.cssText = `width:1px;height:calc(100% + ${WHEEL_TOTAL}px);`;
        scroller.appendChild(track);
        document.body.appendChild(scroller);
        try {
            lenis = new Lenis({
                wrapper: scroller,
                content: track,
                eventsTarget: window,
                lerp: LERP,
                smoothWheel: true,
                syncTouch: true,
                touchMultiplier: touchMul(),
                ...(PHONE ? { touchInertiaMultiplier: 0 } : {}),
                wheelMultiplier: 1,
                gestureOrientation: 'vertical',
            });
        } catch (err) {
            lenis = null;
            scroller.remove();
            scroller = null;
        }
    }
    // (added after Lenis's own touch listeners, so that it runs after them)
    let swipe = []; // where the finger was, over the last tenth of a second
    const onSwipeStart = (e) => {
        swipe =
            e.touches.length === 1 &&
            !e.target.closest(
                'button, a, input, select, textarea, [role="dialog"]',
            )
                ? [[performance.now(), e.touches[0].clientY]]
                : [];
    };
    const onSwipeMove = (e) => {
        if (!swipe.length) return;
        const now = performance.now();
        swipe.push([now, e.touches[0].clientY]);
        while (swipe.length > 2 && now - swipe[1][0] > 100) swipe.shift();
    };
    const onSwipeEnd = () => {
        const [first, latest] = [swipe[0], swipe[swipe.length - 1]];
        swipe = [];
        if (!lenis || open() || !first || first === latest) return;
        if (performance.now() - latest[0] > 80) return; // (held still before lifting: no throw)
        const speed =
            (first[1] - latest[1]) / Math.max(latest[0] - first[0], 16); // px a millisecond
        const most = THROW_MAX * innerHeight;
        const by = clamp(speed * THROW_MS, -most, most) * touchMul();
        if (Math.abs(by) < 1) return;
        lenis.scrollTo(lenis.targetScroll + by, {
            programmatic: false,
            lerp: SETTLE,
        });
    };
    if (lenis && PHONE) {
        addEventListener('touchstart', onSwipeStart, { passive: true });
        addEventListener('touchmove', onSwipeMove, { passive: true });
        addEventListener('touchend', onSwipeEnd, { passive: true });
    }
    if (lenis) {
        lenis.stop(); // (until the intro has finished)
        addEventListener('touchstart', shield, {
            capture: true,
            passive: true,
        });
        modalWatch =
            modal &&
            new MutationObserver(() => {
                if (open()) lenis.stop();
                else if (ready) lenis.start();
            });
        if (modalWatch)
            modalWatch.observe(modal, {
                attributes: true,
                attributeFilter: ['hidden'],
            });
        let moving = false;
        const loop = (time) => {
            frame = requestAnimationFrame(loop);
            lenis.raf(time);
            const p = clamp(lenis.scroll / (lenis.limit || WHEEL_TOTAL));
            if (p !== progress) {
                progress = target = p;
                moving = true;
                if (progress > 0) pauseIdle();
                draw();
                document.dispatchEvent(
                    new CustomEvent('opticore:logomove', {
                        detail: { settled: false },
                    }),
                );
                if (progress === 0) resumeIdle();
                if (progress >= 1) {
                    moving = false;
                    restart();
                }
            } else if (moving && !lenis.isScrolling) {
                moving = false;
                document.dispatchEvent(
                    new CustomEvent('opticore:logomove', {
                        detail: { settled: true },
                    }),
                );
                // The scroll came to rest with only the waves left: the page starts over by itself, without another
                // notch of the wheel being needed to cover the last few frames.
                if (progress >= RESTART_AT) restart();
            }
        };
        // (started only once every part of the page has started, so that each frame the wave background draws
        // before this loop runs: the glass copies it sets going copy the waves, whose canvas is cleared after each
        // frame, and copying them first gave a black glass cone)
        const begin = () =>
            setTimeout(() => {
                frame = requestAnimationFrame(loop);
            }, 0);
        if (document.readyState === 'loading')
            addEventListener('DOMContentLoaded', begin, { once: true });
        else begin();
    } else {
        addEventListener('wheel', onWheel, { passive: false });
        addEventListener('touchstart', onTouchStart, { passive: true });
        addEventListener('touchmove', onTouchMove, { passive: true });
        addEventListener('touchend', onTouchEnd, { passive: true });
        addEventListener('touchcancel', onTouchEnd, { passive: true });
    }
    addEventListener('keydown', onKey);
    const onResize = () => {
        if (lenis)
            lenis.options.touchMultiplier =
                lenis.virtualScroll.touchMultiplier = touchMul();
        if (progress > 0) draw();
    };
    addEventListener('resize', onResize);

    // ---- the idle float and aura pause while scrolled, and carry on again back at the top ----
    const idle = () =>
        [...icon.getAnimations(), ...mark.getAnimations()].filter(
            (a) =>
                a.animationName === 'oc-float' || a.animationName === 'oc-aura',
        );
    let idling = true,
        settleIdle = 0;
    function pauseIdle() {
        if (!idling) return;
        idling = false;
        cancelAnimationFrame(settleIdle);
        // glide each one back to its resting point (the start of a cycle), then hold it there
        idle().forEach((a) => {
            const { delay, duration } = a.effect.getTiming();
            const from = a.currentTime,
                into = (from - delay) % duration;
            if (from < delay) {
                a.pause();
                return;
            }
            const to = from - into + (into > duration / 2 ? duration : 0);
            a.pause();
            const t0 = performance.now();
            const glide = (now) => {
                const k = clamp((now - t0) / 450),
                    e = k * k * (3 - 2 * k);
                a.currentTime = from + (to - from) * e;
                if (k < 1 && !idling) settleIdle = requestAnimationFrame(glide);
            };
            settleIdle = requestAnimationFrame(glide);
        });
    }
    function resumeIdle() {
        if (idling) return;
        idling = true;
        cancelAnimationFrame(settleIdle);
        idle().forEach((a) => a.play());
    }

    // ---- drawing one moment of the animation ----
    function draw() {
        const f = frameAt(progress);
        const move = track(moveT, f);
        const spin = track(spinT, f),
            coneAt = track(CONE, f);
        const vw = page.clientWidth,
            vh = page.clientHeight;
        const box = hero.getBoundingClientRect(),
            pageBox = page.getBoundingClientRect();
        // the logo as it rests (from its CSS: left 45.38%, top 0, width 44.23% of the hero)
        const w0 = box.width * 0.4423;
        const rest = {
            x: box.left - pageBox.left + box.width * 0.4538 + w0 / 2,
            y: box.top - pageBox.top + w0 / 2,
            r: w0 / 2,
        };
        const hold = { x: HOLD.x * vw, y: HOLD.y * vh, r: HOLD.r * vw };
        // on portrait screens (phones) the end is sized by height instead, so the service buttons fit on
        // the purple ring; capped where all six still fit across the screen (landscape is unchanged)
        const endR =
            vw < vh ? Math.min(((END.r * 16) / 9) * vh, 0.7 * vw) : END.r * vw;
        const end = { x: END.x * vw, y: END.y * vh, r: endR };
        // the zoom grows the logo by the same ratio for every bit of scroll (like a camera zooming in at a
        // steady rate), so each notch feels alike; its place follows its size, as in the video
        const u = clamp(f / 48);
        const zoom =
            hold.r > rest.r
                ? (rest.r * Math.pow(hold.r / rest.r, u) - rest.r) /
                  (hold.r - rest.r)
                : track(zoomT, f);
        const at = (k) =>
            rest[k] + (hold[k] - rest[k]) * zoom + (end[k] - hold[k]) * move;
        const x = at('x'),
            y = at('y'),
            r = at('r');
        // weak phones: once scrolling, the pictures of light stand in for the SVG
        const stand = light?.ready && progress > 0.0005;
        icon.style.visibility = stand ? 'hidden' : '';
        if (!stand) light?.hide();
        if (progress > 0.0005 && !stand) {
            icon.style.left = x - r - (box.left - pageBox.left) + 'px';
            icon.style.top = y - r - (box.top - pageBox.top) + 'px';
            icon.style.width = 2 * r + 'px';
            icon.style.zIndex = '1'; // in front of the name as it grows over it
        } else if (!stand) {
            icon.style.left =
                icon.style.top =
                icon.style.width =
                icon.style.zIndex =
                    ''; // back to its own CSS
        }
        // the inner parts turn round the ring's centre (SVG angles turn clockwise, so they are negated)
        // (the SVG's parts are left alone while it is hidden)
        const spinCss = spin ? `rotate(${-spin}deg)` : '';
        if (!stand)
            spins.forEach((el) => {
                el.style.transform = spinCss;
            });
        const a = (spin * Math.PI) / 180,
            bx = 128,
            by = -16; // the ball's centre from the ring's
        const dx = bx * Math.cos(a) + by * Math.sin(a) - bx,
            dy = -bx * Math.sin(a) + by * Math.cos(a) - by;
        const shift = spin
            ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`
            : '';
        // past the video's end the ball (with its glow) grows from its own centre until it covers the
        // farthest corner of the screen; it keeps its look, just larger (geometric, so it feels even)
        const g = clamp((f - VIDEO_END) / (BALL_END - VIDEO_END)); // (grows by the same ratio per notch)
        let grow = '';
        if (g > 0) {
            const k = r / 679; // screen pixels per drawing unit
            const cxs = x + (128 + dx) * k,
                cys = y + (-16 + dy) * k; // the ball's centre on screen
            const far = Math.max(
                Math.hypot(cxs, cys),
                Math.hypot(vw - cxs, cys),
                Math.hypot(cxs, vh - cys),
                Math.hypot(vw - cxs, vh - cys),
            );
            const scale = Math.pow((far * 1.03) / (146 * k), g); // 146: the ball's radius
            if (growBall && f >= 545 + EXTRA)
                growBall.hide(); // (the curve has swept it away)
            else if (growBall)
                growBall.show(
                    cxs - (box.left - pageBox.left),
                    cys - (box.top - pageBox.top),
                    146 * k * scale,
                );
            else
                grow = ` translate(128px, -16px) scale(${scale.toFixed(4)}) translate(-128px, 16px)`;
        } else growBall?.hide();
        if (!stand) {
            ball.style.transform =
                (shift || grow ? shift || 'translate(0px, 0px)' : '') + grow; // it moves, its light stays put
            follow.style.transform = ball.style.transform;
        }
        // during the zoom the cone turns into clear glass (drawn by initConeGlass): the coloured cone
        // fades out as the glass fades in; both fade away while the ball grows
        const z0 = icon.coneGlassReady ? clamp(f / 48) : 0,
            glassy = z0 * z0 * (3 - 2 * z0);
        const coneLeft = (1 - glassy) * (growBall ? 1 : 1 - g); // (there the circle covers it instead)
        if (!stand)
            cone.style.opacity = coneLeft < 0.999 ? coneLeft.toFixed(3) : '';
        icon.logoState = { f, x, y, r, spin }; // (read by the reels each frame)
        icon.coneGlass = {
            amount: glassy * (1 - g),
            k: r / 679,
            ring: [x, y, r],
            apex: [x + ((128 + dx) * r) / 679, y + ((-16 + dy) * r) / 679],
            angle: coneAt,
        };
        // the cone rides with the ball and turns round its centre
        const turn = coneAt - 180;
        if (stand)
            light.show(
                x - (box.left - pageBox.left),
                y - (box.top - pageBox.top),
                r,
                {
                    f,
                    spin,
                    turn,
                    dx,
                    dy,
                    // (it turns see-through over the zoom, standing in for the glass cone)
                    cone: coneLeft * (1 - 0.72 * clamp(f / 48)),
                },
            );
        else
            cone.style.transform =
                spin || turn ? `${shift} rotate(${-turn}deg)` : '';
        name.style.opacity = f > 0 ? clamp(1 - f / NAME_GONE).toFixed(3) : '';
        name.style.visibility = f >= NAME_GONE ? 'hidden' : '';
    }

    function wake() {
        if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(tick);
        }
    }
    function tick(now) {
        frame = 0;
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        // smooth scroll as on otisbay.studio (the user's example, Lenis with lerp 0.1): each frame it moves 10% of
        // the way to the target (per 60 fps frame, so the same at any frame rate), with no speed limit, so every
        // notch starts moving at once and glides to rest in about 0.3-0.4 s. (It used to glide in over about 1.5 s
        // with a cap on its speed, which users felt as a delay.) A finger moves it directly, then its throw.
        if (open()) fling = 0; // (the sheet opened: the throw stops)
        if (fling && !dragging) {
            const was = target;
            target = clamp(target + fling * dt);
            fling *= Math.exp(-dt / 0.325);
            if (Math.abs(fling) < 0.002 || target === was) fling = 0;
        }
        progress +=
            dragging || fling
                ? target - progress
                : (target - progress) * (1 - Math.pow(1 - LERP, dt * 60));
        if (Math.abs(target - progress) < 0.00005) progress = target;
        if (progress > 0) pauseIdle();
        draw();
        // the glass copies of the logo refresh (they take a still at most ~30 times a second, and an
        // exact one once it settles)
        document.dispatchEvent(
            new CustomEvent('opticore:logomove', {
                detail: { settled: progress === target },
            }),
        );
        if (progress === 0) resumeIdle();
        if (progress >= 1 || (progress === target && progress >= RESTART_AT)) {
            restart();
            return;
        }
        if (progress !== target || fling) frame = requestAnimationFrame(tick);
    }

    // ---- the end: once "Make your sales grow" has gone (only the waves are left), everything starts over,
    // exactly as when the page first loads: the scroll goes back to the top at once (the other parts snap to their
    // start on 'opticore:restart', with no leaving animations), and the opening plays again by itself (the logo
    // forming, settling and floating, the name appearing); Start Now is not touched. All the user's choices. ----
    const OPENING = [
        'oc-settle',
        'oc-float',
        'oc-aura',
        'oc-ring',
        'oc-breathe',
        'oc-rise',
        'oc-track',
    ];
    function restart() {
        ready = false;
        fling = 0;
        dragging = false;
        if (lenis) {
            lenis.stop();
            lenis.scrollTo(0, { immediate: true, force: true });
        }
        progress = target = 0;
        document.dispatchEvent(new CustomEvent('opticore:restart'));
        draw();
        resumeIdle();
        document.dispatchEvent(
            new CustomEvent('opticore:logomove', { detail: { settled: true } }),
        );
        // (each step on its own: a phone's browser that refuses one of them must not stop the opening from being
        // started, or the page is left half way, looking blank)
        try {
            hero.getAnimations({ subtree: true }).forEach((a) => {
                // (the CSS parts of the opening, from their start)
                if (OPENING.includes(a.animationName)) {
                    a.cancel();
                    a.play();
                }
            });
        } catch (error) {
            console.error('[new-home] the opening could not be rewound', error);
        }
        icon.classList.add('oc-forming');
        try {
            if (typeof window.initLogoIntro === 'function')
                introEnd = window.initLogoIntro(icon);
        } catch (error) {
            console.error('[new-home] the opening could not start', error);
            introEnd?.();
        }
        openedAt = performance.now();
        cancelAnimationFrame(gate);
        gate = requestAnimationFrame(check); // (scrolling waits for the opening to finish, as at first)
    }

    // ---- coming back: leaving the page by any link (a service icon, Grow with us...) remembers where the scroll was;
    // going Back (the browser's, or the bfcache one startLink turns into a reload) opens the page at that very spot,
    // with the opening skipped, instead of at the top. A fresh visit, a reload or a click on a link starts at the top. ----
    const SPOT = 'osl-home-spot',
        BACK = 'osl-home-back';
    let spot = null;
    try {
        const raw = sessionStorage.getItem(SPOT);
        const viaBack =
            performance.getEntriesByType('navigation')[0]?.type ===
                'back_forward' || sessionStorage.getItem(BACK) === '1';
        sessionStorage.removeItem(SPOT);
        sessionStorage.removeItem(BACK);
        const p = raw === null ? NaN : Number(JSON.parse(raw).p);
        if (viaBack && p > 0.0005 && p < RESTART_AT) spot = p;
    } catch (error) {
        spot = null;
    }
    const rememberSpot = () => {
        try {
            if (progress > 0.0005 && progress < RESTART_AT)
                sessionStorage.setItem(SPOT, JSON.stringify({ p: progress }));
            else sessionStorage.removeItem(SPOT);
        } catch (error) {
            // (private mode: the page then simply opens at the top)
        }
    };
    addEventListener('pagehide', rememberSpot);
    // puts the page at the remembered spot (once the opening is over and the scroll can be used)
    const goToSpot = () => {
        if (spot === null) return;
        const p = spot;
        spot = null;
        if (lenis)
            lenis.scrollTo(p * (lenis.limit || WHEEL_TOTAL), {
                immediate: true,
                force: true,
            });
        else {
            progress = target = p;
            draw();
            document.dispatchEvent(
                new CustomEvent('opticore:logomove', {
                    detail: { settled: true },
                }),
            );
        }
    };
    // scrolling becomes available once the logo intro (mark and name) has finished
    let gate = 0;
    // (to end an opening that has not finished: see check)
    let introEnd = null;
    // (coming back to a spot: the opening is ended at once, the way a stuck one is)
    let openedAt = spot === null ? performance.now() : -Infinity;
    let lastLook = 0;
    const check = () => {
        // The opening lasts about 3 s. If it is still not over after 8 s its animations are stuck (a phone saving
        // power can hold them back): it is ended at once, so the finished logo shows and the page can be scrolled,
        // instead of a blank screen that never moves.
        if (performance.now() - openedAt > 8000) {
            try {
                introEnd?.();
                hero.getAnimations({ subtree: true }).forEach((a) => {
                    if (a.effect?.getComputedTiming().iterations !== Infinity)
                        a.finish();
                });
            } catch (error) {
                console.error('[new-home] the opening was stuck', error);
            }
            icon.classList.remove('oc-forming');
            icon.querySelectorAll('.oc-stage').forEach((n) => n.remove());
            ready = true;
            if (lenis && !open()) lenis.start();
            goToSpot();

            return;
        }
        // Asking every animation of the page whether it is still running costs a lot on a weak phone, and doing it on
        // every frame of the opening took a seventh of all its time; a look every tenth of a second notices the end
        // just as well (the scroll is ready at most 0.1 s later).
        if (performance.now() - lastLook < 100) {
            gate = requestAnimationFrame(check);

            return;
        }
        lastLook = performance.now();
        const busy =
            icon.classList.contains('oc-forming') ||
            hero
                .getAnimations({ subtree: true })
                .some(
                    (a) =>
                        a.playState === 'running' &&
                        a.effect &&
                        a.effect.getComputedTiming().iterations !== Infinity,
                );
        if (busy) gate = requestAnimationFrame(check);
        else {
            ready = true;
            if (lenis && !open()) lenis.start();
            goToSpot();
        }
    };
    gate = requestAnimationFrame(check);

    return function destroy() {
        cancelAnimationFrame(frame);
        cancelAnimationFrame(gate);
        cancelAnimationFrame(settleIdle);
        removeEventListener('wheel', onWheel);
        removeEventListener('touchstart', onTouchStart);
        removeEventListener('touchmove', onTouchMove);
        removeEventListener('touchend', onTouchEnd);
        removeEventListener('touchcancel', onTouchEnd);
        removeEventListener('touchstart', onSwipeStart);
        removeEventListener('touchmove', onSwipeMove);
        removeEventListener('touchend', onSwipeEnd);
        removeEventListener('keydown', onKey);
        removeEventListener('resize', onResize);
        removeEventListener('pagehide', rememberSpot);
        removeEventListener('touchstart', shield, { capture: true });
        if (modalWatch) modalWatch.disconnect();
        if (lenis) lenis.destroy();
        growBall?.remove();
        light?.remove();
        icon.style.visibility = '';
        if (scroller) scroller.remove();
        progress = target = 0;
        draw();
        resumeIdle();
    };
}
