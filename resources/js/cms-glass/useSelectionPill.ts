import type { RefObject } from 'react';
import { useLayoutEffect } from 'react';

/** writes one style property (kept outside the hook so the compiler treats the element as plain DOM) */
const css = (el: HTMLElement, name: string, value: string) =>
    el.style.setProperty(name, value);

/**
 * The highlighted item of a list (the sidebar) is one glass pill that travels to the new item like a drop of
 * liquid: its leading edge runs ahead and its trailing edge follows, so it stretches on the way and settles
 * with a little give. Reduce Motion moves it at once.
 */
export default function useSelectionPill(
    nav: RefObject<HTMLElement | null>,
    pill: RefObject<HTMLElement | null>,
    key: string,
) {
    useLayoutEffect(() => {
        const n = nav.current;
        const p = pill.current;

        if (!n || !p) {
            return;
        }

        const reduce = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        // top and bottom edge: position, speed, target
        const top = { x: 0, v: 0, to: 0 };
        const bottom = { x: 0, v: 0, to: 0 };
        let raf = 0;
        let last: number | null = null;
        let placed = p.getAttribute('data-placed') === '1';
        const kept = p.getAttribute('data-edges');

        if (placed && kept) {
            const [a, b] = kept.split(',').map(parseFloat);
            top.x = top.to = a;
            bottom.x = bottom.to = b;
        }

        const measure = () => {
            const a = n.querySelector<HTMLElement>('.cms-nav-link.is-active');

            if (!a) {
                return null;
            }

            // layout sizes, not getBoundingClientRect: the sidebar can still be scaled by its opening animation,
            // and the pill would keep that shrunken size
            let t = 0;
            let l = 0;

            for (
                let e: HTMLElement | null = a;
                e && e !== n;
                e = e.offsetParent as HTMLElement | null
            ) {
                t += e.offsetTop;
                l += e.offsetLeft;
            }

            return { t, b: t + a.offsetHeight, l, w: a.offsetWidth };
        };

        const draw = () => {
            const h = Math.max(bottom.x - top.x, 4);
            css(p, 'transform', `translateY(${top.x.toFixed(2)}px)`);
            css(p, 'height', `${h.toFixed(2)}px`);
            const speed = Math.min(
                (Math.abs(top.v) + Math.abs(bottom.v)) / 1400,
                1,
            );
            css(p, '--pill-glow', speed.toFixed(3));
            p.setAttribute('data-edges', `${top.x},${bottom.x}`);
        };

        const settle = (dt: number) => {
            const down = bottom.to + top.to > bottom.x + top.x;
            const lead = { k: 330, c: 25 };
            const trail = { k: 175, c: 18 };
            const a = down ? trail : lead; // top edge
            const b = down ? lead : trail; // bottom edge

            for (let left = dt; left > 0; left -= 1 / 240) {
                const t = Math.min(left, 1 / 240);
                top.v += ((top.to - top.x) * a.k - top.v * a.c) * t;
                top.x += top.v * t;
                bottom.v += ((bottom.to - bottom.x) * b.k - bottom.v * b.c) * t;
                bottom.x += bottom.v * t;
            }
        };

        const loop = (now: number) => {
            const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
            last = now;
            settle(dt);
            draw();

            const rest =
                Math.abs(top.to - top.x) < 0.15 &&
                Math.abs(bottom.to - bottom.x) < 0.15 &&
                Math.abs(top.v) + Math.abs(bottom.v) < 2;

            if (rest) {
                top.x = top.to;
                bottom.x = bottom.to;
                top.v = bottom.v = 0;
                draw();
                raf = 0;

                return;
            }

            raf = requestAnimationFrame(loop);
        };

        const go = () => {
            const m = measure();

            if (!m) {
                css(p, 'opacity', '0');
                n.classList.remove('has-pill');
                p.setAttribute('data-placed', '0');

                return;
            }

            css(p, 'opacity', '1');
            css(p, 'left', `${m.l}px`);
            css(p, 'width', `${m.w}px`);
            n.classList.add('has-pill');
            top.to = m.t;
            bottom.to = m.b;

            if (!placed || reduce) {
                top.x = m.t;
                bottom.x = m.b;
                top.v = bottom.v = 0;
                placed = true;
                p.setAttribute('data-placed', '1');
                draw();

                return;
            }

            if (!raf) {
                last = null;
                raf = requestAnimationFrame(loop);
            }
        };

        go();
        // the list can change size (a group opens, the window resizes): keep the pill on its item
        const watch =
            typeof ResizeObserver !== 'undefined'
                ? new ResizeObserver(() => go())
                : null;
        watch?.observe(n);

        return () => {
            watch?.disconnect();
            cancelAnimationFrame(raf);
        };
    }, [nav, pill, key]);
}
