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
    /** Flight position, 0–1: 0 and 1 are the held logo, between is flight. */
    t: number;
    dt: number;
    time: number;
    /** Where the logo sits on screen. */
    logo: ScreenRect;
    width: number;
    height: number;
    pointerX: number;
    pointerY: number;
    calm: boolean;
}

/** Depth of the card field, world units; the camera flies through it. */
const DEPTH = 10;
/** Nearest a card gets before it has passed the camera. */
const NEAR = 0.32;
/** Times the camera crosses the whole field during one flight. */
const PASSES = 2;
/** Card size in world units. */
const CARD_WORLD = 0.06;
/** How many cards stream past (the logo's own tiles are separate). */
const CARDS = 260;
/** How far the logo's tiles loosen, as a share of the logo's longer side. */
const LOOSEN = 0.03;
/** How strongly the logo tiles are tinted toward the logo's colours. */
const LOGO_TINT = 0.72;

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
 * Image tiles. Two kinds share one buffer:
 *
 * - **Logo tiles** hold the logo's shape the whole time. Each sits in its
 *   own cell, tinted by the logo's colour there. During a flight they only
 *   loosen into a cloud that keeps the logo's outline (a little scatter and
 *   depth), then tighten back.
 * - **Cards** (project images) stream past in depth, around and in front of
 *   the logo. Far away they look solid; the nearer they come the more
 *   holographic they get, so the camera passes through them.
 *
 * Tiles are drawn by the glass engine, behind the glass.
 */
export class Galaxy implements TileSource {
    atlas: HTMLCanvasElement | null = null;
    atlasVersion = 0;
    readonly grid = ATLAS_GRID;
    data = new Float32Array(0);
    count = 0;

    /** Fades the whole field (e.g. when the story moves past the logo). */
    visibility = 1;

    private shape: LogoShape | null = null;
    /** Logo tiles: indices 0…n−1. Cards: n…n+CARDS−1. */
    private n = 0;
    private total = 0;
    private project = new Int16Array(0);
    private wx = new Float32Array(0);
    private wy = new Float32Array(0);
    private wz = new Float32Array(0);
    /** Per logo tile: a random direction (x, y) and depth (z), −1…1. */
    private jitter = new Float32Array(0);
    private phase = new Float32Array(0);
    private sx = new Float32Array(0);
    private sy = new Float32Array(0);
    private size = new Float32Array(0);
    private alpha = new Float32Array(0);
    private holo = new Float32Array(0);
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
        const total = n + CARDS;
        const rand = random(7);
        this.shape = shape;
        this.n = n;
        this.total = total;
        this.project = new Int16Array(total);
        this.wx = new Float32Array(total);
        this.wy = new Float32Array(total);
        this.wz = new Float32Array(total);
        this.jitter = new Float32Array(total * 3);
        this.phase = new Float32Array(total);
        this.sx = new Float32Array(total);
        this.sy = new Float32Array(total);
        this.size = new Float32Array(total);
        this.alpha = new Float32Array(total);
        this.holo = new Float32Array(total);
        this.highlight = new Float32Array(total);
        this.data = new Float32Array(total * 12);
        this.order = Array.from({ length: total }, (_, i) => i);

        for (let i = 0; i < total; i++) {
            this.project[i] = Math.floor(rand() * this.projectCount);
            this.phase[i] = rand();
            // Random point in a disc, plus a depth.
            const a = rand() * Math.PI * 2;
            const r = Math.sqrt(rand());
            this.jitter[i * 3] = Math.cos(a) * r;
            this.jitter[i * 3 + 1] = Math.sin(a) * r;
            this.jitter[i * 3 + 2] = rand() * 2 - 1;
        }

