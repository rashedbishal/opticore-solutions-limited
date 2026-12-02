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
    /** How far the seedling has grown, 0–1. */
    growth: number;
    time: number;
    calm: boolean;
}

/**
 * PLACEHOLDER for the tree video: a seedling grows in a soft grey circle.
 * The circle grows with scroll until it fills the screen.
 */
export function drawSales(f: SalesFrame) {
    const { ctx, width: w, height: h, radius, growth } = f;

    if (radius <= 0.5) {
        return;
    }

    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Soft grey studio, lighter sand below the horizon.
    const sky = ctx.createLinearGradient(0, cy - radius, 0, cy + radius);
    sky.addColorStop(0, '#d9d9db');
    sky.addColorStop(0.55, '#c9c9cb');
    sky.addColorStop(0.56, '#e4e2df');
    sky.addColorStop(1, '#f2f0ec');
    ctx.fillStyle = sky;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    const groundY = cy + Math.min(radius * 0.12, h * 0.12);
    const scale = Math.min(radius, h * 0.6);
    const stem = scale * 0.5 * growth;

    if (growth > 0.01) {
        const sway = f.calm ? 0 : Math.sin(f.time * 0.9) * 0.04;
        const topX = cx + stem * (0.08 + sway);
        const topY = groundY - stem;

        // Shadow on the sand.
        ctx.fillStyle = 'rgb(0 0 0 / 0.08)';
        ctx.beginPath();
        ctx.ellipse(
            cx + 4,
            groundY + 2,
            scale * 0.05 + stem * 0.12,
            scale * 0.012,
            0,
            0,
            Math.PI * 2,
        );
        ctx.fill();

        ctx.strokeStyle = '#6a7a3c';
        ctx.lineWidth = Math.max(2, scale * 0.012);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, groundY);
        ctx.quadraticCurveTo(
            cx - stem * 0.08,
            groundY - stem * 0.55,
            topX,
            topY,
        );
        ctx.stroke();

        const leaf = scale * 0.2 * Math.min(1, Math.max(0, growth * 1.6 - 0.5));

        if (leaf > 0.5) {
            [
                [-1, '#c9b544', '#8a9a3a'],
                [1, '#5f8a36', '#3f6a2a'],
            ].forEach(([side, light, dark]) => {
                const s = side as number;
                ctx.save();
                ctx.translate(topX, topY);
                ctx.rotate(s * (0.9 - growth * 0.25) + sway);
                const g = ctx.createLinearGradient(0, 0, s * leaf, -leaf * 0.3);
                g.addColorStop(0, dark as string);
                g.addColorStop(1, light as string);
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.quadraticCurveTo(
                    s * leaf * 0.5,
                    -leaf * 0.55,
                    s * leaf,
                    -leaf * 0.12,
                );
                ctx.quadraticCurveTo(s * leaf * 0.55, leaf * 0.2, 0, 0);
                ctx.fill();
                ctx.restore();
            });
        }
    }

    ctx.restore();
}
