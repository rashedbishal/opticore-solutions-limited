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
    /** The logo forming, 0–1: tiles fly in to their cells one by one. */
    form: number;
    /** Where the logo sits on screen. */
    logo: ScreenRect;
    width: number;
    height: number;
    pointerX: number;
    pointerY: number;
    calm: boolean;
}

/** Start depth of a card (the logo's plane), and how near it gets to the camera. */
const FAR = 8;
const NEAR = 0.34;
/** A card's half size at the logo, px (cards are bigger than the logo's tiles). */
const CARD_HALF = 15;
/** How many cards the logo throws out. */
const CARDS = 150;
/** The share of the flight in which cards are launched, and each one's life. */
const LAUNCH_SPAN = 0.62;
const LIFE = 0.34;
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
 * - **Cards** (project images) are thrown out by the logo, one after
 *   another, each from a tile of the logo. They fly at the camera and past
 *   it, growing as they come. Far away they look solid; the nearer they get
 *   the more holographic they become, so the camera passes through them.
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
    /** Per card: the logo tile it comes from, and when it launches (0–1). */
    private emitter = new Int32Array(0);
    private launch = new Float32Array(0);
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
        this.emitter = new Int32Array(total);
        this.launch = new Float32Array(total);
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

        // Cards: each from its own part of the logo, launched in a random
        // order one after another.
        const order = Array.from({ length: CARDS }, (_, k) => k);

        for (let k = CARDS - 1; k > 0; k--) {
            const j = Math.floor(rand() * (k + 1));
            [order[k], order[j]] = [order[j], order[k]];
        }

        for (let k = 0; k < CARDS; k++) {
            const i = n + k;
            this.emitter[i] = Math.min(
                n - 1,
                Math.floor(((k + rand()) / CARDS) * n),
            );
            this.launch[i] = (order[k] / CARDS) * LAUNCH_SPAN;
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
        const longer = Math.max(f.logo.w, f.logo.h);

        // How loose the logo is: 0 held, 1 a cloud (mid-flight).
        const loose = smooth(t / 0.2) * (1 - smooth((t - 0.8) / 0.2));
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
                // Forming: each tile glides in from a wide scatter, one
                // after another.
                const formed = smooth((f.form - this.phase[i] * 0.55) / 0.45);
                const away = (1 - formed) * longer * 0.9;
                this.sx[i] =
                    f.logo.cx +
                    shape.points[i * 2] * longer +
                    (jx + wobX) * spread +
                    jx * away;
                this.sy[i] =
                    f.logo.cy +
                    shape.points[i * 2 + 1] * longer +
                    (jy + wobY) * spread +
                    jy * away;
                // Near tiles are bigger, far ones smaller and dimmer.
                const depth = 1 + jz * 0.4 * loose;
                this.size[i] =
                    shape.spacing * longer * 0.5 * depth * (0.4 + 0.6 * formed);
                this.alpha[i] =
                    (1 - 0.3 * loose * (0.5 - 0.5 * jz)) *
                    this.visibility *
                    formed;
                this.holo[i] = 0;
            } else {
                // Card: leaves its tile of the logo and flies at the camera.
                // u is its own progress, 0 at the logo to 1 passing the camera.
                const u = (t - this.launch[i]) / LIFE;

                if (u <= 0 || u >= 1) {
                    this.alpha[i] = 0;
                    this.size[i] = 0;
                    this.sx[i] = -9999;
                    this.sy[i] = -9999;
                    this.holo[i] = 0;
                } else {
                    const e = this.emitter[i];
                    const tx = f.logo.cx + shape.points[e * 2] * longer;
                    const ty = f.logo.cy + shape.points[e * 2 + 1] * longer;
                    // Perspective: depth shrinks from FAR to NEAR; the card
                    // grows and drifts outward from the logo as it nears.
                    const depth = FAR * (1 - u) + NEAR * u;
                    const scale = FAR / depth;
                    // A little sideways, so cards don't all stack in the middle.
                    const sideX = this.jitter[i * 3] * longer * 0.12;
                    const sideY = this.jitter[i * 3 + 1] * longer * 0.12;
                    this.sx[i] = f.logo.cx + (tx + sideX - f.logo.cx) * scale;
                    this.sy[i] = f.logo.cy + (ty + sideY - f.logo.cy) * scale;
                    this.size[i] = CARD_HALF * scale;
                    // In from nothing at the logo; solid far away, hologram
                    // as it nears, gone as it passes through the camera.
                    this.alpha[i] =
                        smooth(u / 0.08) *
                        (1 - smooth((scale - 14) / 8)) *
                        this.visibility;
                    this.holo[i] = smooth((scale - 3) / 9);
                }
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
