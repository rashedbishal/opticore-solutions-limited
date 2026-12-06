import type { ServiceArt } from '../content';

/**
 * Line drawings for the services story and the "Make your sales grow"
 * seedling. Drawn on a 2D canvas that the glass engine composites into the
 * scene, so the jelly cards in front of it bend and blur it.
 */

export interface ArtFrame {
    ctx: CanvasRenderingContext2D;
    /** Centre and size of the drawing, CSS px. */
    cx: number;
    cy: number;
    size: number;
    /** Progress through this service, 0–1 (drives the drawing's motion). */
    u: number;
    alpha: number;
    time: number;
    /** Line colour as "r g b", and the accent as "r g b". */
    ink: string;
    accent: string;
}

function rgba(rgb: string, a: number) {
    return `rgb(${rgb} / ${Math.max(0, Math.min(1, a))})`;
}

export function drawServiceArt(art: ServiceArt, f: ArtFrame) {
    const { ctx } = f;
    ctx.save();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(f.ink, 0.75 * f.alpha);
    ctx.fillStyle = rgba(f.ink, f.alpha);

    switch (art) {
        case 'orbit':
            orbit(f);
            break;
        case 'globe':
            globe(f);
            break;
        case 'hourglass':
            hourglass(f);
            break;
        case 'steps':
            steps(f);
            break;
        case 'rings':
            rings(f);
            break;
    }

    ctx.restore();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
}

function circle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
}

/** Two planets on a line, each with a moon going round. */
function orbit(f: ArtFrame) {
    const { ctx, cx, cy, size, u, time } = f;
    const a = { x: cx - size * 0.28, y: cy - size * 0.3, r: size * 0.34 };
    const b = { x: cx + size * 0.32, y: cy + size * 0.32, r: size * 0.26 };
    const spin = time * 0.5 + u * Math.PI * 2;

    ctx.beginPath();
    ctx.moveTo(a.x - (b.x - a.x) * 0.4, a.y - (b.y - a.y) * 0.4);
    ctx.lineTo(b.x + (b.x - a.x) * 0.5, b.y + (b.y - a.y) * 0.5);
    ctx.stroke();
    circle(ctx, a.x, a.y, a.r);
    circle(ctx, b.x, b.y, b.r);
    dot(ctx, a.x, a.y, 6);
    dot(ctx, b.x, b.y, 6);

    ctx.strokeStyle = rgba(f.accent, f.alpha);
    ctx.fillStyle = rgba(f.accent, f.alpha);
    [
        [a, spin],
        [b, -spin * 1.3 + 2],
    ].forEach(([p, angle]) => {
        const c = p as typeof a;
        const x = c.x + Math.cos(angle as number) * c.r;
        const y = c.y + Math.sin(angle as number) * c.r;
        circle(ctx, x, y, 5);
        dot(ctx, x, y, 2);
    });
}

/** Two stacked globes whose meridians turn as you scroll. */
function globe(f: ArtFrame) {
    const { ctx, cx, cy, size, u, time } = f;
    const r = size * 0.3;
    const turn = u * Math.PI + time * 0.15;

    [cy - r, cy + r].forEach((y, k) => {
        for (let j = 0; j < 10; j++) {
            const a = (j / 10) * Math.PI + turn * (k === 0 ? 1 : -1);
            const rx = Math.abs(Math.cos(a)) * r;
            ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(a));
            ctx.beginPath();
            ctx.ellipse(cx, y, Math.max(0.5, rx), r, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 2);
    ctx.lineTo(cx, cy + r * 2);
    ctx.stroke();
}

/** Rings stacked into an hourglass that breathes. */
function hourglass(f: ArtFrame) {
    const { ctx, cx, cy, size, u, time } = f;
    const breathe = 1 + 0.25 * Math.sin(u * Math.PI * 2 + time * 0.6);

    for (let k = -8; k <= 8; k++) {
        const rx = size * (0.06 + Math.abs(k) * 0.045) * breathe;
        const y = cy + k * size * 0.045 * (2 - breathe * 0.8);
        ctx.globalAlpha = 0.4 + 0.6 * (1 - Math.abs(k) / 8);
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, rx * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.globalAlpha = 1;
}

/** Circles moving along a line: a process, step by step. */
function steps(f: ArtFrame) {
    const { ctx, cx, cy, size, u } = f;
    const left = cx - size * 0.75;
    const width = size * 1.5;

    ctx.beginPath();
    ctx.moveTo(left, cy);
    ctx.lineTo(left + width, cy);
    ctx.stroke();

    for (let j = 0; j < 5; j++) {
        const t = (j / 5 + u * 0.4) % 1;
        const x = left + t * width;
        const r = size * (0.05 + 0.12 * Math.sin(t * Math.PI));

        if (j % 2 === 0) {
            circle(ctx, x, cy, r);
        } else {
            ctx.save();
            ctx.strokeStyle = rgba(f.accent, f.alpha);
            ctx.setLineDash([2, 3]);
            circle(ctx, x, cy, r * 1.2);
            ctx.restore();
            dot(ctx, x, cy, Math.max(2, r * 0.45));
        }
    }
}

/** Concentric rings spreading out, like a drop in water. */
function rings(f: ArtFrame) {
    const { ctx, cx, cy, size, u, time } = f;

    for (let j = 0; j < 7; j++) {
        const t = (j / 7 + time * 0.06 + u * 0.5) % 1;
        ctx.globalAlpha = Math.sin(t * Math.PI);
        circle(ctx, cx, cy, size * 0.55 * t + 2);
    }

    ctx.globalAlpha = 1;
    dot(ctx, cx, cy, 5);
}

/* ---------------------------------------------------------------------- */
/* Make your sales grow                                                     */
/* ---------------------------------------------------------------------- */

export interface SalesFrame {
    ctx: CanvasRenderingContext2D;
    width: number;
    height: number;
    /** Radius of the centre circle, CSS px. */
    radius: number;
    /** The tree-growing video, scrubbed by the caller. Null until loaded. */
    video: HTMLVideoElement | null;
}

/**
 * The tree-growing video inside a circle that grows with scroll until it
 * fills the screen. The caller sets the video's time; this only draws the
 * current frame, cover-fitted to the circle's square.
 */
export function drawSales(f: SalesFrame) {
    const { ctx, width: w, height: h, radius, video } = f;

    if (radius <= 0.5) {
        return;
    }

    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // A seeking video drops its readyState but still holds its last frame,
    // so only the first load is waited for.
    if (video && video.dataset.ready === '1' && video.videoWidth > 0) {
        // Cover the circle's bounding square (which covers the screen once
        // the circle has grown to fill it).
        const side = radius * 2;
        const scale = Math.max(
            side / video.videoWidth,
            side / video.videoHeight,
        );
        const dw = video.videoWidth * scale;
        const dh = video.videoHeight * scale;
        ctx.drawImage(video, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
        ctx.fillStyle = '#e4e2df';
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    ctx.restore();
}
