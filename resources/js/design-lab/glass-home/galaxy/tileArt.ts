import type { Project } from '../content';

/** The atlas is `ATLAS_GRID × ATLAS_GRID` tiles of `TILE_PX` square. */
export const ATLAS_GRID = 11;
const TILE_PX = 128;

/**
 * PLACEHOLDER artwork: one generated image per project, packed into a
 * single atlas texture. When real project images arrive, draw them into
 * the same slots instead (drawImage, cover-cropped to a square).
 */
export function buildAtlas(projects: Project[]): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_GRID * TILE_PX;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
        return canvas;
    }

    projects.slice(0, ATLAS_GRID * ATLAS_GRID).forEach((project, i) => {
        const x = (i % ATLAS_GRID) * TILE_PX;
        const y = Math.floor(i / ATLAS_GRID) * TILE_PX;
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.rect(0, 0, TILE_PX, TILE_PX);
        ctx.clip();
        drawProject(ctx, project);
        ctx.restore();
    });

    return canvas;
}

function drawProject(ctx: CanvasRenderingContext2D, project: Project) {
    const s = TILE_PX;
    const [h1, h2] = project.hues;
    const bg = ctx.createLinearGradient(0, 0, s, s);
    bg.addColorStop(0, `hsl(${h1} 72% 62%)`);
    bg.addColorStop(1, `hsl(${h2} 68% 38%)`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
    ctx.fillStyle = 'rgb(255 255 255 / 0.85)';
    ctx.lineWidth = 5;
    const c = s / 2;

    switch (project.motif) {
        case 'circle':
            ctx.beginPath();
            ctx.arc(c, c - 6, s * 0.24, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'rings':
            [0.32, 0.22, 0.12].forEach((r) => {
                ctx.beginPath();
                ctx.arc(c, c - 6, s * r, 0, Math.PI * 2);
                ctx.stroke();
            });
            break;
        case 'square':
            ctx.save();
            ctx.translate(c, c - 6);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
            ctx.restore();
            break;
        case 'wave':
            ctx.beginPath();

            for (let i = 0; i <= 40; i++) {
                const px = s * 0.12 + (i / 40) * s * 0.76;
                const py = c - 6 + Math.sin((i / 40) * Math.PI * 3) * s * 0.14;

                if (i === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }
            }

            ctx.stroke();
            break;
        case 'triangle':
            ctx.beginPath();
            ctx.moveTo(c, s * 0.2);
            ctx.lineTo(s * 0.78, s * 0.68);
            ctx.lineTo(s * 0.22, s * 0.68);
            ctx.closePath();
            ctx.fill();
            break;
        case 'grid':
            for (let gx = 0; gx < 3; gx++) {
                for (let gy = 0; gy < 3; gy++) {
                    ctx.fillRect(
                        s * 0.26 + gx * s * 0.18,
                        s * 0.2 + gy * s * 0.18,
                        s * 0.1,
                        s * 0.1,
                    );
                }
            }

            break;
    }

    ctx.fillStyle = 'rgb(255 255 255 / 0.95)';
    ctx.font = `600 ${s * 0.14}px system-ui, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(project.number).padStart(2, '0'), s * 0.09, s * 0.91);
}
