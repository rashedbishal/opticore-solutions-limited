import type { RefObject } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * How a panel of glass comes out of a field and goes back into it; the dropdown and the date picker share it. Opening:
 * the field melts into a small bright drop, the drop swells into the frosted panel, and the contents slide in out of a
 * blur. Closing: the contents fade, then the glass draws in, straight back to the field's own shape, and becomes the
 * field again. One spring drives it (0 the field, 1 open), so a click midway simply turns it round.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));

    return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const OPEN = { k: 44, c: 9.2 }; // a little overshoot, then it settles
const CLOSE = { k: 74, c: 17.2 }; // no overshoot: glass coming to rest

type Options = {
    field: RefObject<HTMLElement | null>;
    root: RefObject<HTMLElement | null>;
    inner: RefObject<HTMLElement | null>;
    flash: RefObject<HTMLElement | null>;
    /** the parts of the field that melt away while the panel is out */
    melting: string;
    /** the size the panel wants, given the field's width */
    size: (fieldWidth: number) => { w: number; h: number };
    /** the panel may cover the field and shift to fit the screen, instead of scrolling (a calendar) */
    fit?: boolean;
    onClose: () => void;
};

type Pour = {
    btn: HTMLElement;
    host: HTMLElement;
    inner: HTMLElement;
    glow: HTMLElement;
    melting: string;
    fit: boolean;
    size: Options['size'];
    onClosed: () => void;
};

/** Pours the panel out of the field, and keeps it there until it is folded back. */
function pourDrop({
    btn,
    host,
    inner,
    glow,
    melting,
    fit,
    size,
    onClosed,
}: Pour) {
    const reduce = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
    ).matches;
    const E = { x: 0, v: 0 };
    let wanted = true;
    // how much of the movement is the way home (eased, so turning round midway never jumps)
    let home = 0;
    let raf = 0;
    let last: number | null = null;

    // how tall the panel wants to be, and whether it opens upwards. It takes the field's place: it grows down
    // from the field's top edge, or up from its bottom edge when there is more room above.
    const r0 = btn.getBoundingClientRect();
    const wish = size(r0.width);
    const below = window.innerHeight - r0.top - 16;
    const above = r0.bottom - 16;
    const up = below < (fit ? wish.h : Math.min(wish.h, 260)) && above > below;
    const H = fit
        ? Math.min(wish.h, window.innerHeight - 16)
        : Math.max(
              64,
              Math.min(wish.h, up ? above : below, window.innerHeight * 0.6),
          );
    const W = Math.min(wish.w, window.innerWidth - 16);
    inner.style.height = `${H}px`;
    inner.style.width = `${W}px`;
    const parts = [...btn.querySelectorAll<HTMLElement>(melting)];

    const draw = () => {
        const r = btn.getBoundingClientRect();
        const left = clamp(r.left, 8, window.innerWidth - W - 8);
        const wishTop = up ? r.bottom - H : r.top;
        const top = fit
            ? clamp(wishTop, 8, Math.max(window.innerHeight - H - 8, 8))
            : wishTop;
        const e = E.x;

        // the way out: through a small drop in the middle of the field
        const dW = Math.min(46, r.width);
        const dH = Math.min(46, r.height);
        const dx = r.left + r.width / 2 - dW / 2;
        const dy = r.top + r.height / 2 - dH / 2;
        const t = smoothstep(0, 0.22, e);
        const u = (e - 0.22) / 0.78; // may pass 1: the overshoot
        const out =
            e < 0.22
                ? [
                      mix(r.left, dx, t),
                      mix(r.top, dy, t),
                      mix(r.width, dW, t),
                      mix(r.height, dH, t),
                  ]
                : [
                      mix(dx, left, u),
                      mix(dy, top, u),
                      mix(dW, W, u),
                      mix(dH, H, u),
                  ];
        // the way home: the glass draws in to the field's own shape, the width a little behind the height
        const lag = Math.pow(Math.max(e, 0), 0.75);
        const back = [
            mix(r.left, left, lag),
            mix(r.top, top, e),
            mix(r.width, W, lag),
            mix(r.height, H, e),
        ];
        const [x, y, w0, h0] = out.map((v, i) => mix(v, back[i], home));
        const w = Math.max(w0, 1);
        const h = Math.max(h0, 1);
        host.style.left = `${x.toFixed(2)}px`;
        host.style.top = `${y.toFixed(2)}px`;
        host.style.width = `${w.toFixed(2)}px`;
        host.style.height = `${h.toFixed(2)}px`;
        host.style.borderRadius = `${Math.min(w / 2, h / 2, 28).toFixed(2)}px`;
        // home again, the panel's glass gives way to the field's own while the two are the same shape
        host.style.opacity = smoothstep(0, mix(0.05, 0.16, home), e).toFixed(3);
        host.style.visibility = e > 0.002 || wanted ? 'visible' : 'hidden';

        // on the way out the drop is bright while it grows, then clears to frosted glass; never on the way home
        const white =
            smoothstep(0.03, 0.2, e) *
            (1 - smoothstep(0.6, 0.97, e)) *
            (1 - home);
        glow.style.opacity = (white * 0.94).toFixed(3);

        const seen = smoothstep(mix(0.5, 0.62, home), mix(0.88, 0.98, home), e);
        const sharp = smoothstep(0.55, 0.98, e);
        const slide =
            (1 - smoothstep(0.45, 1, e)) * Math.min(H * 0.55, 120) * (1 - home);
        const settled = e > 0.999 && Math.abs(E.v) < 0.01;
        inner.style.transform = settled
            ? ''
            : `translate(${((w - W) / 2).toFixed(2)}px, ${(((h - H) / 2) * (1 - home) - slide).toFixed(2)}px)`;
        inner.style.opacity = seen < 0.999 ? seen.toFixed(3) : '';
        inner.style.filter =
            sharp < 0.999 ? `blur(${((1 - sharp) * 6).toFixed(2)}px)` : '';
        inner.style.overflowY = settled ? 'auto' : 'hidden';
        inner.classList.toggle(
            'gs-scrollable',
            settled && inner.scrollHeight > inner.clientHeight + 2,
        );
        host.style.pointerEvents = e > 0.85 && wanted ? 'auto' : 'none';

        // the field: its own glass and text step aside while the panel is out, and come back as it lands
        btn.classList.toggle('gs-goo-on', wanted || e > 0.16);
        const shown = mix(
            1 - smoothstep(0, 0.14, e),
            1 - smoothstep(0.06, 0.4, e),
            home,
        );

        for (const el of parts) {
            el.style.opacity = shown < 0.999 ? shown.toFixed(3) : '';
            el.style.filter =
                shown < 0.999 ? `blur(${((1 - shown) * 5).toFixed(2)}px)` : '';
        }
    };

    const loop = (now: number) => {
        const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
        last = now;
        const p = wanted ? OPEN : CLOSE;
        home = clamp(home + (wanted ? -dt : dt) / 0.16);

        for (let left = dt; left > 0; left -= 1 / 240) {
            const s = Math.min(left, 1 / 240);
            E.v += (((wanted ? 1 : 0) - E.x) * p.k - E.v * p.c) * s;
            E.x += E.v * s;

            if (E.x < 0) {
                E.x = 0;
                E.v = 0;
            }
        }

        draw();

        // landed: the last hundredths are not visible, and the field should not wait for them
        if (!wanted && E.x < 0.02) {
            onClosed();

            return;
        }

        raf = requestAnimationFrame(loop);
    };

    const fold = () => {
        wanted = false;
        btn.setAttribute('data-gs-home', ''); // the arrow turns back at once

        if (reduce) {
            E.x = 0;
            E.v = 0;
        }
    };

    if (reduce) {
        E.x = 1;
    }

    draw();
    raf = requestAnimationFrame(loop);

    const stop = () => {
        cancelAnimationFrame(raf);
        btn.classList.remove('gs-goo-on');
        btn.removeAttribute('data-gs-home');

        for (const el of parts) {
            el.style.opacity = '';
            el.style.filter = '';
        }
    };

    return { fold, stop };
}

