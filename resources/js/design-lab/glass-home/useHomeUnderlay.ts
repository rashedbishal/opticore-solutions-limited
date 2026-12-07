import type { LayerSource } from '../glass-theme/renderer/GlassEngine';
import type { RefObject } from 'react';
import { useEffect } from 'react';
import { useGlassEngine } from '../glass-theme/react/GlassStage';

/**
 * Draws the homepage's logo and headline into the scene behind the glass,
 * exactly where the page lays them out, so the glass can bend them and take
 * their colour. The page elements stay (invisible) for layout and screen
 * readers. Their wrappers' opacity is followed, so fades still work.
 */
export function useHomeUnderlay(
    logo: RefObject<HTMLImageElement | null>,
    headline: RefObject<HTMLElement | null>,
) {
    const engine = useGlassEngine();

    useEffect(() => {
        const canvas = document.createElement('canvas');
        const layer: LayerSource = { canvas, dirty: true };
        const ctx = canvas.getContext('2d');
        let drawn = '';
        engine.setUnderlay(layer);

        const unframe = engine.onFrame(() => {
            const img = logo.current;
            const words = headline.current;
            const text = words?.firstChild;
            const h1 = words?.parentElement;
            const wrapper = img?.parentElement;

            if (!ctx || !img || !words || !h1 || !wrapper || !text) {
                return;
            }

            const w = window.innerWidth;
            const h = window.innerHeight;
            const scale = Math.min(window.devicePixelRatio || 1, 2);
            const box = img.getBoundingClientRect();
            const style = getComputedStyle(h1);
            const logoAlpha = Number(getComputedStyle(wrapper).opacity);
            const textAlpha = Number(style.opacity);
            const line = words.getBoundingClientRect();
            const key = [
                w,
                h,
                scale,
                box.left,
                box.top,
                box.width,
                line.left,
                line.top,
                line.width,
                logoAlpha,
                textAlpha,
                style.color,
                style.font,
                img.complete,
                document.fonts.status,
            ].join(' ');

            if (key === drawn) {
                return;
            }

            drawn = key;
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);

            if (img.complete && img.naturalWidth > 0 && logoAlpha > 0) {
                ctx.globalAlpha = logoAlpha;
                ctx.drawImage(img, box.left, box.top, box.width, box.height);
            }

            ctx.globalAlpha = textAlpha;
            ctx.fillStyle = style.color;
            ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            ctx.letterSpacing =
                style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
            ctx.textBaseline = 'alphabetic';
            // Word by word, so a headline that wraps is drawn as laid out.
            const range = document.createRange();
            const content = text.textContent ?? '';

            for (const match of content.matchAll(/\S+/g)) {
                range.setStart(text, match.index);
                range.setEnd(text, match.index + match[0].length);
                const r = range.getBoundingClientRect();
                const m = ctx.measureText(match[0]);
                const up = m.fontBoundingBoxAscent;
                const down = m.fontBoundingBoxDescent;
                ctx.fillText(
                    match[0],
                    r.left,
                    r.top + (r.height - up - down) / 2 + up,
                );
            }

            ctx.globalAlpha = 1;
            layer.dirty = true;
        });

        return () => {
            unframe();
            engine.setUnderlay(null);
        };
    }, [engine, logo, headline]);
}
