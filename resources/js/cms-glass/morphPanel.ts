/**
 * The side panel is one body of liquid glass. It wells up out of the button that opened it and, closing, draws back into
 * it as one drop: the bottom comes up first, so the glass turns round instead of narrowing into a tall column. The whole
 * movement hangs on one spring (about 0.8 s), so a change of mind halfway simply turns it round, and opening is closing
 * played backwards. The glass aims at the button where it is in each frame, so the two meet even while the page moves
 * the button. The dark panel clears into glass as it shrinks, its contents sink into a blur first and rise out of it
 * last, and at the end the drop hands over to the button. The panel itself is never scaled: its text keeps its shape.
 */
type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
// 0 is the open panel, 1 the button
type Fold = { q: number; v: number };

export type Morph = { finished: Promise<void>; cancel: () => void };

// one critically damped spring (ω = 6.5): no bounce, and the change is spread over the whole 0.8 s instead of being
// spent in the first third
const STIFFNESS = 42.25;
const DAMPING = 13;
// how close counts as arrived (under a pixel at every edge); the hand-over to the button covers the rest
const ARRIVED = 0.03;
const HANDOVER_MS = 120;

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);
const smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));

    return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const running = new WeakMap<
    HTMLElement,
    { fold: Fold; seen: number; stop: () => void }
>();

export function morphPanel(
    panel: HTMLElement,
    button: HTMLElement | DOMRect,
    way: 'open' | 'close',
): Morph | null {
    const before = running.get(panel);
    before?.stop();

    // the panel is measured where it stands when it is open, even when the page has already moved it away
    panel.style.setProperty('translate', '0 0', 'important');
    const full = panel.getBoundingClientRect();
    // a button that is already gone (the page took it away) can still be folded into, by where it last was
    let small: Rect =
        button instanceof HTMLElement ? button.getBoundingClientRect() : button;

    if (
        small.width < 4 ||
        full.width < 4 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        panel.style.removeProperty('translate');

        return null;
    }

    // the button where it is now: the page may be moving it while the glass travels
    const target = (): Rect => {
        if (button instanceof HTMLElement && button.isConnected) {
            const r = button.getBoundingClientRect();

            if (r.width >= 4) {
                small = r;
            }
        }

        return small;
    };

    const opening = way === 'open';
    const goal = opening ? 0 : 1;
    const fold: Fold = before?.fold ?? { q: opening ? 1 : 0, v: 0 };

    // the rim and the shadow of the drop: a clipped element cannot show its own
    const rim = document.createElement('div');
    rim.className = 'cms-morph-rim';
    rim.setAttribute('aria-hidden', 'true');
    panel.after(rim);
    panel.classList.add('cms-morphing');
    document.documentElement.setAttribute('data-gl-quiet', '');

    let raf = 0;
    let last: number | null = null;
    let settle: () => void = () => {};
    const finished = new Promise<void>((resolve) => (settle = resolve));
    const state = { fold, seen: before?.seen ?? (opening ? 0 : 1), stop };

    const draw = () => {
        const b = target();
        const q = clamp(fold.q);
        // each edge's share of the way to the button: the bottom first, so the drop turns round early
        const toward = {
            l: smooth(0.12, 1, q),
            t: smooth(0.12, 1, q),
            r: smooth(0.06, 1, q),
            b: smooth(0, 0.72, q),
        };
        const l = mix(0, b.left - full.left, toward.l);
        const t = mix(0, b.top - full.top, toward.t);
        const r = mix(full.width, b.left + b.width - full.left, toward.r);
        const bt = mix(full.height, b.top + b.height - full.top, toward.b);
        const w = Math.max(r - l, 2);
        const h = Math.max(bt - t, 2);
        // the corners round off as soon as the panel leaves its place
        const round = Math.min(w / 2, h / 2, 140 * smooth(0, 0.45, q));

        panel.style.clipPath = `inset(${t.toFixed(1)}px ${(full.width - r).toFixed(1)}px ${(full.height - bt).toFixed(1)}px ${l.toFixed(1)}px round ${round.toFixed(1)}px)`;
        // the dark panel clears into glass while it is still large, so it never passes through grey at button size
        panel.style.opacity = (1 - smooth(0.45, 0.9, q)).toFixed(3);

        // the contents: last to come, first to go
        const want = 1 - smooth(0.04, 0.42, q);
        state.seen = opening
            ? Math.max(state.seen, want)
            : Math.min(state.seen, want);
        const seen = state.seen;
        panel.style.setProperty('--morph-seen', seen.toFixed(3));
        panel.style.setProperty(
            '--morph-blur',
            `${(Math.round((1 - seen) * 16) / 2).toFixed(1)}px`,
        );
        panel.style.setProperty(
            '--morph-rise',
            `${((1 - seen) * 14).toFixed(1)}px`,
        );

        rim.style.left = `${(full.left + l).toFixed(1)}px`;
        rim.style.top = `${(full.top + t).toFixed(1)}px`;
        rim.style.width = `${w.toFixed(1)}px`;
        rim.style.height = `${h.toFixed(1)}px`;
        rim.style.borderRadius = `${round.toFixed(1)}px`;
        // the open panel has its own edge: the drop's rim shows once it has left it
        rim.style.opacity = smooth(0, 0.08, q).toFixed(3);
        // as small as the button it is clear glass like the button
        rim.style.setProperty(
            '--morph-clear',
            (0.6 * smooth(0.6, 0.95, q)).toFixed(3),
        );
    };

    const clean = () => {
        for (const name of [
            'clip-path',
            'opacity',
            'translate',
            '--morph-seen',
            '--morph-blur',
            '--morph-rise',
        ]) {
            panel.style.removeProperty(name);
        }

        panel.classList.remove('cms-morphing');
    };

    function stop() {
        cancelAnimationFrame(raf);
        rim.remove();
        running.delete(panel);
        document.documentElement.removeAttribute('data-gl-quiet');
    }

    // the drop melts into the button instead of blinking out
    const handOver = () => {
        const fading = rim;
        fading.style.transition = `opacity ${HANDOVER_MS}ms ease-out`;
        fading.style.opacity = '0';
        cancelAnimationFrame(raf);
        running.delete(panel);
        document.documentElement.removeAttribute('data-gl-quiet');
        window.setTimeout(() => fading.remove(), HANDOVER_MS + 20);
    };

    const loop = (now: number) => {
        const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.04);
        last = now;

        for (let left = dt; left > 0; left -= 1 / 240) {
            const s = Math.min(left, 1 / 240);
            fold.v += ((goal - fold.q) * STIFFNESS - fold.v * DAMPING) * s;
            fold.q += fold.v * s;
        }

        if (Math.abs(goal - fold.q) < ARRIVED) {
            fold.q = goal;
            fold.v = 0;
            draw();

            if (opening) {
                stop();
                clean();
            } else {
                // stays away until the page has taken it off the screen (then cancel() lets go of it)
                panel.style.opacity = '0';
                handOver();
            }

            settle();

            return;
        }

        draw();
        raf = requestAnimationFrame(loop);
    };

    running.set(panel, state);
    draw();
    raf = requestAnimationFrame(loop);

    return {
        finished,
        cancel: () => {
            if (running.get(panel) === state) {
                stop();
            }

            if (!running.has(panel)) {
                clean();
            }
        },
    };
}
