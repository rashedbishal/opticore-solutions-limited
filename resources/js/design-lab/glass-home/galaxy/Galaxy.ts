import type { LogoShape } from './logoShape';
import type { TileSource } from '../../glass-theme/renderer/GlassEngine';
import { ATLAS_GRID } from './tileArt';

export interface ScreenRect {
    cx: number;
    cy: number;
    w: number;
    h: number;
}

export interface GalaxyFrame {
    /** Position in the loop, 0–1: 0 and 1 are the logo, between is flight. */
    t: number;
    dt: number;
    time: number;
    /** Where the logo sits on screen (the hero's logo slot). */
    logo: ScreenRect;
    width: number;
    height: number;
    pointerX: number;
    pointerY: number;
    calm: boolean;
}

/** Depth of the star field, world units; the camera flies through it. */
const DEPTH = 10;
/** Nearest a tile gets before it has passed the camera. */
const NEAR = 0.32;
/** Times the camera crosses the whole field per loop (integer: seamless). */
const PASSES = 2;
/** Tile size in world units. */
const TILE_WORLD = 0.055;
/** Share of the loop spent leaving and re-forming the logo, each. */
const FORM = 0.16;

function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));

    return t * t * (3 - 2 * t);
}

/** Small seeded PRNG, so the galaxy looks the same on every visit. */
function random(seed: number) {
    let a = seed;

    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * The image tiles: at rest they form the logo; scrolling bursts them into
 * a field of project images that fly toward the screen and past it like
 * stars, then re-forms the logo. The loop is seamless (t = 0 and t = 1 are
 * the same frame). Tiles are drawn by the glass engine, behind the glass.
 */
export class Galaxy implements TileSource {
    atlas: HTMLCanvasElement | null = null;
    atlasVersion = 0;
    readonly grid = ATLAS_GRID;
    data = new Float32Array(0);
    count = 0;

    /** Fades the whole field (e.g. while the services story is open). */
    visibility = 1;

    private shape: LogoShape | null = null;
    private n = 0;
    private project = new Int16Array(0);
    private wx = new Float32Array(0);
    private wy = new Float32Array(0);
    private wz = new Float32Array(0);
    private stagger = new Float32Array(0);
    private sx = new Float32Array(0);
    private sy = new Float32Array(0);
    private size = new Float32Array(0);
    private alpha = new Float32Array(0);
    private logoMix = new Float32Array(0);
    private highlight = new Float32Array(0);
    private order: number[] = [];
    private camX = 0;
    private camY = 0;
    hovered = -1;

    constructor(private readonly projectCount: number) {}

    setAtlas(atlas: HTMLCanvasElement) {
        this.atlas = atlas;
        this.atlasVersion++;
    }

    setShape(shape: LogoShape) {
        const n = shape.count;
        const rand = random(7);
        this.shape = shape;
        this.n = n;
        this.project = new Int16Array(n);
        this.wx = new Float32Array(n);
        this.wy = new Float32Array(n);
        this.wz = new Float32Array(n);
        this.stagger = new Float32Array(n);
        this.sx = new Float32Array(n);
        this.sy = new Float32Array(n);
        this.size = new Float32Array(n);
        this.alpha = new Float32Array(n);
        this.logoMix = new Float32Array(n);
        this.highlight = new Float32Array(n);
        this.data = new Float32Array(n * 8);
        this.order = Array.from({ length: n }, (_, i) => i);

        for (let i = 0; i < n; i++) {
            this.project[i] = Math.floor(rand() * this.projectCount);
            // A ring-shaped field: the centre stays clear, so the camera
            // flies down a tunnel with the work passing all around it.
            const a = rand() * Math.PI * 2;
            const r = 0.2 + 1.3 * Math.sqrt(rand());
            this.wx[i] = Math.cos(a) * r;
            this.wy[i] = Math.sin(a) * r * 0.62;
            this.wz[i] = rand() * DEPTH;
            this.stagger[i] = rand();
        }
    }

    get ready() {
        return this.shape !== null && this.atlas !== null;
    }

    /** Project index under a screen point, or -1 (only tiles in flight). */
    hitTest(x: number, y: number) {
        for (let k = this.order.length - 1; k >= 0; k--) {
            const i = this.order[k];
            const hs = this.size[i];

            if (
                this.alpha[i] > 0.5 &&
                this.logoMix[i] < 0.3 &&
                hs > 12 &&
                Math.abs(x - this.sx[i]) < hs &&
                Math.abs(y - this.sy[i]) < hs
            ) {
                return i;
            }
        }

        return -1;
    }

    projectOf(instance: number) {
        return instance >= 0 ? this.project[instance] : -1;
    }

    update(f: GalaxyFrame) {
        const shape = this.shape;

        if (!shape) {
            this.count = 0;

            return;
        }

        const t = ((f.t % 1) + 1) % 1;
        const focal = f.height * 0.9;
        const cz = t * DEPTH * PASSES;
        const longer = Math.max(f.logo.w, f.logo.h);
        const aspectStretch = Math.max(1, f.width / f.height) * 0.85;

        // Camera sways slightly with the pointer while flying.
        const ease = 1 - Math.exp(-f.dt * 3);
        const px = f.pointerX < -9000 ? 0 : f.pointerX / f.width - 0.5;
        const py = f.pointerY < -9000 ? 0 : f.pointerY / f.height - 0.5;
        this.camX += (px * 0.18 - this.camX) * ease;
        this.camY += (py * 0.12 - this.camY) * ease;

        const leaving = t < 0.5;
        const u = leaving ? t / FORM : (t - (1 - FORM)) / FORM;
        const hlEase = 1 - Math.exp(-f.dt * 12);

        for (let i = 0; i < this.n; i++) {
            // Each tile leaves (and returns to) the logo at its own moment.
            const s = this.stagger[i];
            const m = leaving
                ? 1 - smooth((u - s * 0.45) / 0.55)
                : smooth((u - (1 - s) * 0.45) / 0.55);
            this.logoMix[i] = m;

            // Galaxy position: perspective projection of the star field.
            let zr = (this.wz[i] - cz) % DEPTH;

            if (zr < 0) {
                zr += DEPTH;
            }

            zr += NEAR;
            const gx =
                f.width / 2 +
                ((this.wx[i] * aspectStretch - this.camX) * focal) / zr;
            const gy = f.height / 2 + ((this.wy[i] - this.camY) * focal) / zr;
            const gs = (TILE_WORLD * focal) / zr;
            const ga =
                smooth((zr - NEAR) / (NEAR * 1.6)) *
                (1 - smooth((zr - DEPTH * 0.7) / (DEPTH * 0.3)));

            // Logo position: the tile's cell in the logo, breathing gently
            // and nudged away from the cursor.
            let lx = f.logo.cx + shape.points[i * 2] * longer;
            let ly = f.logo.cy + shape.points[i * 2 + 1] * longer;
            const breathe = f.calm
                ? 1
                : 1 + 0.07 * Math.sin(f.time * 1.4 + i * 1.7);
            const ls = shape.spacing * longer * 0.46 * breathe;

            if (!f.calm && m > 0.01) {
                const dx = lx - f.pointerX;
                const dy = ly - f.pointerY;
                const d2 = dx * dx + dy * dy;
                const push = 18 * Math.exp(-d2 / 6400);
                const d = Math.sqrt(d2) || 1;
                lx += (dx / d) * push;
                ly += (dy / d) * push;
            }

            this.sx[i] = gx + (lx - gx) * m;
            this.sy[i] = gy + (ly - gy) * m;
            this.size[i] = gs + (ls - gs) * m;
            this.alpha[i] = (ga + (1 - ga) * m) * this.visibility;
            this.highlight[i] +=
                ((i === this.hovered ? 1 : 0) - this.highlight[i]) * hlEase;
        }

        // Draw small (far) tiles first, big (near) tiles last.
        const size = this.size;
        this.order.sort((a, b) => size[a] - size[b]);

        let k = 0;

        for (const i of this.order) {
            const a = this.alpha[i];

            if (
                a < 0.01 ||
                this.sx[i] < -this.size[i] ||
                this.sx[i] > f.width + this.size[i] ||
                this.sy[i] < -this.size[i] ||
                this.sy[i] > f.height + this.size[i]
            ) {
                continue;
            }

            const hl = this.highlight[i];
            const o = k * 8;
            this.data[o] = this.sx[i];
            this.data[o + 1] = this.sy[i];
            this.data[o + 2] = this.size[i] * (1 + hl * 0.06);
            this.data[o + 3] = a;
            this.data[o + 4] = this.project[i] % (ATLAS_GRID * ATLAS_GRID);
            this.data[o + 5] = hl;
            k++;
        }

        this.count = k;
    }
}
