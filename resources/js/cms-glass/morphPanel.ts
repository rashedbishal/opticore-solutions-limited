/**
 * The side panel is one body of liquid glass. It wells up out of the button that opened it, its edges running ahead
 * of each other the way a drop spreads, and only when the glass has arrived do its contents rise out of a blur. Closing
 * lets the contents sink first, then draws the glass back into the button. Each edge hangs on its own spring, so a
 * change of mind halfway simply turns the movement round. The panel itself is never scaled: its text keeps its shape.
 */
type Spring = { x: number; v: number };
type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
type Edges = { l: Spring; t: Spring; r: Spring; b: Spring };

export type Morph = { finished: Promise<void>; cancel: () => void };

const EDGES = ['l', 't', 'r', 'b'] as const;
// stiffness and damping of each edge: slightly under critical, so the glass settles with one soft breath. The far
// edges (right, bottom) are slower on the way out; on the way home the bottom comes up first.
const OPEN = { l: [70, 16], t: [70, 16], r: [44, 12.2], b: [32, 10.6] };
const CLOSE = { l: [50, 14.2], t: [50, 14.2], r: [44, 13.3], b: [58, 15.3] };

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);
const smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));

    return t * t * (3 - 2 * t);
};

const running = new WeakMap<
    HTMLElement,
    { edges: Edges; seen: number; stop: () => void }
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
    const small: Rect =
        button instanceof HTMLElement ? button.getBoundingClientRect() : button;

    if (
        small.width < 4 ||
        full.width < 4 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        panel.style.removeProperty('translate');

        return null;
    }

    const sides = (r: Rect) => ({
        l: r.left - full.left,
        t: r.top - full.top,
        r: r.left + r.width - full.left,
        b: r.top + r.height - full.top,
    });
    const from = sides(small);
    const to = { l: 0, t: 0, r: full.width, b: full.height };
    const opening = way === 'open';
    const start = opening ? from : to;
    const goal = opening ? to : from;
    const pace = opening ? OPEN : CLOSE;
    const edges: Edges = before?.edges ?? {
        l: { x: start.l, v: 0 },
        t: { x: start.t, v: 0 },
        r: { x: start.r, v: 0 },
        b: { x: start.b, v: 0 },
    };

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
    const state = { edges, seen: before?.seen ?? (opening ? 0 : 1), stop };

    const draw = () => {
        const { l, t, r, b } = edges;
        const w = Math.max(r.x - l.x, 2);
        const h = Math.max(b.x - t.x, 2);
        // how far the glass has spread: 0 the button, 1 the panel
        const grown = clamp((b.x - from.b) / Math.max(to.b - from.b, 1));
        const round = Math.min(
            w / 2,
            h / 2,
            130 * (1 - smooth(0.35, 1, grown)),
        );
        const shape = `inset(${t.x.toFixed(1)}px ${(full.width - r.x).toFixed(1)}px ${(full.height - b.x).toFixed(1)}px ${l.x.toFixed(1)}px round ${round.toFixed(1)}px)`;
        panel.style.clipPath = shape;
        // the last of it melts into the button instead of blinking out
        const body = opening ? smooth(0, 0.015, grown) : smooth(0, 0.05, grown);
        panel.style.opacity = body.toFixed(3);

        // the contents: last to come, first to go
        const want = opening
            ? smooth(0.5, 0.96, grown)
            : smooth(0.55, 1, grown);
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

        rim.style.left = `${(full.left + l.x).toFixed(1)}px`;
        rim.style.top = `${(full.top + t.x).toFixed(1)}px`;
        rim.style.width = `${w.toFixed(1)}px`;
        rim.style.height = `${h.toFixed(1)}px`;
        rim.style.borderRadius = `${round.toFixed(1)}px`;
        rim.style.opacity = (body * (1 - smooth(0.86, 1, grown))).toFixed(3);
        // as small as the button it is clear glass like the button; it takes the panel's colour as it spreads
        rim.style.setProperty(
            '--morph-clear',
            (1 - smooth(0.02, 0.3, grown)).toFixed(3),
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

    const loop = (now: number) => {
        const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.04);
        last = now;

        for (let left = dt; left > 0; left -= 1 / 240) {
            const s = Math.min(left, 1 / 240);

            for (const e of EDGES) {
                const [k, c] = pace[e];
                edges[e].v += ((goal[e] - edges[e].x) * k - edges[e].v * c) * s;
                edges[e].x += edges[e].v * s;
            }
        }

        draw();

        if (
            EDGES.every(
                (e) =>
                    Math.abs(goal[e] - edges[e].x) < 0.6 &&
                    Math.abs(edges[e].v) < 6,
            )
        ) {
            stop();

            if (opening) {
                clean();
            } else {
                // stays away until the page has taken it off the screen (then cancel() lets go of it)
                panel.style.opacity = '0';
            }

            settle();

            return;
        }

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
