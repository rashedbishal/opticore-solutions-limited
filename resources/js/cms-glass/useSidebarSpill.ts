import type { RefObject } from 'react';
import { useEffect } from 'react';

const ROWS = 16;

const probe =
    typeof document !== 'undefined'
        ? document.createElement('canvas').getContext('2d', {
              willReadFrequently: true,
          })
        : null;
const known = new Map<string, [number, number, number, number] | null>();

/**
 * r, g, b (0..255) and alpha (0..1) of a computed CSS colour in any notation the browser gives back
 * (rgb, rgba, oklab, color(...)): the colour is drawn solid on a 1px canvas to read it as sRGB.
 */
function parse(c: string): [number, number, number, number] | null {
    if (known.has(c)) {
        return known.get(c) ?? null;
    }

    let out: [number, number, number, number] | null = null;
    const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)/);
    const rgba = c.match(/^rgba\(([^)]+)\)/);
    const alpha = slash
        ? parseFloat(slash[1]) / (slash[2] ? 100 : 1)
        : rgba && rgba[1].split(',').length >= 4
          ? parseFloat(rgba[1].split(',')[3])
          : 1;

    if (probe && c !== '' && c !== 'transparent') {
        const solid = c
            .replace(/\/\s*[\d.]+%?\s*\)/, '/ 1)')
            .replace(/^rgba\(([^)]+),\s*[\d.]+\)$/, 'rgb($1)');
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#000';
        probe.fillStyle = solid;
        probe.fillRect(0, 0, 1, 1);
        const d = probe.getImageData(0, 0, 1, 1).data;
        out = [d[0], d[1], d[2], alpha];
    }

    known.set(c, out);

    return out;
}

/**
 * Light from colourful content near the sidebar spills onto its surface (Liquid Glass, large elements): the
 * page beside the sidebar is sampled down its height, and the colours found are laid along the sidebar's inner edge
 * as a soft glow (and a faint one on the shadow side). Neutral content casts nothing.
 */
export default function useSidebarSpill(
    ref: RefObject<HTMLElement | null>,
    enabled: boolean,
) {
    useEffect(() => {
        const side = ref.current;

        if (!side || !enabled) {
            return;
        }

        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
        let raf = 0;
        let last = '';

        const sample = () => {
            raf = 0;
            const rect = side.getBoundingClientRect();

            if (rect.width < 10 || window.innerWidth < 1024) {
                side.style.removeProperty('--spill');
                last = '';

                return;
            }

            const stops: string[] = [];
            let any = false;

            for (let i = 0; i < ROWS; i++) {
                const y = ((i + 0.5) / ROWS) * window.innerHeight;
                let best: [number, number, number, number] | null = null;
                let bestSat = 0.08;

                for (const dx of [36, 64, 110]) {
                    for (const el of document.elementsFromPoint(
                        rect.right + dx,
                        y,
                    )) {
                        if (side.contains(el)) {
                            continue;
                        }

                        const c = parse(getComputedStyle(el).backgroundColor);

                        if (!c || c[3] < 0.08) {
                            continue;
                        }

                        const hi = Math.max(c[0], c[1], c[2]);
                        const lo = Math.min(c[0], c[1], c[2]);
                        const sat =
                            (hi === 0 ? 0 : (hi - lo) / hi) *
                            Math.min(c[3] * 4, 1);

                        if (sat > bestSat) {
                            bestSat = sat;
                            best = c;
                        }

                        break; // the topmost painted thing at this spot is what shows
                    }
                }

                const at = ((i + 0.5) / ROWS) * 100;

                if (best) {
                    any = true;
                    stops.push(
                        `rgba(${best[0]}, ${best[1]}, ${best[2]}, ${Math.min(bestSat * 1.7, 0.85).toFixed(2)}) ${at.toFixed(1)}%`,
                    );
                } else {
                    stops.push(`rgba(0, 0, 0, 0) ${at.toFixed(1)}%`);
                }
            }

            const next = any
                ? `linear-gradient(to bottom, ${stops.join(', ')})`
                : '';

            if (next !== last) {
                last = next;

                if (next) {
                    side.style.setProperty('--spill', next);
                } else {
                    side.style.removeProperty('--spill');
                }
            }
        };

        const schedule = () => {
            if (!raf) {
                raf = requestAnimationFrame(sample);
            }
        };

        window.addEventListener('scroll', schedule, {
            passive: true,
            capture: true,
        });
        window.addEventListener('resize', schedule);
        // the page changes without scrolling (a status turns green, a list loads): look again now and then
        const timer = window.setInterval(
            schedule,
            reduce.matches ? 4000 : 1500,
        );
        schedule();

        return () => {
            window.removeEventListener('scroll', schedule, true);
            window.removeEventListener('resize', schedule);
            window.clearInterval(timer);
            cancelAnimationFrame(raf);
            side.style.removeProperty('--spill');
        };
    }, [ref, enabled]);
}
