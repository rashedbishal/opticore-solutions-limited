/* eslint-disable */
// @ts-nocheck
/*
 * The OSL demo page's behaviour, carried over from /home/rashed/Desktop/OSL_demo/index.html exactly as written:
 * the thirteen inline scripts, in their original order and sharing one scope (as classic scripts share the page).
 * Only these things differ from the demo:
 *   - the scripts run inside startNewHome() and hand back one cleanup function (the demo's init*() functions
 *     already return destroy(), React-useEffect style);
 *   - Lenis comes from the npm package (same version, 1.0.32) instead of the unpkg <script>;
 *   - the sprout clip is the file /new-home/sprout.mp4 instead of an embedded base64 string.
 */
import Lenis from 'lenis-osl-demo';

export function startNewHome(videos, services) {
    const cleanups = [];
    // The videos from the CMS (Website > Home videos): addresses of the reels' list and of the swarm's list. An empty
    // list makes that part play the built-in clips below, as the page did before the CMS.
    // (each video: its address, a title and a description; a plain address is accepted too)
    const normalize = list => (Array.isArray(list) ? list : [])
      .map(v => (typeof v === 'string' ? { url: v, title: '', description: '' } : { url: v && v.url, title: (v && v.title) || '', description: (v && v.description) || '' }))
      .filter(v => v.url);
    const VIDEOS = { reels: normalize(videos && videos.reels), swarm: normalize(videos && videos.swarm) };
    // Phones (a touch screen, small): the big full-screen layers are drawn at a lower resolution (pixel ratio 1.5
    // instead of up to 2), which cuts the graphics memory they need; desktops are not touched.
    const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) <= 820;

    // ---- how each part is started ----
    // In the demo every script is its own <script>: one that fails does not stop the others. Here they share one
    // function, so each part is started on its own, and an error in one is logged while the rest carry on.
    const run = (name, start) => {
        try {
            return start();
        } catch (error) {
            console.error('[new-home] ' + name + ' failed', error);
            return null;
        }
    };
    // ------------------------------------------------------------ script block 1

    /**
     * Plays the logo's forming sequence. Every moving part is its own layer and only its
     * position and opacity animate, so the graphics chip does the work and it stays smooth.
     * When it ends the layers are swapped for the finished drawing. Returns a cleanup function.
     */
    function initLogoIntro(icon) {
      const mark = icon.querySelector('.oc-mark');
      const done = () => { icon.classList.remove('oc-forming'); stage.remove(); };
      const stage = document.createElement('div');
      stage.className = 'oc-stage';
      if (!mark || !icon.animate) { done(); return () => {}; }

      const NS = 'http://www.w3.org/2000/svg';
      const el = (cls, parent = stage) => {
        const node = document.createElement('div');
        node.className = cls;
        parent.appendChild(node);
        return node;
      };
      // a layer holding copies of parts of the mark (they share its gradients and masks)
      const layer = (parent, ...parts) => {
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', mark.getAttribute('viewBox'));
        svg.setAttribute('class', 'oc-layer');
        svg.setAttribute('aria-hidden', 'true');
        parts.forEach(part => {
          const copy = part.cloneNode(true);
          [copy, ...copy.querySelectorAll('[class]')].forEach(n => n.removeAttribute('class'));
          svg.appendChild(copy);
        });
        parent.appendChild(svg);
        return svg;
      };
      const running = [];
      const play = (node, frames, seconds, delay, easing = 'ease', fill = 'both') => {
        const a = node.animate(frames, { duration: seconds * 1000, delay: delay * 1000, easing, fill });
        running.push(a);
        return a;
      };
      const settle = 'cubic-bezier(.16, 1, .3, 1)';
      // percentages of the mark's box for a point given in its own drawing units
      const px = x => (x - 23) / 13.58, py = y => (y - 24) / 13.58;

      const cone = mark.querySelector('.oc-cone');
      const [fill, rayTop, rayBottom] = cone.children;          // fill group, upper edge, lower edge
      const [coneShape, coneDim] = fill.children;
      const ball = mark.querySelector('.oc-ball');
      const [sphere, sphereDim] = ball.children;

      // ring and crescent turn into place
      play(layer(stage, mark.querySelector('.oc-ring')),
        [{ opacity: 0, transform: 'rotate(-150deg)' }, { opacity: 1, transform: 'none' }], 1.26, .15, settle);
      play(layer(stage, mark.querySelector('.oc-crescent')),
        [{ opacity: 0, transform: 'rotate(210deg)' }, { opacity: 1, transform: 'none' }], 1.33, .37, settle);

      // core sphere pops, still dim
      const core = layer(stage, sphere, sphereDim);
      core.style.transformOrigin = `${px(830)}% ${py(687)}%`;
      play(core, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'none' }], .65, .95,
        'cubic-bezier(.34, 1.56, .64, 1)');

      // a window slides across to uncover its content, which counter-slides so it stays put
      const reveal = (seconds, delay, ...parts) => {
        const frame = el('oc-layer oc-window');
        const inside = el('oc-layer', frame);
        layer(inside, ...parts);
        const ease = 'cubic-bezier(.4, 0, .3, 1)';
        play(frame, [{ transform: 'translateX(-95%)' }, { transform: 'translateX(-31%)' }], seconds, delay, ease);
        play(inside, [{ transform: 'translateX(95%)' }, { transform: 'translateX(31%)' }], seconds, delay, ease);
      };
      // the dim cone fills in just behind the two edges
      reveal(.62, .84, coneShape, coneDim);
      reveal(.55, .72, rayTop.firstElementChild, rayBottom.firstElementChild);

      // two streaks of light lead the edges
      [[106, 388, 830, 672], [105, 1018, 830, 697]].forEach(([x0, y0, x1, y1]) => {
        const carrier = el('oc-layer oc-carrier');
        const streak = el('oc-streak', carrier);
        streak.style.left = px(x0) + '%';
        streak.style.top = py(y0) + '%';
        streak.style.transform = `rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`;
        play(carrier, [
          { opacity: 1, transform: 'translate(0, 0)' },
          { opacity: 1, offset: .75 },
          { opacity: 0, transform: `translate(${(x1 - x0) / 13.58}%, ${(y1 - y0) / 13.58}%)` }
        ], .55, .72, 'cubic-bezier(.4, 0, .3, 1)', 'none');
      });

      // shimmer runs along the cone into the core
      const beam = el('oc-beam');
      play(el('oc-sweep', beam), [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 1, offset: .8 },
        { opacity: 0, transform: 'translateX(385%)' }
      ], .9, 1.05, 'cubic-bezier(.45, 0, .55, 1)', 'none');

      // the shimmer lights the centre: the bright version fades in over the dim one
      play(layer(stage, sphere, coneShape, rayTop.firstElementChild, rayBottom.firstElementChild),
        [{ opacity: 0 }, { opacity: 1 }], .5, 1.62, 'ease-in-out');
      const flash = layer(stage, mark.querySelector('.oc-glow'));
      flash.style.transformOrigin = `${px(830)}% ${py(686)}%`;
      const last = play(flash, [
        { opacity: 0, transform: 'scale(.2)' },
        { opacity: 1, transform: 'scale(1.7)', offset: .3 },
        { opacity: .2, transform: 'scale(.8)' }
      ], .95, 1.67, 'ease-out');

      icon.appendChild(stage);
      play(stage, [{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, offset: .6 }, { opacity: 1, transform: 'none' }],
        1.48, .15, settle);
      last.onfinish = done;

      return function destroy() {
        running.forEach(a => a.cancel());
        done();
      };
    }

    // (in the demo a classic script's function declarations are properties of window, and the restart in
    // initLogoScroll looks the opening up there; inside this module that has to be done by hand)
    window.initLogoIntro = initLogoIntro;
    cleanups.push(() => { delete window.initLogoIntro; });
    cleanups.push(run('intro', () => initLogoIntro(document.querySelector('.oc-icon'))));

    // ------------------------------------------------------------ script block 2

    /**
     * Scroll-driven logo animation, following the reference video frame by frame (measured from it).
     * There is no real scrolling and no scrollbar: the wheel, touchpad, touch swipes and the keyboard
     * move a progress value (0 to 1), which eases smoothly towards its target. It starts working
     * once the logo intro has finished, and is ignored while the modal is open.
     * Along the scroll: the name fades away, the mark zooms towards the lower right, the ball and the
     * purple crescent turn round the ring's centre, and the cone turns round the ball's centre.
     * Start Now and the background are untouched. Returns a cleanup function.
     */
    function initLogoScroll(hero, modal) {
      const icon = hero && hero.querySelector('.oc-icon');
      const mark = icon && icon.querySelector('.oc-mark');
      const name = hero && hero.querySelector('.oc-name');
      if (!icon || !mark || !name) return () => {};
      const page = hero.parentElement;
      const spins = [...mark.querySelectorAll('.oc-spin')];
      const ball = mark.querySelector('.oc-ball'), follow = mark.querySelector('.oc-follow');
      const cone = mark.querySelector('.oc-cone');

      // ---- the video's tracks, sampled every 5 frames (frame 0 to 205, 30 fps) ----
      // zoom: 0 = the logo where it rests, 1 = large at the lower right (frames 0-50)
      const ZOOM = [0, .008, .035, .077, .143, .239, .382, .575, .803, .981, 1];
      // final move: 0 = lower right, 1 = bottom centre (frames 145-205)
      const MOVE = [.039, .107, .202, .314, .437, .563, .681, .791, .885, .953, .995, 1];
      // ball and crescent: degrees turned round the ring's centre (anticlockwise +)
      const SPIN = [0, -1.2, -5.8, -11, -16.9, -24, -30.1, -35.6, -40.2, -42.1, -43.4];
      const SPIN_END = [-37.1, -29.8, -19.3, -5.4, 9.9, 26.7, 44.5, 61, 74.9, 86.4, 92.1, 93.7];
      // the cone's direction from the ball (degrees, anticlockwise from pointing right; 180 = as it rests)
      const CONE = [180, 178.7, 174.1, 168, 161.5, 153, 143.1, 133.3, 127.2, 122.5, 120.4,
                    121, 121.9, 123.2, 125.1, 127, 129.1, 131.1, 133.4, 136.3, 138.5, 140.8, 143, 144.9,
                    146.8, 148.1, 149.5, 150.5, 150.7, 151.5,
                    156.4, 163.4, 175.2, 187.8, 202.8, 214.3, 225.5, 236.7, 249.2, 259.9, 270, 270];
      const fill = (head, n, value, tail) => [...head, ...Array(n).fill(value), ...tail];
      const zoomT = fill(ZOOM, 31, 1, []);                       // 42 samples: frames 0..205
      const moveT = fill([], 30, 0, MOVE);
      const spinT = fill(SPIN, 19, -43.4, SPIN_END);
      const VIDEO_END = 205;                                     // the reference video ends here
      const BALL_END = 245;                                      // then the ball grows over the screen (frames 205-245)
      const FRAMES = 725;                                        // (then the sprout view grows from a dot in the centre, 545-605, the Clients Success section rises, 605-665, and leaves upwards, 665-725, after which everything restarts) then the brand story: the headline builds (245-265), shrinks into place (265-295), the curve (295-375), "friends" (375-425), the logos (425-525), the curve clears the screen (525-545)
      // where the ring's centre and radius go, as fractions of the screen (width for x and size, height for y)
      const HOLD = { x: .891, y: .830, r: .349 }, END = { x: .509, y: .960, r: .350 };
      const NAME_GONE = 45;                                      // frame by which the name has faded away
      // how the scroll is shared out: the zoom (frames 0-48) and the final move (145-205) keep the video's
      // pace, while the hold between them, where only the cone creeps round, is shortened, so the motion
      // feels equally quick all the way through. Seconds each part takes at full speed:
      // after the video's end, scrolling on makes the ball grow until it covers the screen (about 4 more
      // notches, at the same speed per notch as the rest)
      // ([205, 0.69]: a rest of about 3 notches at the video's end, where nothing changes, before the ball grows)
      // (ball: about 10 notches; then the curve rises over about 8 and "friends" leaves over about 5)
      // ([245, 0.69]: a rest of about 3 notches with only the headline showing, before the curve rises)
      const PARTS = [[48, 2.74], [145, 1.0], [205, 2.0], [205, 0.69], [245, 2.3], [265, 1.38], [295, 1.15], [375, 1.84], [425, 1.15], [525, 2.3], [545, 0.69], [605, 2.76], [665, 1.38], [665, 0.69], [725, 1.38]];   // ([665, 0.69]: a rest of about 3 notches with the Clients Success section in place, the user's choice)   // (last: the sprout view, about 12 notches)
      const PLAY_TIME = PARTS.reduce((t, p) => t + p[1], 0);     // (the parts' total, used to share the scroll out)
      const upTo = n => PARTS.slice(0, n).reduce((t, p) => t + p[1], 0) / PLAY_TIME;
      const BALL_FROM = upTo(4), BALL_TO = upTo(5);              // where the ball grows (progress)
      const frameAt = p => {                                     // scroll progress (0-1) to a video frame
        let t = p * PLAY_TIME, from = 0;
        for (const [to, secs] of PARTS) {
          if (t <= secs) return from + (to - from) * t / secs;
          t -= secs; from = to;
        }
        return FRAMES;
      };

      const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
      // smooth curve through the samples (Catmull-Rom), so the motion has no corners
      const track = (table, f) => {
        const x = clamp(f / 5, 0, table.length - 1), i = Math.min(Math.floor(x), table.length - 2), t = x - i;
        const p0 = table[Math.max(i - 1, 0)], p1 = table[i], p2 = table[i + 1], p3 = table[Math.min(i + 2, table.length - 1)];
        return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
      };

      // ---- input: progress moves towards a target, and eases there ----
      const TOUCH_SCREENS = 7.24;        // a finger travels this many screen heights for the whole way
      const LERP = 0.1;                  // share of the remaining way covered each 60 fps frame (as Lenis on otisbay.studio)
      const WHEEL_TOTAL = 10200;         // about 102 mouse-wheel notches: 25 for the video (12 of them the zoom), 3 at rest, 10 for the ball, 37 for the story, 12 for the sprout view, 6 + 3 at rest + 6 for the Clients Success section
      let target = 0, progress = 0, ready = false, frame = 0, last = performance.now();
      const open = () => modal && !modal.hidden;
      let lenis = null;                  // (set below when the Lenis library has loaded)
      const nudge = d => {
        if (!ready || open()) return;
        if (lenis) { lenis.scrollTo(clamp(lenis.targetScroll / (lenis.limit || WHEEL_TOTAL) + d) * (lenis.limit || WHEEL_TOTAL)); return; }
        target = clamp(target + d); wake();
      };
      const onWheel = e => {
        if (open()) return;
        e.preventDefault();
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
        nudge(e.deltaY * unit / WHEEL_TOTAL);
      };
      // touch follows the finger directly while it is down (as on otisbay.studio, the user's example), and after
      // it lifts keeps the swipe's speed, slowing down naturally (like a phone's own scrolling)
      let touchY = null, touchAt = 0, dragging = false, fling = 0;
      const onTouchStart = e => {
        // a press on Start Now (or anything you can use) keeps its own drag
        touchY = e.touches.length === 1 && !e.target.closest('button, a, input, select, textarea, [role="dialog"]')
          ? e.touches[0].clientY : null;
        touchAt = performance.now(); fling = 0;
        dragging = touchY !== null;
        if (dragging) target = progress;                   // (a touch catches it where it is, as a phone's scrolling does)
      };
      const onTouchMove = e => {
        if (touchY === null) return;
        const y = e.touches[0].clientY, now = performance.now();
        const d = (touchY - y) / (TOUCH_SCREENS * innerHeight);  // about fifteen swipes for the whole way
        const dt = Math.max((now - touchAt) / 1000, 0.008);     // (screens report moves every 8-16 ms)
        fling = clamp(fling * 0.6 + (d / dt) * 0.4, -1.5, 1.5);  // (the swipe's speed, smoothed and capped)
        nudge(d);
        touchY = y; touchAt = now;
      };
      const onTouchEnd = () => {
        if (touchY !== null && performance.now() - touchAt > 120) fling = 0;  // (held still before lifting: no throw)
        touchY = null; dragging = false;
        if (fling) wake();
      };
      const onKey = e => {
        if (!ready || open() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.target.closest && e.target.closest('button, a, input, select, textarea, [role="dialog"]')) return;
        const step = { ArrowDown: .05, ArrowUp: -.05, PageDown: .125, PageUp: -.125, ' ': e.shiftKey ? -.125 : .125 }[e.key];
        if (step !== undefined) { e.preventDefault(); nudge(step); }
        else if (e.key === 'Home') { e.preventDefault(); nudge(-1); }
        else if (e.key === 'End') { e.preventDefault(); nudge(1); }
      };
      // ---- Lenis (the user's choice, as on otisbay.studio): it smooths an invisible scroller exactly WHEEL_TOTAL px
      // long and listens to the whole window; its position is the animation's progress. lerp 0.1 for the wheel; a
      // finger moves it directly and throws it on when lifted (syncTouch). Without it, our own easing below ----
      let scroller = null, modalWatch = null;
      const shield = e => {             // (a touch on Start Now, a service button, a link or the sheet keeps its own drag)
        const el = e.target.closest && e.target.closest('button, a, input, select, textarea, [role="dialog"]');
        if (el && !el.hasAttribute('data-lenis-prevent-touch')) el.setAttribute('data-lenis-prevent-touch', '');
      };
      const touchMul = () => WHEEL_TOTAL / (TOUCH_SCREENS * innerHeight);
      if (typeof Lenis === 'function') {
        scroller = document.createElement('div');
        scroller.className = 'oc-scroller';
        scroller.setAttribute('aria-hidden', 'true');
        scroller.style.cssText = 'position:fixed;inset:0;overflow-x:hidden;overflow-y:scroll;opacity:0;pointer-events:none;z-index:-1;scrollbar-width:none;';
        const track = document.createElement('div');
        track.style.cssText = `width:1px;height:calc(100% + ${WHEEL_TOTAL}px);`;
        scroller.appendChild(track);
        document.body.appendChild(scroller);
        try {
          lenis = new Lenis({ wrapper: scroller, content: track, eventsTarget: window, lerp: LERP, smoothWheel: true,
                                     syncTouch: true, touchMultiplier: touchMul(), wheelMultiplier: 1, gestureOrientation: 'vertical' });
        } catch (err) { lenis = null; scroller.remove(); scroller = null; }
      }
      if (lenis) {
        lenis.stop();                    // (until the intro has finished)
        addEventListener('touchstart', shield, { capture: true, passive: true });
        modalWatch = modal && new MutationObserver(() => { if (open()) lenis.stop(); else if (ready) lenis.start(); });
        if (modalWatch) modalWatch.observe(modal, { attributes: true, attributeFilter: ['hidden'] });
        let moving = false;
        const loop = time => {
          frame = requestAnimationFrame(loop);
          lenis.raf(time);
          const p = clamp(lenis.scroll / (lenis.limit || WHEEL_TOTAL));
          if (p !== progress) {
            progress = target = p; moving = true;
            if (progress > 0) pauseIdle();
            draw();
            document.dispatchEvent(new CustomEvent('opticore:logomove', { detail: { settled: false } }));
            if (progress === 0) resumeIdle();
            if (progress >= 1) { moving = false; restart(); }
          } else if (moving && !lenis.isScrolling) {
            moving = false;
            document.dispatchEvent(new CustomEvent('opticore:logomove', { detail: { settled: true } }));
          }
        };
        // (started only once every part of the page has started, so that each frame the wave background draws
        // before this loop runs: the glass copies it sets going copy the waves, whose canvas is cleared after each
        // frame, and copying them first gave a black glass cone)
        const begin = () => setTimeout(() => { frame = requestAnimationFrame(loop); }, 0);
        if (document.readyState === 'loading') addEventListener('DOMContentLoaded', begin, { once: true }); else begin();
      } else {
        addEventListener('wheel', onWheel, { passive: false });
        addEventListener('touchstart', onTouchStart, { passive: true });
        addEventListener('touchmove', onTouchMove, { passive: true });
        addEventListener('touchend', onTouchEnd, { passive: true });
        addEventListener('touchcancel', onTouchEnd, { passive: true });
      }
      addEventListener('keydown', onKey);
      const onResize = () => {
        if (lenis) lenis.options.touchMultiplier = lenis.virtualScroll.touchMultiplier = touchMul();
        if (progress > 0) draw();
      };
      addEventListener('resize', onResize);

      // ---- the idle float and aura pause while scrolled, and carry on again back at the top ----
      const idle = () => [...icon.getAnimations(), ...mark.getAnimations()]
        .filter(a => a.animationName === 'oc-float' || a.animationName === 'oc-aura');
      let idling = true, settleIdle = 0;
      function pauseIdle() {
        if (!idling) return;
        idling = false;
        cancelAnimationFrame(settleIdle);
        // glide each one back to its resting point (the start of a cycle), then hold it there
        idle().forEach(a => {
          const { delay, duration } = a.effect.getTiming();
          const from = a.currentTime, into = (from - delay) % duration;
          if (from < delay) { a.pause(); return; }
          const to = from - into + (into > duration / 2 ? duration : 0);
          a.pause();
          const t0 = performance.now();
          const glide = now => {
            const k = clamp((now - t0) / 450), e = k * k * (3 - 2 * k);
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
        idle().forEach(a => a.play());
      }

      // ---- drawing one moment of the animation ----
      function draw() {
        const f = frameAt(progress);
        const move = track(moveT, f);
        const spin = track(spinT, f), coneAt = track(CONE, f);
        const vw = page.clientWidth, vh = page.clientHeight;
        const box = hero.getBoundingClientRect(), pageBox = page.getBoundingClientRect();
        // the logo as it rests (from its CSS: left 45.38%, top 0, width 44.23% of the hero)
        const w0 = box.width * 0.4423;
        const rest = { x: box.left - pageBox.left + box.width * 0.4538 + w0 / 2, y: box.top - pageBox.top + w0 / 2, r: w0 / 2 };
        const hold = { x: HOLD.x * vw, y: HOLD.y * vh, r: HOLD.r * vw };
        // on portrait screens (phones) the end is sized by height instead, so the service buttons fit on
        // the purple ring; capped where all six still fit across the screen (landscape is unchanged)
        const endR = vw < vh ? Math.min(END.r * 16 / 9 * vh, 0.7 * vw) : END.r * vw;
        const end = { x: END.x * vw, y: END.y * vh, r: endR };
        // the zoom grows the logo by the same ratio for every bit of scroll (like a camera zooming in at a
        // steady rate), so each notch feels alike; its place follows its size, as in the video
        const u = clamp(f / 48);
        const zoom = hold.r > rest.r
          ? (rest.r * Math.pow(hold.r / rest.r, u) - rest.r) / (hold.r - rest.r)
          : track(zoomT, f);
        const at = k => rest[k] + (hold[k] - rest[k]) * zoom + (end[k] - hold[k]) * move;
        const x = at('x'), y = at('y'), r = at('r');
        if (progress > 0.0005) {
          icon.style.left = (x - r - (box.left - pageBox.left)) + 'px';
          icon.style.top = (y - r - (box.top - pageBox.top)) + 'px';
          icon.style.width = 2 * r + 'px';
          icon.style.zIndex = '1';                                          // in front of the name as it grows over it
        } else {
          icon.style.left = icon.style.top = icon.style.width = icon.style.zIndex = '';   // back to its own CSS
        }
        // the inner parts turn round the ring's centre (SVG angles turn clockwise, so they are negated)
        const spinCss = spin ? `rotate(${-spin}deg)` : '';
        spins.forEach(el => { el.style.transform = spinCss; });
        const a = spin * Math.PI / 180, bx = 128, by = -16;             // the ball's centre from the ring's
        const dx = bx * Math.cos(a) + by * Math.sin(a) - bx, dy = -bx * Math.sin(a) + by * Math.cos(a) - by;
        const shift = spin ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)` : '';
        // past the video's end the ball (with its glow) grows from its own centre until it covers the
        // farthest corner of the screen; it keeps its look, just larger (geometric, so it feels even)
        const g = clamp((f - VIDEO_END) / (BALL_END - VIDEO_END));      // (grows by the same ratio per notch)
        let grow = '';
        if (g > 0) {
          const k = r / 679;                                              // screen pixels per drawing unit
          const cxs = x + (128 + dx) * k, cys = y + (-16 + dy) * k;       // the ball's centre on screen
          const far = Math.max(Math.hypot(cxs, cys), Math.hypot(vw - cxs, cys), Math.hypot(cxs, vh - cys), Math.hypot(vw - cxs, vh - cys));
          const scale = Math.pow(far * 1.03 / (146 * k), g);              // 146: the ball's radius
          grow = ` translate(128px, -16px) scale(${scale.toFixed(4)}) translate(-128px, 16px)`;
        }
        ball.style.transform = (shift || g > 0 ? shift || 'translate(0px, 0px)' : '') + grow;   // it moves, its light stays put
        follow.style.transform = ball.style.transform;
        // during the zoom the cone turns into clear glass (drawn by initConeGlass): the coloured cone
        // fades out as the glass fades in; both fade away while the ball grows
        const z0 = icon.coneGlassReady ? clamp(f / 48) : 0, glassy = z0 * z0 * (3 - 2 * z0);
        const coneLeft = (1 - glassy) * (1 - g);
        cone.style.opacity = coneLeft < 0.999 ? coneLeft.toFixed(3) : '';
        icon.logoState = { f, x, y, r, spin };                          // (read by the reels each frame)
        icon.coneGlass = { amount: glassy * (1 - g), k: r / 679, ring: [x, y, r],
                           apex: [x + (128 + dx) * r / 679, y + (-16 + dy) * r / 679], angle: coneAt };
        // the cone rides with the ball and turns round its centre
        const turn = coneAt - 180;
        cone.style.transform = spin || turn ? `${shift} rotate(${-turn}deg)` : '';
        name.style.opacity = f > 0 ? clamp(1 - f / NAME_GONE).toFixed(3) : '';
        name.style.visibility = f >= NAME_GONE ? 'hidden' : '';
      }

      function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
      function tick(now) {
        frame = 0;
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        // smooth scroll as on otisbay.studio (the user's example, Lenis with lerp 0.1): each frame it moves 10% of
        // the way to the target (per 60 fps frame, so the same at any frame rate), with no speed limit, so every
        // notch starts moving at once and glides to rest in about 0.3-0.4 s. (It used to glide in over about 1.5 s
        // with a cap on its speed, which users felt as a delay.) A finger moves it directly, then its throw.
        if (open()) fling = 0;                             // (the sheet opened: the throw stops)
        if (fling && !dragging) {
          const was = target;
          target = clamp(target + fling * dt);
          fling *= Math.exp(-dt / 0.325);
          if (Math.abs(fling) < 0.002 || target === was) fling = 0;
        }
        progress += dragging || fling ? target - progress : (target - progress) * (1 - Math.pow(1 - LERP, dt * 60));
        if (Math.abs(target - progress) < 0.00005) progress = target;
        if (progress > 0) pauseIdle();
        draw();
        // the glass copies of the logo refresh (they take a still at most ~30 times a second, and an
        // exact one once it settles)
        document.dispatchEvent(new CustomEvent('opticore:logomove', { detail: { settled: progress === target } }));
        if (progress === 0) resumeIdle();
        if (progress >= 1) { restart(); return; }
        if (progress !== target || fling) frame = requestAnimationFrame(tick);
      }

      // ---- the end: once the Clients Success section has gone (only the waves are left), everything starts over,
      // exactly as when the page first loads: the scroll goes back to the top at once (the other parts snap to their
      // start on 'opticore:restart', with no leaving animations), and the opening plays again by itself (the logo
      // forming, settling and floating, the name appearing); Start Now is not touched. All the user's choices. ----
      const OPENING = ['oc-settle', 'oc-float', 'oc-aura', 'oc-ring', 'oc-breathe', 'oc-rise', 'oc-track'];
      function restart() {
        ready = false; fling = 0; dragging = false;
        if (lenis) { lenis.stop(); lenis.scrollTo(0, { immediate: true, force: true }); }
        progress = target = 0;
        document.dispatchEvent(new CustomEvent('opticore:restart'));
        draw();
        resumeIdle();
        document.dispatchEvent(new CustomEvent('opticore:logomove', { detail: { settled: true } }));
        hero.getAnimations({ subtree: true }).forEach(a => {   // (the CSS parts of the opening, from their start)
          if (OPENING.includes(a.animationName)) { a.cancel(); a.play(); }
        });
        icon.classList.add('oc-forming');
        if (typeof window.initLogoIntro === 'function') window.initLogoIntro(icon);
        cancelAnimationFrame(gate);
        gate = requestAnimationFrame(check);               // (scrolling waits for the opening to finish, as at first)
      }

      // scrolling becomes available once the logo intro (mark and name) has finished
      let gate = 0;
      const check = () => {
        const busy = icon.classList.contains('oc-forming') || hero.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity);
        if (busy) gate = requestAnimationFrame(check);
        else { ready = true; if (lenis && !open()) lenis.start(); }
      };
      gate = requestAnimationFrame(check);

      return function destroy() {
        cancelAnimationFrame(frame); cancelAnimationFrame(gate); cancelAnimationFrame(settleIdle);
        removeEventListener('wheel', onWheel);
        removeEventListener('touchstart', onTouchStart);
        removeEventListener('touchmove', onTouchMove);
        removeEventListener('touchend', onTouchEnd);
        removeEventListener('touchcancel', onTouchEnd);
        removeEventListener('keydown', onKey);
        removeEventListener('resize', onResize);
        removeEventListener('touchstart', shield, { capture: true });
        if (modalWatch) modalWatch.disconnect();
        if (lenis) lenis.destroy();
        if (scroller) scroller.remove();
        progress = target = 0; draw(); resumeIdle();
      };
    }
    cleanups.push(run('scroll', () => initLogoScroll(document.querySelector('.oc-hero'), document.getElementById('serviceModal'))));

    // ------------------------------------------------------------ script block 3

    /**
     * Animated silk-wave background.
     * Returns a cleanup function (ready for a React useEffect).
     */
    function initWaveBackground(canvas) {
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
      if (!gl) { canvas.style.display = 'none'; return () => {}; }

      // All design coordinates use a 1600 x 900 artboard.

      // Soft colour field, 11 columns x 7 rows
      const COLORS = `
        eeecf0 eaebef e9eaee e9e9ee ececf1 ebecf0 ebecf0 ebecf0 e9eaef e1e3ed d8dae7
        efeff3 ecebf0 e7e8ed e5e5ef e7e7ee e8e8ee e7e8ee e5e7ee e6e7ed d7d9e6 d4d6e3
        ecebed eae9ee e8e9ee e3e4ee e2e3ed e1e4ee dfe1ec e2e5ef d9dbe7 d5d7e3 dfe1ec
        e6e4ea dfe0e7 dddfe8 dfe3ec e0e2eb e0e1eb dadde9 d5d9e5 d5d9e5 d7dbe7 d4d8e4
        e3e2e7 dfe0e6 dedfe8 dfe1e9 dfe1ea d7dae6 d4d8e4 d6d9e4 d0d4e1 cdd2e0 d2d6e2
        e7e5ea e4e4e9 e3e1e7 dddce3 d4d6e2 d5d9e4 d4d6e2 d3d3df d1d4e0 d2d6e2 d3d7e3
        ebe9ef e5e5e9 dfdde3 d6d5de d5d7e4 d5d8e4 d0d1de d0cfdc d0d2df d1d4e0 d0d4e0
      `.trim().split(/\s+/);

      // Wave heights (y) sampled every 100 units from x = -100 to x = 1700
      const WAVE_A = [205, 237, 275, 329, 397, 469, 527, 553, 552, 534, 499, 449, 386, 302, 192, 52, -115, -300, -490];
      const WAVE_B = [1150, 1125, 1100, 1065, 1030, 990, 940, 880, 812, 752, 690, 632, 591, 551, 507, 456, 399, 339, 280];
      const N = WAVE_A.length;

      // The curves and the colour field never change, so they are worked out once here instead
      // of again for every pixel of every frame. That frees the graphics chip for the rest.
      const COLUMNS = 400;                      // curve samples across the width (every 4 units)
      const MAP_W = 256, MAP_H = 160;           // size of the pre-blended colour field

      // Smooth Catmull-Rom spline: returns [height, slope]
      function spline(points, x) {
        const s = Math.min(Math.max((x + 100) / 100, 1), N - 2 - 0.001);
        const k = Math.floor(s), t = s - k;
        const [p0, p1, p2, p3] = [points[k - 1], points[k], points[k + 1], points[k + 2]];
        const a = -p0 + 3 * p1 - 3 * p2 + p3, b = 2 * p0 - 5 * p1 + 4 * p2 - p3, c = p2 - p0;
        return [p1 + 0.5 * t * (c + t * (b + t * a)), 0.5 * (c + t * (2 * b + t * 3 * a)) / 100];
      }

      // Cubic B-spline blend of the colour grid (no visible cells or banding)
      function colorMap() {
        const grid = COLORS.map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)));
        const out = new Uint8Array(MAP_W * MAP_H * 3);
        const weight = d => d <= 1 ? (4 - 6 * d * d + 3 * d * d * d) / 6 : Math.pow(2 - d, 3) / 6;
        const at = (v, max) => Math.min(Math.max(v, 0), max);
        for (let row = 0; row < MAP_H; row++) for (let col = 0; col < MAP_W; col++) {
          const x = col / (MAP_W - 1) * 10, y = row / (MAP_H - 1) * 6;
          const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
          const sum = [0, 0, 0];
          let total = 0;
          for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) {
            const w = weight(Math.abs(i - fx)) * weight(Math.abs(j - fy));
            const c = grid[at(iy + j, 6) * 11 + at(ix + i, 10)];
            for (let n = 0; n < 3; n++) sum[n] += c[n] * w;
            total += w;
          }
          for (let n = 0; n < 3; n++) out[(row * MAP_W + col) * 3 + n] = Math.round(sum[n] / total);
        }
        return out;
      }

      // a strip of narrow columns; each carries the two curves' height and slope
      // The 1600 x 900 artwork is scaled evenly to cover the screen and centred, so on a phone it keeps
      // its true shape (the sides are cropped) instead of being squeezed into the narrow width
      const vertexSrc = `
        attribute vec2 p;
        attribute vec4 curve;
        uniform vec2 uRes;
        varying vec4 vCurve;
        void main() {
          vCurve = curve;
          float s = max(uRes.x / 1600.0, uRes.y / 900.0);
          float off = (uRes.x - 1600.0 * s) * 0.5;
          gl_Position = vec4(((p.x * 0.5 + 0.5) * 1600.0 * s + off) / uRes.x * 2.0 - 1.0, p.y, 0.0, 1.0);
        }
      `;

      const fragmentSrc = `
        precision highp float;

        uniform vec2  uRes;
        uniform float uTime;
        uniform vec3  uPointer;   // x, y (artboard units), strength
        uniform sampler2D uColors;
        varying vec4 vCurve;      // height and slope of wave A, then of wave B

        // Travelling swell. Equals zero at t = 0, so the first frame matches the design.
        float swell(float x, float t, float freq, float speed, float phase) {
          return sin(x * freq - t * speed + phase) - sin(x * freq + phase);
        }

        // The cursor gently lifts or presses the silk around it
        float touch(float x, float lineY, float pointerY) {
          float dx = (x - uPointer.x) / 230.0;
          float dy = (pointerY - lineY) / 260.0;
          return uPointer.z * 46.0 * dy * exp(-dx * dx - dy * dy);
        }

        // Layered waves of different size and speed, so the motion never visibly repeats
        float moveA(float x, float t) {
          float breath = 1.0 + 0.3 * sin(t * 0.23);
          return breath * (24.0 * swell(x, t, 0.0042, 0.46, 0.0)
                         + 7.0 * swell(x, t, 0.0091, 0.71, 2.1))
               +  1.0 * swell(x, t, 0.0135, 1.15, 4.0);
        }
        float moveB(float x, float t) {
          float breath = 1.0 + 0.3 * sin(t * 0.19 + 2.0) - 0.3 * sin(2.0);
          return breath * (27.0 * swell(x, t, 0.0038, 0.39, 2.4)
                         + 6.5 * swell(x, t, 0.0083, 0.77, 0.7))
               +  1.0 * swell(x, t, 0.0125, 1.05, 1.3);
        }

        vec3 colorField(vec2 uv) {
          vec2 size = vec2(${MAP_W}.0, ${MAP_H}.0);
          return texture2D(uColors, (clamp(uv, 0.0, 1.0) * (size - 1.0) + 0.5) / size).rgb;
        }

        float gauss(float d, float w) { return exp(-(d * d) / (w * w)); }

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          // The artwork covers the screen at one even scale, centred (cropped at the sides on a
          // phone), so the waves keep their natural shape on every screen
          vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
          float sc = max(uRes.x / 1600.0, uRes.y / 900.0);
          vec2 p = (frag - (uRes - vec2(1600.0, 900.0) * sc) * 0.5) / sc;
          vec2 fit = vec2(sc);
          float sy = sc;
          float offA = 0.0, offB = 0.0;
          float yA = p.y;
          float yB = p.y;
          // Line and glow thickness stay even
          float unit = sc;
          vec2 k = vec2(1.0);
          float px = 1.0 / unit;
          float t = uTime;

          vec2 sa = vCurve.xy;
          vec2 sb = vCurve.zw;
          float mA = moveA(p.x, t) + touch(p.x, sa.x, uPointer.y);
          float mB = moveB(p.x, t) + touch(p.x, sb.x, uPointer.y);

          // Signed distance to each wave (positive = below the line)
          float slopeA = sa.y * k.y / k.x;
          float slopeB = sb.y * k.y / k.x;
          float dA = (yA - sa.x - mA) * k.y / sqrt(1.0 + slopeA * slopeA);
          float dB = (yB - sb.x - mB) * k.y / sqrt(1.0 + slopeB * slopeB);

          // The shading drifts together with the waves, like folds of silk
          float wA = gauss(yA - sa.x, 260.0);
          float wB = gauss(yB - sb.x, 220.0);
          vec2 warp = vec2(
            14.0 * sin(t * 0.11 + p.y * 0.004) - 14.0 * sin(p.y * 0.004),
            -(mA * wA + mB * wB) / (1.0 + wA * wB));
          vec3 col = colorField((p + warp) / vec2(1600.0, 900.0));

          vec3 white  = vec3(0.992, 0.990, 0.998);
          vec3 shadow = vec3(0.745, 0.765, 0.845);

          // ---------- Wave A : main sweeping curve ----------
          float breatheA = 0.9 + 0.1 * sin(p.x * 0.005 - t * 0.6);
          float strongA = mix(0.75, 1.0, smoothstep(0.0, 120.0, p.x));

          // soft fold: light rim on the line, gentle shade on either side
          col = mix(col, shadow, 0.10 * gauss(dA - 85.0, 75.0) * step(0.0, dA) * smoothstep(0.0, 45.0, dA));
          col = mix(col, white, 0.30 * (dA > 0.0 ? gauss(dA, 24.0) : gauss(dA, 9.0)));
          col = mix(col, white, 0.16 * (dA < 0.0 ? gauss(dA, 55.0) : 0.0));

          // crisp hairline highlight
          float coreA = gauss(dA, max(1.25, px * 0.9));
          col = mix(col, white, clamp(coreA * 0.80 * breatheA * strongA, 0.0, 1.0));

          // ---------- Wave B : lower curve, fades in from the centre ----------
          float inB   = smoothstep(880.0, 1130.0, p.x);
          float softB = smoothstep(720.0, 1150.0, p.x);
          float breatheB = 0.9 + 0.1 * sin(p.x * 0.006 - t * 0.5 + 1.7);

          col = mix(col, shadow, 0.13 * softB * (dB > 0.0 ? smoothstep(2.0, 40.0, dB) * gauss(dB - 40.0, 80.0) : 0.0));
          col = mix(col, white, 0.42 * softB * (dB < 0.0 ? gauss(dB, 26.0) : gauss(dB, 8.0)));
          col = mix(col, white, 0.14 * softB * gauss(dB + 30.0, 60.0));

          float coreB = gauss(dB, max(1.2, px * 0.9));
          col = mix(col, white, coreB * 0.74 * inB * breatheB);

          // ---------- Faint fold near the right edge ----------
          float xr = max(p.x - 1380.0, 0.0);
          float yC = sb.x + mB - xr * xr * 0.0011;
          float dC = (yB - yC) * k.y / 1.3;
          float inC = smoothstep(1390.0, 1590.0, p.x);
          col = mix(col, white, inC * (0.45 * gauss(dC, 14.0) + 0.35 * gauss(dC, 2.0)));

          // ---------- Slow glints gliding along the lines ----------
          float gA = gauss(p.x - (mod(t * 95.0, 2600.0) - 400.0), 170.0);
          float gB = gauss(p.x - (mod(t * 80.0 + 1500.0, 2600.0) - 400.0), 150.0);
          col += gA * (0.09 * gauss(dA, 7.0) + 0.025 * gauss(dA, 40.0));
          col += gB * inB * (0.09 * gauss(dB, 7.0) + 0.025 * gauss(dB, 40.0));

          // warm pearl glow in the bottom of the bowl
          vec2 g = (vec2(p.x, yA) - vec2(690.0 + 40.0 * sin(t * 0.17), 528.0 + moveA(690.0, t))) / vec2(150.0, 32.0);
          col = mix(col, vec3(0.945, 0.935, 0.930), 0.45 * exp(-dot(g, g)));

          // soft light drifting across the folds
          float sheen = sin(p.x * 0.0035 + p.y * 0.0025 - t * 0.33)
                      * sin(p.x * 0.0017 - p.y * 0.0041 + t * 0.21);
          col += vec3(0.016, 0.015, 0.018) * sheen;

          // faint halo of light that follows the cursor
          vec2 h = (p - uPointer.xy) * fit / unit / 220.0;
          col = mix(col, white, 0.16 * uPointer.z * exp(-dot(h, h)));

          // fine dithering prevents colour banding
          col += (hash(frag) - 0.5) / 255.0;

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      function compile(type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          console.error(gl.getShaderInfoLog(shader));
        }
        return shader;
      }

      let uRes, uTime, uPointer;

      function setup() {
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSrc));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSrc));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          console.error(gl.getProgramInfoLog(program));
          return false;
        }
        gl.useProgram(program);

        const strip = new Float32Array((COLUMNS + 1) * 2 * 6);
        for (let i = 0, n = 0; i <= COLUMNS; i++) {
          const x = i / COLUMNS, a = spline(WAVE_A, x * 1600), b = spline(WAVE_B, x * 1600);
          for (const y of [-1, 1]) { strip.set([x * 2 - 1, y, a[0], a[1], b[0], b[1]], n); n += 6; }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
        for (const [name, size, offset] of [['p', 2, 0], ['curve', 4, 8]]) {
          const loc = gl.getAttribLocation(program, name);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 24, offset);
        }

        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, MAP_W, MAP_H, 0, gl.RGB, gl.UNSIGNED_BYTE, colorMap());
        for (const [key, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
        ]) gl.texParameteri(gl.TEXTURE_2D, key, value);

        uRes = gl.getUniformLocation(program, 'uRes');
        uTime = gl.getUniformLocation(program, 'uTime');
        uPointer = gl.getUniformLocation(program, 'uPointer');
        return true;
      }

      if (!setup()) { canvas.style.display = 'none'; return () => {}; }

      // Animation speed: 1 = original, higher = faster
      const SPEED = 1.8;

      let frame = 0, last = null, elapsed = 0;

      // Pointer position is eased toward its target for a fluid, weighted feel
      const pointer = { x: 800, y: 450, s: 0 };
      const target  = { x: 800, y: 450, s: 0 };

      function onPointerMove(e) {
        const r = canvas.getBoundingClientRect();
        const sc = Math.max(r.width / 1600, r.height / 900);       // the same even, centred fit as the artwork
        target.x = (e.clientX - r.left - (r.width - 1600 * sc) / 2) / sc;
        target.y = (e.clientY - r.top - (r.height - 900 * sc) / 2) / sc;
        target.s = 1;
        if (pointer.s < 0.01) { pointer.x = target.x; pointer.y = target.y; }
      }
      const onPointerLeave = () => { target.s = 0; };
      const onPointerUp = e => { if (e.pointerType !== 'mouse') target.s = 0; };

      function draw() {
        // Cap resolution: the artwork is soft, so this stays sharp and saves GPU
        // and never more than ~700k pixels, so it leaves time for everything on top of it
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5,
                             Math.sqrt(700000 / (canvas.clientWidth * canvas.clientHeight || 1)));
        const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        gl.uniform2f(uRes, w, h);
        gl.uniform1f(uTime, elapsed);
        gl.uniform3f(uPointer, pointer.x, pointer.y, pointer.s);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
      }

      function loop(now) {
        // Clamped delta: no jump after the tab has been hidden
        const dt = last !== null ? Math.min((now - last) / 1000, 0.05) : 0;
        elapsed += dt * SPEED;
        const follow = 1 - Math.exp(-dt * 3.5);
        const fade = 1 - Math.exp(-dt * 2);
        pointer.x += (target.x - pointer.x) * follow;
        pointer.y += (target.y - pointer.y) * follow;
        pointer.s += (target.s - pointer.s) * fade;
        last = now;
        draw();
        frame = requestAnimationFrame(loop);
      }

      function start() {
        cancelAnimationFrame(frame);
        last = null;
        frame = requestAnimationFrame(loop);
      }

      const onResize = () => draw();
      const onLost = e => { e.preventDefault(); cancelAnimationFrame(frame); };
      const onRestored = () => { if (setup()) start(); };

      window.addEventListener('resize', onResize);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerdown', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerLeave);
      document.documentElement.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      start();

      return function destroy() {
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerLeave);
        document.documentElement.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
      };
    }

    cleanups.push(run('wave', () => initWaveBackground(document.getElementById('waveCanvas'))));

    // ------------------------------------------------------------ script block 4

    /**
     * Water-droplet / jelly behaviour for a .lg-btn. The button stays anchored;
     * its glass surface and label are driven by springs.
     * Returns a cleanup function (ready for a React useEffect).
     */
    // opts (all optional, Start Now uses none): round (a round button: a smaller margin around it for
    // its glass), icon (keep the button's own content, e.g. an icon, instead of splitting text into letters)
    function initLiquidButton(button, backdrop, opts = {}) {
      const canvas = document.createElement('canvas');
      canvas.className = 'lg-glass';
      canvas.setAttribute('aria-hidden', 'true');
      // (round service buttons keep their last frame, so the modal's glass can copy them)
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: !!opts.round });
      if (!gl || !backdrop) return () => {};

      const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = `
        precision highp float;
        uniform sampler2D uBg;
        uniform vec2 uCanvas, uHalf, uPull, uGrab, uBody, uScale, uMouse;
        uniform float uDpr, uHover, uPress, uSlosh;
        uniform float uThick, uWaveLit, uTopLight; // glass thickness (1 = Start Now), edge light from the waves and light from above (1 / 0)
        uniform sampler2D uWater, uWaves;           // uWaves: the waves alone, without the logo
        uniform vec2 uMin, uMax;                   // part of the copy that lies on the page
        const float GLOW = 85.0;                   // radius of the light under the fingertip, in px

        // Droplet outline: the side facing the pull draws out into a soft teardrop.
        // rest() maps a point back to where it sits on the unstretched button.
        vec2 rest(vec2 p) {
          float len = length(uPull);
          vec2 dir = uPull / max(len, 0.001);
          // size of the body along the pull; a long pull spreads the taper further, so the
          // outline never folds over itself and opens a hole in the glass
          float ext = max(length(uHalf * dir), len * 0.62);
          float t = 1.25 * smoothstep(0.0, 1.7, dot(p, dir) / ext * 0.5 + 0.5);
          vec2 g = p - uGrab;                               // for sideways pulls, stay near the finger
          g -= dir * dot(g, dir);
          float near = exp(-dot(g, g) / (uHalf.y * uHalf.y * 7.0));
          float tear = smoothstep(0.0, uHalf.y * 0.7, len);   // small pulls move the whole drop evenly
          vec2 q = p - uPull * mix(0.62, t * near, tear) - uBody;
          vec2 across = q - dir * dot(q, dir);
          float k = len / uHalf.y;
          q += across * k * tear * (0.3 * t - 0.06) * dir.x * dir.x;   // thins toward the tip
          return q / uScale;
        }
        float shape(vec2 p) {
          vec2 q = rest(p);
          float side = clamp(q.x / uHalf.x, -1.0, 1.0);
          q.y /= 1.0 + uSlosh * side;                      // liquid shifting from end to end
          float r = uHalf.y;
          vec2 c = vec2(max(abs(q.x) - (uHalf.x - r), 0.0), q.y);
          return length(c) - r;
        }

        vec3 bg(vec2 p) {
          return texture2D(uBg, clamp(clamp(p, uMin, uMax) / uCanvas + 0.5, 0.001, 0.999)).rgb;
        }
        vec3 waves(vec2 p) {
          return texture2D(uWaves, clamp(clamp(p, uMin, uMax) / uCanvas + 0.5, 0.001, 0.999)).rgb;
        }

        // Premultiplied "paint over" so the real, moving page stays visible through the glass
        vec4 acc = vec4(0.0);
        void over(vec3 c, float alpha) {
          alpha = clamp(alpha, 0.0, 1.0);
          acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
        }

        // frosted view of what is behind: a soft blur, like thick milky glass
        vec3 frosted(vec2 c, float radius) {
          vec3 sum = bg(c) * 2.0;
          float weight = 2.0;
          for (int i = 0; i < 16; i++) {
            float fi = float(i);
            float a = fi * 2.39996;                      // golden angle: even coverage, no pattern
            float rr = radius * sqrt((fi + 0.5) / 16.0);
            sum += bg(c + vec2(cos(a), sin(a)) * rr);
            weight += 1.0;
          }
          return sum / weight;
        }

        void main() {
          vec2 p = vec2(gl_FragCoord.x / uDpr, uCanvas.y - gl_FragCoord.y / uDpr) - 0.5 * uCanvas;
          float h = uHalf.y * uThick;                       // (a thinner glass: its rim, bevel and gloss bands are narrower)
          float d = shape(p);
          float inside = 1.0 - smoothstep(-0.7, 0.7, d);

          // neutral grey shadow: a wide soft one that falls below, and a tighter one at the base.
          // When the glass lifts (hover, press) the shadow drops further and spreads.
          vec3 shade = vec3(0.10, 0.10, 0.12);
          float lift = clamp(uHover * 0.6 + uPress, 0.0, 1.6);
          float sd = max(shape(p - vec2(0.0, h * (0.30 + 0.16 * lift))), 0.0);
          float spread = h * (0.62 + 0.22 * lift);
          float cd = max(shape(p - vec2(0.0, h * 0.08)), 0.0);
          float below = smoothstep(h * 0.2, h * 1.15, p.y - uBody.y);   // the shadow falls only below
          float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                        + 0.05 * exp(-cd * cd / (h * h * 0.02))) * below * (1.0 - inside);

          // The waves are light: where one runs near the border, the border lights up, brighter the
          // closer and brighter the wave, and the glow travels with it as the waves move. Only the
          // waves count (the logo is left out of this copy), so nothing else makes the edge glow.
          float lit = 0.0;
          if (d < h * 1.2) {
            vec2 e2 = vec2(0.8, 0.0);
            vec2 nn = normalize(vec2(shape(p + e2.xy) - shape(p - e2.xy), shape(p + e2.yx) - shape(p - e2.yx)) + 1e-5);
            vec2 tg = vec2(-nn.y, nn.x);
            vec2 far = p + nn * h * 3.2;
            float base = dot(waves(far) + waves(far + tg * h * 1.6) + waves(far - tg * h * 1.6), vec3(0.111));
            float sum = 0.0, wsum = 0.0;
            for (int k = 0; k < 6; k++) {
              float dist = h * (0.1 + 0.42 * float(k));
              float w = exp(-dist / (h * 0.9));                     // nearer light counts more
              for (int j = -1; j <= 1; j++) {
                vec2 q = p + nn * (dist + max(-d, 0.0)) + tg * float(j) * h * 0.55;
                sum += max(dot(waves(q), vec3(0.333)) - base, 0.0) * w;
                wsum += w;
              }
            }
            lit = clamp(sum / wsum * 30.0, 0.0, 1.0) * uWaveLit;
          }

          // touched: light rises from under the fingertip and fades outward, so the far side
          // stays clear; a little of it spills onto the surface just outside, by the finger
          float amount = clamp(uPress, 0.0, 1.0);
          vec2 tip = p - uMouse;
          float near = 1.0 - smoothstep(GLOW * 0.2, GLOW, length(tip));     // a soft disc of light at the fingertip
          float spill = amount * 0.32 * near * exp(-max(d, 0.0) / (h * 0.3)) * (1.0 - inside);
          if (inside <= 0.0) {
            float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);   // the lit border glows a little outward
            gl_FragColor = vec4(shade * shadow + spill + halo, shadow + spill + halo);
            return;
          }

          vec2 e = vec2(0.8, 0.0);
          vec2 n = normalize(vec2(shape(p + e.xy) - shape(p - e.xy),
                                  shape(p + e.yx) - shape(p - e.yx)) + 1e-5);
          float depth = max(-d, 0.0);
          float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
          float bend = edge * edge;
          vec2 c0 = p - uBody;
          vec2 f = p - uMouse;

          // See-through, like a clear glass lens: what is behind keeps its full colour, the
          // middle magnifies it, and the thick rim pulls the surroundings in and squeezes them
          // along the border. Only a light blur, a little stronger toward the rim.
          vec2 slope = texture2D(uWater, clamp((p - uBody) / (uHalf * 2.0) + 0.5, 0.0, 1.0)).ra * 2.0 - 1.0039;
          // (magnified around the stretched glass itself, so a drop pulled over the logo shows it)
          vec2 q0 = rest(p) * uScale;
          vec2 view = p - q0 * vec2(0.32, 0.42) + n * bend * h * 1.15 + slope * h * 0.6;
          vec3 behind = frosted(view, h * (0.09 + 0.10 * bend));
          over(behind, 1.0);

          // only a faint milky tint, lightest near the top
          float top = clamp(0.5 - c0.y / (h * 2.0), 0.0, 1.0);
          over(vec3(1.0), 0.06 + 0.05 * top * uTopLight);

          // the border lit by the waves nearby (see above): a bright line with a soft glow inside it
          over(vec3(1.0), lit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / (h * 0.25))));

          // thickness: the glass gathers a faint neutral shade just inside the rim, mostly below
          over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));

          // fine rim: a bright white line, strongest where it faces the light (top left)
          // and on the opposite edge (bottom right); a soft grey elsewhere
          vec2 L = normalize(vec2(-0.55, -0.83) + uMouse / uHalf * vec2(0.55, 0.35) * uHover);
          float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
          float facing = dot(n, L);
          float spec = (pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0)) * uTopLight;
          over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
          over(vec3(1.0), rim * (0.55 + 0.45 * spec));
          over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
          // gloss: a soft bright band just inside the lower edge, a faint one along the top
          over(vec3(1.0), 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
          over(vec3(1.0), 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y) * uTopLight);

          // light and shade on the faces of the moving waves
          float tilt = dot(slope, L);
          over(vec3(1.0), 0.42 * (1.0 - exp(-max(tilt, 0.0) * 4.0)));
          over(vec3(0.45, 0.46, 0.50), 0.15 * (1.0 - exp(-max(-tilt, 0.0) * 4.0)));

          // soft glow that travels with the pointer, fading away with no visible outline
          float gd = dot(f / vec2(h * 1.1, h * 0.82), f / vec2(h * 1.1, h * 0.82));
          float glow = uHover / ((1.0 + gd * 1.3) * (1.0 + gd * 1.3));
          over(vec3(1.0), 0.32 * glow);

          // touched: bright at the fingertip, fading outward (see above)
          over(vec3(1.0), amount * (0.04 + 0.86 * near));

          float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);
          gl_FragColor = acc * inside + vec4(shade * shadow + spill + halo, shadow + spill + halo);
        }
      `;

      const program = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
        gl.attachShader(program, sh);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const attr = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      }
      const u = {};
      for (const name of ['uCanvas', 'uHalf', 'uPull', 'uGrab', 'uBody', 'uScale', 'uMouse', 'uSlosh', 'uDpr', 'uHover', 'uPress', 'uWater', 'uWaves', 'uMin', 'uMax', 'uThick', 'uWaveLit', 'uTopLight']) {
        u[name] = gl.getUniformLocation(program, name);
      }
      // round service buttons sit on the logo, not on the waves: no wave light on their edge, thinner glass
      gl.uniform1f(u.uThick, opts.round ? 0.6 : 1);
      gl.uniform1f(u.uWaveLit, opts.round ? 0 : 1);
      gl.uniform1f(u.uTopLight, opts.round ? 0 : 1);         // (no white light from above on the purple)

      // Label: split into letters so each can react like it sits inside the droplet
      const text = button.textContent.trim();
      const original = button.innerHTML;
      if (!opts.icon) button.setAttribute('aria-label', text);
      const label = document.createElement('span');
      label.className = 'lg-label';
      label.setAttribute('aria-hidden', 'true');
      const letters = opts.icon
        ? [...button.children].map(el => { label.appendChild(el); return el; })   // (the icon floats as one piece)
        : [...text].map(ch => {
          const el = document.createElement('span');
          el.textContent = ch;
          label.appendChild(el);
          return el;
        });
      button.textContent = '';
      button.append(canvas, label);
      button.classList.add('lg-liquid');

      // ---- water: a small height-field wave simulation covering the button ----
      const COLS = 96, ROWS = 28;
      let height = new Float32Array(COLS * ROWS), previous = new Float32Array(COLS * ROWS);
      const slopes = new Uint8Array(COLS * ROWS * 2);
      const waterTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, waterTex);
      for (const [key, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
        gl.texParameteri(gl.TEXTURE_2D, key, val);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.uWater, 1);
      // the waves alone (no logo): what lights the border
      const wavesTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, wavesTex);
      for (const [key, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
        gl.texParameteri(gl.TEXTURE_2D, key, val);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.uWaves, 2);

      // push the surface down around (x, y), given relative to the button centre
      function disturb(x, y, strength) {
        const cx = (x / button.offsetWidth + 0.5) * COLS, cy = (y / button.offsetHeight + 0.5) * ROWS;
        const R = 7;
        for (let j = Math.max(1, Math.floor(cy - R)); j <= Math.min(ROWS - 2, cy + R); j++) {
          for (let i = Math.max(1, Math.floor(cx - R)); i <= Math.min(COLS - 2, cx + R); i++) {
            const d = Math.hypot(i - cx, j - cy) / R;
            if (d < 1) height[j * COLS + i] -= strength * (0.5 + 0.5 * Math.cos(d * Math.PI));
          }
        }
      }

      const trail = { x: 0, y: 0 };
      function stepWater() {
        // no wake from the pointer: pressing and dragging only light the glass

        for (let j = 1; j < ROWS - 1; j++) {
          for (let i = 1; i < COLS - 1; i++) {
            const c = j * COLS + i;
            const around = height[c - 1] + height[c + 1] + height[c - COLS] + height[c + COLS];
            previous[c] = (height[c] + (height[c] - previous[c]) * 0.975
                           + (around - 4 * height[c]) * 0.28) * 0.988;
          }
        }
        [height, previous] = [previous, height];
        // surface tension rounds off sharp creases (both buffers, so the motion stays calm)
        for (const field of [height, previous]) {
          for (let j = 1; j < ROWS - 1; j++) {
            for (let c = j * COLS + 1; c < j * COLS + COLS - 1; c++) {
              field[c] += (field[c - 1] + field[c + 1] + field[c - COLS] + field[c + COLS] - 4 * field[c]) * 0.07;
            }
          }
        }
      }

      const at = (i, j) => height[Math.max(0, Math.min(ROWS - 1, j)) * COLS + Math.max(0, Math.min(COLS - 1, i))];
      const encode = v => Math.max(0, Math.min(255, Math.round(128 + v * 127)));
      function uploadWater() {
        for (let j = 0; j < ROWS; j++) {
          for (let i = 0; i < COLS; i++) {
            const c = (j * COLS + i) * 2;
            slopes[c] = encode((at(i + 1, j) - at(i - 1, j)) * 1.3);
            slopes[c + 1] = encode((at(i, j + 1) - at(i, j - 1)) * 1.3);
          }
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, COLS, ROWS, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, slopes);
        gl.activeTexture(gl.TEXTURE0);
      }
      let waterClock = 0;

      // part of the wave canvas behind the button
      const grab = document.createElement('canvas');
      const g2d = grab.getContext('2d');

      const spring = (value = 0) => ({ x: value, v: 0 });
      const step = (s, target, k, c, dt) => { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; };

      const pullX = spring(), pullY = spring(), squash = spring(), swell = spring();
      const floats = letters.map(() => spring());
      const bodyX = spring(), bodyY = spring(), slosh = spring();
      const grabX = spring(), grabY = spring();
      const longX = spring(), longY = spring(), jiggle = spring();
      const hover = spring(), blur = spring(), mouseX = spring(), mouseY = spring(), grow = spring();
      const state = { over: false, down: false, id: null, sx: 0, sy: 0, mx: 0, my: 0,
                      cancelled: false, tapUntil: 0, enteredAt: -1e9, wobbleFrom: -1e9 };

      // a still picture of the logo, so the clear glass can show it (taken once the intro is over)
      // (one still shared by every glass button, so more buttons don't mean more redraws of the logo)
      const logo = initLiquidButton.logo || (initLiquidButton.logo = { mark: null, name: null, taken: false, seq: 0, shown: 0, stillAt: -1e9 });
      function snapshotLogo() {
        if (logo.taken || document.querySelector('.oc-forming')) return;
        logo.taken = true;
        const svg = document.querySelector('.oc-mark');
        if (svg) {
          const clone = svg.cloneNode(true);
          const live = svg.querySelectorAll('*'), copy = clone.querySelectorAll('*');
          live.forEach((el, i) => {
            if (!el.getAttribute('class')) return;
            const style = getComputedStyle(el);
            for (const key of ['opacity', 'transform', 'transform-origin', 'transform-box', 'fill', 'stroke',
                               'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'stroke-dashoffset']) {
              copy[i].style.setProperty(key, style.getPropertyValue(key));
            }
          });
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          clone.removeAttribute('class');
          clone.setAttribute('width', '700');
          clone.setAttribute('height', '700');
          const image = new Image();
          const seq = ++logo.seq;                // (a still that loads late never replaces a newer one)
          image.onload = () => {
            if (seq <= logo.shown) return;
            logo.shown = seq;
            // turned into a bitmap once: drawing an SVG image at a new size every frame redraws all of it
            const still = document.createElement('canvas');
            still.width = still.height = 700;
            still.getContext('2d').drawImage(image, 0, 0, 700, 700);
            logo.mark = still;
          };
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        }
        const url = getComputedStyle(document.documentElement).getPropertyValue('--oc-name').match(/url\(["']?(.*?)["']?\)/);
        if (url && !logo.name) {                 // (the name never changes, so it is loaded once)
          const image = new Image();
          image.onload = () => { logo.name = image; };
          image.src = url[1];
        }
      }

      // forms like a drop of glass: starts as a small bright drop, blooms out, wobbles and settles
      // the reverse: lights up and shrinks back into a small bright drop (the caller then hides it)
      button.lgUnform = () => { state.leaving = true; squash.v -= 0.8; };
      button.lgForm = () => {
        state.leaving = false; state.formedAt = performance.now();
        grow.x = -0.85; grow.v = 0; blur.x = 1; blur.v = 0; squash.v += 1.4;
        state.mx = state.my = 0; mouseX.x = mouseY.x = 0;
        state.wobbleFrom = performance.now();
        logo.taken = false; snapshotLogo();
      };
      const local = e => {
        const r = button.getBoundingClientRect();
        return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
      };

      function press(x, y) {
        state.down = true;                          // no waves from a press, only the light
        state.sx = x;
        state.sy = y;
        state.tapUntil = performance.now() + 260;   // even a quick tap shows the full response
        state.cancelled = false;
        squash.v += 0.5;
        slosh.v += (x / button.offsetWidth) * 1.4;
      }
      function release() {
        if (!state.down) return;
        state.down = false;
        state.id = null;
        // Jelly release: after a drag the springs simply swing free from where it was held,
        // so there is no jolt. A plain tap keeps its small bounce.
        const h = button.offsetHeight;
        const px = (pullX.x + bodyX.x) / h, py = (pullY.x + bodyY.x * 2) / h;
        if (Math.hypot(px, py) > 0.08) state.wobbleFrom = performance.now();
        else squash.v -= 0.5;
      }

      const handlers = {
        pointerenter(e) {
          snapshotLogo();
          [state.mx, state.my] = local(e);
          mouseX.x = state.mx; mouseY.x = state.my;
          trail.x = state.mx; trail.y = state.my;
          if (e.pointerType === 'mouse') {
            state.over = true;
            state.enteredAt = performance.now();
            squash.v += 1.25;
            slosh.v += Math.sign(state.mx) * 0.8;
          }
        },
        pointerleave(e) {
          if (e.pointerType === 'mouse') { state.over = false; if (!state.down && performance.now() - state.wobbleFrom > 1200) squash.v -= 0.5; }
        },
        pointermove(e) {
          [state.mx, state.my] = local(e);
        },
        pointerdown(e) {
          if (e.button !== 0) return;
          snapshotLogo();
          state.id = e.pointerId;
          button.setPointerCapture(e.pointerId);
          [state.mx, state.my] = local(e);
          press(state.mx, state.my);
        },
        pointerup(e) {
          // as on iOS: sliding off the button before letting go cancels the tap
          const [x, y] = local(e);
          state.cancelled = Math.abs(x) > button.offsetWidth / 2 + 20 || Math.abs(y) > button.offsetHeight / 2 + 20;
          if (e.pointerType !== 'mouse' || state.cancelled) state.over = false;
          release();
        },
        'lg:wobble'() { squash.v += 1.4; },
        pointercancel: release,
        lostpointercapture: release,
        keydown(e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(0, 0); },
        keyup(e) { if (e.key === ' ' || e.key === 'Enter') release(); },
        blur: release
      };
      for (const type in handlers) button.addEventListener(type, handlers[type]);

      const onClick = e => {
        if (state.cancelled && e.detail !== 0) { e.preventDefault(); e.stopImmediatePropagation(); }
        state.cancelled = false;
      };
      button.addEventListener('click', onClick, true);

      let frame = 0, last = performance.now();
      const intro = button.getAnimations ? button.getAnimations().find(a => a.animationName === 'lg-in') : null;

      function render(now) {
        frame = requestAnimationFrame(render);
        // the modal has taken its place; the press blur is cleared so the label returns clean
        if (button.style.opacity === '0' || button.classList.contains('lg-away')) {
          // hidden behind the modal: come to rest, so it is back at exactly its resting size and place
          // when the glass lands on it (nothing left over from the press that opened the modal)
          for (const sp of [blur, grow, swell, squash, slosh, bodyX, bodyY, pullX, pullY, longX, longY, jiggle, hover])
            sp.x = sp.v = 0;
          state.down = false; state.tapUntil = 0; state.wobbleFrom = -1e9;
          button.lgShape = { sx: 1, sy: 1, dx: 0, dy: 0 };
          last = now;
          return;
        }
        // still invisible: leave the whole frame to the logo
        if (intro && intro.playState === 'running' && intro.currentTime < intro.effect.getTiming().delay) { last = now; return; }
        let dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        const w = button.offsetWidth, h = button.offsetHeight;
        const pad = Math.round(h * (opts.round ? 2.6 : 3.2)), padX = Math.round(h * (opts.round ? 2.6 : 5));   // wider sideways, for long stretches
        const cw = w + padX * 2, ch = h + pad * 2;
        const dpr = Math.min(window.devicePixelRatio || 1, opts.round || PHONE ? 1.5 : 2);
        const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw; canvas.height = ph;
          canvas.style.cssText = `left:${-padX}px;top:${-pad}px;width:${cw}px;height:${ch}px`;
          grab.width = cw; grab.height = ch;
        }

        // Drag: the whole glass follows the finger, held back like a rubber band (it moves about
        // half as far as the finger, ever less the further it goes), keeping its shape with only
        // a hint of liquid stretch. On release it springs straight home.
        const FOLLOW_X = opts.round ? 0.4 : 2.0, FOLLOW_Y = opts.round ? 0.3 : 1.4;   // how far it can travel, in button heights (round: less)
        const band = (d, limit) => Math.sign(d) * limit * (1 - 1 / (Math.abs(d) * 0.55 / limit + 1));
        const pressed = state.down || now < state.tapUntil;
        let tx = 0, ty = 0, bx = 0, by = 0, stretchX = 0, stretchY = 0;
        if (state.down) {
          const dx = state.mx - state.sx, dy = state.my - state.sy;
          const dist = Math.hypot(dx, dy) || 1;
          const give = dist / (dist + h * 1.35);               // 0 -> 1, ever slower
          bx = band(dx, h * FOLLOW_X); by = band(dy, h * FOLLOW_Y);
          tx = dx / dist * give * h * 0.22; ty = dy / dist * give * h * 0.35;
          stretchX = Math.abs(dx) / dist * give * 0.6;
          stretchY = Math.abs(dy) / dist * give * 0.6;
        } else if (state.over) {
          tx = state.mx * 0.03; ty = state.my * 0.13;   // surface tension reaches for the cursor
        }

        // After a drag, shape, position and stretch share one rhythm and fade together;
        // the damping then thickens gradually, so there is no visible change of gear.
        const since = (now - state.wobbleFrom) / 1000;
        const free = !state.down && since < 3;
        const settle = Math.min(Math.max((since - 1.7) / 1.3, 0), 1);
        const ease = settle * settle * (3 - 2 * settle);
        const damp = held => free ? 8.6 + (held - 8.6) * ease : held;
        const tune = k => free ? 170 + (k - 170) * ease : k;

        for (let left = dt; left > 0; left -= 1 / 240) {
          const s = Math.min(left, 1 / 240);
          step(pullX, tx, tune(state.down ? 105 : 190), damp(state.down ? 10 : 12), s);
          step(pullY, ty, tune(state.down ? 105 : 190), damp(state.down ? 10 : 12), s);
          // follows the finger closely; on release snaps home with a slight overshoot
          step(bodyX, bx, state.down ? 260 : 300, state.down ? 26 : 15, s);
          step(bodyY, by, state.down ? 260 : 300, state.down ? 26 : 15, s);
          step(grabX, state.down ? state.sx + (state.mx - state.sx) * 0.42 : state.mx, state.down ? 85 : 130, state.down ? 12 : 20, s);
          step(grabY, state.down ? state.sy + (state.my - state.sy) * 0.42 : state.my, state.down ? 85 : 130, state.down ? 12 : 20, s);
          step(squash, 0, 190, 12, s);
          step(slosh, 0, 105, 8.5, s);
          // grows when pressed; on release it dips a touch below rest, then settles
          step(swell, pressed || state.over ? 0.07 : 0, 320, 17, s);
          step(grow, state.leaving ? -0.92 : pressed ? 0.17 : 0, state.leaving ? 260 : 330, pressed ? 24 : 21, s);   // touched: the glass grows evenly (leaving: shrinks to a drop)
          step(longX, stretchX, tune(state.down ? 115 : 210), damp(state.down ? 8 : 18), s);
          step(longY, stretchY, tune(state.down ? 115 : 210), damp(state.down ? 8 : 18), s);
          step(jiggle, free ? 0.65 * (1 - ease) : 0, 260, 32, s);   // eases the wobble's strength in and out
          step(hover, state.over || state.down ? 1 : 0, 120, 22, s);
          step(blur, pressed || state.leaving ? 1 : 0, pressed || state.leaving ? 300 : 75, pressed || state.leaving ? 33 : 17.5, s);   // lights fast, fades gently
          step(mouseX, state.mx, 240, 31, s);
          step(mouseY, state.my, 240, 31, s);
        }

        // squash and stretch, roughly keeping the droplet's area constant
        const wide = 1 + jiggle.x, tall = (longY.x - longX.x) * jiggle.x;
        const scaleX = (1 + swell.x * 0.8) * (1 + grow.x) * (1 + squash.x * 0.6) *
          (1 + (longX.x * 0.14 - longY.x * 0.09) * wide) * (1 - tall * 0.05);
        const scaleY = (1 + swell.x * 1.5) * (1 + grow.x) / (1 + squash.x) *
          (1 + (longY.x * 0.04 - longX.x * 0.08) * wide) * (1 + tall * 0.07);
        // the glass as it is on screen right now, so the modal can take over (and hand back) seamlessly
        button.lgShape = { sx: scaleX, sy: scaleY, dx: bodyX.x + pullX.x * 0.3, dy: bodyY.x + pullY.x * 0.3 };

        // label floats inside the glass, a little behind the surface
        const b = Math.max(blur.x, 0);
        label.style.transform =
          `translate(${pullX.x * 0.3 + bodyX.x + mouseX.x * 0.012 * hover.x}px, ` +
          `${pullY.x * 0.3 + bodyY.x + mouseY.x * 0.04 * hover.x}px) ` +
          `scale(${1 + (scaleX - 1) * 0.7}, ${1 + (scaleY - 1) * 0.7}) ` +
          `skewX(${-pullX.x * pullY.x * 0.008 - slosh.x * 14}deg)`;
        const motion = Math.min(Math.hypot(pullX.v, pullY.v) / (h * 14), 1) * 1.2;
        // touched: only the letters near the fingertip sink into the light (see each letter below)
        const soft = motion;
        label.style.filter = soft > 0.08 ? `blur(${soft}px)` : 'none';
        label.style.opacity = '';
        letters.forEach((el, index) => {
          const x = el.offsetLeft + el.offsetWidth / 2 - w / 2;   // offsetParent is the button
          const col = Math.round((x / w + 0.5) * COLS);
          // average the water over a wide patch, so neighbouring letters move together
          let swellHere = 0;
          for (let i = -9; i <= 9; i += 3) swellHere += at(col + i, ROWS >> 1);
          const lift = Math.tanh(swellHere / 7 * 5) * h * 0.022;
          const float = floats[index];
          const target = -lift;
          for (let left = dt; left > 0; left -= 1 / 120) step(float, target, 55, 11, Math.min(left, 1 / 120));
          el.style.transform = `translate3d(0, ${float.x.toFixed(3)}px, 0)`;
          // washed out and softened by the light, most right under the fingertip
          const lx = x + bodyX.x - mouseX.x, ly = bodyY.x - mouseY.x;
          const glowR = 85, reach = Math.hypot(lx, ly);   // the same disc of light as the glass (GLOW in the shader)
          const t = Math.min(Math.max((reach - glowR * 0.2) / (glowR * 0.8), 0), 1);
          // (while it forms, its icon shows with the glass rather than being washed out by the drop's light)
          const forming = now - (state.formedAt || -1e9) < 700;
          const lit = forming ? 0 : Math.min(b, 1) * (1 - t * t * (3 - 2 * t));
          el.style.opacity = lit > 0.01 ? 1 - lit * 0.85 : '';
          el.style.filter = lit > 0.03 ? `blur(${(lit * h * 0.09).toFixed(2)}px)` : '';
        });

        // copy what is behind the glass (same frame, right after the waves were drawn)
        const r = button.getBoundingClientRect();
        const bgRect = backdrop.getBoundingClientRect();
        const k = backdrop.width / bgRect.width;
        g2d.fillStyle = '#dcdee8';
        g2d.fillRect(0, 0, cw, ch);
        if (backdrop.width) {
          g2d.drawImage(backdrop,
            (r.left + r.width / 2 - cw / 2 - bgRect.left) * k,
            (r.top + r.height / 2 - ch / 2 - bgRect.top) * k,
            cw * k, ch * k, 0, 0, cw, ch);
        }
        // the waves alone light the border, so take them before the logo is added
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, grab);
        gl.activeTexture(gl.TEXTURE0);
        // the video swarm behind the logo (only the part around the button is copied)
        const swarm = document.querySelector('.oc-swarm');
        if (swarm && swarm.dataset.on === '1' && swarm.width) {
          const sr = swarm.getBoundingClientRect(), ks = swarm.width / sr.width;
          const qx = r.left + r.width / 2 - cw / 2 - sr.left, qy = r.top + r.height / 2 - ch / 2 - sr.top;
          const x0 = Math.max(qx, 0), y0 = Math.max(qy, 0), x1 = Math.min(qx + cw, sr.width), y1 = Math.min(qy + ch, sr.height);
          if (x1 > x0 && y1 > y0) g2d.drawImage(swarm, x0 * ks, y0 * ks, (x1 - x0) * ks, (y1 - y0) * ks, x0 - qx, y0 - qy, x1 - x0, y1 - y0);
        }
        // the soft glow round the logo's edges (initLogoGlow), behind the logo like the swarm
        const glowCanvas = document.querySelector('.oc-edge-glow');
        if (glowCanvas && glowCanvas.dataset.on === '1' && glowCanvas.width) {
          const gr = glowCanvas.getBoundingClientRect();
          g2d.drawImage(glowCanvas, gr.left - (r.left + r.width / 2 - cw / 2), gr.top - (r.top + r.height / 2 - ch / 2), gr.width, gr.height);
        }
        // the logo too, so it shows through the clear glass when the drop is pulled over it
        for (const [image, sel] of [[logo.mark, '.oc-icon'], [logo.name, '.oc-name']]) {
          const el = image && document.querySelector(sel);
          if (!el) continue;
          const e = el.getBoundingClientRect();
          if (e.bottom < r.top + r.height / 2 - ch / 2 || e.top > r.top + r.height / 2 + ch / 2) continue;
          const seen = getComputedStyle(el), alpha = seen.visibility === 'hidden' ? 0 : +seen.opacity;   // (the name fades on scroll)
          if (!alpha) continue;
          g2d.globalAlpha = alpha;
          g2d.drawImage(image, e.left - (r.left + r.width / 2 - cw / 2), e.top - (r.top + r.height / 2 - ch / 2), e.width, e.height);
          g2d.globalAlpha = 1;
        }
        // and the circling reels when they pass behind it (only the part around the button is copied)
        const reels = document.querySelector('.oc-reels');
        if (reels && reels.dataset.on === '1' && reels.width) {
          const rr = reels.getBoundingClientRect(), kr = reels.width / rr.width;
          const sx = r.left + r.width / 2 - cw / 2 - rr.left, sy = r.top + r.height / 2 - ch / 2 - rr.top;
          const x0 = Math.max(sx, 0), y0 = Math.max(sy, 0);
          const x1 = Math.min(sx + cw, rr.width), y1 = Math.min(sy + ch, rr.height);
          if (x1 > x0 && y1 > y0)
            g2d.drawImage(reels, x0 * kr, y0 * kr, (x1 - x0) * kr, (y1 - y0) * kr, x0 - sx, y0 - sy, x1 - x0, y1 - y0);
        }
        // and the other service buttons near it (their glass, icon and label), so a button dragged over
        // a neighbour shows it through its glass
        const sx0 = r.left + r.width / 2 - cw / 2, sy0 = r.top + r.height / 2 - ch / 2;
        document.querySelectorAll('.oc-svc.on').forEach(item => {
          const own = item.contains(button);              // (its own label is behind its glass too)
          if (item.style.visibility === 'hidden') return;
          const ib = item.getBoundingClientRect();
          if (ib.right < sx0 || ib.left > sx0 + cw || ib.bottom < sy0 || ib.top > sy0 + ch) return;
          const fade = +getComputedStyle(item).opacity;
          if (!fade) return;
          g2d.globalAlpha = fade;
          const glass = !own && item.querySelector('.lg-glass');
          if (glass && glass.width) { const e = glass.getBoundingClientRect(); g2d.drawImage(glass, e.left - sx0, e.top - sy0, e.width, e.height); }
          const img = !own && item.querySelector('.oc-svc-icon');
          if (img && img.complete) {
            const e = img.getBoundingClientRect();
            g2d.globalAlpha = fade * +getComputedStyle(img).opacity;
            g2d.filter = 'brightness(1.45) saturate(1.1)';
            g2d.drawImage(img, e.left - sx0, e.top - sy0, e.width, e.height);
            g2d.filter = 'none';
          }
          const text = item.querySelector('.oc-svc-label');
          if (text) {
            const ls = getComputedStyle(text), e = text.getBoundingClientRect();
            g2d.globalAlpha = fade * +ls.opacity;
            g2d.fillStyle = ls.color;
            g2d.font = `${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
            g2d.textAlign = 'center'; g2d.textBaseline = 'middle';
            const lines = text.textContent.split('\n'), lh = e.height / lines.length;
            lines.forEach((line, i) => g2d.fillText(line, e.left + e.width / 2 - sx0, e.top + lh * (i + 0.5) - sy0));
          }
          g2d.globalAlpha = 1;
        });
        // and the rising curve that opens onto the waves (initBrandStory)
        const curve = window.ocCurve;
        if (curve && curve.on && backdrop.width) {
          g2d.save();
          g2d.beginPath(); g2d.arc(curve.cx - sx0, curve.cy - sy0, curve.r, 0, Math.PI * 2); g2d.clip();
          g2d.drawImage(backdrop, (sx0 - bgRect.left) * k, (sy0 - bgRect.top) * k, cw * k, ch * k, 0, 0, cw, ch);
          g2d.restore();
        }
        // the logos below the curve (only inside it, as on the page)
        const logoBox = document.querySelector('.oc-logos');
        if (logoBox && curve && curve.on && getComputedStyle(logoBox).visibility !== 'hidden') {
          g2d.save();
          g2d.beginPath(); g2d.arc(curve.cx - sx0, curve.cy - sy0, curve.r, 0, Math.PI * 2); g2d.clip();
          logoBox.querySelectorAll('img').forEach(img => {
            if (!img.complete || !img.naturalWidth) return;
            const e = img.getBoundingClientRect();
            if (e.right < sx0 || e.left > sx0 + cw || e.bottom < sy0 || e.top > sy0 + ch) return;
            g2d.drawImage(img, e.left - sx0, e.top - sy0, e.width, e.height);
          });
          g2d.restore();
        }
        // the headline's particles and the space dust (initBrandStory), drawn unblended like the words
        const dotsCanvas = document.querySelector('.oc-dots');
        if (dotsCanvas && dotsCanvas.width) {
          const e = dotsCanvas.getBoundingClientRect();
          if (e.width) g2d.drawImage(dotsCanvas, e.left - sx0, e.top - sy0, e.width, e.height);
        }
        // and the story's words over it: the headline, and "friends" (only inside the curve, as on the page)
        document.querySelectorAll('.oc-headline .oc-w, .oc-friends').forEach(word => {
          const ws = getComputedStyle(word);
          if (ws.visibility === 'hidden' || +ws.opacity < 0.05) return;
          const e = word.getBoundingClientRect();
          if (e.right < sx0 || e.left > sx0 + cw || e.bottom < sy0 || e.top > sy0 + ch) return;
          g2d.save();
          if (word.classList.contains('oc-friends') && curve && curve.on) { g2d.beginPath(); g2d.arc(curve.cx - sx0, curve.cy - sy0, curve.r, 0, Math.PI * 2); g2d.clip(); }
          g2d.globalAlpha = +ws.opacity;
          g2d.fillStyle = ws.color;
          g2d.font = `${ws.fontWeight} ${parseFloat(ws.fontSize) * e.width / (word.offsetWidth || e.width)}px ${ws.fontFamily}`;   // (the headline may be scaled)
          g2d.letterSpacing = ws.letterSpacing;
          g2d.textAlign = 'center'; g2d.textBaseline = 'middle';
          g2d.fillText(word.textContent, e.left + e.width / 2 - sx0, e.top + e.height / 2 - sy0);
          g2d.restore();
        });
        if (window.ocDrawReveal) window.ocDrawReveal(g2d, sx0, sy0);   // and the sprout view (initSproutReveal)
        if (window.ocDrawClients) window.ocDrawClients(g2d, sx0, sy0); // and the Clients Success section over it

        gl.viewport(0, 0, pw, ph);
        const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
        gl.uniform2f(u.uMin, bgRect.left - ox + 2, bgRect.top - oy + 2);
        gl.uniform2f(u.uMax, bgRect.right - ox - 2, bgRect.bottom - oy - 2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, grab);
        gl.uniform2f(u.uCanvas, cw, ch);
        gl.uniform2f(u.uHalf, w / 2, h / 2);
        gl.uniform2f(u.uPull, pullX.x, pullY.x);
        gl.uniform2f(u.uGrab, grabX.x, grabY.x);
        gl.uniform2f(u.uBody, bodyX.x, bodyY.x);
        gl.uniform1f(u.uSlosh, slosh.x * 0.9);
        gl.uniform2f(u.uScale, scaleX, scaleY);
        gl.uniform2f(u.uMouse, mouseX.x, mouseY.x);
        // fixed 60 steps a second, so the waves move alike on every screen
        waterClock = Math.min(waterClock + dt, 0.1);
        while (waterClock >= 1 / 60) { stepWater(); waterClock -= 1 / 60; }
        uploadWater();
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform1f(u.uHover, Math.max(hover.x, 0));
        gl.uniform1f(u.uPress, Math.min(b, 1));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      frame = requestAnimationFrame(render);
      // the logo moves on scroll: retake the still of it, so the glass shows it without a hover first
      // (only while the logo is behind the button: each still costs the graphics chip a full redraw of it)
      const onLogoMove = e => {
        const mark = document.querySelector('.oc-icon');
        if (!mark || button.style.opacity === '0') return;            // (a hidden button needs none)
        const now = performance.now();
        if (!(e.detail && e.detail.settled) && now - logo.stillAt < 33) return;   // (each still redraws the whole logo)
        logo.stillAt = now;
        const m = mark.getBoundingClientRect(), r = button.getBoundingClientRect(), pad = r.height;
        const behind = m.right > r.left - pad && m.left < r.right + pad && m.bottom > r.top - pad && m.top < r.bottom + pad;
        if (behind) { logo.taken = false; snapshotLogo(); }
      };
      document.addEventListener('opticore:logomove', onLogoMove);

      return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('opticore:logomove', onLogoMove);
        for (const type in handlers) button.removeEventListener(type, handlers[type]);
        button.removeEventListener('click', onClick, true);
        button.classList.remove('lg-liquid');
        button.innerHTML = original;
      };
    }

    // Must run after initWaveBackground, so each frame the waves are drawn first
    cleanups.push(run('button', () => initLiquidButton(document.getElementById('startNow'), document.getElementById('waveCanvas'))));

    // ------------------------------------------------------------ script block 5

    /**
     * The glass cone. As the logo zooms in on scroll, the coloured cone turns into clear, colourless
     * glass with the same look as Start Now (see-through, magnifying, bending at the rim, a thin bright
     * rim and gloss), without its shadow, hover, press or wobble. It is drawn on its own canvas between
     * the logo and Start Now, from a copy of the waves and of the logo without its cone, so it bends the
     * rings behind it. initLogoScroll hands it the cone's place, angle and how far it has turned to glass
     * (icon.coneGlass). Without WebGL nothing changes: the coloured cone stays. Returns a cleanup function.
     */
    function initConeGlass(icon, backdrop) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const mark = icon && icon.querySelector('.oc-mark');
      if (!page || !mark || !backdrop) return () => {};
      const canvas = document.createElement('canvas');
      canvas.className = 'oc-glass-cone';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      // (keeps its last frame, so the modal's glass can copy it at any point in a frame)
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl) return () => {};
      hero.after(canvas);                                  // above the logo, below Start Now

      const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = `
        precision highp float;
        uniform sampler2D uBg;
        uniform vec2 uRes, uApex, uDir;
        uniform vec3 uRing;
        uniform float uDpr, uSin, uCos, uTip, uH, uAmount;

        // the cone: a wedge from the ball's centre with a rounded point, kept inside the logo's circle
        float shape(vec2 p) {
          vec2 v = p - uApex;
          vec2 q = vec2(dot(v, uDir), dot(v, vec2(-uDir.y, uDir.x)));
          q.x -= uTip;                                     // a rounded point, its tip right at the ball's centre
          q.y = abs(q.y);
          float d = (q.x * uCos + q.y * uSin < 0.0) ? length(q) : q.y * uCos - q.x * uSin;
          d -= uTip;
          return max(d, length(p - uRing.xy) - uRing.z);
        }
        vec3 bg(vec2 p) { return texture2D(uBg, clamp(p / uRes, 0.001, 0.999)).rgb; }
        vec4 acc = vec4(0.0);
        void over(vec3 c, float alpha) { alpha = clamp(alpha, 0.0, 1.0); acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha); }
        vec3 frosted(vec2 c, float radius) {
          vec3 sum = bg(c) * 2.0;
          float weight = 2.0;
          for (int i = 0; i < 16; i++) {
            float fi = float(i), a = fi * 2.39996, rr = radius * sqrt((fi + 0.5) / 16.0);
            sum += bg(c + vec2(cos(a), sin(a)) * rr);
            weight += 1.0;
          }
          return sum / weight;
        }
        void main() {
          vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
          float h = uH;
          float d = shape(p);
          float inside = 1.0 - smoothstep(-0.7, 0.7, d);
          if (inside <= 0.0) { gl_FragColor = vec4(0.0); return; }
          vec2 e = vec2(0.8, 0.0);
          vec2 n = normalize(vec2(shape(p + e.xy) - shape(p - e.xy), shape(p + e.yx) - shape(p - e.yx)) + 1e-5);
          float depth = max(-d, 0.0);
          float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
          float bend = edge * edge;
          // see-through like a clear lens (as Start Now): what is behind keeps its colour, magnified a
          // little towards the point, and the thick rim pulls the surroundings in along the border
          vec2 view = p - (p - uApex) * 0.12 + n * bend * h * 1.15;
          over(frosted(view, h * (0.09 + 0.10 * bend)), 1.0);
          over(vec3(1.0), 0.08);                                           // a faint milky tint
          over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));   // thickness, mostly below
          // fine rim: bright white where it faces the light (top left) and on the opposite edge
          vec2 L = normalize(vec2(-0.55, -0.83));
          float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
          float facing = dot(n, L);
          float spec = pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0);
          over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
          over(vec3(1.0), rim * (0.55 + 0.45 * spec));
          over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
          // gloss: a soft bright band just inside the lower edge, a faint one along the top
          over(vec3(1.0), 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
          over(vec3(1.0), 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y));
          gl_FragColor = acc * inside * uAmount;
        }
      `;
      const program = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); canvas.remove(); return () => {}; }
        gl.attachShader(program, sh);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = {};
      for (const name of ['uBg', 'uRes', 'uApex', 'uDir', 'uRing', 'uDpr', 'uSin', 'uCos', 'uTip', 'uH', 'uAmount'])
        u[name] = gl.getUniformLocation(program, name);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.uBg, 0);
      gl.clearColor(0, 0, 0, 0);
      // the cone's own opening: half-angle of its two edges in the drawing (about 23 degrees)
      const HALF = 23 * Math.PI / 180;
      gl.uniform1f(u.uSin, Math.sin(HALF));
      gl.uniform1f(u.uCos, Math.cos(HALF));

      // what is behind the cone: the waves, and a still of the logo with its cone left out
      let logoImage = null, seq = 0, shown = 0;
      function snapshot() {
        const clone = mark.cloneNode(true);
        const live = mark.querySelectorAll('*'), copy = clone.querySelectorAll('*');
        live.forEach((el, i) => {
          if (!el.getAttribute('class')) return;
          const style = getComputedStyle(el);
          for (const key of ['opacity', 'transform', 'transform-origin', 'transform-box', 'fill', 'stroke',
                             'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'stroke-dashoffset']) {
            copy[i].style.setProperty(key, style.getPropertyValue(key));
          }
        });
        const coneCopy = clone.querySelector('.oc-cone');
        if (coneCopy) coneCopy.parentNode.remove();      // (its clip wrapper with it)
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.removeAttribute('class');
        const size = String(Math.min(512, Math.ceil(icon.getBoundingClientRect().width / 4)));   // the glass softens it anyway
        clone.setAttribute('width', size);
        clone.setAttribute('height', size);
        const image = new Image(), mine = ++seq;
        image.onload = () => {
          if (mine <= shown) return;
          shown = mine;
          const still = document.createElement('canvas');   // a bitmap: cheap to draw at any size
          still.width = still.height = +size;
          still.getContext('2d').drawImage(image, 0, 0, +size, +size);
          logoImage = still;
        };
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
      }
      const behind = document.createElement('canvas');
      const b2d = behind.getContext('2d');

      let frame = 0, drawn = false;
      function render() {
        frame = 0;
        const s = icon.coneGlass;
        if (!s || s.amount <= 0.001) {                    // not glass (yet): leave the canvas empty
          if (drawn) { gl.clear(gl.COLOR_BUFFER_BIT); drawn = false; }
          return;
        }
        frame = requestAnimationFrame(render);           // keeps going: the waves move behind it
        const vw = page.clientWidth, vh = page.clientHeight, pageBox = page.getBoundingClientRect();
        const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
          canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        }
        // the copy of what is behind, at half size (the glass softens it anyway)
        const cw = Math.ceil(vw / 2), ch = Math.ceil(vh / 2);
        if (behind.width !== cw || behind.height !== ch) { behind.width = cw; behind.height = ch; }
        b2d.setTransform(cw / vw, 0, 0, ch / vh, 0, 0);
        b2d.fillStyle = '#dcdee8';
        b2d.fillRect(0, 0, vw, vh);
        const b = backdrop.getBoundingClientRect();
        if (b.width && backdrop.width) b2d.drawImage(backdrop, b.left - pageBox.left, b.top - pageBox.top, b.width, b.height);
        if (logoImage) {
          const r = icon.getBoundingClientRect();
          b2d.drawImage(logoImage, r.left - pageBox.left, r.top - pageBox.top, r.width, r.height);
        }
        const reels = page.querySelector('.oc-reels');           // the circling reels are behind it too
        if (reels && reels.dataset.on === '1' && reels.width) b2d.drawImage(reels, 0, 0, vw, vh);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, behind);

        const a = s.angle * Math.PI / 180;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.uRes, vw, vh);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform2f(u.uApex, s.apex[0], s.apex[1]);
        gl.uniform2f(u.uDir, Math.cos(a), -Math.sin(a));
        gl.uniform3f(u.uRing, s.ring[0], s.ring[1], s.ring[2]);
        gl.uniform1f(u.uTip, 14 * s.k);                   // the rounded point, as in the drawing
        gl.uniform1f(u.uH, Math.min(Math.max(s.ring[2] * 0.06, 12), 34));   // glass thickness, like Start Now's
        gl.uniform1f(u.uAmount, s.amount);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        drawn = true;
      }
      let stillAt = -1e9;
      const onMove = e => {
        if (!icon.coneGlass || icon.coneGlass.amount <= 0.001) { if (!frame) frame = requestAnimationFrame(render); return; }
        const now = performance.now();
        if ((e.detail && e.detail.settled) || now - stillAt >= 33) { stillAt = now; snapshot(); }   // (only while the glass shows)
        if (!frame) frame = requestAnimationFrame(render);
      };
      document.addEventListener('opticore:logomove', onMove);
      icon.coneGlassReady = true;

      return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('opticore:logomove', onMove);
        icon.coneGlassReady = false;
        canvas.remove();
      };
    }
    // after initWaveBackground, so each frame the waves are drawn before they are copied
    cleanups.push(run('cone', () => initConeGlass(document.querySelector('.oc-icon'), document.getElementById('waveCanvas'))));

    // ------------------------------------------------------------ script block 6

    /**
     * The reels: one continuous band of 8 video panels lying flat on the sky-blue ring, bent along its
     * curve, with glowing edges and thin glowing dividers (after the reference site). It is drawn on its
     * own canvas between the logo and the glass cone (which refracts it), and it is trimmed to the sky-
     * blue part only: inside the logo's circle, outside the purple crescent and the centre hole.
     * When the scroll reaches the zoomed-in hold (frame 48) the band slides in from the right edge of
     * the screen on its own, then keeps circling anticlockwise by itself (about a turn a minute); the
     * scroll does not drive it. Towards the end of the scroll (frames 145-205) it fades out with the
     * scroll. Scrolling back above frame 48 sends it back out to the right. Returns a cleanup function.
     */
    /**
     * The sample video clips, shared by the reels and the video swarm so each clip is decoded only once.
     * Free stock from Mixkit, small 360p files; their server allows use in WebGL (CORS). Each user says
     * when it needs them (use(key, on)); they play while anyone does, and pause when no one does.
     */
    function ocClipPool(list) {
      // each list from the CMS has its own pool; a part whose list is empty shares the built-in clips' pool
      const key = list && VIDEOS[list] && VIDEOS[list].length ? list : 'default';
      ocClipPool.pools = ocClipPool.pools || {};
      if (ocClipPool.pools[key]) return ocClipPool.pools[key];
      const INFO = key !== 'default' ? VIDEOS[key] : null;     // (title and description of each video: the CMS's)
      const SOURCES = key !== 'default' ? VIDEOS[key].map(v => v.url)
        : [1164, 1610, 2119, 3134, 4883, 5016, 9816, 34563].map(id => `https://assets.mixkit.co/videos/${id}/${id}-360.mp4`);
      // The graphics read at most 8 videos at once, so at most 8 players exist. With more videos than that, the players
      // take turns: roll(slot) gives a player the next video in the list (see initLogoReels and initVideoSwarm).
      const SLOTS = Math.min(SOURCES.length, 8);
      const videos = SOURCES.slice(0, SLOTS).map(src => {
        const video = document.createElement('video');
        Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
        video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
        video.preload = 'none';             // (the clips are fetched by load(), once the scroll is close to needing them)
        video.dataset.src = src;
        return video;
      });
      const users = new Set();
      let loaded = false;
      const slotVideo = videos.map((_, i) => i);           // which video each player has now (an index into SOURCES)
      let cursor = SLOTS;                                  // the next video to roll in
      const roll = slot => {
        if (SOURCES.length <= SLOTS || !loaded) return false;
        let next = cursor % SOURCES.length, tries = 0;
        while (slotVideo.includes(next) && tries++ < SOURCES.length) next = (next + 1) % SOURCES.length;
        cursor = next + 1;
        slotVideo[slot] = next;
        const video = videos[slot];
        video.src = SOURCES[next];                         // (the player's last picture stays in its texture until the new one has one)
        if (users.size > 0) video.play().catch(() => {});
        return true;
      };
      const load = () => {
        if (loaded) return;
        loaded = true;
        videos.forEach(v => { v.preload = 'auto'; v.src = v.dataset.src; if (users.size > 0) v.play().catch(() => {}); });
      };
      const use = (key, on) => {
        if (on) load();
        const was = users.size > 0;
        if (on) users.add(key); else users.delete(key);
        const now = users.size > 0;
        if (now !== was) videos.forEach(v => { if (now) v.play().catch(() => {}); else v.pause(); });
      };
      return (ocClipPool.pools[key] = {
        videos, use, load, roll, rolling: SOURCES.length > SLOTS, active: () => users.size > 0,
        videoAt: slot => slotVideo[slot],                  // which video (index in the list) a player has now
        info: slot => (INFO ? INFO[slotVideo[slot]] || null : null),
      });
    }

    /**
     * The title and description of the reel under the pointer (or a touched reel), at the top left of the page:
     * bare text whose lines rise out from behind a mask with a soft blur. Moving to another reel (after a short
     * pause, so a pointer only passing over a reel does not make it flicker) the old text rises away as the new
     * text comes up; leaving the reels, the text rises away and is gone. Written with textContent only.
     */
    function createReelCaption(before) {
      const root = document.createElement('div');
      root.className = 'oc-caption';
      root.setAttribute('aria-live', 'polite');
      before.before(root);
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const EASE_IN = 'cubic-bezier(0.22, 1, 0.36, 1)', EASE_OUT = 'cubic-bezier(0.5, 0, 0.75, 0)';
      const PAUSE = 150;                                   // ms the pointer must stay on a reel before its text shows
      let shownKey = -1, current = null, pendingKey = -2, pendingSince = 0;

      const line = (tag, className, text) => {
        const clip = document.createElement('div'); clip.className = 'oc-cap-clip';
        const inner = document.createElement(tag); inner.className = className; inner.textContent = text;
        clip.appendChild(inner);
        return { clip, inner };
      };
      const make = info => {
        const item = document.createElement('div'); item.className = 'oc-cap-item';
        item.lines = [];
        if (info.title) { const l = line('h2', 'oc-cap-title', info.title); item.append(l.clip); item.lines.push(l.inner); }
        if (info.description) { const l = line('p', 'oc-cap-desc', info.description); item.append(l.clip); item.lines.push(l.inner); }
        return item;
      };
      const play = (item, frames, options) => item.lines.map((el, i) => el.animate(frames, { ...options, delay: (options.delay || 0) + i * options.stagger, fill: 'both' }));
      const enter = (item, delay) => play(item, reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: 'translateY(105%)', opacity: 0, filter: 'blur(6px)' }, { transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' }],
        { duration: reduce ? 300 : 760, easing: EASE_IN, stagger: 110, delay });
      const leave = item => {
        const animations = play(item, reduce
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [{ transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' }, { transform: 'translateY(-105%)', opacity: 0, filter: 'blur(4px)' }],
          { duration: reduce ? 200 : 380, easing: EASE_OUT, stagger: 40 });
        const last = animations[animations.length - 1];
        if (last) last.onfinish = () => item.remove(); else item.remove();
      };
      const hide = () => { if (current) { leave(current); current = null; } shownKey = -1; };
      const show = (key, info) => {
        // (swapping: the new text starts a little after the old one has begun to rise away, so they barely overlap)
        const delay = current ? 140 : 0;
        if (current) leave(current);
        current = make(info);
        root.appendChild(current);
        enter(current, delay);
        shownKey = key;
      };
      return {
        // called every frame: key = which video is under the pointer (-1: none, or one without text), info = its text
        set(key, info) {
          if (key === shownKey) { pendingKey = -2; return; }
          if (key < 0) { pendingKey = -2; hide(); return; }
          const now = performance.now();
          if (key !== pendingKey) { pendingKey = key; pendingSince = now; return; }
          if (now - pendingSince >= PAUSE) { show(key, info); pendingKey = -2; }
        },
        destroy() { root.remove(); },
      };
    }

    function initLogoReels(icon) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      if (!page) return () => {};
      // sample clips (free stock from Mixkit, small 360p files; their server allows use in WebGL)
      const pool = ocClipPool('reels');
      // the clips start downloading with the first notches of scroll (the reels slide in at frame 48)
      const LOAD_AT = 6;
      const loadClips = () => {
        const state = icon.logoState;
        if (state && state.f >= LOAD_AT) { pool.load(); document.removeEventListener('opticore:logomove', loadClips); }
      };
      document.addEventListener('opticore:logomove', loadClips);
      cleanups.push(() => document.removeEventListener('opticore:logomove', loadClips));
      loadClips();
      const N = pool.videos.length;
      const TURN = 60;                                     // seconds per full turn
      const ENTER_AT = 48, FADE_FROM = 145, FADE_TO = 205; // video frames (see initLogoScroll)
      const LEAVE_BY = 24;                                 // going back, it fades out between frames 48 and 24

      const caption = createReelCaption(document.getElementById('startNow'));
      const canvas = document.createElement('canvas');
      canvas.className = 'oc-reels';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < N) return () => {};
      hero.after(canvas);                                  // above the logo, below the glass cone

      const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
      const fs = `
        precision highp float;
        uniform sampler2D uV0, uV1, uV2, uV3, uV4, uV5, uV6, uV7;
        uniform vec2 uRes, uC;
        uniform vec3 uHole, uCres;
        uniform float uDpr, uR, uIn, uHead, uLen, uAlpha, uTime;
        uniform vec2 uAspect[8];
        const float TAU = 6.2831853, ARC = 6.2831853 / 8.0;
        vec3 pick(int i, vec2 uv) {
          if (i == 0) return texture2D(uV0, uv).rgb;
          if (i == 1) return texture2D(uV1, uv).rgb;
          if (i == 2) return texture2D(uV2, uv).rgb;
          if (i == 3) return texture2D(uV3, uv).rgb;
          if (i == 4) return texture2D(uV4, uv).rgb;
          if (i == 5) return texture2D(uV5, uv).rgb;
          if (i == 6) return texture2D(uV6, uv).rgb;
          return texture2D(uV7, uv).rgb;
        }
        vec2 aspectOf(int i) {
          for (int k = 0; k < 8; k++) if (k == i) return uAspect[k];
          return vec2(1.0);
        }
        void main() {
          vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
          vec2 v = p - uC;
          float r = length(v);
          // the sky-blue part only: inside the logo's circle, outside the hole and the crescent
          float dOut = uR - r;
          float dHole = length(p - uHole.xy) - uHole.z;
          float dCres = length(p - uCres.xy) - uCres.z;
          float edge = min(dOut, min(dHole, dCres));
          if (edge < -1.0) { gl_FragColor = vec4(0.0); return; }
          float ang = atan(-v.y, v.x);                                   // anticlockwise, from the right
          float back = mod(uHead - ang, TAU);                            // 0 at the band's front end
          if (back > uLen + 1.0 / max(r, 1.0)) { gl_FragColor = vec4(0.0); return; }
          float slot = back / ARC;
          int slotNo = int(mod(floor(slot), 8.0));
          // (the band always has 8 panels, as in the demo; the videos repeat in order to fill them)
          int i = int(mod(float(slotNo), ${N}.0));
          float u = fract(slot);
          float t = clamp((r - uIn) / (uR - uIn), 0.0, 1.0);           // 0 inner, 1 outer (the top)
          // the clip fills its panel (cover), upright with its top facing outwards
          float panelW = ARC * (uIn + uR) * 0.5, panelH = uR - uIn;
          vec2 a = aspectOf(i);
          float k = max(panelW / a.x, panelH / a.y);
          vec2 uv = vec2(0.5 + (u - 0.5) * panelW / (a.x * k), 0.5 - (t - 0.5) * panelH / (a.y * k));
          vec3 col = pick(i, uv) * 0.92;
          // glowing edges along every border of the band, and thin glowing dividers between panels
          float ends = min(back, uLen - back) * r;                       // its two ends while it slides in
          float e = min(edge, ends);
          float div = min(u, 1.0 - u) * ARC * r;
          vec3 glowA = vec3(0.36, 0.86, 1.0), glowB = vec3(0.66, 0.46, 1.0);
          vec3 glowC = mix(glowA, glowB, 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.6));
          // (as on the site: a bright white-cyan core line with a wide coloured glow spilling inwards)
          float line = exp(-pow(e / 2.0, 2.0)), halo = exp(-e / 14.0), soft = exp(-e / 40.0);
          float dline = exp(-pow(div / 1.3, 2.0)), dhalo = exp(-div / 8.0);
          col = mix(col, glowC, clamp(halo * 0.7 + soft * 0.18 + dhalo * 0.45, 0.0, 1.0));
          col += vec3(0.9, 0.97, 1.0) * (line * 1.1 + dline * 0.8);
          col += glowC * (halo * 0.55 + dhalo * 0.3);
          float cover = smoothstep(-1.0, 0.6, edge) * smoothstep(-1.0, 0.6, ends) * uAlpha;
          gl_FragColor = vec4(min(col, 1.0) * cover, cover);
        }
      `;
      const program = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); canvas.remove(); return () => {}; }
        gl.attachShader(program, sh);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = name => gl.getUniformLocation(program, name);
      const U = {};
      for (const name of ['uRes', 'uC', 'uHole', 'uCres', 'uDpr', 'uR', 'uIn', 'uHead', 'uLen', 'uAlpha', 'uTime', 'uAspect'])
        U[name] = u(name);
      gl.clearColor(0, 0, 0, 0);

      // the clips: muted, looping and playing on their own (no controls); each feeds its own texture
      const aspects = new Float32Array(N * 2).fill(1);
      const clips = pool.videos.map((_, i) => {
        const video = pool.videos[i];                      // (shared with the video swarm)
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 40, 90, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(u('uV' + i), i);
        const clip = { video, tex, fresh: false, ready: false };
        const onData = () => {
          clip.ready = true; clip.fresh = true;
          aspects[i * 2] = video.videoWidth || 16; aspects[i * 2 + 1] = video.videoHeight || 9;
        };
        if (video.readyState >= 2) onData();
        video.addEventListener('loadeddata', onData);       // (again whenever the player is given another video)
        // only upload a new picture when the clip has one (not every screen frame)
        if (video.requestVideoFrameCallback) {
          const onFrame = () => { clip.fresh = true; video.requestVideoFrameCallback(onFrame); };
          video.requestVideoFrameCallback(onFrame);
        }
        return clip;
      });
      const setPlaying = on => pool.use('reels', on);

      // the band: s = how far its front end has travelled (degrees) from the screen's right edge
      // len = how much of the ring it covers behind its front end; its tail grows on round the hidden
      // (off-screen) side quickly, so the band soon closes into a full ring without the panels hurrying
      let s = 0, len = 0, edgeAt = 66, time = 0, last = performance.now(), frame = 0;
      // hovering a reel eases the circling to a stop and leaves only that reel playing, the others paused where they
      // are; leaving lets them all play again and the circling eases back up (about 0.3 s each way, as the user
      // chose). On touch screens a touch on a reel does the same and it stays so after the finger is lifted, until
      // a touch anywhere else (touching another reel switches to it), as the user asked
      let pointer = null, pinned = -1, hovered = -1, go = 1, geo = null;
      const reelAt = (cx, cy) => {                        // which clip is drawn at this point (viewport), or -1
        if (!geo) return -1;
        const box = page.getBoundingClientRect(), x = cx - box.left, y = cy - box.top;
        const vx = x - geo.x, vy = y - geo.y, r = Math.hypot(vx, vy);
        if (geo.r - r < 0 || Math.hypot(x - geo.hole[0], y - geo.hole[1]) < geo.holeR ||
            Math.hypot(x - geo.cres[0], y - geo.cres[1]) < geo.cresR) return -1;   // (the sky-blue part only)
        const TAU = Math.PI * 2, back = ((geo.head - Math.atan2(-vy, vx)) % TAU + TAU) % TAU;
        if (back > geo.len) return -1;                    // (not where the band is, while it slides in)
        return (Math.floor(back / (TAU / 8)) % 8) % N;     // (the band has 8 panels; the videos repeat to fill them)
      };
      const onTop = el => el && el.closest && el.closest('button, a, input, select, textarea, #serviceModal, .oc-svc');
      const onMove = e => {
        if (e.pointerType === 'touch') return;             // (touch: see onDown)
        pointer = onTop(e.target) ? null : [e.clientX, e.clientY];
      };
      const onDown = e => {
        if (e.pointerType !== 'touch') return;
        pinned = canvas.dataset.on && geo && geo.alpha > 0.1 && !onTop(e.target) ? reelAt(e.clientX, e.clientY) : -1;
      };
      const onOut = e => { if (!e.relatedTarget && e.pointerType !== 'touch') pointer = null; };   // (the mouse left the window)
      const onBlur = () => { pointer = null; };
      document.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerdown', onDown, { passive: true });
      document.addEventListener('pointerout', onOut, { passive: true });
      addEventListener('blur', onBlur);
      // With more videos than the 8 players, a panel is given the next video of the list once it has gone out of
      // sight (off the screen), so that the change is never seen: as the ring turns, the videos come round one
      // after another, in the CMS order. (With 8 videos or fewer nothing rolls.)
      const wasShown = new Array(N).fill(false);
      const rollHiddenChunks = (vw, vh) => {
        const ARC = Math.PI * 2 / 8, MARGIN = 50;
        for (let k = 0; k < N; k++) {
          let shown = false;
          for (let a = 0; a <= 8 && !shown; a++) {
            const back = (k + a / 8) * ARC;
            if (back > geo.len) break;                     // (the band has not grown to this panel yet)
            const ang = geo.head - back, c = Math.cos(ang), s = Math.sin(ang);
            for (let b = 0; b <= 4; b++) {
              const rr = geo.holeR + (geo.r - geo.holeR) * b / 4;
              const x = geo.x + rr * c, y = geo.y - rr * s;
              if (x > -MARGIN && x < vw + MARGIN && y > -MARGIN && y < vh + MARGIN) { shown = true; break; }
            }
          }
          if (wasShown[k] && !shown) pool.roll(k);
          wasShown[k] = shown;
        }
      };
      const showOnly = h => {                              // only clip h plays (or, with -1, all of them again)
        pool.videos.forEach((v, i) => {
          const play = h < 0 ? pool.active() : i === h;
          if (play && v.paused) v.play().catch(() => {});
          else if (!play && !v.paused) v.pause();
        });
      };
      function render(now) {
        frame = requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        time += dt;
        const st = icon.logoState;
        const f = st ? st.f : 0;
        const want = f >= ENTER_AT;
        const visible = canvas.dataset.on && geo && geo.alpha > 0.1;
        if (!visible) pinned = -1;                         // (scrolled away: a touched reel is let go)
        const h = !visible ? -1 : pointer ? reelAt(pointer[0], pointer[1]) : pinned;
        if (h !== hovered || h >= 0) showOnly(h);       // (kept up while hovering, so nothing else restarts the others)
        hovered = h;
        const text = h >= 0 ? pool.info(h) : null;       // (the CMS's title and description of the reel under the pointer)
        caption.set(text && (text.title || text.description) ? pool.videoAt(h) : -1, text);
        go += ((h >= 0 ? 0 : 1) - go) * Math.min(dt / 0.1, 1);   // (eases to a stop, or back up to speed)
        if (Math.abs(go - (h >= 0 ? 0 : 1)) < 0.002) go = h >= 0 ? 0 : 1;
        if (want) {
          if (s === 0 && st) {
            // the band starts where the ring's inner edge meets the right edge of the screen, so its
            // starting cut lies wholly off screen (no uncovered blue beside it); a little past it, for the glow
            const inner = st.r * 356.5 / 679;
            edgeAt = Math.acos(Math.max(-1, Math.min(1, (page.clientWidth - st.x) / inner))) * 180 / Math.PI - 4;
          }
          const slide = 200 * (1 - s / 250);               // slides in quickly, easing into the slow turn
          s += Math.max(360 / TURN, s < 360 ? slide : 0) * dt * go;
          len = Math.min(360, Math.max(len + 200 * dt, s));
        } else if (s > 0) {
          // going back: the band stays whole (still covering the sky-blue as the ring zooms out and its
          // right side comes on screen) and fades out with the scroll; once gone, the next arrival slides
          // in from the right edge again
          if (f <= LEAVE_BY) s = len = 0;
          else s += (360 / TURN) * dt * go;                // (keeps turning while it fades)
        }
        const fade = 1 - Math.min(Math.max((f - FADE_FROM) / (FADE_TO - FADE_FROM), 0), 1);
        const leave = Math.min(Math.max((f - LEAVE_BY) / (ENTER_AT - LEAVE_BY), 0), 1);
        const alpha = s > 0 ? fade * fade * (3 - 2 * fade) * leave * leave * (3 - 2 * leave) : 0;
        const on = alpha > 0.002 && st;
        setPlaying(!!on);
        canvas.dataset.on = on ? '1' : '';
        if (!on) { geo = null; if (canvas.width) { gl.clear(gl.COLOR_BUFFER_BIT); } return; }

        const vw = page.clientWidth, vh = page.clientHeight;
        const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
          canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        }
        clips.forEach((c, i) => {
          if (!c.ready || (!c.fresh && c.video.requestVideoFrameCallback)) return;
          if (pool.rolling && c.video.readyState < 2) return;   // (a player that has just been given another video keeps its last picture)
          c.fresh = false;
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, c.tex);
          try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.video); } catch (e) { c.ready = false; }
        });
        // where the hole and the crescent are now (they turn with the scroll, round the ring's centre)
        const k = st.r / 679, a = -st.spin * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const place = (ux, uy) => { const X = ux - 702, Y = uy - 703; return [st.x + (X * ca - Y * sa) * k, st.y + (X * sa + Y * ca) * k]; };
        const hole = place(722, 702.5), cres = place(920, 700);
        geo = { x: st.x, y: st.y, r: st.r, hole, holeR: 356.5 * k, cres, cresR: 523 * k,
                head: (edgeAt + s) * Math.PI / 180, len: len * Math.PI / 180, alpha };   // (for finding the hovered reel)
        if (pool.rolling) rollHiddenChunks(vw, vh);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(U.uRes, vw, vh);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform2f(U.uC, st.x, st.y);
        gl.uniform1f(U.uR, st.r);
        gl.uniform1f(U.uIn, 356.5 * k);
        gl.uniform3f(U.uHole, hole[0], hole[1], 356.5 * k);
        gl.uniform3f(U.uCres, cres[0], cres[1], 523 * k);
        gl.uniform1f(U.uHead, (edgeAt + s) * Math.PI / 180);
        gl.uniform1f(U.uLen, len * Math.PI / 180);
        gl.uniform1f(U.uAlpha, alpha);
        gl.uniform1f(U.uTime, time);
        gl.uniform2fv(U.uAspect, aspects);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      frame = requestAnimationFrame(render);

      return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerdown', onDown);
        document.removeEventListener('pointerout', onOut);
        removeEventListener('blur', onBlur);
        if (hovered >= 0) showOnly(-1);
        pool.use('reels', false);
        caption.destroy();
        canvas.remove();
      };
    }
    cleanups.push(run('reels', () => initLogoReels(document.querySelector('.oc-icon'))));

    // ------------------------------------------------------------ script block 7

    /**
     * The service buttons: six round glass buttons with icons, on an arc on the purple ring, after the
     * user's sample. They are Start Now's own glass (initLiquidButton, round, with an icon): the same
     * look, hover, press, drag and wobble. When the scroll reaches the stable state (the end of the logo
     * animation, frame 205) they form one by one, left to right, each like a drop of glass, then its
     * icon and label fade in. Scrolling back up fades them out together; while the centre circle grows
     * it covers them. A click dispatches `opticore:service` (detail: { service, label }) until real
     * links exist. Returns a cleanup function.
     */
    function initServiceIcons(icon, backdrop) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const start = document.getElementById('startNow');
      if (!page || !start) return () => {};
      const ICONS = {"fast-forward": "data:image/png;base64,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", "layers": "data:image/png;base64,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", "megaphone": "data:image/png;base64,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", "code": "data:image/png;base64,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", "cube": "data:image/png;base64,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", "building": "data:image/png;base64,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"};
      const BUILT_IN = [
        { id: 'video-motion', label: 'Video &\nMotion', icon: 'fast-forward' },
        { id: 'creative-design', label: 'Creative\nDesign', icon: 'layers' },
        { id: 'digital-marketing', label: 'Digital\nMarketing', icon: 'megaphone' },
        { id: 'web-app', label: 'Web &\nApp', icon: 'code' },
        { id: '3d-visualization', label: '3D\nVisualization', icon: 'cube' },
        { id: 'real-estate-media', label: 'Real Estate\nMedia', icon: 'building' },
      ];
      // The buttons are the CMS's active categories that have an icon (Website > Categories), in the CMS order: each
      // with its name and its Lucide icon, drawn in the gradient of the original six icons (measured from them: light
      // lavender at the top to purple at the bottom, strokes 1.5 on Lucide's 24 grid). With none, the built-in six.
      // A name of more than one word and over 10 characters is split into two balanced lines, as the original labels were.
      const twoLines = text => {
        const t = String(text).trim().replace(/\s+/g, ' ');
        if (t.length <= 10 || !t.includes(' ')) return t;
        let at = -1, best = Infinity;
        for (let i = 0; i < t.length; i++) if (t[i] === ' ' && Math.abs(i - (t.length - i - 1)) < best) { best = Math.abs(i - (t.length - i - 1)); at = i; }
        return t.slice(0, at) + '\n' + t.slice(at + 1);
      };
      const GRADIENT = [[0, '#b8b6e6'], [0.34, '#a791e8'], [0.67, '#956be8'], [1, '#8851ea']];
      const lucideImage = markup => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="url(#g)" ' +
        'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="22">' +
        GRADIENT.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + '</linearGradient></defs>' + markup + '</svg>');
      const fromCms = (Array.isArray(services) ? services : []).filter(s => s && s.slug && s.label && s.svg)
        .map(s => ({ id: s.slug, label: twoLines(s.label), image: lucideImage(s.svg) }));
      const SERVICES = fromCms.length ? fromCms : BUILT_IN;
      // layout measured from the sample: an arc centred on the ball, 21.5 degrees apart, each in the
      // middle of the purple ring's thickness; buttons 13% of the ring's radius across (at least 44 px)
      const STEP = 21.5, SIZE = 0.13, FONT = 0.023, MIN_SIZE = 44, MIN_FONT = 11;
      // they come one scroll notch before the stable state (a notch is ~6.9 frames of the final move
      // there), and follow the logo while it finishes settling; ms between buttons
      const STABLE = 197.5, GAP = 150;

      const box = document.createElement('div');
      box.className = 'oc-services';
      const items = SERVICES.map(svc => {
        const wrap = document.createElement('div');
        wrap.className = 'oc-svc';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lg-btn oc-svc-btn';
        btn.setAttribute('aria-label', svc.label.replace('\n', ' '));
        btn.tabIndex = -1;
        const img = document.createElement('img');
        img.className = 'oc-svc-icon';
        img.alt = ''; img.draggable = false;
        img.src = svc.image || ICONS[svc.icon];
        btn.appendChild(img);
        const label = document.createElement('span');
        label.className = 'oc-svc-label';
        label.setAttribute('aria-hidden', 'true');
        label.textContent = svc.label;
        wrap.append(btn, label);
        box.appendChild(wrap);
        btn.style.opacity = '0';                           // (asleep until it forms)
        wrap.style.opacity = '0';
        // pressed or dragged, it comes to the front; back once its wobble has settled
        let lower = 0;
        btn.addEventListener('pointerdown', () => { clearTimeout(lower); wrap.style.zIndex = '2'; });
        const settle = () => { clearTimeout(lower); lower = setTimeout(() => { wrap.style.zIndex = ''; }, 2500); };
        btn.addEventListener('pointerup', settle);
        btn.addEventListener('pointercancel', settle);
        btn.addEventListener('click', () => document.dispatchEvent(new CustomEvent('opticore:service',
          { detail: { service: svc.id, label: svc.label.replace('\n', ' ') } })));
        return { wrap, btn, x: 0, y: 0, d: 0, covered: false };
      });
      start.before(box);                                   // above the logo and its layers, below Start Now
      // On phones the six buttons keep the page's CSS glass (the same fallback a browser without WebGL gets): six more
      // WebGL layers would put the page over a phone's limit on live WebGL contexts, which drops the oldest ones.
      const stops = items.map(it => (PHONE ? null : initLiquidButton(it.btn, backdrop, { round: true, icon: true })));

      // where they sit: from the logo's current place (the ring, the turned hole and crescent, the ball)
      function layout(st) {
        const k = st.r / 679, a = -st.spin * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const place = (ux, uy) => { const X = ux - 702, Y = uy - 703; return [st.x + (X * ca - Y * sa) * k, st.y + (X * sa + Y * ca) * k]; };
        const ball = place(830, 687), hole = place(722, 702.5), cres = place(920, 700);
        // how far along a ray from the ball it leaves a circle it starts inside
        const exit = (c, rr, d) => {
          const mx = ball[0] - c[0], my = ball[1] - c[1], b = mx * d[0] + my * d[1];
          return -b + Math.sqrt(Math.max(b * b - (mx * mx + my * my - rr * rr), 0));
        };
        const d = Math.max(MIN_SIZE, st.r * SIZE), fs = Math.max(MIN_FONT, st.r * FONT) * Math.max(1, d / (st.r * SIZE));
        items.forEach((it, i) => {
          const ang = (90 + ((items.length - 1) / 2 - i) * STEP) * Math.PI / 180, dir = [Math.cos(ang), -Math.sin(ang)];
          const inner = exit(hole, 356.5 * k, dir);
          const outer = Math.min(exit(cres, 523 * k, dir), exit([st.x, st.y], st.r, dir));
          const t = (inner + outer) / 2;
          it.x = ball[0] + dir[0] * t; it.y = ball[1] + dir[1] * t; it.d = d;
          it.wrap.style.left = it.x + 'px';
          it.wrap.style.top = it.y + 'px';
          it.wrap.style.setProperty('--d', d + 'px');
          it.wrap.style.setProperty('--fs', fs.toFixed(1) + 'px');
        });
      }

      let shown = false, timers = [], frame = 0;
      const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
      function reveal(it) {
        (it.done || []).forEach(clearTimeout);
        it.leaving = false;
        it.covered = false;
        it.wrap.style.transition = '';
        it.wrap.style.opacity = '1';
        it.wrap.style.visibility = '';
        it.btn.style.opacity = '';
        it.btn.tabIndex = 0;
        if (it.btn.lgForm) it.btn.lgForm();                // forms like a drop of glass
        it.wrap.classList.add('on');                        // then its icon and label fade in (CSS delays)
      }
      // leaving: one by one, right to left (the reverse of how they came), each un-forming: its icon and
      // label fade first, then the glass shrinks back into a small bright drop and is gone
      function leave(it) {
        if (it.leaving || !it.wrap.classList.contains('on')) return;
        it.leaving = true;
        it.wrap.classList.remove('on');
        it.btn.tabIndex = -1;
        if (document.activeElement === it.btn) it.btn.blur();
        if (it.btn.lgUnform && it.btn.style.opacity !== '0') it.btn.lgUnform();
        it.done = [
          setTimeout(() => { it.wrap.style.transition = 'opacity .12s ease'; it.wrap.style.opacity = '0'; }, 240),
          setTimeout(() => { it.btn.style.opacity = '0'; it.leaving = false; it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = ''; }, 380),
        ];
      }
      function hideAll() {
        clearTimers();
        [...items].reverse().forEach((it, n) => timers.push(setTimeout(() => leave(it), n * GAP)));
      }
      function tick() {
        frame = requestAnimationFrame(tick);
        const st = icon.logoState;
        const f = st ? st.f : 0;
        const inState = f >= STABLE;
        if (inState && !shown) {
          shown = true;
          clearTimers();
          layout(st);
          items.forEach((it, i) => timers.push(setTimeout(() => reveal(it), i * GAP)));
        } else if (!inState && shown) {
          shown = false;
          hideAll();
        }
        if (!shown) {
          // leaving: they stay on the logo (moving with it, trimmed to its circle) until they are gone,
          // and a fast scroll back (more than a notch further) sends the rest away at once
          const visible = items.filter(it => it.wrap.style.opacity !== '0');
          if (!visible.length || !st) return;
          if (f < STABLE - 7) { clearTimers(); items.forEach(leave); }
          layout(st);
          const pageBox = page.getBoundingClientRect(), iconBox = icon.getBoundingClientRect();
          const cx = iconBox.left + iconBox.width / 2 - pageBox.left, cy = iconBox.top + iconBox.height / 2 - pageBox.top, R = iconBox.width / 2;
          visible.forEach(it => {
            const half = it.d * 3.1, mx = cx - (it.x - half), my = cy - (it.y - half);
            const m = `radial-gradient(circle ${R.toFixed(1)}px at ${mx.toFixed(1)}px ${my.toFixed(1)}px, #000 ${(R - 0.5).toFixed(1)}px, transparent ${(R + 0.5).toFixed(1)}px)`;
            it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = m;
          });
          return;
        }
        if (f < 205.01) layout(st);                          // (still settling: they move with it)
        // the growing centre circle covers them: hide whatever lies inside it
        const ballEl = icon.querySelector('.oc-ball');
        const b = ballEl && f > 205.01 ? ballEl.getBoundingClientRect() : null;
        const pageBox = page.getBoundingClientRect();
        items.forEach(it => {
          if (!b) {
            if (it.wrap.style.maskImage) it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = '';
            if (it.covered) { it.covered = false; it.wrap.style.visibility = ''; it.btn.style.opacity = ''; }
            return;
          }
          const cx = b.left + b.width / 2 - pageBox.left, cy = b.top + b.height / 2 - pageBox.top, R = b.width / 2;
          const far = Math.hypot(it.x - cx, it.y - cy);
          const reach = it.d * 1.6;                          // the button with its label below it
          if (far + reach < R) {                             // wholly covered: put it to sleep
            if (!it.covered) { it.covered = true; it.wrap.style.visibility = 'hidden'; it.btn.style.opacity = '0'; }
            return;
          }
          if (it.covered) { it.covered = false; it.wrap.style.visibility = ''; if (it.wrap.classList.contains('on')) it.btn.style.opacity = ''; }
          if (far - reach * 2 > R) {                         // well clear of it
            if (it.wrap.style.maskImage) it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = '';
            return;
          }
          const half = it.d * 3.1;                           // (the item's box is 6.2 button widths)
          const mx = cx - (it.x - half), my = cy - (it.y - half);
          const m = `radial-gradient(circle ${R.toFixed(1)}px at ${mx.toFixed(1)}px ${my.toFixed(1)}px, transparent ${(R - 0.5).toFixed(1)}px, #000 ${(R + 0.5).toFixed(1)}px)`;
          it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = m;
        });
      }
      frame = requestAnimationFrame(tick);
      const onResize = () => { if (shown && icon.logoState) layout(icon.logoState); };
      addEventListener('resize', onResize);
      // everything starting over (initLogoScroll): gone at once, with no un-forming
      const onRestart = () => {
        clearTimers(); shown = false;
        items.forEach(it => {
          (it.done || []).forEach(clearTimeout);
          it.leaving = false; it.covered = false;
          it.wrap.classList.remove('on');
          it.wrap.style.transition = 'none'; it.wrap.style.opacity = '0'; it.wrap.style.visibility = '';
          it.wrap.style.webkitMaskImage = it.wrap.style.maskImage = '';
          it.btn.style.opacity = '0'; it.btn.tabIndex = -1;
          if (document.activeElement === it.btn) it.btn.blur();
        });
      };
      document.addEventListener('opticore:restart', onRestart);

      return function destroy() {
        cancelAnimationFrame(frame);
        clearTimers();
        removeEventListener('resize', onResize);
        stops.forEach(stop => stop && stop());
        box.remove();
      };
    }
    cleanups.push(run('icons', () => initServiceIcons(document.querySelector('.oc-icon'), document.getElementById('waveCanvas'))));

    // ------------------------------------------------------------ script block 8

    /**
     * The video swarm: a mosaic of rounded video tiles with even gaps, filling the screen behind the
     * logo (between the background and the logo), after the user's sample. It is endless and random:
     * columns of random widths, each split into one to three tiles of random heights, are made at the
     * right as they are needed and dropped at the left, while the whole mosaic drifts slowly right to
     * left (about 40 px/s). It arrives with the service buttons (from the right edge, easing into the
     * drift) and leaves with them: its tiles fade out one after another from the right side towards
     * the left (all at once on a fast scroll back). Tiles play the shared sample clips (ocClipPool).
     * Sizes scale with the screen. Returns a cleanup function.
     */
    function initVideoSwarm(icon) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      if (!page) return () => {};
      const SPEED = 40;                                    // drift, px per second (right to left)
      const ARRIVE = 1.2;                                  // seconds for the left-to-right fade-in sweep to finish
      const STABLE = 197.5;                                // same moment as the service buttons
      const LEAVE = 0.9, FADE = 0.3;                       // seconds: the right-to-left sweep, each tile's fade

      const canvas = document.createElement('canvas');
      canvas.className = 'oc-swarm';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 8) return () => {};
      page.prepend(canvas);                                // behind the logo, above the background

      const vs = `
        attribute vec2 aPos, aLocal, aHalf, aUv;
        attribute float aTex, aAlpha;
        uniform vec2 uRes;
        varying vec2 vLocal, vHalf, vUv;
        varying float vTex, vAlpha;
        void main() {
          vLocal = aLocal; vHalf = aHalf; vUv = aUv; vTex = aTex; vAlpha = aAlpha;
          gl_Position = vec4(aPos / uRes * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
        }`;
      const fs = `
        precision mediump float;
        uniform sampler2D uV0, uV1, uV2, uV3, uV4, uV5, uV6, uV7;
        uniform float uRadius;
        varying vec2 vLocal, vHalf, vUv;
        varying float vTex, vAlpha;
        vec3 pick(float i, vec2 uv) {
          if (i < 0.5) return texture2D(uV0, uv).rgb;
          if (i < 1.5) return texture2D(uV1, uv).rgb;
          if (i < 2.5) return texture2D(uV2, uv).rgb;
          if (i < 3.5) return texture2D(uV3, uv).rgb;
          if (i < 4.5) return texture2D(uV4, uv).rgb;
          if (i < 5.5) return texture2D(uV5, uv).rgb;
          if (i < 6.5) return texture2D(uV6, uv).rgb;
          return texture2D(uV7, uv).rgb;
        }
        void main() {
          // a rounded rectangle, with a soft one-pixel edge
          vec2 q = abs(vLocal) - vHalf + uRadius;
          float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
          float a = clamp(0.5 - d, 0.0, 1.0) * vAlpha;
          gl_FragColor = vec4(pick(vTex, vUv) * a, a);
        }`;
      const program = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); canvas.remove(); return () => {}; }
        gl.attachShader(program, sh);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      const STRIDE = 10;                                   // floats per vertex
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      [['aPos', 2, 0], ['aLocal', 2, 2], ['aHalf', 2, 4], ['aUv', 2, 6], ['aTex', 1, 8], ['aAlpha', 1, 9]].forEach(([name, n, off]) => {
        const loc = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4);
      });
      const uRes = gl.getUniformLocation(program, 'uRes'), uRadius = gl.getUniformLocation(program, 'uRadius');
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);

      // the swarm's own clips, each with its own texture here (only refreshed when the clip has a new picture)
      const pool = ocClipPool('swarm');
      // they start downloading with the first notches of scroll, as the reels' do (the swarm comes in at frame 197.5)
      const loadSwarmClips = () => {
        const state = icon.logoState;
        if (state && state.f >= 6) { pool.load(); document.removeEventListener('opticore:logomove', loadSwarmClips); }
      };
      document.addEventListener('opticore:logomove', loadSwarmClips);
      cleanups.push(() => document.removeEventListener('opticore:logomove', loadSwarmClips));
      loadSwarmClips();
      const clips = pool.videos.map((video, i) => {
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 30, 90, 255]));
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
          gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.uniform1i(gl.getUniformLocation(program, 'uV' + i), i);
        const clip = { video, tex, fresh: true, aspect: 16 / 9, swappedAt: 0 };
        const onData = () => { clip.aspect = (video.videoWidth || 16) / (video.videoHeight || 9); clip.fresh = true; };
        if (video.readyState >= 2) onData();
        video.addEventListener('loadeddata', onData);       // (again whenever the player is given another video)
        if (video.requestVideoFrameCallback) {
          const onFrame = () => { clip.fresh = true; video.requestVideoFrameCallback(onFrame); };
          video.requestVideoFrameCallback(onFrame);
        }
        return clip;
      });

      // ---- the mosaic: columns in "world" x (it drifts left as the view moves right) ----
      let columns = [], worldRight = 0, view = 0, recent = [];
      let unit = 1, gap = 8, radius = 20, vw = 1, vh = 1;
      const rand = (a, b) => a + Math.random() * (b - a);
      const pickClip = () => {                             // random, but not the same as the last two
        // (with only one or two videos there is nothing else to pick: remember at most one fewer than there are)
        const memory = Math.min(2, clips.length - 1);
        // (when videos roll through the players, a player still loading its new video is not picked)
        const ok = i => !pool.rolling || clips[i].video.readyState >= 2;
        let c, tries = 0; do { c = Math.floor(Math.random() * clips.length); } while ((recent.includes(c) || !ok(c)) && ++tries < 60);
        recent.push(c); if (recent.length > memory) recent.shift();
        return c;
      };
      // With more videos than the 8 players, a player that no tile uses any more (all its tiles have drifted off the
      // left) is given the next video of the list; tiles made after that may show it. So over time every video of
      // the list comes round, in the CMS order. (With 8 videos or fewer nothing rolls.)
      const rollFreePlayers = () => {
        const used = new Set();
        columns.forEach(col => col.tiles.forEach(t => used.add(t.clip)));
        const now = performance.now();
        clips.forEach((c, i) => {
          if (used.has(i) || now - c.swappedAt < 8000) return;
          if (pool.roll(i)) c.swappedAt = now;
        });
      };
      function measure() {
        vw = page.clientWidth; vh = page.clientHeight;
        unit = Math.sqrt(vw * vh);                         // sizes scale with the screen
        gap = Math.max(5, unit * 0.011);
        radius = Math.max(10, unit * 0.025);
      }
      // card shapes measured from the user's sample (width x height, in a 1600 x 897 image)
      const CARDS = [[358, 356], [357, 220], [142, 224], [306, 480], [184, 130], [296, 408],
                     [155, 146], [276, 276], [293, 148], [218, 230], [503, 236]];
      const SAMPLE = Math.sqrt(1600 * 897);                // the sample's own size, to scale them by
      function addColumn() {
        // a column as wide as one of the sample cards, filled top to bottom with cards that each take
        // the proportions of a random sample card (so none is ever longer than the sample's)
        const base = CARDS[Math.floor(Math.random() * CARDS.length)];
        const w = base[0] / SAMPLE * unit;
        const tiles = [];
        let y = -rand(0, 0.45) * (w * base[1] / base[0]);   // (the top runs off the screen a little, at random)
        let first = true;
        while (y < vh) {
          const card = first ? base : CARDS[Math.floor(Math.random() * CARDS.length)];
          first = false;
          const h = w * card[1] / card[0];
          tiles.push({ y, h, clip: pickClip(), fadeAt: 0 });
          y += h + gap;
        }
        columns.push({ x: worldRight, w, tiles });
        worldRight += w + gap;
        if (pool.rolling) rollFreePlayers();
      }
      function reset() {
        measure();
        columns = []; worldRight = 0; view = 0; recent = [];
      }

      // ---- phases: off, in (arriving), on, out (leaving) ----
      let phase = 'off', since = 0, last = performance.now(), frame = 0, arrivedAt = 0;
      let verts = new Float32Array(0);
      const ease = t => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
      function render(now) {
        frame = requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const st = icon.logoState, f = st ? st.f : 0;
        const want = f >= STABLE;
        if (want && (phase === 'off' || phase === 'out')) {
          if (phase === 'off') reset();
          else columns.forEach(c => c.tiles.forEach(t => { t.fadeAt = 0; }));   // came back before it had gone
          if (phase === 'off') { since = 0; arrivedAt = now / 1000; }
          phase = since >= ARRIVE ? 'on' : 'in';
        } else if (!want && (phase === 'in' || phase === 'on')) {
          phase = 'out';
          // fade one after another from the right side towards the left
          const shift = 0;
          columns.forEach(c => {
            const sx = c.x - view + shift + c.w / 2;
            const delay = Math.min(Math.max(1 - sx / vw, 0), 1) * LEAVE;
            c.tiles.forEach(t => { t.fadeAt = now / 1000 + delay; });
          });
        }
        if (phase === 'out' && f < STABLE - 7)             // a fast scroll back: the rest go at once
          columns.forEach(c => c.tiles.forEach(t => { if (t.fadeAt > now / 1000) t.fadeAt = now / 1000; }));
        pool.use('swarm', phase !== 'off');
        canvas.dataset.on = phase !== 'off' ? '1' : '';
        if (phase === 'off') return;

        since += dt;
        if (phase === 'in' && since >= ARRIVE) phase = 'on';
        view += SPEED * dt;                                // the drift (right to left on screen)
        const shift = 0;                                   // (arriving: no slide; the tiles fade in where they are)
        // make columns as they are needed at the right, drop those gone past the left
        while (worldRight - view + shift < vw * 1.15) addColumn();
        while (columns.length && columns[0].x + columns[0].w - view + shift < -vw * 0.1) columns.shift();

        const dpr = Math.min(devicePixelRatio || 1, 1.5);
        if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
          canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        }
        clips.forEach((c, i) => {
          if (!c.fresh || c.video.readyState < 2) return;
          c.fresh = !c.video.requestVideoFrameCallback;
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, c.tex);
          try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.video); } catch (e) { /* not ready */ }
        });

        // one quad per visible tile
        let count = 0, alive = 0;
        const t = now / 1000;
        const need = columns.reduce((n, c) => n + c.tiles.length, 0) * 6 * STRIDE;
        if (verts.length < need) verts = new Float32Array(need * 2);
        for (const c of columns) {
          const x0 = c.x - view + shift;
          if (x0 > vw || x0 + c.w < 0) continue;
          for (const tile of c.tiles) {
            // arriving: they fade in one after another from the right side towards the left; tiles
            // further left come in later (tiles made later, off the right edge, are already in)
            const sx = 1 - Math.min(Math.max((x0 + c.w / 2) / vw, 0), 1);
            const inA = Math.min(Math.max((t - arrivedAt - sx * LEAVE) / FADE, 0), 1);
            const alpha = inA * (tile.fadeAt ? 1 - Math.min(Math.max((t - tile.fadeAt) / FADE, 0), 1) : 1);
            if (alpha <= 0) continue;
            alive++;
            if (tile.y > vh || tile.y + tile.h < 0) continue;
            const cx = x0 + c.w / 2, cy = tile.y + tile.h / 2, hx = c.w / 2, hy = tile.h / 2;
            // the clip covers the tile (cropped to fit, never stretched)
            const a = c.w / tile.h, va = clips[tile.clip].aspect;
            const su = a < va ? a / va : 1, sv = a < va ? 1 : va / a;
            const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
            for (const [ux, uy] of corners) {
              let o = count * STRIDE;
              verts[o++] = cx + ux * hx; verts[o++] = cy + uy * hy;
              verts[o++] = ux * hx; verts[o++] = uy * hy;
              verts[o++] = hx; verts[o++] = hy;
              verts[o++] = 0.5 + ux * su / 2; verts[o++] = 0.5 + uy * sv / 2;
              verts[o++] = tile.clip; verts[o++] = alpha;
              count++;
            }
          }
        }
        if (phase === 'out' && !alive) {                   // all gone: rest until it is wanted again
          phase = 'off';
          gl.clear(gl.COLOR_BUFFER_BIT);
          return;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uRes, vw, vh);
        gl.uniform1f(uRadius, radius);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, count * STRIDE), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      }
      frame = requestAnimationFrame(render);
      // a new screen size: start the mosaic afresh at the new sizes (keeping where it is in its arrival)
      const onResize = () => { if (phase !== 'off') { const keep = since; reset(); since = keep; } };
      addEventListener('resize', onResize);
      // everything starting over (initLogoScroll): gone at once, with no fading
      const onRestart = () => { phase = 'off'; canvas.dataset.on = ''; pool.use('swarm', false); gl.clear(gl.COLOR_BUFFER_BIT); };
      document.addEventListener('opticore:restart', onRestart);

      return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('resize', onResize);
        pool.use('swarm', false);
        canvas.remove();
      };
    }
    cleanups.push(run('swarm', () => initVideoSwarm(document.querySelector('.oc-icon'))));

    // ------------------------------------------------------------ script block 9

    // ---- a soft glow round the logo's borders once it has reached its final position (frame 205), after the user's
    // request: the outer edge of the U shape and the rim of its hole each glow in the colour right at that spot (sky
    // blue on the sides, purple over the top, ...); not the ball or the cone. A soft halo (no hard line), still, about
    // 12 px wide, fading in over 0.6 s at the position and out when scrolling back, all as the user chose. It is a
    // canvas just behind the logo (above the video swarm), so only the light spilling outwards and into the hole shows.
    function initLogoGlow(icon) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const mark = icon && icon.querySelector('.oc-mark');
      if (!page || !mark) return () => {};
      const AT = 205, UNTIL = 245;                         // frames (see initLogoScroll): at the position, until covered by the ball
      const FADE = 0.6, LINE = 8, BLUR = 6, PASSES = 2;    // seconds; the glowing line's width, its blur (px), layers (for strength)
      const N = 180;                                       // colour samples round each edge
      const canvas = document.createElement('canvas');
      canvas.className = 'oc-edge-glow';                   // (not 'oc-glow': that is the ball's light in the logo, which breathes)
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      hero.before(canvas);                                 // above the swarm, below the logo
      const ctx = canvas.getContext('2d');
      const canBlur = 'filter' in ctx;
      if (!canBlur) canvas.style.filter = `blur(${BLUR}px)`;
      // the edge colours: a picture of the logo (without the ball, its glow and the cone), sampled just inside each edge
      let colours = null, sampling = false;
      function sample(spin) {
        if (sampling) return;
        sampling = true;
        const clone = mark.cloneNode(true);
        const live = mark.querySelectorAll('*'), copy = clone.querySelectorAll('*');
        live.forEach((el, i) => {
          if (!el.getAttribute('class')) return;
          const style = getComputedStyle(el);
          for (const key of ['opacity', 'transform', 'transform-origin', 'transform-box', 'fill', 'stroke',
                             'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'stroke-dashoffset'])
            copy[i].style.setProperty(key, style.getPropertyValue(key));
        });
        clone.querySelectorAll('.oc-cone, .oc-ball, .oc-follow').forEach(el => {
          const wrap = el.classList.contains('oc-cone') ? el.parentNode : el;
          if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
        });
        const S = 512;
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.removeAttribute('class');
        clone.setAttribute('width', S); clone.setAttribute('height', S);
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = c.height = S;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, 0, 0, S, S);
          const data = g.getImageData(0, 0, S, S).data;
          const px = (ux, uy) => {                         // the colour at a point in the logo's own units
            const x = Math.round((ux - 23) / 1358 * S), y = Math.round((uy - 24) / 1358 * S);
            if (x < 0 || y < 0 || x >= S || y >= S) return null;
            const i = (y * S + x) * 4;
            return data[i + 3] > 128 ? [data[i], data[i + 1], data[i + 2]] : null;
          };
          const a = -spin * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
          const hx = 702 + (20 * ca - -0.5 * sa), hy = 703 + (20 * sa + -0.5 * ca);   // the hole's centre, turned (722, 702.5)
          const ring = (cx, cy, rad, step) => {
            const out = [];
            for (let k = 0; k < N; k++) {
              const t = k / N * Math.PI * 2;
              let col = null;
              for (let d = 0; d < 6 && !col; d++) col = px(cx + Math.cos(t) * (rad + step * d), cy + Math.sin(t) * (rad + step * d));
              out.push(col);
            }
            for (let k = 0; k < N; k++) if (!out[k]) {     // (any gap takes its nearest neighbour's colour)
              for (let d = 1; d < N; d++) { const c2 = out[(k + d) % N] || out[(k - d + N) % N]; if (c2) { out[k] = c2; break; } }
            }
            return out;
          };
          colours = { outer: ring(702, 703, 679 * 0.985, -4), inner: ring(hx, hy, 356.5 * 1.04, 4) };
          sampling = false;
        };
        img.onerror = () => { sampling = false; };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
      }
      const conic = (cx, cy, list) => {                    // a gradient round (cx, cy) through the sampled colours
        const grad = ctx.createConicGradient(0, cx, cy);
        list.forEach((c, k) => grad.addColorStop(k / list.length, `rgb(${c[0]},${c[1]},${c[2]})`));
        grad.addColorStop(1, `rgb(${list[0][0]},${list[0][1]},${list[0][2]})`);
        return grad;
      };
      let alpha = 0, last = performance.now(), frame = 0, arrived = false;
      function render(now) {
        frame = requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const st = icon.logoState, f = st ? st.f : 0;
        const at = st && f >= AT - 0.01 && f < UNTIL;
        if (at && !arrived) { arrived = true; colours = null; sample(st.spin); }   // (fresh colours each time it arrives)
        if (!at) arrived = false;
        alpha = Math.min(Math.max(alpha + (at && colours ? dt : -dt) / FADE, 0), 1);
        paint();
      }
      // drawn where the logo is right now: also straight after each scroll step moves the logo ('opticore:logomove'
      // comes right after it), so it never lags a frame behind the edge (it looked as if it jumped, the user's report)
      function paint() {
        const st = icon.logoState;
        const W = page.clientWidth, H = page.clientHeight, dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (alpha <= 0 || !colours || !st || typeof ctx.createConicGradient !== 'function') {
          if (canvas.dataset.on) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.dataset.on = ''; }
          return;
        }
        if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.globalAlpha = alpha;
        if (canBlur) ctx.filter = `blur(${BLUR}px)`;
        ctx.lineWidth = LINE;
        // the outer edge, round the ring's centre, and the hole's rim, round the hole's (turned) centre
        const k = st.r / 679, a = -st.spin * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const hx = st.x + (20 * ca - -0.5 * sa) * k, hy = st.y + (20 * sa + -0.5 * ca) * k;
        for (const [cx, cy, rad, list] of [[st.x, st.y, st.r, colours.outer], [hx, hy, 356.5 * k, colours.inner]]) {
          ctx.strokeStyle = conic(cx, cy, list);
          for (let n = 0; n < PASSES; n++) { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke(); }
        }
        ctx.filter = 'none'; ctx.globalAlpha = 1;
        canvas.dataset.on = '1';
      }
      frame = requestAnimationFrame(render);
      document.addEventListener('opticore:logomove', paint);
      return function destroy() { cancelAnimationFrame(frame); document.removeEventListener('opticore:logomove', paint); canvas.remove(); };
    }
    cleanups.push(run('glow', () => initLogoGlow(document.querySelector('.oc-icon'))));

    // ------------------------------------------------------------ script block 10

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
    function initBrandStory(icon, backdrop) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const start = document.getElementById('startNow');
      if (!page || !start || !backdrop) return () => {};
      // (the headline shrinks, turns pink and moves up into its final place first; only then does the curve come)
      const BUILD = [245, 265], SHRINK = [265, 295], CURVE = [295, 375], FRIENDS = [375, 425], LOGOS_UP = [425, 525];
      const CLEAR = [525, 545];                            // at the end the curve rises on and sweeps the purple and headline away   // frames (see initLogoScroll)
      // the logos: a 4-column grid in the cells of the sample's imaginary grid below the curve (columns
      // across the middle 83% of the width; rows 24% of the height apart, the first centred 63.7% down)
      const LOGOS = ['google', 'apple', 'netflix', 'spotify', 'meta', 'samsung', 'intel', 'nvidia', 'airbnb', 'uber',
                     'paypal', 'shopify', 'dropbox', 'figma', 'tesla', 'youtube', 'github', 'visa', 'stripe', 'zoom'];
      const COLS = 4, GRID_X = [0.083, 0.917], ROW_1 = 0.637, ROW_PITCH = 0.242;
      // the headline appears large and white (its first line ~85% of the screen's width) and, over the rest
      // and the curve's rise, gradually shrinks to the sample's size and turns the sample's pink-magenta
      // (it stays white: under Overlay the sample's pink #ff5cf7 looked the same as no blend once it had landed on the
      // light purple, so the user chose white, which visibly takes on the purple behind it all the way)
      const START_WIDTH = 0.85, FROM_RGB = [255, 255, 255], TO_RGB = [255, 255, 255];
      // the curve's shape and final place, from the sample (1563 x 880): its top ends 35.8% down the
      // screen and it drops 24.4% of the height to the side edges; the headline's centre ends at 23.3%
      const TOP_END = 0.358, SAG = 0.244, HEAD_TOP = 0.135;

      const canvas = document.createElement('canvas');
      canvas.className = 'oc-curve';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      const ctx = canvas.getContext('2d');
      const story = document.createElement('div');
      story.className = 'oc-story';
      const head = document.createElement('h2');
      head.className = 'oc-headline';
      head.setAttribute('aria-hidden', 'true');
      const lines = [['oc-l1', 'Writing the Best Chapter of your'], ['oc-l2', 'Brand Story']];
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
          if (i < all.length - 1) line.appendChild(document.createTextNode(' '));
        });
        head.appendChild(line);
      });
      const friends = document.createElement('div');
      friends.className = 'oc-friends';
      friends.setAttribute('aria-hidden', 'true');
      friends.textContent = 'friends';
      const dots = document.createElement('canvas');      // the particles that form and scatter the headline
      dots.className = 'oc-dots';                          // (the glass copies draw it too)
      dots.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:overlay;';   // (Overlay, like the text)
      const dctx = dots.getContext('2d');
      // famous brand logos as placeholders (Simple Icons, free logo icons in their brand colours, from a CDN
      // that allows them to be copied into the glass), to be replaced by real clients' logos
      const logos = document.createElement('div');
      logos.className = 'oc-logos';
      logos.setAttribute('aria-hidden', 'true');
      const logoImgs = LOGOS.map(slug => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.alt = '';
        img.draggable = false;
        img.src = `https://cdn.simpleicons.org/${slug}`;
        logos.appendChild(img);
        return img;
      });
      story.append(dots, head, logos, friends);
      start.before(canvas, story);                         // above the logo and its layers, below Start Now

      const clamp = v => Math.min(Math.max(v, 0), 1);
      let shown = false, drawn = false, frame = 0;
      // ---- the particle text effect (after the user's reference), driven by the scroll: each fine dot has a
      // starting point well outside the screen and a place in the headline, and travels between them as the
      // scroll moves through BUILD (about 4 notches), slowing as it arrives; the dots set off a little apart,
      // so the text gathers organically. The crisp text fades in at the end as the dots fade. Scrolling back
      // plays it in reverse: the text breaks back into dots that fly away, notch by notch. ----
      const DOT = 2, STEP = 3;
      let COLOR = '#fff';                                   // (follows the headline's colour)
      let parts = null, partsFor = '';
      // the headline's shape as points, relative to its centre (drawn off-screen exactly as laid out)
      function samplePoints() {
        const hb = head.getBoundingClientRect();
        const w = Math.ceil(hb.width) + 8, h = Math.ceil(hb.height) + 8;
        const off = document.createElement('canvas');
        off.width = w; off.height = h;
        const o = off.getContext('2d');
        o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'alphabetic';
        head.querySelectorAll('.oc-l1, .oc-l2').forEach(line => {
          const ls = getComputedStyle(line), lb = line.getBoundingClientRect();
          const sc = lb.width / (line.offsetWidth || lb.width);          // (the headline is scaled)
          o.font = `${ls.fontWeight} ${parseFloat(ls.fontSize) * sc}px ${ls.fontFamily}`;
          // drawn exactly as the page lays it out (so the crisp text lands right on the dots): the same
          // letter spacing, and on the font's own baseline within the line box (half the leading above)
          o.letterSpacing = ls.letterSpacing === 'normal' ? '0px' : `${parseFloat(ls.letterSpacing) * sc}px`;
          const m = o.measureText(line.textContent);
          const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
          const base = lb.top - hb.top + (lb.height - (asc + desc)) / 2 + asc;
          o.fillText(line.textContent, lb.left - hb.left + lb.width / 2 + 4, base + 4);
        });
        const data = o.getImageData(0, 0, w, h).data, pts = [];
        for (let y = 0; y < h; y += STEP) for (let x = 0; x < w; x += STEP)
          if (data[(y * w + x) * 4 + 3] > 128) pts.push([x - 4 - hb.width / 2, y - 4 - hb.height / 2]);
        return pts;
      }
      // travelling through space: everything is seen through a perspective camera looking down the z axis,
      // with the text on the plane z = 0 (a point at depth z appears scaled by FOCAL / (FOCAL + z), so it
      // shrinks and gathers towards the centre as it goes deeper). The text's dots start close to the viewer,
      // big and spread out round the screen, and fly away into the distance, shrinking and converging until
      // they land on the letters; "space dust" comes from behind the viewer and streams away into the depths
      // towards the centre (the user asked for this, the opposite of the dots rushing in). Scrolling back
      // plays it in reverse.
      let FOCAL = 1000, dust = [], lastBuilt = 0;
      function makeParts(W, H) {
        FOCAL = Math.max(W, H) * 0.9;
        dust = Array.from({ length: 1500 }, () => {
          const a = Math.random() * Math.PI * 2, m = (0.08 + Math.random()) * Math.max(W, H) * 0.9;
          return { x: Math.cos(a) * m, y: Math.sin(a) * m, z0: FOCAL * (2 + Math.random() * 10), delay: Math.random() * 0.3 };
        });
        // each text dot starts near the viewer (seen 1.6-5 times larger) and beyond the screen's edges, roughly in
        // the direction of its place in the text (with some spread), so they sweep in from all sides and nothing
        // pops up on screen (the user's choice)
        const out = Math.hypot(W, H) / 2;                  // (half the diagonal: just off screen in any direction)
        return samplePoints().map(([tx, ty]) => {
          const k0 = 1.6 + Math.random() * 3.4;
          const a = Math.atan2(ty, tx || 1e-3) + (Math.random() - 0.5) * 1.2, R = out * (1.05 + Math.random() * 0.5) / k0;
          return { tx, ty, sz: FOCAL * (1 / k0 - 1), sx: Math.cos(a) * R, sy: Math.sin(a) * R, delay: Math.random() * 0.3 };
        });
      }
      const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      function drawDots(b, cx, cy) {
        const W = page.clientWidth, H = page.clientHeight, dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (dots.width !== Math.round(W * dpr) || dots.height !== Math.round(H * dpr)) { dots.width = Math.round(W * dpr); dots.height = Math.round(H * dpr); }
        dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dctx.clearRect(0, 0, W, H);
        const crisp = Math.min(Math.max((b - 0.9) / 0.1, 0), 1);
        head.style.setProperty('--crisp', crisp.toFixed(3));
        head.setAttribute('aria-hidden', crisp > 0.5 ? 'false' : 'true');
        const moving = Math.min(Math.abs(b - lastBuilt) * 60, 1);         // how fast the scroll is carrying us
        const was = lastBuilt;
        lastBuilt = b;
        const fade = 1 - Math.min(Math.max((b - 0.93) / 0.07, 0), 1);   // the dots give way to the crisp text
        if (b <= 0 || fade <= 0) return;
        const key = `${W}x${H}`;
        if (!parts || partsFor !== key) { parts = makeParts(W, H); partsFor = key; }   // (made once, at the large size)
        dctx.strokeStyle = dctx.fillStyle = COLOR;
        dctx.lineCap = 'round';
        const vx = W / 2, vy = H / 2;                                     // the point we are flying towards
        const project = (x, y, z) => { const k = FOCAL / (FOCAL + z); return [vx + x * k, vy + y * k, k]; };
        const plot = (p0, p1, alpha) => {                                 // a dot, or a streak while moving
          const [x, y, k] = p1, size = Math.min(1.6 * k, 6);
          if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || alpha <= 0.01) return;
          dctx.globalAlpha = alpha;
          dctx.fillRect(x - size / 2, y - size / 2, size, size);      // (dots only, no streaks: the user's choice)
        };
        // the space dust: from behind the viewer, streaming away into the depths (towards the centre)
        const dustA = fade * Math.min(b * 6, 1) * (1 - Math.min(Math.max((b - 0.7) / 0.25, 0), 1));
        for (const d of dust) {
          const zAt = bb => -FOCAL * 0.95 + (d.z0 + FOCAL * 0.95) * easeInOut(Math.min(Math.max((bb - d.delay) / 0.7, 0), 1));
          const z = zAt(b);
          if (z < -FOCAL * 0.9) continue;
          const p1 = project(d.x, d.y, z), p0 = moving > 0.02 ? project(d.x, d.y, zAt(was + (b - was) * 0 - Math.sign(b - was) * 0.03)) : null;
          plot(p0, p1, dustA * Math.min(p1[2], 1));
        }
        // the text's dots: from near the viewer, flying away into the distance to land on the letters
        const ox = cx - vx, oy = cy - vy;
        for (const p of parts) {
          const tAt = bb => easeInOut(Math.min(Math.max((bb - p.delay) / 0.7, 0), 1));
          const at = t => project(ox + p.sx + (p.tx - p.sx) * t, oy + p.sy + (p.ty - p.sy) * t, p.sz * (1 - t));
          const t = tAt(b);
          const p1 = at(t), p0 = moving > 0.02 && t < 1 ? at(Math.max(t - 0.06 * Math.sign(b - was || 1), 0)) : null;
          plot(p0, p1, fade * Math.min(0.3 + 0.7 * p1[2], 1));
        }
        dctx.globalAlpha = 1;
      }
      function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState, f = st ? st.f : 0;
        const built = clamp((f - BUILD[0]) / (BUILD[1] - BUILD[0]));        // how far the dots have built the headline
        const c = clamp((f - CURVE[0]) / (CURVE[1] - CURVE[0])), q = clamp((f - FRIENDS[0]) / (FRIENDS[1] - FRIENDS[0]));
        const W = page.clientWidth, H = page.clientHeight;
        // large and white at first; then it shrinks to the sample's size and colour and glides up from the
        // middle to its final place, before the curve comes
        const k = clamp((f - SHRINK[0]) / (SHRINK[1] - SHRINK[0]));
        // clearing: the curve's top rises from its place to above the screen (past the point where the whole
        // screen is inside it), and the headline is carried up and away with the purple
        const z = clamp((f - CLEAR[0]) / (CLEAR[1] - CLEAR[0]));
        // (on portrait screens the curve stops higher, just under the headline)
        const portrait = W < H, topEnd = portrait ? 0.24 : TOP_END;
        const lift = z * (topEnd * H + 0.12 * H);
        // (its final place is set by its top edge, 13.5% down as on desktop, so a smaller headline on a phone
        // still rises as far up; the centre then follows from its own height)
        // (phones: centred between the top of the screen and the top of the curve, which stops at 24% there)
        const endY = W < H ? H * 0.24 / 2 : H * HEAD_TOP + head.offsetHeight / 2;
        const headY = H * 0.5 + (endY - H * 0.5) * k - lift;
        head.style.top = headY.toFixed(1) + 'px';
        const l1 = head.querySelector('.oc-l1').offsetWidth || 1;
        const big = Math.max((W < H ? 0.92 : START_WIDTH) * W / l1, 1);   // (phones: starts at 92% of the width)
        head.style.scale = (big + (1 - big) * k).toFixed(4);
        const rgb = FROM_RGB.map((v, i) => Math.round(v + (TO_RGB[i] - v) * k));
        head.style.color = COLOR = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
        drawDots(built, W / 2, headY);
        if (c <= 0) {
          window.ocCurve = null;
          friends.style.visibility = 'hidden';
          logos.style.visibility = 'hidden';
          if (drawn) { ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; }
          return;
        }
        // the curve: a large circle whose top rises from the bottom edge to its place
        // (never curvier than the desktop arc relative to the width, so on a narrow phone it stays the same
        // gentle arc rather than becoming a small circle; while clearing it also widens out, so that at the end
        // the whole screen is inside it whatever the screen's shape)
        const sag = SAG * H, half = W / 2;
        const r0 = Math.max((half * half + sag * sag) / (2 * sag), 0.977 * W);
        const r = r0 * Math.pow(4 * Math.max(W, H) / r0, z);
        const top = H + (topEnd * H - H) * c - lift, cx = W / 2, cy = top + r;
        const pageBox = page.getBoundingClientRect();
        window.ocCurve = { on: true, cx: cx + pageBox.left, cy: cy + pageBox.top, r };
        const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
          canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
        const b = backdrop.getBoundingClientRect();         // the live waves, inside the curve only
        if (b.width && backdrop.width) ctx.drawImage(backdrop, b.left - pageBox.left, b.top - pageBox.top, b.width, b.height);
        ctx.restore();
        drawn = true;
        // "friends" rides just inside the curve's top; then it moves up and slips behind the edge
        const fh = friends.offsetHeight;
        const y = top + H * 0.017 - q * (fh * 1.15 + H * 0.017);
        friends.style.top = y.toFixed(1) + 'px';
        friends.style.visibility = 'visible';
        const fr = friends.getBoundingClientRect();
        const lx = cx + pageBox.left - fr.left, ly = cy + pageBox.top - fr.top;
        friends.style.clipPath = `circle(${r.toFixed(1)}px at ${lx.toFixed(1)}px ${ly.toFixed(1)}px)`;
        // the logos rise from below while "friends" leaves (the first two rows reach their cells as it goes),
        // then rise on, row after row, until all have slipped behind the curve like "friends"
        const u = clamp((f - LOGOS_UP[0]) / (LOGOS_UP[1] - LOGOS_UP[0]));
        const lastRow = Math.ceil(LOGOS.length / COLS) - 1;
        const enter = (H * (1 - ROW_1) + H * 0.1) * (1 - q);               // below the screen -> in place
        const leave = (H * ROW_1 + lastRow * H * ROW_PITCH - H * (topEnd - 0.08)) * u;   // in place -> all behind the curve
        const shift = enter - leave - lift;                                // (and up with the curve as it clears, so they stay behind it)
        if (q > 0) {
          logos.style.visibility = 'visible';
          logoImgs.forEach((img, i) => {
            const col = i % COLS, row = Math.floor(i / COLS);
            const x = W * (GRID_X[0] + (GRID_X[1] - GRID_X[0]) * (col + 0.5) / COLS);
            const y = H * (ROW_1 + row * ROW_PITCH) + shift;
            img.style.left = x.toFixed(1) + 'px';
            img.style.top = y.toFixed(1) + 'px';
          });
          logos.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;   // (behind the curve's edge)
        } else logos.style.visibility = 'hidden';
      }
      frame = requestAnimationFrame(render);

      return function destroy() {
        cancelAnimationFrame(frame);
        window.ocCurve = null;
        canvas.remove(); story.remove();
      };
    }
    // after initWaveBackground, so each frame the waves are drawn before they are copied
    cleanups.push(run('story', () => initBrandStory(document.querySelector('.oc-icon'), document.getElementById('waveCanvas'))));

    // ------------------------------------------------------------ script block 11

    // ---- the sprout view, after the user's demo: once the curve has cleared the screen, scrolling on grows a
    // circle from a dot in the screen's centre until it covers the screen. Inside it the sprout video is scrubbed
    // by the scroll (the plant grows as you scroll on, and back as you scroll back). "Make your" and "sales grow"
    // slide in from beyond the left and right edges towards the centre; they are dark blue on the background and
    // white where they are over the video. Frames 545-605 of initLogoScroll (about 12 notches).
    // The video is embedded above ('/new-home/sprout.mp4', re-encoded with frequent keyframes so that scrubbing is
    // smooth). Start Now's and the modal's glass draw this view too (window.ocDrawReveal).
    function initSproutReveal(icon, src) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const start = document.getElementById('startNow');
      if (!page || !start) return () => {};
      const REVEAL = [545, 605];
      const VIDEO_H = 0.7;                               // the video's fixed height, as a share of the screen's (the user's choice)
      const SEED = [0.475, 0.69], SOFT = 30;            // where the seed comes up in the clip (fractions), and the smoothing (px)
      const SEED_AT = 1.0;                                // seconds into the clip where the ground first bulges (the seed comes up)
      const WORDS = ['Make your', 'sales grow'];
      const root = document.createElement('div');
      root.className = 'oc-reveal';
      root.setAttribute('aria-hidden', 'true');
      const say = document.createElement('div'); say.className = 'oc-say';
      const view = document.createElement('div'); view.className = 'oc-view';
      const video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto';
      video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
      // the file is loaded whole and played from memory, so that it can be scrubbed on any server (also one
      // that can't send parts of a file) and copied into the glass; if that fails (e.g. opened from disk), the
      // file is played directly
      let blobUrl = null, gone = false;
      // (it is fetched once the scroll reaches frame 200, a long way before the sprout view at 545, instead of at page load)
      const SPROUT_LOAD_AT = 200;
      let loadStarted = false;
      const loadSprout = () => {
        if (loadStarted || gone) return;
        loadStarted = true;
        fetch(src).then(r => { if (!r.ok) throw r; return r.blob(); })
          .then(b => { if (gone) return; blobUrl = URL.createObjectURL(b); video.src = blobUrl; })
          .catch(() => { if (!gone) video.src = src; });
      };
      const maybeLoadSprout = () => {
        const state = icon.logoState;
        if (state && state.f >= SPROUT_LOAD_AT) { loadSprout(); document.removeEventListener('opticore:logomove', maybeLoadSprout); }
      };
      document.addEventListener('opticore:logomove', maybeLoadSprout);
      maybeLoadSprout();
      const blue = WORDS.map(t => { const e = document.createElement('span'); e.textContent = t; say.appendChild(e); return e; });
      const fill = document.createElement('canvas'); fill.className = 'oc-fill';   // (a soft copy of the clip round it, behind it)
      view.append(fill, video);
      const white = WORDS.map(t => { const e = document.createElement('span'); e.textContent = t; view.appendChild(e); return e; });
      root.append(say, view);
      start.before(root);                                  // above the story's layers, below Start Now

      // scrubbing: seek to the wanted time, one seek at a time
      let want = 0;
      const seek = () => {
        if (video.readyState < 1 || video.seeking) return;
        if (Math.abs(video.currentTime - want) > 0.015) video.currentTime = want;
      };
      // the glass copies use the last decoded frame: while the video is seeking (all through a fast scroll) it has
      // no frame ready to copy, though the page still shows the last one; copying nothing then left the glass
      // showing bare waves under the circle until the scroll stopped (the user's report)
      const still = document.createElement('canvas'), stillCtx = still.getContext('2d');
      // (it is taken when the browser has actually shown a new frame (requestVideoFrameCallback): at 'seeked' the new
      // frame is not always ready yet in Chrome, so the old picture was kept as if it were new and the glass looked
      // stuck for a moment (the user's report). As a safety net it is also retaken every 150 ms while not seeking.)
      let hasStill = false, stillAt = -1e9;
      // the video is shown smaller than the screen (70% of its height, the user's choice), so round it there is a soft
      // fill: a tiny, blurred copy of the clip's first frame drawn where the video is, with its outermost colours
      // stretched out to the screen's edges; the video's edges fade into it. Redrawn (at low resolution) as the video
      // slides, so it always lines up
      const tiny = document.createElement('canvas'); tiny.width = 32; tiny.height = 18;
      let fillReady = false;
      const makeFill = () => { tiny.getContext('2d').drawImage(still, 0, 0, 32, 18); fillReady = true; };
      const drawFill = (g, x, y, w, h, CW, CH) => {      // the tiny frame at (x, y, w, h), its edges stretched outwards
        const iw = 32, ih = 18;
        g.imageSmoothingEnabled = true;
        g.drawImage(tiny, x, y, w, h);
        if (x > 0) g.drawImage(tiny, 0, 0, 1, ih, 0, y, x, h);
        if (x + w < CW) g.drawImage(tiny, iw - 1, 0, 1, ih, x + w, y, CW - x - w, h);
        if (y > 0) g.drawImage(tiny, 0, 0, iw, 1, x, 0, w, y);
        if (y + h < CH) g.drawImage(tiny, 0, ih - 1, iw, 1, x, y + h, w, CH - y - h);
        for (const [sx, sy, dx, dy, dw, dh] of [[0, 0, 0, 0, x, y], [iw - 1, 0, x + w, 0, CW - x - w, y],
                                                [0, ih - 1, 0, y + h, x, CH - y - h], [iw - 1, ih - 1, x + w, y + h, CW - x - w, CH - y - h]])
          if (dw > 0 && dh > 0) g.drawImage(tiny, sx, sy, 1, 1, dx, dy, dw, dh);
      };
      const fillTmp = document.createElement('canvas');
      const FILL_RES = 1 / 6;                              // (the fill is soft anyway: a sixth of the screen's resolution)
      const soft = document.createElement('canvas'), softCtx = soft.getContext('2d');   // (the still with faded sides, for the glass)
      const keepStill = () => {
        if (!blobUrl || video.readyState < 2 || !video.videoWidth) return;
        if (still.width !== video.videoWidth || still.height !== video.videoHeight) {
          still.width = soft.width = video.videoWidth; still.height = soft.height = video.videoHeight;
        }
        stillCtx.drawImage(video, 0, 0);
        if (!fillReady) makeFill();
        softCtx.globalCompositeOperation = 'copy'; softCtx.drawImage(still, 0, 0);
        softCtx.globalCompositeOperation = 'destination-in';
        for (const [x1, y1] of [[soft.width, 0], [0, soft.height]]) {   // (fade all four edges, as on the page)
          const fade = softCtx.createLinearGradient(0, 0, x1, y1);
          fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.12, '#000'); fade.addColorStop(0.88, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
          softCtx.fillStyle = fade; softCtx.fillRect(0, 0, soft.width, soft.height);
        }
        softCtx.globalCompositeOperation = 'source-over';
        hasStill = true; stillAt = performance.now();
      };
      const onFrame = () => { if (gone) return; keepStill(); video.requestVideoFrameCallback(onFrame); };
      const frameCallbacks = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
      if (frameCallbacks) video.requestVideoFrameCallback(onFrame);
      video.addEventListener('seeked', () => { if (!frameCallbacks) keepStill(); seek(); });
      video.addEventListener('loadeddata', keepStill);
      video.addEventListener('loadedmetadata', seek);
      // (some phones only show a paused video's frames after it has played once: do that on the first touch)
      const unlock = () => { const p = video.play(); if (p) p.then(() => { video.pause(); seek(); }).catch(() => {}); };
      addEventListener('touchstart', unlock, { once: true, passive: true });

      const clamp = v => Math.min(Math.max(v, 0), 1);
      const easeOut = t => 1 - Math.pow(1 - t, 3);
      let frame = 0, state = null;
      function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState, f = st ? st.f : 0;
        const t = clamp((f - REVEAL[0]) / (REVEAL[1] - REVEAL[0]));
        if (t <= 0) {
          if (state) { root.style.visibility = 'hidden'; state = null; window.ocReveal = null; }
          return;
        }
        const W = page.clientWidth, H = page.clientHeight, cx = W / 2, cy = H / 2;
        const r = (Math.hypot(W, H) / 2 + 2) * t * t;     // from a dot until it covers the farthest corner
        view.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
        // the video keeps its final, full-screen size (cover) and never zooms (the user's request). While the circle
        // is small it is shifted so that the seed sits where it did when the video was fitted to the circle (a
        // little below the circle's centre); as the circle grows it slides into its final framing, only as fast as
        // the circle's edge needs, so no empty edge ever shows inside the circle (a soft minimum smooths the turn)
        const vW0 = video.videoWidth || 1280, vH0 = video.videoHeight || 720;
        // (70% of the height: zoomed out; on portrait screens (phones) the whole picture fits the width instead, the user's choice)
        const kc = W < H ? W / vW0 : H * VIDEO_H / vH0, Vw = vW0 * kc, Vh = vH0 * kc, L0 = (W - Vw) / 2, T0 = (H - Vh) / 2;
        const softMin = (a, b) => { const m = Math.min(a, b); return m - SOFT * Math.log(Math.exp((m - a) / SOFT) + Math.exp((m - b) / SOFT)); };
        const axis = (D, c, lo, hi) => {                  // how far to shift along one axis
          const room = D > 0 ? (c - r) - lo : hi - (c + r);
          return Math.sign(D) * Math.max(softMin(Math.abs(D), room), 0);
        };
        const want_x = cx + (SEED[0] - 0.5) * 2 * r * vW0 / vH0, want_y = cy + (SEED[1] - 0.5) * 2 * r;
        const dx = 0;                                       // (no sideways slide: it went one way and back as the circle grew,
                                                            // which shook the video horizontally while scrolling, the user's report)
        const dy = 0;                                       // (completely still, the user's choice: no slide at all)
        video.style.left = (L0 + dx).toFixed(1) + 'px'; video.style.top = (T0 + dy).toFixed(1) + 'px';
        video.style.width = Vw.toFixed(1) + 'px'; video.style.height = Vh.toFixed(1) + 'px';
        if (fillReady) {                                   // the soft fill round it, lined up with it
          const fw = Math.max(Math.round(W * FILL_RES), 1), fh = Math.max(Math.round(H * FILL_RES), 1), m = 12;
          if (fill.width !== fw || fill.height !== fh) { fill.width = fw; fill.height = fh; fillTmp.width = fw + 2 * m; fillTmp.height = fh + 2 * m; }
          drawFill(fillTmp.getContext('2d'), (L0 + dx) * FILL_RES + m, (T0 + dy) * FILL_RES + m, Vw * FILL_RES, Vh * FILL_RES, fw + 2 * m, fh + 2 * m);
          const fc = fill.getContext('2d');                // (blurred, so the stretched edge colours show no streaks; drawn
          fc.filter = 'blur(5px)'; fc.drawImage(fillTmp, -m, -m); fc.filter = 'none';   // with a margin, so no faded border)
        }
        // the words: from beyond the edges to near the centre (a small gap each side of it)
        const gap = W * (W < H ? 0.04 : 0.09), s = easeOut(t);
        const wl = blue[0].offsetWidth, wr = blue[1].offsetWidth;
        const xl = -wl + (cx - gap) * s;                   // left word's left edge: its right edge goes 0 -> cx - gap
        const xr = W + (cx + gap - W) * s;                 // right word's left edge: W -> cx + gap
        blue[0].style.left = white[0].style.left = xl.toFixed(1) + 'px';
        blue[1].style.left = white[1].style.left = xr.toFixed(1) + 'px';
        root.style.visibility = 'visible';
        // the plant: bare ground until the circle is 27% of the screen's height across (the user's screenshot), then it
        // comes up and grows with the scroll until the circle covers the screen (the clip's first 0.9 s is bare ground)
        const R = Math.hypot(W, H) / 2 + 2, t0 = Math.sqrt(Math.min(0.135 * H / R, 0.9));
        const g = clamp((t - t0) / (1 - t0));
        if (video.duration) { want = g > 0 ? SEED_AT + g * Math.max(video.duration - 0.05 - SEED_AT, 0) : 0; seek(); }
        // then it moves up together with the Clients Success section rising over it, as one page scrolling (frames
        // 605-665, the user's choice)
        const lift = clamp((f - REVEAL[1]) / 60) * H;
        root.style.translate = lift ? `0 ${(-lift).toFixed(1)}px` : '';
        const box = page.getBoundingClientRect();
        state = window.ocReveal = { on: true, cx: cx + box.left, cy: cy + box.top - lift, r, vbw: Vw, vbh: Vh,
                                    vx: cx + dx + box.left, vy: cy + dy + box.top - lift, left: box.left, top: box.top - lift, W, H };
      }
      frame = requestAnimationFrame(render);

      // for the glass copies: this view is drawn once per frame into its own canvas (screen-sized, at most 1 px
      // per CSS px), which the glass then copies like any other layer (drawing the video and the words straight
      // into the glass's copy turned it black in Chrome when the circle's edge was near the button)
      const snap = document.createElement('canvas'), sctx = snap.getContext('2d');
      let snapAt = -1;
      const drawSnap = s => {
        const W = innerWidth, H = innerHeight;
        if (snap.width !== W || snap.height !== H) { snap.width = W; snap.height = H; }
        sctx.clearRect(0, 0, W, H);
        const font = () => { const cs = getComputedStyle(blue[0]); return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; };
        const words = color => {
          sctx.font = font(); sctx.fillStyle = color; sctx.textAlign = 'left'; sctx.textBaseline = 'middle';
          blue.forEach(e => { const b = e.getBoundingClientRect(); sctx.fillText(e.textContent, b.left, b.top + b.height / 2); });
        };
        words(getComputedStyle(blue[0]).color);           // the dark blue words (covered inside the circle)
        sctx.save();
        sctx.beginPath(); sctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2); sctx.clip();
        sctx.clearRect(0, 0, W, H);
        if (!video.seeking && (!hasStill || performance.now() - stillAt > 150)) keepStill();   // (safety net; while seeking, the last one stays)
        if (hasStill) {                                    // (only from memory: a file from disk would block the copy)
          if (fillReady) sctx.drawImage(fill, s.left, s.top, s.W, s.H);   // (the soft fill round it, then the video with faded edges)
          sctx.drawImage(soft, s.vx - s.vbw / 2, s.vy - s.vbh / 2, s.vbw, s.vbh);
        }
        words('#fff');                                     // and white over the video
        sctx.restore();
      };
      window.ocDrawReveal = (g, ox, oy) => {
        const s = window.ocReveal;
        if (!s || !s.on) return;
        if (snapAt !== frame) { snapAt = frame; drawSnap(s); }   // (once per frame, however many glasses copy it)
        g.drawImage(snap, -ox, -oy);
      };

      return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('touchstart', unlock);
        window.ocReveal = null; window.ocDrawReveal = null;
        gone = true;
        document.removeEventListener('opticore:logomove', maybeLoadSprout);
        video.removeAttribute('src'); video.load();
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        root.remove();
      };
    }
    cleanups.push(run('sprout', () => initSproutReveal(document.querySelector('.oc-icon'), '/new-home/sprout.mp4')));

    // ------------------------------------------------------------ script block 12

    // ---- Clients Success, after the user's sample: after the sprout view, scrolling on (frames 605-665, about 6 notches)
    // raises this white section from the bottom while the plant video moves up with it, as one page scrolling. A row of
    // cards (the sample's 4, looping) with the counter and round arrows; hovering a card fills it with deep blue from the
    // bottom (its text turns white) and it drains back down on leaving; the normal mouse pointer stays (the user's
    // choice). On phones one card at a time, swiped (or the arrows); a tap shows the blue briefly. Start Now stays
    // on top, untouched, and its glass and the modal's draw this section (window.ocDrawClients). All the user's choices.
    function initClientsSection(icon) {
      const hero = icon && icon.closest('.oc-hero'), page = hero && hero.parentElement;
      const start = document.getElementById('startNow');
      if (!page || !start) return () => {};
      const RISE = [605, 665], LEAVE = [665, 725];   // (it rises, then the next scroll carries it up and away)
      const CASES = [
        ['Liquor company', ['Liquor Importer Runs Consumer', 'Rebate with Charity Component']],
        ['Product company', ['Large-scale Consumer Products', 'Company Introduces New Product']],
        ['Pharma company', ['Large Drug Manufacturer Creates', 'Loyalty Program']],
        ['Tire company', ['Large Tire Manufacturer Creates a', 'Dealer Incentive Program']]
      ];
      const TAGS = ['Rebate fulfillment', 'Channel Incentives'];
      const N = CASES.length;
      const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
      const root = el('section', 'oc-clients');
      root.setAttribute('aria-label', 'Clients Success');
      const head = el('div', 'cs-head');
      const title = el('h2', 'cs-title', '<span class="c1">Clients</span> <span class="c2">Success</span>');
      const nav = el('div', 'cs-nav');
      const count = el('div', 'cs-count', '<b>01</b> <span>/' + String(N).padStart(2, '0') + '</span>');
      count.setAttribute('aria-live', 'polite');
      const arrow = (dir, label) => {
        const b = el('button', 'cs-arrow', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dir < 0 ? '<path d="M20 12H4M10 6l-6 6 6 6"/>' : '<path d="M4 12h16M14 6l6 6-6 6"/>'}</svg>`);
        b.type = 'button'; b.setAttribute('aria-label', label); return b;
      };
      const prev = arrow(-1, 'Previous case'), next = arrow(1, 'Next case');
      nav.append(count, prev, next);
      head.append(title, nav);
      const rule = el('div', 'cs-rule'), rail = el('div', 'cs-rail'), track = el('div', 'cs-track');
      // three copies of the four cards, so the row can loop round seamlessly
      const cards = [];
      for (let copy = 0; copy < 3; copy++) CASES.forEach(([label, lines], i) => {
        const c = el('div', 'cs-card');
        c.setAttribute('role', 'link'); c.tabIndex = copy === 1 ? 0 : -1;
        if (copy !== 1) c.setAttribute('aria-hidden', 'true');
        c.setAttribute('aria-label', label + ': ' + lines.join(' '));
        c.dataset.case = i;
        const inner = el('div', 'cs-in');
        inner.append(el('div', 'cs-label', label), el('div', 'cs-name', lines.map(t => `<span>${t}</span>`).join(' ')),
                     el('div', 'cs-tags', TAGS.map(t => `<span class="cs-tag">${t}</span>`).join('')));
        c.append(el('div', 'cs-fill'), inner);
        track.appendChild(c); cards.push(c);
      });
      rail.appendChild(track);
      root.append(head, rule, rail);
      start.before(root);                                  // below Start Now, above everything else

      // ---- the row: one card along per arrow, looping ----
      let index = N, sliding = false;
      const cardW = () => cards[0].getBoundingClientRect().width;
      const place = animate => {
        track.style.transition = animate ? 'transform .8s cubic-bezier(.65, 0, .35, 1)' : 'none';
        track.style.transform = `translateX(${(-index * cardW()).toFixed(1)}px)`;
        count.querySelector('b').textContent = String((index % N) + 1).padStart(2, '0');
      };
      const go = d => { if (sliding) return; sliding = true; index += d; place(true); };
      track.addEventListener('transitionend', e => {
        if (e.target !== track) return;
        sliding = false;
        if (index >= 2 * N) index -= N; else if (index < N) index += N;   // (back to the middle copy, unseen)
        place(false);
      });
      prev.addEventListener('click', () => go(-1));
      next.addEventListener('click', () => go(1));
      place(false);
      const onResize = () => place(false);
      addEventListener('resize', onResize);

      // ---- hover: the blue fill (with the normal mouse pointer: the user removed the sample's "Explore Case" cursor) ----
      let hovered = null, lastPointer = 'mouse';        // (a mouse hovers; a finger taps)
      rail.addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, { passive: true });
      const setHover = c => { if (hovered === c) return; if (hovered) hovered.classList.remove('on'); hovered = c; if (c) c.classList.add('on'); };
      rail.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        setHover(e.target.closest('.cs-card'));
      });
      rail.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') setHover(null); });
      const openCase = c => document.dispatchEvent(new CustomEvent('opticore:case', { detail: { case: +c.dataset.case, title: CASES[+c.dataset.case][1].join(' ') } }));
      // ---- touch: swipe left/right between cards; a tap shows the blue briefly, then opens the case ----
      let sx = null, sy = 0, moved = false;
      rail.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; }, { passive: true });
      rail.addEventListener('touchmove', e => {
        if (sx === null) return;
        const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { go(dx < 0 ? 1 : -1); sx = null; moved = true; }
        else if (Math.abs(dy) > 12) moved = true;
      }, { passive: true });
      rail.addEventListener('touchend', () => { sx = null; });
      rail.addEventListener('click', e => {
        const c = e.target.closest('.cs-card');
        if (!c || moved) return;
        if (lastPointer === 'touch') { c.classList.add('on'); setTimeout(() => { c.classList.remove('on'); openCase(c); }, 600); }
        else openCase(c);
      });
      rail.addEventListener('keydown', e => {
        const c = e.target.closest('.cs-card');
        if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCase(c); }
      });

      // ---- rising with the scroll ----
      const clamp = v => Math.min(Math.max(v, 0), 1);
      let frame = 0, shown = -1;
      function render() {
        frame = requestAnimationFrame(render);
        const st = icon.logoState, f = st ? st.f : 0;
        const u = clamp((f - RISE[0]) / (RISE[1] - RISE[0])), v = clamp((f - LEAVE[0]) / (LEAVE[1] - LEAVE[0]));
        const key = u + v;                                 // (0 below, 1 in place, 2 gone above)
        if (key === shown) return;
        shown = key;
        root.style.visibility = u > 0 && v < 1 ? 'visible' : 'hidden';
        root.style.translate = `0 ${((1 - u - v) * 100).toFixed(3)}%`;
        const usable = u > 0 && v < 1;                     // (usable whenever it is on screen, not only when it fits exactly: the user's report)
        root.inert = !usable;
        if (!usable) setHover(null);
      }
      frame = requestAnimationFrame(render);

      // ---- for the glass copies (Start Now's and the modal's): the section drawn from the page as it is now ----
      window.ocDrawClients = (g, ox, oy) => {
        if (shown <= 0 || shown >= 2) return;
        const R = e => e.getBoundingClientRect();
        const text = (e, align) => {                       // one line of text, as laid out
          const cs = getComputedStyle(e), r = R(e);
          if (!r.width) return;
          g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          g.fillStyle = cs.color; g.textBaseline = 'middle'; g.textAlign = align || 'left';
          g.fillText(e.textContent, (align === 'center' ? r.left + r.width / 2 : r.left) - ox, r.top + r.height / 2 - oy);
        };
        const sec = R(root);
        g.save();
        g.beginPath(); g.rect(sec.left - ox, sec.top - oy, sec.width, sec.height); g.clip();
        g.fillStyle = '#fbfbfc'; g.fillRect(sec.left - ox, sec.top - oy, sec.width, sec.height);
        title.querySelectorAll('span').forEach(sp => text(sp));
        text(count.querySelector('b')); text(count.querySelector('span'));
        [prev, next].forEach(b => {
          const r = R(b), cs = getComputedStyle(b);
          g.beginPath(); g.arc(r.left + r.width / 2 - ox, r.top + r.height / 2 - oy, r.width / 2 - 0.75, 0, Math.PI * 2);
          if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { g.fillStyle = cs.backgroundColor; g.fill(); }
          g.strokeStyle = '#0b3a91'; g.lineWidth = 1.5; g.stroke();
        });
        const rr = R(rule); g.fillStyle = '#e4e5ea'; g.fillRect(rr.left - ox, rr.top - oy, rr.width, 1);
        const rl = R(rail);
        g.save(); g.beginPath(); g.rect(rl.left - ox, rl.top - oy, rl.width, rl.height); g.clip();
        cards.forEach(c => {
          const r = R(c);
          if (r.right < rl.left || r.left > rl.right) return;
          const fr = R(c.querySelector('.cs-fill'));
          if (fr.height > 0.5) { g.fillStyle = '#0b3a91'; g.fillRect(fr.left - ox, fr.top - oy, fr.width, fr.height); }
          g.fillStyle = '#e4e5ea'; g.fillRect(r.right - 1 - ox, r.top - oy, 1, r.height);
          text(c.querySelector('.cs-label'));
          c.querySelectorAll('.cs-name span').forEach(sp => text(sp));
          c.querySelectorAll('.cs-tag').forEach(t => {
            const tr = R(t), cs = getComputedStyle(t), h = tr.height;
            g.beginPath(); g.roundRect(tr.left - ox + .5, tr.top - oy + .5, tr.width - 1, h - 1, h / 2);
            g.strokeStyle = cs.borderTopColor; g.lineWidth = 1; g.stroke();
            text(t, 'center');
          });
        });
        g.restore(); g.restore();
      };

      return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('resize', onResize);
        window.ocDrawClients = null;
        root.remove();
      };
    }
    cleanups.push(run('clients', () => initClientsSection(document.querySelector('.oc-icon'))));

    // ------------------------------------------------------------ script block 13

    /**
     * Service modal: a clear glass lens. The Start Now droplet shrinks to a bead, blooms into
     * the panel, and behaves like the button (hover ripples, press, drag, jelly release).
     * Returns a cleanup function. Continue fires "opticore:continue" with { service }.
     */
    function initServiceModal(trigger, layer, backdrop) {
      const find = sel => layer.querySelector(sel);
      const shade = find('.om-shade'), panel = find('.om-panel');
      const desktop = matchMedia('(min-width: 920px)');          // the larger desktop sheet (see .om-panel)
      const content = find('.om-content'), ghost = find('.om-ghost'), canvas = find('.om-lens');
      const select = find('.om-select'), value = find('.om-value'), menu = find('.om-menu');
      const drop = find('.om-drop'), dropLabel = find('.om-drop-label'), field = find('.om-field');
      const glow = find('.om-glow'), bump = find('.om-bump'), dropText = dropLabel.firstElementChild;
      const options = Array.from(layer.querySelectorAll('.om-option'));
      const next = find('.om-continue');
      const skip = find('.om-skip'), skipLabel = find('.om-skip-label');
      const slot = find('.om-next'), split = find('.om-split'), playIcon = find('.om-continue svg');
      const neckFill = find('.om-neck-fill'), neckEdge = find('.om-neck-edge');
      const page = document.querySelector('main');
      const offs = [];
      const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); offs.push(() => el.removeEventListener(type, fn, opt)); };
      const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
      const mix = (a, b, t) => a + (b - a) * t;

      // ----- lens renderer -----
      const flat = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
      let gl = null;
      const COLS = 96, ROWS = 72;
      let cur = new Float32Array(COLS * ROWS), prev = new Float32Array(COLS * ROWS);
      const bytes = new Uint8Array(COLS * ROWS);
      const u = {}, textures = [];
      const lensStyle = layer.dataset.style === 'lens';
      const sharp = document.createElement('canvas'), half = document.createElement('canvas'), soft = document.createElement('canvas'),
            mid = document.createElement('canvas'), wavesOnly = document.createElement('canvas');   // no logo

      function setup() {
        gl = flat ? null : canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
        if (!gl || !backdrop) return false;
        const vs = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
        const fs = `
          precision highp float;
          uniform sampler2D uSharp, uSoft, uWater, uMid, uWaves;
          uniform vec2 uRes, uC, uHalf, uPull, uGrab, uScale, uMouse, uOrigin;
          uniform float uTall;
          uniform float uDpr, uRad, uSlosh, uHover, uPress, uSolid, uLens, uGloss, uFlash;

          float shape(vec2 p) {
            vec2 q = p - uC;
            float len = length(uPull);
            vec2 dir = uPull / max(len, 0.001);
            float ext = max(length(uHalf * dir), 1.0);
            float t = 1.2 * smoothstep(0.0, 1.7, dot(q, dir) / ext * 0.5 + 0.5);
            vec2 g = q - uGrab;
            g -= dir * dot(g, dir);
            float reach = min(uHalf.x, uHalf.y) + 1.0;
            float near = exp(-dot(g, g) / (reach * reach * 1.6));
            float tear = smoothstep(0.0, 46.0, len);
            q -= uPull * mix(0.62, t * near, tear);
            q /= uScale;
            q.y /= 1.0 + uSlosh * clamp(q.x / uHalf.x, -1.0, 1.0);
            float r = min(uRad, min(uHalf.x, uHalf.y));
            vec2 d = abs(q) - uHalf + r;
            return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
          }
          vec2 uv(vec2 p) { return clamp(p / uRes, 0.001, 0.999); }
          float water(vec2 w) { return texture2D(uWater, clamp(w, 0.0, 1.0)).r - 0.502; }

          void main() {
            vec2 p = uOrigin + vec2(gl_FragCoord.x / uDpr, uTall - gl_FragCoord.y / uDpr);
            float d = shape(p);
            float inside = 1.0 - smoothstep(-0.7, 0.7, d);

            // only a soft shadow lives outside the glass: the same neutral grey as Start Now, a wide
            // soft one that falls below and a tighter one at the base; lifting drops and spreads it
            float hs = clamp(min(uHalf.x, uHalf.y), 8.0, 60.0);             // a small bead casts a small shadow
            float lift = clamp(uHover * 0.6 + uPress, 0.0, 1.6);
            float sd = max(shape(p - vec2(0.0, hs * (0.30 + 0.16 * lift))), 0.0);
            float spread = hs * (0.62 + 0.22 * lift);
            float cd = max(shape(p - vec2(0.0, hs * 0.08)), 0.0);
            float below = smoothstep(uHalf.y * 0.2, uHalf.y + hs * 0.15, p.y - uC.y);   // only below
            float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                          + 0.05 * exp(-cd * cd / (hs * hs * 0.02))) * below * (1.0 - inside)
                         * mix(1.0, 0.72, smoothstep(30.0, 60.0, hs));          // a big sheet: lighter overall

            // The waves are light: where one runs near the border, the border lights up, brighter the
            // closer and brighter the wave, and the glow travels with it as the waves move. Read from
            // a copy of the waves alone, so the logo never makes the edge glow.
            float waveLit = 0.0;
            if (d < 40.0) {
              vec2 nn = normalize(vec2(shape(p + vec2(1.0, 0.0)) - shape(p - vec2(1.0, 0.0)),
                                       shape(p + vec2(0.0, 1.0)) - shape(p - vec2(0.0, 1.0))) + 1e-5);
              vec2 tg = vec2(-nn.y, nn.x);
              vec2 far = p + nn * 95.0;
              float base = dot(texture2D(uWaves, uv(far)).rgb + texture2D(uWaves, uv(far + tg * 48.0)).rgb
                             + texture2D(uWaves, uv(far - tg * 48.0)).rgb, vec3(0.111));
              float sum = 0.0, wsum = 0.0;
              for (int k = 0; k < 6; k++) {
                float dist = 3.0 + 12.5 * float(k);
                float w = exp(-dist / 26.0);                          // nearer light counts more
                for (int j = -1; j <= 1; j++) {
                  vec2 q = p + nn * (dist + max(-d, 0.0)) + tg * float(j) * 16.0;
                  sum += max(dot(texture2D(uWaves, uv(q)).rgb, vec3(0.333)) - base, 0.0) * w;
                  wsum += w;
                }
              }
              waveLit = clamp(sum / wsum * 30.0, 0.0, 1.0);
            }
            float halo = waveLit * 0.3 * exp(-max(d, 0.0) / 3.5) * (1.0 - inside);   // the lit border glows a little outward
            // touched: light rises from under the fingertip and fades outward, the far side stays
            // clear; a little spills onto the surface just outside, by the finger
            vec2 m = p - uC - uMouse;
            float near = 1.0 - smoothstep(26.0, 130.0, length(m));             // a soft disc of light at the fingertip
            float spill = uPress * 0.3 * near * exp(-max(d, 0.0) / 18.0) * (1.0 - inside);
            vec4 outside = vec4(vec3(0.10, 0.10, 0.12) * shadow + spill + halo, shadow + spill + halo);
            if (inside <= 0.0) { gl_FragColor = outside; return; }

            vec2 n = normalize(vec2(shape(p + vec2(1.0, 0.0)) - d, shape(p + vec2(0.0, 1.0)) - d) + 1e-5);
            float depth = max(-d, 0.0);
            float band = clamp(min(uHalf.x, uHalf.y) * 0.55, 14.0, 52.0);
            float edge = 1.0 - smoothstep(0.0, band, depth);
            float curve = edge * edge;

            vec2 w = (p - uC) / (uHalf * 2.0) + 0.5;
            vec2 e = vec2(1.0 / ${COLS}.0, 1.0 / ${ROWS}.0);
            vec2 slope = vec2(water(w + vec2(e.x, 0.0)) - water(w - vec2(e.x, 0.0)),
                              water(w + vec2(0.0, e.y)) - water(w - vec2(0.0, e.y)));

            vec2 q = (p - uC) / uHalf;
            float facing = dot(n, normalize(vec2(0.6, -0.8)));
            float line = 1.0 - smoothstep(0.4, 2.6, depth);
            float lit = pow(max(facing, 0.0), 3.0) + 0.85 * pow(max(-facing, 0.0), 3.0);
            vec3 col;

            if (uLens > 0.5) {
              // LENS style, the same clear glass as Start Now: what is behind keeps its colour and is
              // magnified in the middle (a small drop magnifies more), the rim pulls the surroundings
              // in, and there is only a light blur and a faint milky tint
              float zoom = mix(0.62, 0.86, smoothstep(30.0, 120.0, min(uHalf.x, uHalf.y)));
              vec2 s = uC + (p - uC) * zoom + n * curve * band * 1.15 + slope * 60.0;
              col = texture2D(uSoft, uv(s)).rgb;                       // well blurred, smooth, clear (no milk)
              col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.15), 0.0, 1.0);   // colours stay rich
              col = mix(col, vec3(1.0), 0.03 + 0.02 * uSolid - 0.02 * q.y);   // clear glass: barely any milk
              col = mix(col, vec3(1.0), waveLit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / 8.0)));   // lit by the waves

              // thickness: a faint neutral shade just inside the rim, mostly below
              col = mix(col, vec3(0.55, 0.56, 0.60), curve * 0.10 * smoothstep(-0.3, 1.0, n.y));

              // fine rim: a bright white line, strongest top left and bottom right, soft grey elsewhere
              float toward = dot(n, normalize(vec2(-0.55, -0.83)));
              float spec = pow(max(toward, 0.0), 4.0) + 0.75 * pow(max(-toward, 0.0), 4.0);
              float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
              col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
              col = mix(col, vec3(1.0), rim * (0.55 + 0.45 * spec));
              col = mix(col, vec3(1.0), exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.08 + 0.30 * spec));
              // gloss: a soft bright band just inside the lower edge, a faint one along the top
              col = mix(col, vec3(1.0), 0.24 * exp(-pow((depth - band * 0.24) / (band * 0.18), 2.0)) * smoothstep(0.1, 1.0, n.y));
              col = mix(col, vec3(1.0), 0.12 * exp(-pow((depth - 3.5) / 2.5, 2.0)) * smoothstep(0.1, 1.0, -n.y));
            } else {
              // FROST style, the same glass as Start Now: a soft blurred view of what is behind,
              // a milky body, and the surroundings bending inward along the rim
              vec2 s = p + n * curve * band * 0.6 + slope * 60.0;
              col = mix(texture2D(uSharp, uv(s)).rgb, texture2D(uSoft, uv(s)).rgb, mix(0.65, 1.0, uSolid));
              col = mix(col, vec3(1.0), 0.3 - 0.07 * q.y);
              vec3 plain = mix(col, vec3(1.0), (1.0 - smoothstep(0.4, 1.8, depth)) * 0.4);   // while changing shape

              // thickness: a faint neutral shade just inside the rim, mostly below
              col = mix(col, vec3(0.55, 0.56, 0.60), curve * 0.10 * smoothstep(-0.3, 1.0, n.y));

              // fine rim: a bright white line, strongest top left (facing the light) and bottom
              // right; a soft grey elsewhere, and a faint highlight just inside it
              float toward = dot(n, normalize(vec2(-0.55, -0.83)));
              float spec = pow(max(toward, 0.0), 4.0) + 0.75 * pow(max(-toward, 0.0), 4.0);
              float rim = exp(-pow((depth - 0.9) / 0.95, 2.0));
              col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.30 * (1.0 - spec));
              col = mix(col, vec3(1.0), rim * (0.40 + 0.60 * spec));
              col = mix(col, vec3(1.0), exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.06 + 0.30 * spec));
              col = mix(plain, col, uGloss);
            }

            // soft light around the pointer, and light flooding in while pressed
            col = mix(col, vec3(1.0), uHover * 0.22 * exp(-dot(m, m) / 1600.0));
            col = mix(col, vec3(1.0), uPress * (0.04 + 0.86 * near));
            col += vec3(clamp(dot(slope, vec2(-0.5, -0.8)) * 0.55, -0.035, 0.035));
            col = mix(col, vec3(1.0), uFlash * (0.62 + 0.24 * smoothstep(0.0, band, depth)));

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0) * inside + outside * (1.0 - inside);
          }`;
        const program = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, src);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(program, 'a');
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        for (const name of ['uSharp', 'uSoft', 'uWater', 'uMid', 'uWaves', 'uRes', 'uC', 'uHalf', 'uPull', 'uGrab', 'uScale', 'uMouse',
                            'uOrigin', 'uTall', 'uDpr', 'uRad', 'uSlosh', 'uHover', 'uPress', 'uSolid', 'uLens', 'uGloss', 'uFlash']) u[name] = gl.getUniformLocation(program, name);
        ['uSharp', 'uSoft', 'uWater', 'uMid', 'uWaves'].forEach((name, i) => {
          const tex = gl.createTexture();
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
                                [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          gl.uniform1i(u[name], i);
          textures.push(tex);
        });
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        return true;
      }
      // (on phones the lens's WebGL layer is created when the modal first opens, not at page load, to stay under
      // the phone's limit on live WebGL contexts; elsewhere it is created now, as in the demo)
      let lens = false, lensTried = false;
      function ensureLens() {
        if (lensTried) return;
        lensTried = true;
        lens = setup();
        if (!lens) layer.classList.add('om-flat');
      }
      if (!PHONE) ensureLens();

      // ----- the logo behind the glass, so the lens can bend it too -----
      let markImage = null, nameImage = null, markSeq = 0, markShown = 0;
      function snapshotLogo() {
        const svg = document.querySelector('.oc-mark');
        if (svg) {
          const clone = svg.cloneNode(true);
          const live = svg.querySelectorAll('*'), copy = clone.querySelectorAll('*');
          live.forEach((el, i) => {
            if (!el.getAttribute('class')) return;
            const style = getComputedStyle(el);
            for (const key of ['opacity', 'transform', 'transform-origin', 'transform-box', 'fill', 'stroke',
                               'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'stroke-dashoffset']) {
              copy[i].style.setProperty(key, style.getPropertyValue(key));
            }
          });
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          clone.removeAttribute('class');
          clone.setAttribute('width', '700');
          clone.setAttribute('height', '700');
          const image = new Image(), seq = ++markSeq;
          image.onload = () => { if (seq > markShown) { markShown = seq; markImage = image; } };   // (a late still never replaces a newer one)
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        }
        const url = getComputedStyle(document.documentElement).getPropertyValue('--oc-name').match(/url\(["']?(.*?)["']?\)/);
        if (url && !nameImage) {
          const image = new Image();
          image.onload = () => { nameImage = image; };
          image.src = url[1];
        }
      }

      function copyBehind(w, h) {
        const scale = lensStyle ? 1 : 0.5;                    // frost hides detail, so copy less
        const sw = Math.ceil(w * scale), sh = Math.ceil(h * scale);
        if (sharp.width !== sw || sharp.height !== sh) {
          sharp.width = sw; sharp.height = sh;
          half.width = Math.ceil(w / 2); half.height = Math.ceil(h / 2);
          mid.width = Math.ceil(w / 4); mid.height = Math.ceil(h / 4);
          const k = lensStyle ? 4 : 8;                         // the clear lens keeps a finer blurred copy
          soft.width = Math.ceil(w / k); soft.height = Math.ceil(h / k);
        }
        const ctx = sharp.getContext('2d');
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.fillStyle = '#dcdee8';
        ctx.fillRect(0, 0, w, h);
        const b = backdrop.getBoundingClientRect();
        if (b.width && backdrop.width) ctx.drawImage(backdrop, b.left, b.top, b.width, b.height);
        const swarm = document.querySelector('.oc-swarm');          // the video swarm, behind the logo
        if (swarm && swarm.dataset.on === '1' && swarm.width) { const sr = swarm.getBoundingClientRect(); ctx.drawImage(swarm, sr.left, sr.top, sr.width, sr.height); }
        const glowCanvas = document.querySelector('.oc-edge-glow');  // the soft glow round the logo's edges
        if (glowCanvas && glowCanvas.dataset.on === '1' && glowCanvas.width) { const gr = glowCanvas.getBoundingClientRect(); ctx.drawImage(glowCanvas, gr.left, gr.top, gr.width, gr.height); }
        for (const [image, sel] of [[markImage, '.oc-icon'], [nameImage, '.oc-name']]) {
          const el = image && document.querySelector(sel);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          const seen = getComputedStyle(el), alpha = seen.visibility === 'hidden' ? 0 : +seen.opacity;   // (the name fades on scroll)
          if (!alpha) continue;
          ctx.globalAlpha = alpha;
          ctx.drawImage(image, r.left, r.top, r.width, r.height);
          ctx.globalAlpha = 1;
        }
        // on top of the logo, as on the page: the circling reels, then the glass cone (their own canvases)
        for (const sel of ['.oc-reels', '.oc-glass-cone']) {
          const layerEl = document.querySelector(sel);
          if (!layerEl || !layerEl.width || (sel === '.oc-reels' && layerEl.dataset.on !== '1')) continue;
          const r = layerEl.getBoundingClientRect();
          ctx.drawImage(layerEl, r.left, r.top, r.width, r.height);
        }
        // and the service buttons that are showing: their glass, icon and label
        document.querySelectorAll('.oc-svc.on').forEach(item => {
          if (item.style.visibility === 'hidden') return;
          const fade = +getComputedStyle(item).opacity;
          if (!fade) return;
          ctx.globalAlpha = fade;
          const glass = item.querySelector('.lg-glass');
          if (glass && glass.width) { const r = glass.getBoundingClientRect(); ctx.drawImage(glass, r.left, r.top, r.width, r.height); }
          const img = item.querySelector('.oc-svc-icon');
          if (img && img.complete) {
            const r = img.getBoundingClientRect();
            ctx.globalAlpha = fade * +getComputedStyle(img).opacity;
            ctx.filter = 'brightness(1.45) saturate(1.1)';
            ctx.drawImage(img, r.left, r.top, r.width, r.height);
            ctx.filter = 'none';
          }
          const label = item.querySelector('.oc-svc-label');
          if (label) {
            const ls = getComputedStyle(label), r = label.getBoundingClientRect();
            ctx.globalAlpha = fade * +ls.opacity;
            ctx.fillStyle = ls.color;
            ctx.font = `${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const lines = label.textContent.split('\n'), lh = r.height / lines.length;
            lines.forEach((line, i) => ctx.fillText(line, r.left + r.width / 2, r.top + lh * (i + 0.5)));
          }
          ctx.globalAlpha = 1;
        });
        // the rising curve that opens onto the waves, and the story's words (initBrandStory)
        const curve = window.ocCurve;
        if (curve && curve.on && b.width && backdrop.width) {
          ctx.save();
          ctx.beginPath(); ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(backdrop, b.left, b.top, b.width, b.height);
          ctx.restore();
        }
        const logoBox = document.querySelector('.oc-logos');        // the logos below the curve
        if (logoBox && curve && curve.on && getComputedStyle(logoBox).visibility !== 'hidden') {
          ctx.save();
          ctx.beginPath(); ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2); ctx.clip();
          logoBox.querySelectorAll('img').forEach(img => {
            if (!img.complete || !img.naturalWidth) return;
            const e = img.getBoundingClientRect();
            ctx.drawImage(img, e.left, e.top, e.width, e.height);
          });
          ctx.restore();
        }
        const dotsCanvas = document.querySelector('.oc-dots');      // the headline's particles and the space dust
        if (dotsCanvas && dotsCanvas.width) {
          const e = dotsCanvas.getBoundingClientRect();
          if (e.width) ctx.drawImage(dotsCanvas, e.left, e.top, e.width, e.height);
        }
        document.querySelectorAll('.oc-headline .oc-w, .oc-friends').forEach(word => {
          const ws = getComputedStyle(word);
          if (ws.visibility === 'hidden' || +ws.opacity < 0.05) return;
          const r = word.getBoundingClientRect();
          ctx.save();
          if (word.classList.contains('oc-friends') && curve && curve.on) { ctx.beginPath(); ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2); ctx.clip(); }
          ctx.globalAlpha = +ws.opacity;
          ctx.fillStyle = ws.color;
          ctx.font = `${ws.fontWeight} ${parseFloat(ws.fontSize) * r.width / (word.offsetWidth || r.width)}px ${ws.fontFamily}`;   // (the headline may be scaled)
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(word.textContent, r.left + r.width / 2, r.top + r.height / 2);
          ctx.restore();
        });
        if (window.ocDrawReveal) window.ocDrawReveal(ctx, 0, 0);       // and the sprout view (initSproutReveal)
        if (window.ocDrawClients) window.ocDrawClients(ctx, 0, 0);     // and the Clients Success section over it
        // the waves alone (no logo), for the reflections in the rim
        if (wavesOnly.width !== mid.width || wavesOnly.height !== mid.height) { wavesOnly.width = mid.width; wavesOnly.height = mid.height; }
        const wc = wavesOnly.getContext('2d');
        wc.setTransform(wavesOnly.width / w, 0, 0, wavesOnly.height / h, 0, 0);
        wc.fillStyle = '#dcdee8';
        wc.fillRect(0, 0, w, h);
        if (b.width && backdrop.width) wc.drawImage(backdrop, b.left, b.top, b.width, b.height);
        half.getContext('2d').drawImage(sharp, 0, 0, half.width, half.height);
        mid.getContext('2d').drawImage(half, 0, 0, mid.width, mid.height);
        const small = soft.getContext('2d', { willReadFrequently: true });
        small.drawImage(mid, 0, 0, soft.width, soft.height);
        // a smooth Gaussian (about 15 px across for the lens), read straight by the glass, so no streaks
        return blur(small.getImageData(0, 0, soft.width, soft.height), lensStyle ? 2 : 5);
      }

      // three box blurs each way make a smooth Gaussian; cheap on the small copy, works in every browser
      let spare = null;
      function blur(image, r) {
        const { width: w, height: h, data } = image;
        if (!spare || spare.length !== data.length) spare = new Uint8ClampedArray(data.length);
        const pass = (from, to, lines, length, lineStep, pixelStep) => {
          for (let line = 0; line < lines; line++) {
            for (let c = 0; c < 3; c++) {
              const base = line * lineStep + c;
              const at = i => from[base + (i < 0 ? 0 : i >= length ? length - 1 : i) * pixelStep];
              let sum = 0;
              for (let i = -r; i <= r; i++) sum += at(i);
              for (let i = 0; i < length; i++) {
                to[base + i * pixelStep] = sum / (2 * r + 1);
                sum += at(i + r + 1) - at(i - r);
              }
            }
          }
        };
        spare.set(data);                                   // keeps the opaque alpha channel
        for (let n = 0; n < 3; n++) {
          pass(data, spare, h, w, w * 4, 4);
          pass(spare, data, w, h, 4, w * 4);
        }
        return image;
      }

      function disturb(x, y, force) {                       // x, y measured from the centre, in px
        const cx = Math.round((x / panel.offsetWidth + 0.5) * COLS), cy = Math.round((y / panel.offsetHeight + 0.5) * ROWS);
        for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
          const c = cx + i, r = cy + j, k = Math.hypot(i, j) / 6;
          if (k < 1 && c > 0 && r > 0 && c < COLS - 1 && r < ROWS - 1) cur[r * COLS + c] -= force * (0.5 + 0.5 * Math.cos(Math.PI * k));
        }
      }
      function stepWater() {
        for (let y = 1; y < ROWS - 1; y++) for (let i = y * COLS + 1, end = i + COLS - 2; i < end; i++) {
          const lap = cur[i - 1] + cur[i + 1] + cur[i - COLS] + cur[i + COLS] - 4 * cur[i];
          prev[i] = (cur[i] + (cur[i] - prev[i]) * 0.97 + lap * 0.28) * 0.984;
        }
        [cur, prev] = [prev, cur];
      }

      // ----- motion -----
      const spring = () => ({ x: 0, v: 0 });
      const step = (p, target, k, c, dt) => { p.v += ((target - p.x) * k - p.v * c) * dt; p.x += p.v * dt; };
      const S = {};
      for (const key of ['x', 'y', 'w', 'h', 'show', 'pullX', 'pullY', 'bodyX', 'bodyY', 'longX', 'longY',
                         'jiggle', 'swell', 'press', 'hover', 'mx', 'my', 'gx', 'gy', 'gloss', 'flash', 'wob']) S[key] = spring();
      const drag = { down: false, over: false, mx: 0, my: 0, sx: 0, sy: 0, released: -1e9 };

      let mode = 'closed', frame = 0, last = 0, since = 0, timer = 0, water = 0, chosen = -1, active = 0, copied = 0, room = 0, grow = 0, kicked = false;
      const aim = { x: 0, y: 0, w: 0, h: 0 };

      function source() {
        // the button's glass exactly as it is on screen (it grows when pressed, rests when hidden)
        const r = trigger.getBoundingClientRect(), g = trigger.lgShape || { sx: 1, sy: 1, dx: 0, dy: 0 };
        return { x: r.left + r.width / 2 + g.dx, y: r.top + r.height / 2 + g.dy, w: r.width * g.sx, h: r.height * g.sy };
      }
      function destination() {
        return { x: layer.clientWidth / 2, y: layer.clientHeight / 2, w: panel.offsetWidth, h: panel.offsetHeight - grow };
      }
      let handAt = -1;                                     // when the glass started handing back to the button
      function go(to) { mode = to; since = 0; handAt = -1; }

      function render(now) {
        if (mode === 'closed') return;
        frame = requestAnimationFrame(render);
        const dt = clamp((now - last) / 1000, 0, 0.05);
        last = now;
        since += dt;
        if (dropMode !== 'closed') dropRender(now);
        else if (room > 0 && !pillsOut()) setRoom(room > 0.5 ? room * Math.exp(-dt / 0.06) : 0);   // eases back if cut short
        else if (sweep && room > 0 && (mode === 'light' || mode === 'return')) setRoom(room > 0.5 ? room * Math.exp(-dt / 0.1) : 0);   // the sheet sheds the pills' room as it falls back

        joinStep(dt);
        if (!sweep) pillsStep(dt);           // closing with everything: the pills stay as they are while they melt
        if (closeAfterPills && !pillsOut()) { closeAfterPills = false; close(); }   // the pills are in: now close
        jellyStep(dt);

        // as in the reference: the bar floods with light, then stretches straight into the sheet;
        // closing lights the sheet and lets it fall straight back into the bar
        if (mode === 'rise' && since > 0.09) go('bloom');
        if (mode === 'bloom' && since > 0.55) go('open');
        if (mode === 'open' && !fieldIn && !closing) fieldAppear();      // the field forms once the sheet is open
        if (mode === 'light' && since > 0.11) go('return');

        const from = source(), dest = destination();
        let to = dest, k = { pos: [240, 23], w: [260, 25], h: [230, 21] };
        if (mode === 'rise') to = from;
        if (mode === 'return') {
          to = from;
          k = { pos: [300, 33], w: [150, 22], h: [330, 35] };     // width lags, so it spreads as it lands
        }
        const opening = mode === 'bloom' || mode === 'open';
        const showing = mode === 'open' || (mode === 'bloom' && since > 0.14);
        const lit = mode === 'rise' || mode === 'light' || ((mode === 'bloom' || mode === 'return') && since < 0.07);
        const pressed = drag.down;
        const glide = 1 - Math.exp(-dt / 0.045);
        for (const key in aim) aim[key] += (to[key] - aim[key]) * glide;

        // same press and drag as Start Now: the whole sheet follows the finger, held back like a
        // rubber band, keeps its shape with only a hint of stretch, and springs home on release
        const band = (d, limit) => Math.sign(d) * limit * (1 - 1 / (Math.abs(d) * 0.55 / limit + 1));
        let tx = 0, ty = 0, bx = 0, by = 0, lx = 0, ly = 0;
        if (drag.down) {
          const dx = drag.mx - drag.sx, dy = drag.my - drag.sy;
          const dist = Math.hypot(dx, dy) || 1, give = dist / (dist + 190);
          bx = band(dx, 90); by = band(dy, 62);
          tx = dx / dist * give * 20; ty = dy / dist * give * 24;
          lx = Math.abs(dx) / dist * give * 0.35; ly = Math.abs(dy) / dist * give * 0.35;
        } else if (drag.over && mode === 'open') {
          tx = drag.mx * 0.012; ty = drag.my * 0.016;
        }
        // same jelly release as the button: one shared rhythm that fades away
        const rel = (now - drag.released) / 1000;
        const free = !drag.down && rel < 2.2;
        const settle = clamp(rel - 1.2), ease = settle * settle * (3 - 2 * settle);
        const damp = c => free ? mix(5.4, c, ease) : c;
        const tune = v => free ? mix(170, v, ease) : v;

        for (let left = dt; left > 0; left -= 1 / 240) {
          const t = Math.min(left, 1 / 240);
          step(S.x, aim.x, ...k.pos, t); step(S.y, aim.y, ...k.pos, t);
          step(S.w, aim.w, ...k.w, t);   step(S.h, aim.h, ...k.h, t);
          step(S.show, showing ? 1 : 0, showing ? 120 : 420, showing ? 22 : 41, t);
          step(S.pullX, tx, tune(190), damp(22), t); step(S.pullY, ty, tune(190), damp(22), t);
          step(S.bodyX, bx, drag.down ? 260 : 300, drag.down ? 26 : 15, t);   // follows closely, snaps home
          step(S.bodyY, by, drag.down ? 260 : 300, drag.down ? 26 : 15, t);
          step(S.longX, lx, tune(210), damp(18), t); step(S.longY, ly, tune(210), damp(18), t);
          step(S.wob, 0, 175, mode === 'light' || mode === 'return' ? 30 : 4.8, t);
          step(S.flash, lit ? 1 : 0, lit ? 900 : mode === 'return' ? 260 : 80, lit ? 60 : mode === 'return' ? 32 : 18, t);   // gone before the hand-back
          const glossy = mode === 'open' || (mode === 'bloom' && since > 0.25);
          step(S.gloss, glossy ? 1 : 0, glossy ? 70 : 900, glossy ? 17 : 60, t);
          step(S.jiggle, free ? 1.4 * (1 - ease) : 0, 260, 32, t);
          step(S.swell, pressed ? 0.07 : 0, 330, pressed ? 24 : 21, t);      // touched: grows evenly
          step(S.press, pressed ? 1 : 0, pressed ? 300 : 75, pressed ? 33 : 17.5, t);
          step(S.hover, (drag.over || drag.down) && mode === 'open' ? 1 : 0, 120, 22, t);
          step(S.mx, drag.mx, 240, 31, t); step(S.my, drag.my, 240, 31, t);
          step(S.gx, drag.down ? drag.sx : drag.mx, 130, 20, t); step(S.gy, drag.down ? drag.sy : drag.my, 130, 20, t);
        }

        // it lands: give the drop one push, then let it ring down on its own (no ripple in the glass)
        if (mode === 'bloom' && !kicked && since > 0.17) {
          kicked = true;
          S.wob.v += 1.15;
          S.pullY.v += 190;
        }

        const w = Math.max(S.w.x, 8), h = Math.max(S.h.x, 8) + grow;      // grows with the open list
        const cx = S.x.x + S.bodyX.x, cy = S.y.x + S.bodyY.x;
        const wide = 1 + S.jiggle.x, tall = (S.longY.x - S.longX.x) * S.jiggle.x;
        const scaleX = (1 + S.swell.x) * (1 + (S.longX.x * 0.07 - S.longY.x * 0.045) * wide) * (1 - tall * 0.03) * (1 + S.wob.x);
        const scaleY = (1 + S.swell.x) * (1 + (S.longY.x * 0.06 - S.longX.x * 0.045) * wide) * (1 + tall * 0.04) * (1 - S.wob.x * 0.9);
        const grown = clamp((h - grow - from.h) / Math.max(dest.h - from.h, 1));
        const radius = Math.min(w / 2, h / 2, 54);

        // contents swim into focus inside the glass
        const show = clamp(S.show.x);
        const press = clamp(S.press.x);
        const soften = (1 - show) * 6;
        const still = mode === 'open' && show > 0.995 && press < 0.01;
        content.style.opacity = still ? '' : show;
        // touched: the contents fade into the light near the fingertip only
        if (press > 0.01 && mode === 'open') {
          const fx = (S.mx.x - (cx - dest.x)) + panel.offsetWidth / 2, fy = (S.my.x - (cy - dest.y)) + panel.offsetHeight / 2;
          const fade = `radial-gradient(circle 130px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${(1 - press * 0.85).toFixed(3)}) 20%, #000)`;
          content.style.webkitMaskImage = content.style.maskImage = fade;
        } else if (content.style.maskImage) {
          content.style.webkitMaskImage = content.style.maskImage = '';
        }
        content.style.filter = soften > 0.1 && !still ? `blur(${soften}px)` : '';
        const zoom = 1 + (1 - show) * 0.22;
        const moveX = cx - dest.x + S.pullX.x * 0.3 + S.mx.x * 0.006 * S.hover.x;
        const moveY = cy - dest.y + S.pullY.x * 0.3 + S.my.x * 0.008 * S.hover.x;
        const fitX = opening ? clamp(w / dest.w, 0.5, 1.15) : clamp(w / dest.w, 0.3, 1);
        const fitY = opening ? clamp((h - grow) / dest.h, 0.5, 1.15) : clamp((h - grow) / dest.h, 0.3, 1);
        content.style.transform =
          `translate(${moveX}px, ${moveY}px) scale(${scaleX * zoom * mix(fitX, 1, show * show)}, ${scaleY * zoom * mix(fitY, 1, show * show)})`;

        // hand over between the real button and the glass, so neither pops in or out
        const smooth = v => v * v * (3 - 2 * v);
        // on the way home the hand-back starts only once the glass has landed on the button
        // (same place and size), so the two never cross-fade while they differ
        if (mode === 'return' && handAt < 0) {
          const off = Math.abs(S.x.x - from.x) + Math.abs(S.y.x - from.y) + Math.abs(S.w.x - from.w) + Math.abs(S.h.x - from.h);
          if ((off < 3 && since > 0.12) || since > 0.6) handAt = since;
        }
        const hand = mode === 'return' && handAt >= 0 ? smooth(clamp((since - handAt) / 0.14)) : 0;
        const glassIn = mode === 'rise' ? smooth(clamp(since / 0.07))
                      : mode === 'return' ? 1 - hand : 1;
        // START NOW rides up with the glass as it fades away, and rides back down the same way
        const label = mode === 'rise' ? 1 : mode === 'bloom' ? 1 - smooth(clamp(since / 0.24))
                    : mode === 'return' ? smooth(clamp((since - 0.05) / 0.3)) : 0;
        canvas.style.opacity = glassIn;
        trigger.style.opacity = 1 - glassIn;
        // once the glass has fully taken over, the real button stays hidden until the glass hands it
        // back on the way home, so no stray frame can show it sitting where it was
        if (glassIn >= 0.999 && mode !== 'return') trigger.classList.add('lg-away');
        else if (mode === 'return' && hand > 0) trigger.classList.remove('lg-away');
        ghost.style.opacity = label * glassIn;
        // on the way home it settles exactly on the real button's text before handing over
        const home = mode === 'return' ? smooth(clamp((since - 0.18) / 0.2)) : 0;
        // it leaves with the same blur the click gave it, and only sharpens once back home
        const enter = mode === 'rise' ? smooth(clamp(since / 0.09)) : 1;   // blurs in, as the click lights it
        const hazy = (trigger.offsetHeight * 0.085 * (1 - home) + (1 - label) * 3 * (1 - home)) * enter;
        ghost.style.filter = hazy > 0.08 ? `blur(${hazy}px)` : 'none';
        ghost.style.transform = `translate(${mix(cx, from.x, home)}px, ${mix(cy, from.y, home)}px) translate(-50%, -50%)`;

        if (lens) draw(dt, dest, cx, cy, w, h, radius, scaleX, scaleY, grown);

        if (mode === 'return' && handAt >= 0 && since - handAt > 0.14) finishClose();
      }

      // room for the open modal with its list, stretch, wobble and shadow; it only changes
      // when the window does, so nothing is reallocated while animating
      let boxW = 0, boxH = 0;
      function sizeCanvas(vw, vh, dpr) {
        const tall = desktop.matches;                      // (the larger desktop sheet)
        boxW = Math.min(Math.ceil(Math.min(tall ? 820 : 580, vw - 28) * 1.25) + 170, vw + 80);
        boxH = Math.min(tall ? 800 : 660, vh + 80);
        const pw = Math.round(boxW * dpr), ph = Math.round(boxH * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw; canvas.height = ph;
          canvas.style.width = boxW + 'px'; canvas.style.height = boxH + 'px';
          gl.viewport(0, 0, pw, ph);
        }
      }
      function refreshBehind(vw, vh) {
        const blurred = copyBehind(vw, vh);
        [lensStyle ? sharp : mid, blurred, null, mid, wavesOnly].forEach((source, i) => {
          if (!source) return;                                  // unit 2 holds the water
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        });
      }
      // do the costly preparation before the animation starts, not during its first frames
      let prepared = false;
      function prepare() {
        if (!lens || mode !== 'closed') return;
        const vw = window.innerWidth, vh = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        sizeCanvas(vw, vh, dpr);
        refreshBehind(vw, vh);
        prepared = true;
      }
      // once the intro is over, run the glass once unseen so the first opening does not hitch
      const warm = setTimeout(() => {
        snapshotLogo();
        requestAnimationFrame(() => {
          if (!lens || mode !== 'closed') return;
          prepare();
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, 0, 2, 2);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          prepared = false;
        });
      }, 5200);

      function draw(dt, dest, cx, cy, w, h, radius, scaleX, scaleY, grown) {
        const vw = layer.clientWidth, vh = layer.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        sizeCanvas(vw, vh, dpr);
        // Copying what is behind the glass means reading pixels back, which can stall a frame.
        // So it is never done while the glass is changing shape: one copy is taken up front and
        // held (it is heavily blurred), and refreshing resumes once the modal has settled.
        if (lensStyle || !copied || (mode === 'open' && since > 0.9 && ++copied % 3 === 0)) {
          refreshBehind(vw, vh);
          copied = copied || 1;
        }
        water = Math.min(water + dt, 0.1);
        while (water >= 1 / 60) { stepWater(); water -= 1 / 60; }
        for (let i = 0; i < bytes.length; i++) bytes[i] = clamp(128 + cur[i] * 230, 0, 255);
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, COLS, ROWS, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);

        const ox = Math.round(cx - boxW / 2), oy = Math.round(cy - boxH / 2);
        canvas.style.transform = `translate(${ox}px, ${oy}px)`;
        gl.disable(gl.SCISSOR_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(u.uOrigin, ox, oy);
        gl.uniform1f(u.uTall, boxH);

        gl.uniform2f(u.uRes, vw, vh);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform2f(u.uC, cx, cy);
        gl.uniform2f(u.uHalf, w / 2, h / 2);
        gl.uniform1f(u.uRad, radius);
        gl.uniform2f(u.uPull, S.pullX.x, S.pullY.x);
        gl.uniform2f(u.uGrab, S.gx.x, S.gy.x);
        gl.uniform2f(u.uScale, scaleX, scaleY);
        gl.uniform1f(u.uSlosh, clamp(S.pullX.v / 2600 + S.wob.v * 0.035, -0.06, 0.06));
        gl.uniform2f(u.uMouse, S.mx.x - (cx - vw / 2), S.my.x - (cy - vh / 2));   // from the sheet's centre
        gl.uniform1f(u.uHover, clamp(S.hover.x));
        gl.uniform1f(u.uPress, clamp(S.press.x));
        gl.uniform1f(u.uSolid, 0.35 + 0.65 * grown);
        gl.uniform1f(u.uLens, lensStyle ? 1 : 0);
        gl.uniform1f(u.uGloss, clamp(S.gloss.x));
        gl.uniform1f(u.uFlash, clamp(S.flash.x));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // the page may still be moving under the open sheet (a fast scroll is still gliding in when it opens): retake
      // the still of the logo as it moves, so the glass never shows an old pose (at most every 33 ms, plus once
      // when it settles, like Start Now)
      let markAt = 0;
      const onLogoMove = e => {
        if (mode === 'closed') return;
        const now = performance.now();
        if (!(e.detail && e.detail.settled) && now - markAt < 33) return;
        markAt = now;
        snapshotLogo();
      };
      document.addEventListener('opticore:logomove', onLogoMove);
      function open() {
        if (mode !== 'closed') return;
        ensureLens();
        snapshotLogo();                                   // (always: the logo may have moved on scroll since the last time)
        layer.hidden = false;
        const from = source();
        for (const key in S) S[key].x = S[key].v = 0;
        S.x.x = from.x; S.y.x = from.y; S.w.x = from.w; S.h.x = from.h;
        Object.assign(aim, from);
        copied = prepared ? 1 : 0;
        prepared = false;
        setRoom(0);
        selectionReset();
        joinReset();
        jellyReset();
        fieldHide();
        pillsReset();
        closeAfterPills = false; sweep = false;
        closing = false;
        cur.fill(0); prev.fill(0);
        drag.down = drag.over = false;
        drag.released = -1e9;
        content.style.opacity = 0;
        go('rise');
        kicked = false;
        last = performance.now();
        const type = getComputedStyle(trigger);
        ghost.style.font = type.font;
        ghost.style.letterSpacing = type.letterSpacing;
        trigger.setAttribute('aria-expanded', 'true');
        if (page) page.inert = true;
        panel.focus({ preventScroll: true });
        if (lens) gl.clear(gl.COLOR_BUFFER_BIT);
        // queued after the waves' own frame callback, so the lens sees the current frame
        render(last);
      }
      // ----- the field forms like a drop of glass once the sheet is open: first the lens appears,
      // then what is inside rises up through it, large and blurred, and settles sharp.
      // Leaving is the same in reverse: the contents swell and blur away, then the glass melts. -----
      const fieldParts = () => [value, find('.om-chevron'), skipLabel];
      let fieldIn = false, closing = false;
      const ease = 'cubic-bezier(.2,.7,.2,1)';
      function fieldHide() {
        [select, split, skip, goo, ...pills, ...fieldParts()].forEach(el => el.getAnimations().forEach(a => a.cancel()));
        select.style.opacity = skip.style.opacity = '0';
        fieldIn = false;
      }
      function fieldAppear() {
        fieldIn = true;
        select.style.opacity = skip.style.opacity = '';
        // the field forms first, Skip a moment after it
        [[select, 0], [skip, 90]].forEach(([el, wait]) => el.animate([
          { opacity: 0, transform: 'scale(1.12)', filter: 'blur(2px) brightness(1.08)' },
          { opacity: 0.55, transform: 'scale(1.05)', filter: 'blur(0.6px) brightness(1.04)', offset: 0.45 },
          { opacity: 1, transform: 'none', filter: 'none' },
        ], { duration: 420, delay: wait, easing: ease, fill: 'backwards' }));
        fieldParts().forEach(el => el.animate([
          { opacity: 0, transform: 'scale(1.7, 2.1)', filter: 'blur(10px)' },
          { opacity: 0.75, transform: 'scale(1.18, 1.3)', filter: 'blur(3px)', offset: 0.5 },
          { opacity: 1, transform: 'none', filter: 'none' },
        ], { duration: 420, delay: el === skipLabel ? 270 : 180, easing: ease, fill: 'backwards' }));
      }
      function fieldVanish(done) {
        fieldParts().forEach(el => el.animate([
          { opacity: 1, transform: 'none', filter: 'none' },
          { opacity: 0, transform: 'scale(1.6, 1.9)', filter: 'blur(9px)' },
        ], { duration: 220, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }));
        // pills that are out melt away with the field (their own motion stays as it is)
        [goo, ...pills].forEach(el => el.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'blur(3px)' }],
          { duration: 260, delay: 100, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' }));
        const glass = [select, split, skip].map(el => el.animate([
          { opacity: 1, transform: 'none', filter: 'none' },
          { opacity: 0, transform: 'scale(1.06)', filter: 'blur(2px) brightness(1.06)' },
        ], { duration: 260, delay: 150, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' }));
        glass[0].onfinish = done;
      }

      function close(all) {
        if (mode === 'closed' || mode === 'light' || mode === 'return' || closing) return;
        // pills out: fold them back into the field first, and close the sheet once they are in;
        // a click outside (all) melts everything away together with the sheet instead
        if (mode === 'open' && pillsOut()) {
          if (!all) { pillsToggle(false); closeAfterPills = true; return; }
          sweep = true; closeAfterPills = false;
        }
        dropReset();
        drag.down = false;
        // the sheet closes straight away and takes everything inside it along: the contents fade and
        // shrink with the glass as it falls back into the button (no separate melt of the field first)
        fieldIn = false;
        go('light');
      }
      function finishClose() {
        cancelAnimationFrame(frame);
        mode = 'closed';
        layer.hidden = true;
        if (page) page.inert = false;
        trigger.style.opacity = '';
        trigger.classList.remove('lg-away');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.dispatchEvent(new CustomEvent('lg:wobble'));   // the droplet quivers as it re-forms
        trigger.focus({ preventScroll: true });
      }

      // ----- the glass answers the pointer like the button does -----
      const local = e => [e.clientX - layer.clientWidth / 2, e.clientY - layer.clientHeight / 2];
      const letGo = () => {
        if (!drag.down) return;
        drag.down = false;
        if (Math.hypot(S.pullX.x + S.bodyX.x, S.pullY.x + S.bodyY.x) > 6) drag.released = performance.now();
      };
      on(panel, 'pointerenter', e => {
        [drag.mx, drag.my] = local(e);
        S.mx.x = drag.mx; S.my.x = drag.my;
        if (e.pointerType === 'mouse') drag.over = true;
      });
      on(panel, 'pointerleave', e => { if (e.pointerType === 'mouse') drag.over = false; });
      on(panel, 'pointermove', e => {
        [drag.mx, drag.my] = local(e);            // no waves from hovering, only the light follows
      });
      on(panel, 'pointerdown', e => {
        if (isShown() && !e.target.closest('.om-field')) showMenu(false);
        if (pillsOpen && !e.target.closest('.om-field')) pillsToggle(false);
        if (mode !== 'open' || e.button !== 0 || e.target.closest('button, a, .om-drop')) return;
        [drag.mx, drag.my] = local(e);
        drag.sx = drag.mx; drag.sy = drag.my;
        drag.down = true;
        panel.setPointerCapture(e.pointerId);            // no waves from a click, only the light
      });
      on(panel, 'pointerup', letGo);
      on(panel, 'pointercancel', letGo);
      on(panel, 'lostpointercapture', letGo);

      // ----- dropdown: field -> dome -> bright drop -> list, and the same road back -----
      const D = { x: spring(), y: spring(), w: spring(), h: spring(), show: spring(), glow: spring(), bump: spring(), wob: spring() };
      let dropKicked = false;
      let dropMode = 'closed', dropSince = 0, dropLast = 0;
      const isShown = () => dropMode === 'dome' || dropMode === 'egg' || dropMode === 'bloom' || dropMode === 'open';

      // measured inside the field, so the modal's own movement does not disturb it
      function dropShapes() {
        const w = select.offsetWidth, h = select.offsetHeight;
        menu.style.width = w + 'px';                         // as wide as the field
        const listH = menu.offsetHeight;
        return {
          field: { x: w / 2, y: h / 2, w, h },
          dome: { x: w / 2, y: h / 2, w: w * 0.5, h: h * 0.82 },
          egg: { x: w / 2, y: h * 0.98, w: h * 1.75, h: h * 1.9 },
          list: { x: w / 2, y: listH / 2, w, h: listH }
        };
      }
      function dropDraw(shapes) {
        // jelly: wider and flatter, then narrower and taller, fading away
        const wob = D.wob.x;
        const w = Math.max(D.w.x * (1 + wob), 8), h = Math.max(D.h.x * (1 - wob * 0.8), 8);
        drop.style.width = w + 'px';
        drop.style.height = h + 'px';
        drop.style.transform = `translate(${D.x.x - w / 2}px, ${D.y.x - h / 2}px)`;
        const grown = dropMode === 'bloom' || dropMode === 'open' || dropMode === 'sink'
          ? clamp((h - shapes.egg.h) / Math.max(shapes.list.h - shapes.egg.h, 1)) : 0;
        const round = Math.min(mix(Math.min(w, h) / 2, 36, grown), w / 2, h / 2);
        const lean = clamp(wob * 7, -0.45, 0.45);                  // opposite corners swell in turn
        drop.style.borderRadius = `${round * (1 + lean)}px ${round * (1 - lean)}px`;

        const light = clamp(D.glow.x);
        glow.style.opacity = light;
        const rise = Math.max(D.bump.x, 0);
        bump.style.opacity = clamp(rise * 2.5);
        bump.style.transform = `scaleY(${rise})`;

        // items arrive stretched and soft inside the glass, then draw into focus
        const show = clamp(D.show.x);
        menu.style.opacity = show;
        menu.style.filter = show < 0.99 ? `blur(${(1 - show) * 8}px)` : 'none';
        menu.style.transform = `translate(-50%, -50%) scale(${(1 + wob * 0.5) * mix(clamp(w / shapes.list.w, 0.62, 1.12), 1, show) * (1 + (1 - show) * 0.12)}, ` +
                               `${(1 - wob * 0.45) * mix(clamp(h / shapes.list.h, 0.62, 1.12), 1, show) * (1 + (1 - show) * 0.34)})`;
        // the field's own text leaves with the first squeeze, and returns blurred inside the glow
        const label = dropMode === 'dome' ? 1 - clamp(dropSince / 0.05) : dropMode === 'land' ? clamp(dropSince / 0.12) : 0;
        dropLabel.style.opacity = label;
        dropLabel.style.filter = dropMode === 'dome' ? 'blur(4.8px)'
                               : dropMode === 'land' && light > 0.03 ? `blur(${light * 4}px)` : 'none';
        dropLabel.style.zIndex = 1;
        // closing ends with a cross-fade, so the field is there before the glass leaves
        const hand = dropMode === 'land' ? clamp((dropSince - 0.12) / 0.18) : 0;
        select.style.opacity = hand;
        drop.style.opacity = 1 - hand * hand;
        drop.style.pointerEvents = isShown() ? 'auto' : 'none';
        setRoom(Math.max(D.y.x + h / 2 - shapes.field.h, 0));
      }
      // extra height the list needs: Continue moves down with it, and the centred modal
      // grows equally upward and downward
      function setRoom(extra) {
        room = extra;
        const base = Math.min(desktop.matches ? 390 : 260, layer.clientHeight - 28);   // (same as .om-panel's height)
        grow = Math.min(extra, Math.max(layer.clientHeight - 12 - base, 0));
        field.style.marginBottom = extra > 0.1 ? extra + 'px' : '';
        panel.style.height = grow > 0.1 ? base + grow + 'px' : '';
      }
      function dropRender(now) {
        const dt = clamp((now - dropLast) / 1000, 0, 0.05);
        dropLast = now;
        dropSince += dt;
        const next = (after, mode) => { if (dropSince > after) { dropMode = mode; dropSince = 0; } };
        if (dropMode === 'dome') next(0.07, 'egg');
        else if (dropMode === 'egg') next(0.12, 'bloom');
        else if (dropMode === 'bloom') next(0.45, 'open');
        // closing retraces the opening: list -> bright drop -> dome -> field
        else if (dropMode === 'sink') next(0.2, 'pinch');
        else if (dropMode === 'pinch') next(0.08, 'land');

        const shapes = dropShapes();
        const opening = dropMode === 'bloom' || dropMode === 'open';
        const egg = dropMode === 'egg' || dropMode === 'sink';
        const dome = dropMode === 'dome' || dropMode === 'pinch';
        const to = opening ? shapes.list : egg ? shapes.egg : dome ? shapes.dome : shapes.field;
        const k = opening ? { pos: [240, 25], w: [250, 22], h: [230, 21] }
                : dropMode === 'egg' ? { pos: [330, 31], w: [360, 32], h: [330, 30] }
                : dropMode === 'sink' ? { pos: [260, 29], w: [280, 29], h: [270, 28] }
                : dome ? { pos: [520, 44], w: [620, 46], h: [520, 44] }
                : { pos: [400, 33], w: [330, 27], h: [440, 36] };
        const showing = dropMode === 'open' || (dropMode === 'bloom' && dropSince > 0.03);
        const lit = dropMode === 'dome' || dropMode === 'egg' || dropMode === 'pinch' ||
                    (dropMode === 'bloom' && dropSince < 0.04) || (dropMode === 'sink' && dropSince > 0.05);
        const domed = dome || (dropMode === 'land' && dropSince < 0.03);
        for (let left = dt; left > 0; left -= 1 / 240) {
          const t = Math.min(left, 1 / 240);
          step(D.x, to.x, ...k.pos, t); step(D.y, to.y, ...k.pos, t);
          step(D.w, to.w, ...k.w, t);   step(D.h, to.h, ...k.h, t);
          step(D.show, showing ? 1 : 0, showing ? 130 : 300, showing ? 22 : 35, t);
          step(D.glow, lit ? 1 : 0, lit ? 600 : 90, lit ? 49 : 19, t);
          step(D.bump, domed ? 1 : 0, 420, domed ? 34 : 29, t);
          step(D.wob, 0, 190, dropMode === 'bloom' || dropMode === 'open' ? 5.6 : 30, t);
        }
        if (dropMode === 'bloom' && !dropKicked && dropSince > 0.13) { dropKicked = true; D.wob.v += 1.1; }
        dropDraw(shapes);
        if (dropMode === 'land' && dropSince > 0.32) { dropReset(); setRoom(0); }
      }
      function dropReset() {
        dropMode = 'closed';
        drop.style.visibility = 'hidden';
        select.style.opacity = drop.style.opacity = '';
        select.setAttribute('aria-expanded', 'false');
      }

      // ----- Continue (round play button): separates from the field once a service is chosen -----
      const J = spring(), tip = spring();
      let clinging = 0;                                  // how hard the neck is pulling, 0..1
      const dropletQ = spring(), fieldQ = spring();     // jelly ring-down of the play button and the field
      let pending = false, apart = false;
      function joinStep(dt) {
        if (mode === 'light' || mode === 'return') return;
        const want = mode === 'open' && chosen >= 0 && dropMode === 'closed' && !pending ? 1 : 0;
        if (!want && J.x === 0 && !pending) return;
        for (let left = dt; left > 0; left -= 1 / 240) {
          const t = Math.min(left, 1 / 240);
          step(J, want, want ? 78 : 190, want ? 12 : 26, t);
          step(tip, 0, 380, 20, t);
          // water has no sudden kicks: the neck draws both drops out, and when it
          // snaps surface tension takes them back and they ring down by themselves
          step(dropletQ, clinging * 0.13, 230, want ? 4.6 : 30, t);
          step(fieldQ, clinging * 0.055, 140, want ? 4.2 : 30, t);
        }
        if (!want && J.x < 0.004) J.x = J.v = 0;
        joinDraw(want);
        if (pending && J.x < 0.05) { pending = false; J.x = J.v = 0; joinDraw(0); showMenu(true); }
      }
      function joinDraw(want) {
        const size = select.offsetHeight, space = 16;
        const at = Math.max(J.x, 0), offset = at * (size + space);   // how far the button has travelled right
        const gap = offset - size;                                   // space between the two shapes
        const reach = 15;                                            // the neck snaps beyond this gap
        const done = clamp((at - 0.62) / 0.36);
        slot.style.width = offset + 'px';
        slot.style.visibility = at > 0.01 ? 'visible' : 'hidden';
        const round = mix(0.55, 1, clamp(at * 1.12));
        clinging = want && gap > -10 && gap < reach ? clamp((gap + 10) / (reach + 6)) : 0;       // drawn out while the two still cling
        split.style.left = gap + 'px';
        const q = dropletQ.x;
        split.style.transform = `scale(${round * (1 + q)}, ${round / (1 + q)})`;
        // the surface lags behind the body, so the drop turns slightly egg-shaped as it moves
        const egg = clamp(dropletQ.v * 5, -7, 7);
        next.style.borderRadius = Math.abs(egg) > 0.1 ? `${50 - egg}% ${50 + egg}% ${50 + egg}% ${50 - egg}% / 50%` : '';
        // the icon floats inside, moving less than the glass around it
        playIcon.style.transform = `scale(${1 - q * 0.45}, ${1 + q * 0.45})`;

        split.style.opacity = clamp(at * 3.5);
        // whatever is still inside the field stays hidden, so it emerges from the right edge
        const hide = gap < 0
          ? `radial-gradient(circle ${size / 2}px at ${-gap - size / 2}px 50%, transparent 98%, #000 100%)` : 'none';
        split.style.webkitMaskImage = split.style.maskImage = hide;
        split.style.clipPath = gap < 0 ? `inset(-30px -30px -30px ${Math.max(-gap - size / 2, 0)}px)` : 'none';
        next.disabled = !(want && at > 0.8);
        playIcon.style.opacity = done;
        playIcon.style.filter = done > 0.02 && done < 0.98 ? `blur(${(1 - done) * 5}px)` : 'none';

        // the neck: broad as they part, thinning to nothing, then both tips spring back
        const pull = clamp(gap / reach), cy = size / 2;
        if (gap > reach && !apart) { apart = true; tip.x = 1; tip.v = 0; }
        if (gap < reach) apart = false;
        let fill = '', edge = '';
        if (gap > -9 && gap < reach) {
          // it joins the two curved outlines and is pinched in the middle
          const r0 = size / 2, r1 = r0 * round, a = r1 * 0.74;
          const waist = a * 0.66 * Math.pow(1 - pull, 1.2) + 0.5;
          const x0 = -(r0 - Math.sqrt(r0 * r0 - a * a)) - 0.5;
          const x1 = Math.max(gap, -4) + (r0 - Math.sqrt(Math.max(r1 * r1 - a * a, 0))) + 0.5;
          const xm = (x0 + x1) / 2, bend = 2 * waist - a;            // curve passes through the waist
          const top = `M${x0} ${cy - a}Q${xm} ${cy - bend} ${x1} ${cy - a}`;
          fill = `${top}L${x1} ${cy + a}Q${xm} ${cy + bend} ${x0} ${cy + a}Z`;
          edge = `${top}M${x1} ${cy + a}Q${xm} ${cy + bend} ${x0} ${cy + a}`;
        } else if (gap >= reach && tip.x > 0.03) {
          const d = tip.x * 7, r = 15;
          fill = `M-2 ${cy - r}C-2 ${cy - r / 3} ${d} ${cy - r / 4} ${d} ${cy}S-2 ${cy + r / 3} -2 ${cy + r}Z` +
                 `M${gap + 2} ${cy - r}C${gap + 2} ${cy - r / 3} ${gap - d} ${cy - r / 4} ${gap - d} ${cy}S${gap + 2} ${cy + r / 3} ${gap + 2} ${cy + r}Z`;
        }
        neckFill.setAttribute('d', fill);
        neckEdge.setAttribute('d', edge);
      }
      function joinReset() { pending = false; apart = false; J.x = J.v = tip.x = tip.v = 0; dropletQ.x = dropletQ.v = fieldQ.x = fieldQ.v = 0; clinging = 0; joinDraw(0); }
      // if Continue is out, it flows back into the field first and the list opens after it
      function openMenu() {
        if (pending) { pending = false; return; }
        if (J.x > 0.05) pending = true;
        else showMenu(true);
      }

      // ----- Company / Individual / Other's: the field opens like a dropdown, but instead of a list
      // three pills bud out of it one after another, exactly the way Continue separates from the
      // field: each starts hidden inside the one above, travels out on a bouncy spring while it grows,
      // held by a pinched liquid neck that snaps once they part, and its label blurs in at the end.
      // Closing runs the other way, last pill first, each flowing back up into the one above it. -----
      const pills = [...layer.querySelectorAll('.om-pill')];
      const goo = find('.om-goo'), gooFilter = goo.querySelector('filter'), gooShapes = [...goo.querySelectorAll('rect:not(.om-goo-solo)')];
      const gooWaists = [...goo.querySelectorAll('path')];
      const gooSolo = goo.querySelector('.om-goo-solo');
      const pillLabels = pills.map(el => el.querySelector('.om-pill-label'));
      const P = pills.map(() => ({ at: spring(), tip: spring(), q: spring(), dy: spring(), qd: 7.4, dyd: 8, apart: false, cling: 0, want: 0, joined: false }));
      const recoil = [spring(), spring(), spring(), spring()];   // the field and each pill spring back when one tears off
      let pillsOpen = false, closeAfterPills = false, sweep = false;          // (a close waits for the pills to fold away)
      const PILLS_OPEN = 1.6, PILLS_CLOSE = 1.25;              // seconds for all three pills to form (each then wobbles) / to merge back
      const E = spring();                                       // the whole shape change, 0 (closed) to 1 (open)
      let pace = 0;                                             // moves at a steady speed; E follows it smoothly
      let together = false;                                     // closing from fully open: all pills merge back at once
      const PILLS_TOGETHER = 0.7;                               // seconds for that merge
      let chain = false;                                        // opening from closed: all three drop out together like a released chain
      const PILLS_CHAIN = 1.0;                                  // seconds for the chain to drop and split (the wobbles ring on after)
      const CHAIN_Q = [5.6, 8.5, 11.6], CHAIN_QD = [7.4, 5.8, 4.6];      // each link further down wobbles more, and for longer
      const CHAIN_DY = [50, 95, 150], CHAIN_DYD = [9, 7, 5.4];         // and bounces further on its drop
      const pillsOut = () => pillsOpen || E.x > 0.004 || E.v !== 0;
      function pillsToggle(open) {
        if (open && (mode !== 'open' || closing || closeAfterPills)) return;
        if (!open && pillsOpen && E.x > 0.97) together = true;   // (from part-way open, they fold back in turn)
        if (open && !pillsOpen && E.x < 0.003 && !together) chain = true;   // from fully closed: they open together, as a chain
        pillsOpen = open;
        select.setAttribute('aria-expanded', String(open));
        select.classList.toggle('om-pills-open', open);
      }
      function pillsStep(dt) {
        if (mode === 'light' || mode === 'return' || !pillsOut()) return;
        for (let left = dt; left > 0; left -= 1 / 240) {
          const t = Math.min(left, 1 / 240);
          // out: a little overshoot so the separated pills bounce and settle; back: firm, no bounce
          // slow enough that each pill can form in turn; back in a little quicker
          // a steady pace, so every pill gets the same time, then E follows it smoothly
          const span = together ? PILLS_TOGETHER : chain ? PILLS_CHAIN : pillsOpen ? PILLS_OPEN : PILLS_CLOSE;
          pace = pillsOpen ? Math.min(pace + t / span, 1) : Math.max(pace - t / span, 0);
          // (only once the shape itself has fully arrived, not just the timer, or it would switch
          //  back to one-by-one mid-way and show a step)
          if ((pace === 0 && E.x < 0.003) || (pace === 1 && E.x > 0.997)) together = chain = false;
          step(E, pace, 90, 19, t);
          P.forEach(p => { step(p.q, 0, 280, p.qd, t); step(p.dy, 0, 170, p.dyd, t); });                         // the wobble: a few swings, settled within its turn                         // a free drop wobbles for a while
          recoil.forEach(r => step(r, 0, 105, 5.7, t));
        }
        if (!pillsOpen && pace === 0 && E.x < 0.003 && Math.abs(E.v) < 0.05) { E.x = E.v = 0; together = chain = false; }   // fully in: next opening is one by one again
        pillsDraw();
      }
      // As in the reference: the field lights up and swells, the lit body stretches down into one long
      // capsule, lobes swell where each pill will sit with waists between them, and the waists thin,
      // pinch and snap, leaving separate pills that round off and settle. Closing runs it backwards.
      function pillsDraw() {
        const size = select.offsetHeight || 56, space = 18;
        const W = select.offsetWidth, cx = W / 2, n = P.length;
        const shapeOf = el => { const j = jellies.find(j => j.el === el); return (j && j.shape) || { x: 0, y: 0, sx: 1, sy: 1 }; };
        const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
        const rect = (r, b) => {
          if (!b || b.w < 0.5 || b.h < 0.5) { r.setAttribute('width', 0); r.setAttribute('height', 0); return; }
          r.setAttribute('x', b.x.toFixed(2)); r.setAttribute('y', b.y.toFixed(2));
          r.setAttribute('width', b.w.toFixed(2)); r.setAttribute('height', b.h.toFixed(2));
          r.setAttribute('rx', (b.rx ?? Math.min(b.w, b.h) / 2).toFixed(2));
        };
        const on = pillsOut();
        goo.classList.toggle('on', on);
        select.classList.toggle('om-goo-on', on);

        const e = E.x;
        const glow = smoothstep(0, 0.04, e) * (1 - smoothstep(0.08, 0.16, e));  // lit as it first starts to stretch
        const swell = glow * 0.06;                                            // and swells a little with the light
        // the body reaches down one pill at a time, just ahead of that pill's turn to split off
        // each pill has its own third of the sequence: reach, swell, pinch and snap, then wobble;
        // the next one only starts reaching once the last has wobbled and settled
        // each pill's own clock: one after another normally; all at once when they merge back together
        // as a chain: one shared drop, each link only a moment behind the one above it
        const ei = i => together ? i / 3 + e * 0.2 : chain ? i / 3 + 0.26 * clamp((e - i * 0.08) / 0.6) : e;
        const reachOf = i => smoothstep(i / 3, i / 3 + 0.12, ei(i));
        const last = n * (size + space) + size;                               // bottom of the last pill
        const length = P.reduce((l, p, i) => l + reachOf(i) * (size + space), size);
        // merging together: once joined, the whole body draws up into the field at once
        const pull = together ? reachOf(0) : 1;
        const rest = P.map((p, i) => (i + 1) * (size + space) * pull);
        const tops = rest.map((y, i) => y + P[i].dy.x);                     // (+ the chain's bounce on its drop)

        const f = shapeOf(select);
        const boxes = [{ x: cx - W * (1 + swell) * f.sx / 2 + f.x, y: size / 2 - size * (1 + swell) * f.sy / 2 + f.y,
                         w: W * (1 + swell) * f.sx, h: size * (1 + swell) * f.sy }];
        const bridges = [];
        let need = 0, joinedMost = 0;
        P.forEach((p, i) => {
          // each lobe swells once the body has reached past it, then its waist above thins and snaps
          // normally the body reaches down pill by pill; merging together, every pill draws back into
          // the one above it at the same time (so none is left waiting for the one below)
          const reached = together ? (pull > 0.01 ? 1 : 0) : clamp((length - rest[i]) / size);
          const filled = together ? size * smoothstep(0, 0.25, pull) : clamp(length - rest[i], 0, size);   // how much of it the body has reached
          // one after another: each lobe swells, its waist thins and snaps, then the next begins
          const at = i / 3 + 0.08;                                            // its turn (see reachOf)
          const lobe = smoothstep(at, at + 0.08, ei(i)) * reached;
          const sep = smoothstep(at + 0.04, at + 0.12, ei(i));                // 0: joined, 1: snapped apart (then it wobbles)
          const was = p.at.x;
          p.at.x = sep;                                                       // (the rest of the code reads this)
          if (was < 0.9 && sep >= 0.9 && chain) {                             // a link of the chain comes free: lower ones swing more
            p.qd = CHAIN_QD[i]; p.dyd = CHAIN_DYD[i];
            p.q.v += CHAIN_Q[i]; p.dy.v += CHAIN_DY[i]; recoil[i].v -= 2; S.wob.v += 0.4;
          }
          else if (was < 0.9 && sep >= 0.9) { p.qd = 7.4; p.q.v += 3.2; recoil[i].v -= 2; S.wob.v += 0.6; }   // it snaps free: it wobbles, the one above springs back, and the sheet wobbles as it grows
          else if (was >= 0.9 && sep < 0.9) { S.wob.v += together ? 0.15 : 0.45; }              // it merges back: the sheet wobbles as it shrinks (one wobble when all merge at once)
          const q = p.q.x, bulge = 1 + lobe * (1 - sep) * 0.1;                // lobes round out while still joined
          joinedMost = Math.max(joinedMost, lobe * (1 - sep));
          const s = shapeOf(pills[i]);
          // the wobble keeps its volume: taller and narrower, then wider and shorter, fading away
          const w = W * bulge * (1 - q * 0.05), h = size * bulge * (1 + q * 0.32);
          // still part of the stretching body until its turn: the body fills it in from the top
          boxes.push(filled > 0.5 ? (filled < size
            ? { x: cx - W / 2, y: tops[i], w: W, h: filled, rx: Math.min(filled, size) / 2 }
            : { x: cx - w * s.sx / 2 + s.x, y: tops[i] + size / 2 - h * s.sy / 2 + s.y, w: w * s.sx, h: h * s.sy }) : null);
          // the waist above it: an hourglass between the two lobes, straight while they are one body,
          // curving in as the lobes swell, then thinning to a point and gone
          const yA = i === 0 ? size : tops[i - 1] + size, yB = tops[i];
          const ends = W / 2 - size * 0.5;                                  // inside the lobes' straight part
          const mid = (W / 2) * (0.86 - lobe * 0.42) * Math.pow(1 - sep, 1.4);   // never flat-sided: always a slight waist
          // full width (one body) until this pill's turn, then it narrows to a thread and snaps
          const yEnd = Math.min(yB + size * 0.5, tops[i] + filled);
          bridges.push(filled > 0.5 && mid > 0.4 ? { yA: yA - size * 0.5, yB: yEnd, ends, mid: Math.min(mid, W / 2) } : null);
          const el = pills[i], shown = e > 0.04 && (lobe > 0.01 || reached > 0);
          el.style.visibility = shown ? 'visible' : 'hidden';
          el.style.height = size + 'px';
          el.style.width = W + 'px';
          el.style.top = `${tops[i]}px`;                                  // (not a transform: the press scale would scale it too)
          el.style.transform = '';
          el.style.opacity = '';
          el.style.clipPath = 'none';
          const ready = sep > 0.9 && pillsOpen;
          el.style.pointerEvents = ready ? 'auto' : 'none';
          el.tabIndex = ready ? 0 : -1;
          // the icons appear blurred in the lobes and sharpen as they separate
          const show = smoothstep(at + 0.02, at + 0.09, ei(i)), sharp = smoothstep(at + 0.07, at + 0.14, ei(i));
          pillLabels[i].style.opacity = show < 0.999 ? show.toFixed(3) : '';
          const blur = (1 - sharp) * 6;
          pillLabels[i].style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
          if (shown) need = Math.max(need, (together ? rest[i] + filled : Math.min(length, rest[i] + size)) - size + 6);   // (the bounce doesn't move the sheet)
        });
        // the field springs back too as the last waist under it lets go
        boxes.forEach((b, k) => { if (b) { const r = recoil[k].x * size * 0.06; b.h += r; b.y -= r / 2; b.w -= r * 0.5; b.x += r * 0.25; } });
        const body = null;                                                    // (the body is the pills and their waists)
        // a pill being pressed or dragged is drawn on its own, so it never runs into its neighbours
        const held = P.findIndex((p, i) => {
          const j = jellies.find(j => j.el === pills[i]);
          return j && p.at.x > 0.9 && (j.down || j.pulse > 0 || j.blur.x > 0.02 || Math.abs(j.grow.x) > 0.004 ||
                                       Math.abs(j.x.x) > 0.3 || Math.abs(j.y.x) > 0.3);
        });
        rect(gooSolo, held >= 0 ? boxes[held + 1] : null);
        if (held >= 0) boxes[held + 1] = null;
        [...boxes, body].forEach((b, k) => rect(gooShapes[k], b));
        for (let k = boxes.length + 1 + bridges.length; k < gooShapes.length; k++) rect(gooShapes[k], null);
        // the waists: a rounded bar centred between the lobes, whose width shrinks to a thread and then
        // to nothing; the liquid blur curves its joins into the hourglass on its own
        bridges.forEach((b, k) => rect(gooShapes[boxes.length + 1 + k], b && {
          x: cx - b.mid, y: b.yA, w: b.mid * 2, h: b.yB - b.yA, rx: Math.min(b.mid, size / 2) }));
        gooWaists.forEach(w => w.setAttribute('d', ''));
        // the light: the body glows white while it stretches; the field's text blurs into it
        // milky while it is one body splitting (so the waists read as liquid), clear glass once apart
        gooFilter.querySelector('.om-goo-body').setAttribute('flood-opacity', Math.min(0.2 + 0.45 * glow + 0.4 * joinedMost, 0.7).toFixed(3));
        const fieldBlur = glow * 5;
        [value, find('.om-chevron')].forEach(el => {
          el.style.filter = fieldBlur > 0.05 ? `blur(${fieldBlur.toFixed(2)}px)` : '';
          el.style.opacity = glow > 0.01 ? (1 - glow * 0.6).toFixed(3) : '';
        });
        const h = last + size + 80;
        // room around everything, including a pill pulled out sideways or grown by a press
        gooFilter.setAttribute('x', -W * 0.6); gooFilter.setAttribute('y', -size * 3);
        gooFilter.setAttribute('width', W * 2.2); gooFilter.setAttribute('height', h + size * 6);
        setRoom(need > 0.5 ? need : 0);
      }
      function pillsReset() {
        pillsToggle(false);
        pace = 0; together = chain = false;
        P.forEach(p => { p.at.x = p.at.v = p.tip.x = p.tip.v = p.q.x = p.q.v = p.dy.x = p.dy.v = 0; p.qd = 7.4; p.dyd = 8; p.apart = false; p.cling = 0; p.want = 0; p.joined = false; });
        recoil.forEach(r => { r.x = r.v = 0; });
        E.x = E.v = 0;
        pills.forEach(el => el.getAnimations().forEach(a => a.cancel()));
        pillsDraw();
      }
      // for now each pill announces the choice; later they become real links
      pills.forEach((el, i) => {
        on(el, 'click', e => {
          e.preventDefault();
          document.dispatchEvent(new CustomEvent('opticore:choose', { detail: { choice: el.dataset.choice } }));
        });
        on(el, 'dragstart', e => e.preventDefault());           // never the browser's own link drag
        // arrow keys move between the pills, and up from the first returns to the field
        on(el, 'keydown', e => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          const to = i + (e.key === 'ArrowDown' ? 1 : -1);
          (to < 0 ? select : pills[Math.min(to, pills.length - 1)]).focus({ preventScroll: true });
        });
      });

      // ----- the field and the play button stretch like droplets, but stay where they are -----
      // 'translate' and 'scale' are used so the hover and press styles on 'transform' keep working
      const jellies = [
        { el: select, inner: [value], wobble: () => fieldQ.x },
        { el: next, inner: [playIcon], wobble: () => 0 },
        { el: skip, inner: [skipLabel], wobble: () => 0 },
        ...pills.map((el, i) => ({ el, inner: [pillLabels[i]], wobble: () => 0 })),
      ].map(j => Object.assign(j, { x: spring(), y: spring(), down: false, id: -1, dirX: 1, dirY: 1, blur: spring(), grow: spring(), pulse: 0, sx: 0, sy: 0, tx: 0, ty: 0, moved: false }));
      // the field and Skip move, grow and light up exactly like Start Now, each with its own light
      jellies.filter(j => j.el !== next).forEach(j => { j.likeStart = true; j.light = j.el.querySelector('.om-light'); });

      // pulls easily at first, then resists, and never goes past the limit
      const rubber = (d, limit) => Math.sign(d) * limit * (1 - Math.exp(-Math.abs(d) / (limit * 2.4)));
      // Start Now's rubber band: about half as far as the finger at first, ever less the further it goes
      const band = (d, limit) => Math.sign(d) * limit * (1 - 1 / (Math.abs(d) * 0.55 / limit + 1));
      // the light sits under the pointer, measured inside the button it belongs to
      const aimLight = (j, e) => {
        const r = j.el.getBoundingClientRect(), k = r.width / (j.el.offsetWidth || 1);
        j.light.style.setProperty('--gx', `${((e.clientX - r.left) / k).toFixed(1)}px`);
        j.light.style.setProperty('--gy', `${((e.clientY - r.top) / k).toFixed(1)}px`);
      };

      jellies.forEach(j => {
        on(j.el, 'pointerdown', e => {
          if (e.button !== 0 || j.el.disabled) return;
          j.down = true; j.moved = false; j.id = e.pointerId;
          j.pulse = 0.14;
          j.sx = e.clientX; j.sy = e.clientY; j.tx = j.ty = 0;
          j.el.setPointerCapture(e.pointerId);
          if (j.likeStart) aimLight(j, e);
        });
        on(j.el, 'pointermove', e => {
          if (!j.down || e.pointerId !== j.id) return;
          const dx = e.clientX - j.sx, dy = e.clientY - j.sy;
          if (Math.hypot(dx, dy) > 8) j.moved = true;
          if (j.likeStart) {
            const h = j.el.offsetHeight || 56;
            j.tx = band(dx, h * 2.0); j.ty = band(dy, h * 1.4);
            aimLight(j, e);
          } else {
            j.tx = rubber(dx, 24); j.ty = rubber(dy, 18);
          }
          j.dirX = Math.sign(dx) || 1; j.dirY = Math.sign(dy) || 1;
        });
        const release = () => { j.down = false; j.tx = j.ty = 0; };
        on(j.el, 'pointerup', release);
        on(j.el, 'pointercancel', release);
        on(j.el, 'lostpointercapture', release);
      });
      // a drag only plays with the droplet; it is not a click
      on(content, 'click', e => {
        const j = jellies.find(j => j.el.contains(e.target));
        if (j && j.moved && e.detail) e.stopPropagation();
        if (j) { j.moved = false; if (!e.detail) j.pulse = 0.14; }   // keyboard presses blur too
      }, true);

      let openIn = 0;     // the list waits a moment after a click, so the blur is seen (as on Start Now)
      function jellyStep(dt) {
        jellies.forEach(j => {
          j.pulse = Math.max(j.pulse - dt, 0);
          const pressed = j.down || j.pulse > 0;               // even a quick tap shows the blur
          for (let left = dt; left > 0; left -= 1 / 240) {
            const t = Math.min(left, 1 / 240);
            step(j.blur, pressed ? 1 : 0, pressed ? 300 : 75, pressed ? 33 : 17.5, t);   // same as Start Now
            if (j.likeStart) {
              // as Start Now: follows the finger closely, grows while held, snaps home with a slight overshoot
              step(j.x, j.tx, j.down ? 260 : 300, j.down ? 26 : 15, t);
              step(j.y, j.ty, j.down ? 260 : 300, j.down ? 26 : 15, t);
              step(j.grow, pressed ? 0.17 : 0, 330, pressed ? 24 : 21, t);
            } else {
              // follows the finger closely; once let go it swings past home and settles
              step(j.x, j.tx, j.down ? 420 : 190, j.down ? 34 : 6, t);
              step(j.y, j.ty, j.down ? 420 : 190, j.down ? 34 : 6, t);
            }
          }
          jellyDraw(j);
        });
        if (openIn > 0 && (openIn -= dt) <= 0) { openIn = 0; if (mode === 'open' || mode === 'bloom') openMenu(); }
      }
      function jellyDraw(j) {
        if (j.likeStart) return fieldDraw(j);
        const w = j.el.offsetWidth || 56, h = j.el.offsetHeight || 56;
        const x = j.x.x, y = j.y.x, f = j.wobble();
        const still = Math.abs(x) < 0.05 && Math.abs(y) < 0.05;
        // longer along the pull and thinner across it; the far side hardly moves
        // signed against the way it was pulled, so after release it squeezes, stretches, squeezes
        const longX = x * j.dirX / w, longY = y * j.dirY / h;
        const sx = (1 + longX * 0.85) * (1 - longY * 0.12) * (1 + f * 0.4);
        const sy = (1 + longY * 0.6) * (1 - clamp(longX * 0.9, -0.16, 0.16)) / (1 + f);
        j.el.style.translate = still ? '' : `${x * 0.45}px ${y * 0.45}px`;
        j.el.style.scale = still && Math.abs(f) < 0.0008 ? '' : `${sx} ${sy}`;
        // what is inside floats: it leans further toward the pull but stretches less
        j.inner.forEach(el => {
          el.style.translate = still ? '' : `${x * 0.22}px ${y * 0.22}px`;
          el.style.scale = still ? '' : `${mix(1 / sx, 1, 0.45)} ${mix(1 / sy, 1, 0.45)}`;
          const b = clamp(j.blur.x);
          if (b > 0.02) {
            el.style.filter = `blur(${b * h * 0.085}px)`;
            el.style.opacity = 1 - b * 0.35;
          } else if (j.blurred) {
            el.style.filter = el.style.opacity = '';
            if (el === playIcon) el.style.opacity = 1;
          }
          j.blurred = b > 0.02;
        });
      }
      // the field: moves with the finger as a whole, grows while held, lit by a disc under the pointer
      function fieldDraw(j) {
        const w = j.el.offsetWidth || 56, h = j.el.offsetHeight || 56;
        const x = j.x.x, y = j.y.x, f = j.wobble(), g = Math.max(j.grow.x, -0.05);
        const still = Math.abs(x) < 0.05 && Math.abs(y) < 0.05 && Math.abs(g) < 0.001;
        // only a hint of liquid stretch along the pull
        const longX = Math.abs(x) / (h * 2.0), longY = Math.abs(y) / (h * 1.4);
        const sx = (1 + g) * (1 + longX * 0.06 - longY * 0.03) * (1 + f * 0.4);
        const sy = (1 + g) * (1 + longY * 0.05 - longX * 0.04) / (1 + f);
        j.el.style.translate = still ? '' : `${x}px ${y}px`;
        j.el.style.scale = still && Math.abs(f) < 0.0008 ? '' : `${sx} ${sy}`;
        j.shape = { x, y, sx, sy };                            // the liquid surface follows it
        const b = clamp(j.blur.x);
        j.light.style.opacity = b > 0.005 ? (b * 0.95).toFixed(3) : '';
        j.el.classList.toggle('om-held', j.down || j.pulse > 0);
      }
      function jellyReset() {
        jellies.forEach(j => {
          j.down = j.moved = false;
          j.grow.x = j.grow.v = 0;
          openIn = j.pulse = j.blur.x = j.blur.v = 0;
          j.x.x = j.x.v = j.y.x = j.y.v = j.tx = j.ty = 0;
          jellyDraw(j);
        });
      }

      function highlight(i) {
        active = (i + options.length) % options.length;
        options.forEach((el, n) => el.classList.toggle('om-active', n === active));
        menu.setAttribute('aria-activedescendant', options[active].id);
      }
      function showMenu(show) {
        if (show === isShown()) return;
        if (show) {
          const shapes = dropShapes();
          if (dropMode === 'closed') {
            for (const key of ['x', 'y', 'w', 'h']) { D[key].x = shapes.field[key]; D[key].v = 0; }
            for (const key of ['show', 'glow', 'bump', 'wob']) D[key].x = D[key].v = 0;
          }
          highlight(Math.max(chosen, 0));
          dropText.textContent = value.textContent;
          dropText.style.color = chosen < 0 ? '#565773' : '';
          jellyReset();
          dropMode = 'dome'; dropSince = 0; dropKicked = false;
          drop.style.visibility = 'visible';
          dropDraw(shapes);
          menu.focus({ preventScroll: true });
        } else {
          dropText.textContent = value.textContent;
          dropText.style.color = chosen < 0 ? '#565773' : '';
          dropMode = 'sink'; dropSince = 0;
        }
        select.setAttribute('aria-expanded', String(show));
        dropLast = performance.now();
      }
      function choose(i) {
        chosen = i;
        options.forEach((el, n) => el.setAttribute('aria-selected', String(n === i)));
        value.textContent = options[i].textContent.trim();
        select.classList.remove('om-empty');
        showMenu(false);
        select.focus({ preventScroll: true });
      }

      // every opening starts fresh (done on open, so nothing changes while the modal is fading out)
      function selectionReset() {
        chosen = -1;
        active = 0;
        options.forEach(el => { el.setAttribute('aria-selected', 'false'); el.classList.remove('om-active'); });
        menu.removeAttribute('aria-activedescendant');
        value.textContent = 'Select a service';
        select.classList.add('om-empty');
      }

      // light follows the pointer across the glossy controls, as on Start Now
      [select, next].forEach(el => on(el, 'pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%');
        el.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%');
      }));

      // a drag only wobbles the droplet; a tap or click opens the modal
      let downAt = null;
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-expanded', 'false');
      on(trigger, 'pointerdown', e => { downAt = [e.clientX, e.clientY]; snapshotLogo(); });
      on(trigger, 'click', e => {
        const dragged = e.detail !== 0 && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 12;
        if (dragged) return;
        clearTimeout(timer);
        requestAnimationFrame(prepare);          // inside a frame, after the waves have drawn
        timer = setTimeout(open, 110);           // let the press be seen first
      });

      // close by clicking outside (the press has to start outside too)
      let outside = false;
      on(shade, 'pointerdown', () => { outside = true; });
      on(panel, 'pointerdown', () => { outside = false; });
      on(shade, 'click', () => { if (outside) close(true); outside = false; });

      // the field behaves like a dropdown, but opens the pills (the old list stays available in code)
      on(select, 'click', () => { jellies[0].pulse = 0.14; pillsToggle(!pillsOpen); });
      on(select, 'keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (!pillsOpen) pillsToggle(true); else pills[0].focus({ preventScroll: true }); }
        if (e.key === 'ArrowUp') { e.preventDefault(); pillsToggle(false); }
      });
      options.forEach((el, i) => {
        on(el, 'click', () => choose(i));
        on(el, 'pointermove', () => highlight(i));
      });
      on(menu, 'keydown', e => {
        const moves = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
        if (e.key in moves) { e.preventDefault(); highlight(moves[e.key]); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
        else if (e.key === 'Tab') { showMenu(false); select.focus({ preventScroll: true }); }
      });
      on(document, 'keydown', e => {
        if (mode === 'closed' || e.key !== 'Escape') return;
        if (pillsOpen) { pillsToggle(false); select.focus({ preventScroll: true }); }
        else if (isShown()) { showMenu(false); select.focus({ preventScroll: true }); }
        else close();
      });
      // Skip: move on without choosing a service
      on(skip, 'click', () => {
        document.dispatchEvent(new CustomEvent('opticore:continue', { detail: { service: null, skipped: true } }));
      });
      on(next, 'click', () => {
        document.dispatchEvent(new CustomEvent('opticore:continue', { detail: { service: options[chosen].textContent.trim() } }));
      });

      return function destroy() {
        document.removeEventListener('opticore:logomove', onLogoMove);
        offs.forEach(off => off());
        clearTimeout(timer);
        clearTimeout(warm);
        cancelAnimationFrame(frame);
        dropReset();
        textures.forEach(t => gl.deleteTexture(t));
        layer.hidden = true;
        if (page) page.inert = false;
        trigger.style.opacity = '';
        trigger.classList.remove('lg-away');
      };
    }

    cleanups.push(run('modal', () => initServiceModal(document.getElementById('startNow'), document.getElementById('serviceModal'),
                     document.getElementById('waveCanvas'))));


    return () => {
        for (const stop of cleanups.reverse()) {
            try { if (typeof stop === 'function') stop(); } catch (error) { console.error(error); }
        }
    };
}
