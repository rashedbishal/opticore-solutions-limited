/**
 * The logo's shape as points: the image is drawn small, and a point is kept
 * wherever the logo covers a grid cell. Each point becomes one image tile,
 * so changing the logo file changes the figure the tiles form.
 */
export interface LogoShape {
    /** x, y pairs, centred, in units of the logo's longer side (−0.5…0.5). */
    points: Float32Array;
    count: number;
    /** Grid spacing, in the same units. */
    spacing: number;
    /** Width / height of the logo. */
    aspect: number;
}

const SAMPLE_WIDTH = 400;

export async function sampleLogo(
    src: string,
    targetCount: number,
): Promise<LogoShape> {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    await img.decode();

    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight) || 1;
    const w = SAMPLE_WIDTH;
    const h = Math.round(SAMPLE_WIDTH / aspect);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) {
        throw new Error('2D canvas unavailable');
    }

    ctx.drawImage(img, 0, 0, w, h);
    const alpha = ctx.getImageData(0, 0, w, h).data;
    const inside = (x: number, y: number) =>
        alpha[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 140;

    const collect = (step: number) => {
        const found: number[] = [];

        for (let y = step / 2; y < h; y += step) {
            for (let x = step / 2; x < w; x += step) {
                if (inside(x, y)) {
                    found.push(x, y);
                }
            }
        }

        return found;
    };

    // Find the grid step that gives about `targetCount` tiles.
    let step = 4;
    let found = collect(step);

    while (found.length / 2 > targetCount && step < 60) {
        step += 0.5;
        found = collect(step);
    }

    const longer = Math.max(w, h);
    const points = new Float32Array(found.length);

    for (let i = 0; i < found.length; i += 2) {
        points[i] = (found[i] - w / 2) / longer;
        points[i + 1] = (found[i + 1] - h / 2) / longer;
    }

    return {
        points,
        count: found.length / 2,
        spacing: step / longer,
        aspect,
    };
}
