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
    /** Radius of the circular window, CSS px. */
    radius: number;
    /** Sets the video's size: its height is twice this, CSS px. */
    videoRadius: number;
    /** The tree-growing video, scrubbed by the caller. Null until loaded. */
    video: HTMLVideoElement | null;
}

/**
 * The video's own background down its left and right edges, as [height
 * (0–1), colour], measured from the file. Re-measure if the video changes.
 */
const TREE_BACKGROUND: [number, string][] = [
    [0, '#d7d7d7'],
    [0.15, '#d4d4d4'],
    [0.2, '#c7c7c7'],
    [0.3, '#c2c2c2'],
    [0.4, '#c7c7c7'],
    [0.5, '#bebebe'],
    [0.6, '#cbcaca'],
    [0.74, '#c3c3c3'],
    [1, '#c3c3c3'],
];
/** How far in from each side (share of the width) and from the top and
 * bottom (share of the height) the frame fades out. Clear of the plant. */
const FEATHER_X = 0.2;
const FEATHER_Y = 0.14;

/** The current frame with its edges faded out, reused between draws. */
let feathered: HTMLCanvasElement | null = null;

function featherFrame(video: HTMLVideoElement, width: number, height: number) {
    feathered ??= document.createElement('canvas');
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));

    if (feathered.width !== w || feathered.height !== h) {
        feathered.width = w;
        feathered.height = h;
    }

    const ctx = feathered.getContext('2d');

    if (!ctx) {
        return video;
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';

    for (const [x, y, feather] of [
        [w, 0, FEATHER_X],
        [0, h, FEATHER_Y],
    ]) {
        const fade = ctx.createLinearGradient(0, 0, x, y);

        // Eased (not linear), so the start of the fade can't be seen.
        for (const [at, a] of [
            [0, 0],
            [0.25, 0.16],
            [0.5, 0.5],
            [0.75, 0.84],
            [1, 1],
        ]) {
            fade.addColorStop(at * feather, `rgb(0 0 0 / ${a})`);
            fade.addColorStop(1 - at * feather, `rgb(0 0 0 / ${a})`);
        }

        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, w, h);
    }

    return feathered;
}

/**
 * The tree-growing video seen through a circular window. The video is sized
 * by `videoRadius`. The window is filled with the video's own pale
 * background and the frame's edges fade into it, so when the window opens
 * wider than the frame the scene carries on to the edges of the screen. The
 * caller sets the video's time; this only draws the current frame.
 */
export function drawSales(f: SalesFrame) {
    const { ctx, width: w, height: h, radius, videoRadius, video } = f;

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
        // Cover the video circle's bounding square.
        const side = videoRadius * 2;
        const scale = Math.max(
            side / video.videoWidth,
            side / video.videoHeight,
        );
        const dw = video.videoWidth * scale;
        const dh = video.videoHeight * scale;
        const top = cy - dh / 2;

        // Above and below the frame the gradient's end colours carry on.
        const background = ctx.createLinearGradient(0, top, 0, top + dh);
        TREE_BACKGROUND.forEach(([at, colour]) =>
            background.addColorStop(at, colour),
        );
        ctx.fillStyle = background;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        const density = ctx.getTransform().a;
        ctx.drawImage(
            featherFrame(video, dw * density, dh * density),
            cx - dw / 2,
            top,
            dw,
            dh,
        );
    } else {
        ctx.fillStyle = '#d7d7d7';
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    ctx.restore();
}
