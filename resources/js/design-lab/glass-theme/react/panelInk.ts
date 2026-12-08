import type { Sheet } from '../renderer/GlassEngine';

/**
 * Draws a panel's text and pictures where the page has laid them out, so the
 * glass can show them as part of itself. Glass bodies inside the panel
 * (buttons, fields) draw themselves and are left out.
 */
export function drawPanel(sheet: Sheet, panel: HTMLElement) {
    const root = contentRoot(panel);
    const ctx = sheet.canvas.getContext('2d');
    const left = root === panel ? 0 : root.offsetLeft;
    const top = root === panel ? 0 : root.offsetTop;
    const width = left + root.offsetWidth;
    const height = top + root.offsetHeight;

    if (!ctx || !root.offsetWidth || !root.offsetHeight) {
        sheet.canvas.width = 0;

        return;
    }

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    sheet.width = width;
    sheet.height = height;
    sheet.canvas.width = Math.round(width * scale);
    sheet.canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // The page may be mid-animation: measure inside the root, undo its scale.
    const base = root.getBoundingClientRect();
    const sx = base.width / root.offsetWidth || 1;
    const sy = base.height / root.offsetHeight || 1;
    const place = (r: DOMRect) => ({
        x: left + (r.left - base.left) / sx,
        y: top + (r.top - base.top) / sy,
        width: r.width / sx,
        height: r.height / sy,
    });

    const walk = (element: Element) => {
        element.childNodes.forEach((node) => {
            if (node instanceof Text) {
                drawText(ctx, node, element, place);

                return;
            }

            if (
                !(node instanceof HTMLElement) ||
                node.matches('.gl-body, .sr-only')
            ) {
                return;
            }

            if (node instanceof HTMLCanvasElement) {
                const at = place(node.getBoundingClientRect());
                const radius = parseFloat(
                    getComputedStyle(node).borderTopLeftRadius,
                );
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(
                    at.x,
                    at.y,
                    at.width,
                    at.height,
                    radius || undefined,
                );
                ctx.clip();
                ctx.drawImage(node, at.x, at.y, at.width, at.height);
                ctx.restore();

                return;
            }

            walk(node);
        });
    };
    walk(root);
    sheet.version++;
}

/** The single wrapper of a panel's contents, or the panel itself. */
export function contentRoot(panel: HTMLElement) {
    const only = panel.childElementCount === 1 && panel.firstElementChild;

    return only instanceof HTMLDivElement ? only : panel;
}

type Place = (r: DOMRect) => {
    x: number;
    y: number;
    width: number;
    height: number;
};

/**
 * Word by word where the page put each one (letter by letter when spaced
 * out), so wrapping, alignment and spacing match. Lines cut off by a line
 * clamp end in an ellipsis.
 */
function drawText(
    ctx: CanvasRenderingContext2D,
    node: Text,
    parent: Element,
    place: Place,
) {
    const style = getComputedStyle(parent);

    if (!node.data.trim() || style.visibility === 'hidden') {
        return;
    }

    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    ctx.textBaseline = 'alphabetic';

    const spaced =
        style.letterSpacing !== 'normal' &&
        parseFloat(style.letterSpacing) !== 0;
    const clamp = style.getPropertyValue('-webkit-line-clamp');
    const limit =
        clamp && clamp !== 'none'
            ? parent.getBoundingClientRect().bottom
            : Infinity;
    const range = document.createRange();
    const metrics = ctx.measureText('Hg');
    const ascent = metrics.fontBoundingBoxAscent ?? 0;
    const descent = metrics.fontBoundingBoxDescent ?? 0;
    let end: { x: number; y: number } | null = null;
    let cut = false;

    const put = (from: number, to: number) => {
        range.setStart(node, from);
        range.setEnd(node, to);
        const box = range.getBoundingClientRect();

        if (box.top >= limit - 1) {
            cut = true;

            return;
        }

        const at = place(box);
        const y = at.y + (at.height - ascent - descent) / 2 + ascent;
        const text = node.data.slice(from, to);
        ctx.fillText(
            style.textTransform === 'uppercase' ? text.toUpperCase() : text,
            at.x,
            y,
        );
        end = { x: at.x + at.width, y };
    };

    for (const word of node.data.matchAll(/\S+/g)) {
        const from = word.index;
        const to = from + word[0].length;

        if (spaced) {
            for (let i = from; i < to; i++) {
                put(i, i + 1);
            }
        } else {
            put(from, to);
        }
    }

    const last = end as { x: number; y: number } | null;

    if (cut && last) {
        ctx.fillText('…', last.x, last.y);
    }
}
