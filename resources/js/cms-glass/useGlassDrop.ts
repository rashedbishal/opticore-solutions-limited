import type { RefObject } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * How a panel of glass comes out of a field and goes back into it; the dropdown and the date picker share it. Opening
 * (measured frame by frame from the project lead's reference video, 2026-12-31): the panel, already the size it will be,
 * grows out of the middle of the field from about a quarter of its size, fading in and coming out of a blur, in about a
 * quarter of a second, with the smallest settle at the end. Closing is the same the other way and much quicker, about a
 * tenth of a second: it shrinks straight back into the field while it fades. One spring drives it (0 the field, 1 open),
 * so a click midway simply turns it round. Only the motion lives here: the panel's own glass is in 03-select.css.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));

    return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const OPEN = { k: 190, c: 21 }; // about 0.25 s, a hair of overshoot, then it settles
const CLOSE = { k: 2600, c: 102 }; // about 0.11 s, no overshoot: straight back
const FROM = 0.25; // the size the panel starts from and shrinks to, as a share of its own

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

        // the panel sits where it will end up the whole time; it only grows out of the middle of the field
        host.style.left = `${left.toFixed(2)}px`;
        host.style.top = `${top.toFixed(2)}px`;
        host.style.width = `${W}px`;
        host.style.height = `${H}px`;
        host.style.borderRadius = `${Math.min(W / 2, H / 2, 28).toFixed(2)}px`;
        const ox = r.left + r.width / 2 - left;
        const oy = r.top + r.height / 2 - top;
        const grow = mix(FROM, 1, e);
        // (the last hundredth of a percent of the settle cannot be seen, and the list should scroll as soon as it is still)
        const settled = Math.abs(e - 1) < 0.004 && Math.abs(E.v) < 0.06;
        host.style.transformOrigin = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
        host.style.transform = settled ? '' : `scale(${grow.toFixed(4)})`;
        host.style.opacity = smoothstep(0, 0.4, e).toFixed(3);
        const sharp = smoothstep(0.1, 0.85, e);
        host.style.filter =
            sharp < 0.999 ? `blur(${((1 - sharp) * 5).toFixed(2)}px)` : '';
        host.style.visibility = e > 0.002 || wanted ? 'visible' : 'hidden';

        // no white drop any more: the glass is the panel's own from the first frame
        glow.style.opacity = '0';
        inner.style.transform = '';
        inner.style.opacity = '';
        inner.style.filter = '';
        inner.style.overflowY = settled ? 'auto' : 'hidden';
        inner.classList.toggle(
            'gs-scrollable',
            settled && inner.scrollHeight > inner.clientHeight + 2,
        );
        host.style.pointerEvents = e > 0.85 && wanted ? 'auto' : 'none';

        // the field: its own text steps aside while the panel is over it, and comes back as the panel goes
        btn.classList.toggle('gs-goo-on', wanted || e > 0.16);
        const shown = 1 - smoothstep(0, 0.3, e);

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