        for (let i = n; i < total; i++) {
            // A ring-shaped field: the centre stays clear, so the camera
            // flies down a tunnel with the work passing all around it.
            const a = rand() * Math.PI * 2;
            const r = 0.2 + 1.3 * Math.sqrt(rand());
            this.wx[i] = Math.cos(a) * r;
            this.wy[i] = Math.sin(a) * r * 0.62;
            this.wz[i] = rand() * DEPTH;
        }
    }

    get ready() {
        return this.shape !== null && this.atlas !== null;
    }

    /** Instance under a screen point, or -1 (only cards, never logo tiles). */
    hitTest(x: number, y: number) {
        for (let k = this.order.length - 1; k >= 0; k--) {
            const i = this.order[k];
            const hs = this.size[i];

            if (
                i >= this.n &&
                this.alpha[i] > 0.4 &&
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

        const t = Math.min(1, Math.max(0, f.t));
        const focal = f.height * 0.9;
        const cz = t * DEPTH * PASSES;
        const longer = Math.max(f.logo.w, f.logo.h);
        const aspectStretch = Math.max(1, f.width / f.height) * 0.85;

        // How loose the logo is: 0 held, 1 a cloud (mid-flight).
        const loose = smooth(t / 0.2) * (1 - smooth((t - 0.8) / 0.2));
        // Cards exist only while flying.
        const flying = smooth(t / 0.1) * (1 - smooth((t - 0.9) / 0.1));

        // Camera sways slightly with the pointer while flying.
        const ease = 1 - Math.exp(-f.dt * 3);
        const px = f.pointerX < -9000 ? 0 : f.pointerX / f.width - 0.5;
        const py = f.pointerY < -9000 ? 0 : f.pointerY / f.height - 0.5;
        this.camX += (px * 0.18 - this.camX) * ease;
        this.camY += (py * 0.12 - this.camY) * ease;
        const hlEase = 1 - Math.exp(-f.dt * 12);

        for (let i = 0; i < this.total; i++) {
            if (i < this.n) {
                // Logo tile: its cell, plus a bounded loosening.
                const jx = this.jitter[i * 3];
                const jy = this.jitter[i * 3 + 1];
                const jz = this.jitter[i * 3 + 2];
                const ph = this.phase[i] * 6.283;
                const drift = f.calm ? 0 : 1;
                const wobX = Math.sin(f.time * 0.9 + ph) * 0.35 * drift;
                const wobY = Math.cos(f.time * 0.8 + ph * 1.3) * 0.35 * drift;
                const spread = longer * LOOSEN * loose;
                this.sx[i] =
                    f.logo.cx +
                    shape.points[i * 2] * longer +
                    (jx + wobX) * spread;
                this.sy[i] =
                    f.logo.cy +
                    shape.points[i * 2 + 1] * longer +
                    (jy + wobY) * spread;
                // Near tiles are bigger, far ones smaller and dimmer.
                const depth = 1 + jz * 0.4 * loose;
                this.size[i] = shape.spacing * longer * 0.5 * depth;
                this.alpha[i] =
                    (1 - 0.3 * loose * (0.5 - 0.5 * jz)) * this.visibility;
                this.holo[i] = 0;
            } else {
                // Card: perspective projection of the star field.
                let zr = (this.wz[i] - cz) % DEPTH;

                if (zr < 0) {
                    zr += DEPTH;
                }

                zr += NEAR;
                this.sx[i] =
                    f.width / 2 +
                    ((this.wx[i] * aspectStretch - this.camX) * focal) / zr;
                this.sy[i] =
                    f.height / 2 + ((this.wy[i] - this.camY) * focal) / zr;
                this.size[i] = (CARD_WORLD * focal) / zr;
                const ga =
                    smooth((zr - NEAR) / NEAR) *
                    (1 - smooth((zr - DEPTH * 0.7) / (DEPTH * 0.3)));
                this.alpha[i] = ga * flying * this.visibility;
                // Solid from afar; see-through as the camera closes in.
                this.holo[i] = 1 - smooth((zr - 0.7) / 3.2);
            }

            this.highlight[i] +=
                ((i === this.hovered ? 1 : 0) - this.highlight[i]) * hlEase;
        }

        // Draw small (far) tiles first, big (near) tiles last.
        const size = this.size;
        this.order.sort((a, b) => size[a] - size[b]);

        let k = 0;
        const colors = shape.colors;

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
            const o = k * 12;
            const logoTile = i < this.n;
            this.data[o] = this.sx[i];
            this.data[o + 1] = this.sy[i];
            this.data[o + 2] = this.size[i] * (1 + hl * 0.06);
            this.data[o + 3] = a;
            this.data[o + 4] = this.project[i] % (ATLAS_GRID * ATLAS_GRID);
            this.data[o + 5] = hl;
            this.data[o + 6] = this.holo[i];
            this.data[o + 7] = logoTile ? LOGO_TINT : 0;
            this.data[o + 8] = logoTile ? colors[i * 3] : 0;
            this.data[o + 9] = logoTile ? colors[i * 3 + 1] : 0;
            this.data[o + 10] = logoTile ? colors[i * 3 + 2] : 0;
            this.data[o + 11] = this.phase[i];
            k++;
        }

        this.count = k;
    }
}
