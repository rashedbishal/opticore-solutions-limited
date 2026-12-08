import type { Sheet } from '../renderer/GlassEngine';

/**
 * Draws a toolbar's or menu's content as laid out in the page, so the glass
 * can show it as part of itself. The page's own copy stays (invisible) for
 * layout, input and screen readers.
 */
export function drawSheet(sheet: Sheet, container: HTMLElement) {
    const width = container.offsetWidth;
    const height = container.offsetHeight;
    const ctx = sheet.canvas.getContext('2d');

    if (!ctx || !width || !height) {
        return;
    }

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    sheet.width = width;
    sheet.height = height;
    sheet.canvas.width = Math.round(width * scale);
    sheet.canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const styles = getComputedStyle(container);
    const ink = styles.getPropertyValue('--gl-ink-active').trim();
    const accent = styles.getPropertyValue('--gl-accent').trim();

    container.querySelectorAll('button').forEach((button) => {
        const chosen = button.classList.contains('gl-row--on');
        const box = button.getBoundingClientRect();
        // The container may be mid-animation: measure inside the button and
        // undo its scale.
        const sx = box.width / button.offsetWidth || 1;
        const sy = box.height / button.offsetHeight || 1;
        const place = (r: DOMRect) => ({
            x: button.offsetLeft + (r.left - box.left) / sx,
            y: button.offsetTop + (r.top - box.top) / sy,
            width: r.width / sx,
            height: r.height / sy,
        });

        if (chosen || button.matches('.gl-row:hover')) {
            ctx.fillStyle = `rgb(120 128 145 / ${chosen ? 0.22 : 0.12})`;
            ctx.beginPath();
            ctx.roundRect(
                button.offsetLeft,
                button.offsetTop,
                button.offsetWidth,
                button.offsetHeight,
                button.offsetHeight / 2,
            );
            ctx.fill();
        }

        const colour = chosen ? accent : ink;
        const icon = button.querySelector('svg');

        if (icon) {
            const at = place(icon.getBoundingClientRect());
            const view = icon.viewBox.baseVal;
            ctx.save();
            ctx.translate(at.x, at.y);
            ctx.scale(at.width / view.width, at.height / view.height);
            ctx.strokeStyle = colour;
            ctx.lineWidth = Number(icon.getAttribute('stroke-width') ?? 1);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            icon.querySelectorAll('path').forEach((path) => {
                ctx.stroke(new Path2D(path.getAttribute('d') ?? ''));
            });
            ctx.restore();
        }

        const text = Array.from(button.childNodes).find(
            (node) => node.nodeType === Node.TEXT_NODE,
        );

        if (text?.textContent) {
            const range = document.createRange();
            range.selectNodeContents(text);
            const at = place(range.getBoundingClientRect());
            const style = getComputedStyle(button);
            ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            ctx.fillStyle = colour;
            ctx.textBaseline = 'middle';
            ctx.fillText(text.textContent, at.x, at.y + at.height / 2);
        }
    });

    sheet.version++;
}