export function useGlassDrop({
    field,
    root,
    inner: innerRef,
    flash,
    melting,
    size,
    fit = false,
    onClose,
}: Options) {
    const foldImpl = useRef<() => void>(() => {});
    const fold = useCallback(() => foldImpl.current(), []);
    const latest = useRef({ onClose, size });

    useEffect(() => {
        latest.current = { onClose, size };
    });

    // closes when the page is pressed outside, or Escape is pressed
    useEffect(() => {
        const down = (e: PointerEvent) => {
            const t = e.target as Node;

            if (!root.current?.contains(t) && !field.current?.contains(t)) {
                fold();
            }
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                fold();
                (
                    field.current?.querySelector<HTMLElement>('input') ??
                    field.current
                )?.focus({ preventScroll: true });
            }
        };
        document.addEventListener('pointerdown', down, true);
        document.addEventListener('keydown', key, true);

        return () => {
            document.removeEventListener('pointerdown', down, true);
            document.removeEventListener('keydown', key, true);
        };
    }, [field, root, fold]);

    useLayoutEffect(() => {
        const btn = field.current;
        const host = root.current;
        const inner = innerRef.current;
        const glow = flash.current;

        if (!btn || !host || !inner || !glow) {
            return;
        }

        const drop = pourDrop({
            btn,
            host,
            inner,
            glow,
            melting,
            fit,
            size: (w) => latest.current.size(w),
            onClosed: () => latest.current.onClose(),
        });
        foldImpl.current = drop.fold;

        return drop.stop;
    }, [field, root, innerRef, flash, melting, fit]);

    return fold;
}
