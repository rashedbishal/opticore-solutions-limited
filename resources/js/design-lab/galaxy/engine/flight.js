// Endless flight: scroll / touch / keys move a target distance along -Z; the camera eases toward it.
// "Back to home" is a fast reverse flight to the portrait. Input never moves tiles, only the camera.
const SPEED = 0.55; // world units per wheel pixel
const EXPLORE_DISTANCE = 420; // "Explore the work" flies at least this far in
const EASE_RATE = 4; // camera follows the target at this rate (1/s)
const FLING_DECAY = 3.5; // touch fling slows at this rate (1/s)
const KEY_STEPS = {
    ArrowDown: 160,
    PageDown: 600,
    ' ': 600,
    ArrowUp: -160,
    PageUp: -600,
};

export function createFlight({
    reduced,
    canScroll = () => true,
    onDeliberateScroll = null,
}) {
    const s = { target: 0, dist: 0, vel: 0, rewind: null };
    let touchY = null,
        touchT = 0;

    // onDeliberateScroll (P5): while a box is open, scrolling the field closes it once enough has accumulated
    const push = (dy) => {
        if (onDeliberateScroll && !onDeliberateScroll(dy)) return;
        if (s.rewind) {
            s.rewind = null;
            s.target = s.dist;
        }
        s.target = Math.max(0, s.target + dy);
    };
    const inBox = (el) => !!(el && el.closest && el.closest('.box'));

    const onWheel = (e) => {
        if (inBox(e.target) || !canScroll()) return;
        e.preventDefault();
        const unit =
            e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
        push(e.deltaY * unit * SPEED);
    };
    const onTouchStart = (e) => {
        touchY = inBox(e.target) ? null : e.touches[0].clientY;
        touchT = performance.now();
        s.vel = 0;
    };
    const onTouchMove = (e) => {
        if (touchY === null) return;
        e.preventDefault();
        const y = e.touches[0].clientY,
            now = performance.now(),
            dy = (touchY - y) * 1.6;
        push(dy);
        s.vel = (dy / Math.max(8, now - touchT)) * 16;
        touchY = y;
        touchT = now;
    };
    const onTouchEnd = () => {
        touchY = null;
    };
    const onKey = (e) => {
        const el = document.activeElement;
        if (
            el &&
            el.closest &&
            el.closest('.p-scroll, input, textarea, select')
        )
            return;
        const step = KEY_STEPS[e.key];
        if (step) {
            e.preventDefault();
            push(step);
        }
        if (e.key === 'Home') backToPortrait();
    };

    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchmove', onTouchMove, { passive: false });
    addEventListener('touchend', onTouchEnd);
    addEventListener('keydown', onKey);

    function backToPortrait() {
        s.vel = 0;
        if (s.dist < 1) return;
        s.rewind = {
            from: s.dist,
            t0: performance.now(),
            dur: reduced ? 1 : Math.min(2600, 1200 + Math.sqrt(s.dist) * 14),
        };
    }

    function update(dt, now) {
        if (touchY === null && Math.abs(s.vel) > 0.1) {
            push(s.vel);
            s.vel *= Math.exp(-dt * FLING_DECAY);
        }
        if (s.rewind) {
            const t = Math.min(1, (now - s.rewind.t0) / s.rewind.dur);
            const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; // ease in-out cubic
            s.dist = s.target = s.rewind.from * (1 - e);
            if (t >= 1) {
                s.rewind = null;
                s.dist = s.target = 0;
            }
        } else {
            s.dist +=
                (s.target - s.dist) *
                (reduced ? 1 : 1 - Math.exp(-dt * EASE_RATE));
            if (Math.abs(s.target - s.dist) < 0.01) s.dist = s.target;
        }
        return s.dist;
    }

    return {
        state: s,
        update,
        explore() {
            s.target = Math.max(s.target, EXPLORE_DISTANCE);
        },
        work() {
            if (s.dist < 200) s.target = EXPLORE_DISTANCE;
        }, // the "Work" link: fly in only from near the portrait
        backToPortrait,
        dispose() {
            removeEventListener('wheel', onWheel);
            removeEventListener('touchstart', onTouchStart);
            removeEventListener('touchmove', onTouchMove);
            removeEventListener('touchend', onTouchEnd);
            removeEventListener('keydown', onKey);
        },
    };
}
