// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.

/** 0..1 opacity of a computed CSS colour (rgb, rgba, or the modern `color(... / a)` forms). */
export function alphaOf(c: string): number {
    if (c === '' || c === 'transparent') {
        return 0;
    }

    const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)/);

    if (slash) {
        return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
    }

    const m = c.match(/^rgba\(([^)]+)\)/);

    if (m) {
        const parts = m[1].split(',');

        return parts.length >= 4 ? parseFloat(parts[3]) : 1;
    }

    return 1;
}

/** brightness 0..1 and opacity of a computed CSS colour (rgb, rgba, oklab, color(srgb ...)), or null */
export function lumOf(c: string): { l: number; a: number } | null {
    const a = alphaOf(c);
    const rgb = c.match(/^rgba?\(([^)]+)\)/);

    if (rgb) {
        const [r, g, b] = rgb[1].split(/[\s,/]+/).map(parseFloat);

        return { l: (0.299 * r + 0.587 * g + 0.114 * b) / 255, a };
    }

    const ok = c.match(/^oklab\(\s*([\d.]+)(%?)/);

    if (ok) {
        return { l: parseFloat(ok[1]) / (ok[2] ? 100 : 1), a };
    }

    const cs = c.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);

    if (cs) {
        return { l: 0.299 * +cs[1] + 0.587 * +cs[2] + 0.114 * +cs[3], a };
    }

    return null;
}

export const imageLum = new WeakMap<Element, number | null>();
export const probeCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;

/** average brightness 0..1 of a loaded picture or video frame (null if it cannot be read) */
export function mediaLum(
    el: HTMLImageElement | HTMLVideoElement,
): number | null {
    const ready =
        el instanceof HTMLImageElement
            ? el.complete && el.naturalWidth > 0
            : el.readyState >= 2;

    if (!ready) {
        return null;
    }

    if (el instanceof HTMLImageElement && imageLum.has(el)) {
        return imageLum.get(el) ?? null;
    }

    let out: number | null = null;

    try {
        if (probeCanvas) {
            probeCanvas.width = probeCanvas.height = 8;
            const ctx = probeCanvas.getContext('2d', {
                willReadFrequently: true,
            }) as CanvasRenderingContext2D;
            ctx.drawImage(el, 0, 0, 8, 8);
            const d = ctx.getImageData(0, 0, 8, 8).data;
            let sum = 0;

            for (let i = 0; i < d.length; i += 4) {
                sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            }

            out = sum / (64 * 255);
        }
    } catch {
        out = null; // a picture from another site cannot be read
    }

    if (el instanceof HTMLImageElement) {
        imageLum.set(el, out);
    }

    return out;
}
