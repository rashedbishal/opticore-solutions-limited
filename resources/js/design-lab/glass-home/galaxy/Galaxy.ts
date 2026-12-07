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
    /** Flight position, 0–1: 0 is the whole logo, 1 has no logo left. */
    t: number;
    dt: number;
    time: number;
    /** The logo forming, 0–1: tiles fly in to their cells one by one. */
    form: number;
    /** Where the logo sits on screen. The flight moves out from its centre. */
    logo: ScreenRect;
    width: number;
    height: number;
    calm: boolean;
}

/** How many images fly forward: one per project. */
const FLYERS = 108;
/** Scroll px between one image leaving and the next, and for one flight.
 * LIFE / SPACING is about how many are on screen at once. */
const SPACING_PX = 120;
const LIFE_PX = 560;
/** Scroll px from the first image leaving to the last one gone. */
export const FLIGHT_PX = (FLYERS - 1) * SPACING_PX + LIFE_PX;

/** A card's half size on the logo's plane, as a share of the logo's longer
 * side. Perspective scales it up from there. */
const CARD_HALF = 0.07;
/** Images start at least this far from the logo's centre (same units):
 * nearer ones would only fill the screen instead of passing by. */
const MIN_RADIUS = 0.25;
/** How long a card holds back near the middle before moving out: 1 moves
 * with its size (strict perspective), higher stays central for longer. */
const OUTWARD_LAG = 1.6;
/** The longest scale a flight may reach (a guard for odd screen shapes). */
const MAX_SCALE = 40;
/** Small tiles leaving with an image: how long the fade takes, and how much
 * their starts are staggered, in scroll px. */
const SHED_PX = 150;
const SHED_SPREAD_PX = 120;
/** How strongly the logo tiles are tinted toward the logo's colours. */
const LOGO_TINT = 0.72;

function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));

    return t * t * (3 - 2 * t);
}

/** Small seeded PRNG, so the flight looks the same on every visit. */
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
 * The logo made of small image tiles, and the camera flying into it. At rest
 * every tile sits in its cell, tinted by the logo's colour there. As the
 * flight advances, one tile after another becomes a project card and comes
 * at the camera: it grows, and travels straight out along the line from the
 * logo's centre through the cell it left, until it is past the edge of the
 * screen. It moves out more slowly than it grows at first (OUTWARD_LAG), so
 * cards stay near the middle for longer. The small tiles
 * around it fade away as it goes, so the logo is used up. Scrolling back
 * brings everything home.
 *
 * Tiles are drawn by the glass engine, behind the glass.
 */
export class Galaxy implements TileSource {
    atlas: HTMLCanvasElement | null = null;
    atlasVersion = 0;
    readonly grid = ATLAS_GRID;
    data = new Float32Array(0);
    count = 0;

    /** Fades the whole field (e.g. when the story is closed). */
    visibility = 1;

    private shape: LogoShape | null = null;
    private total = 0;
    private project = new Int16Array(0);
    /** Per tile: whether it flies, and when its image leaves (scroll px). */
    private flies = new Uint8Array(0);
    private launch = new Float32Array(0);
    /** Per tile: a random direction it forms from, −1…1. */
    private jitter = new Float32Array(0);
    private phase = new Float32Array(0);
    private sx = new Float32Array(0);
    private sy = new Float32Array(0);
    private size = new Float32Array(0);
    private alpha = new Float32Array(0);
    private holo = new Float32Array(0);
    private card = new Float32Array(0);
    private highlight = new Float32Array(0);
    private order: number[] = [];
    hovered = -1;

    constructor(private readonly projectCount: number) {}

    setAtlas(atlas: HTMLCanvasElement) {
        this.atlas = atlas;
        this.atlasVersion++;
    }

    setShape(shape: LogoShape) {
        const total = shape.count;
        const rand = random(7);
        this.shape = shape;
        this.total = total;
        this.project = new Int16Array(total);
        this.flies = new Uint8Array(total);
        this.launch = new Float32Array(total);
        this.jitter = new Float32Array(total * 2);
        this.phase = new Float32Array(total);
        this.sx = new Float32Array(total);
        this.sy = new Float32Array(total);
        this.size = new Float32Array(total);
        this.alpha = new Float32Array(total);
        this.holo = new Float32Array(total);
        this.card = new Float32Array(total);
        this.highlight = new Float32Array(total);
        this.data = new Float32Array(total * 12);
        this.order = Array.from({ length: total }, (_, i) => i);

        for (let i = 0; i < total; i++) {
            this.project[i] = Math.floor(rand() * this.projectCount);
            this.phase[i] = rand();
            const a = rand() * Math.PI * 2;
            const r = Math.sqrt(rand());
            this.jitter[i * 2] = Math.cos(a) * r;
            this.jitter[i * 2 + 1] = Math.sin(a) * r;
        }

        const flyers = this.pickFlyers(shape, rand);

        // Successive images head in well separated directions: the order of
        // leaving steps round the circle (13 shares no factor with 108).
        flyers.forEach((leader, turn) => {
            const k = (turn * 13) % FLYERS;
            this.flies[leader] = 1;
            this.launch[leader] = k * SPACING_PX;
            this.project[leader] = k % this.projectCount;
        });

        // Every other tile leaves with the image nearest to it.
        for (let i = 0; i < total; i++) {
            if (this.flies[i]) {
                continue;
            }

            let best = Infinity;

            for (const f of flyers) {
                const dx = shape.points[i * 2] - shape.points[f * 2];
                const dy = shape.points[i * 2 + 1] - shape.points[f * 2 + 1];
                const d = dx * dx + dy * dy;

                if (d < best) {
                    best = d;
                    this.launch[i] = this.launch[f];
                }
            }
        }
    }

    /** One tile for each of FLYERS directions, listed round the circle. */
    private pickFlyers(shape: LogoShape, rand: () => number) {
        const outer: number[] = [];

        for (let i = 0; i < shape.count; i++) {
            if (
                Math.hypot(shape.points[i * 2], shape.points[i * 2 + 1]) >=
                MIN_RADIUS
            ) {
                outer.push(i);
            }
        }

        const taken = new Set<number>();

        return Array.from(
            { length: Math.min(FLYERS, outer.length) },
            (_, k) => {
                const angle = (k / FLYERS) * Math.PI * 2 - Math.PI;
                let best = outer[0];
                let bestScore = Infinity;

                for (const i of outer) {
                    const a = Math.atan2(
                        shape.points[i * 2 + 1],
                        shape.points[i * 2],
                    );
                    const off = Math.abs(
                        Math.atan2(Math.sin(a - angle), Math.cos(a - angle)),
                    );
                    // Nearest direction; the random part varies the radius.
                    const score = off + rand() * 0.06;

                    if (!taken.has(i) && score < bestScore) {
                        best = i;
                        bestScore = score;
                    }
                }

                taken.add(best);

                return best;
            },
        );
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
                this.card[i] > 0.6 &&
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

    /** Where an image is on screen now, or null if it can't be seen. */
    boxOf(instance: number): ScreenRect | null {
        if (instance < 0 || !(this.alpha[instance] > 0.05)) {
            return null;
        }

        const side = this.size[instance] * 2;

        return {
            cx: this.sx[instance],
            cy: this.sy[instance],
            w: side,
            h: side,
        };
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

        const scrolled = Math.min(1, Math.max(0, f.t)) * FLIGHT_PX;
        const longer = Math.max(f.logo.w, f.logo.h);
        const cardHalf = longer * CARD_HALF;
        const hlEase = 1 - Math.exp(-f.dt * 12);

        for (let i = 0; i < this.total; i++) {
            const dx = shape.points[i * 2] * longer;
            const dy = shape.points[i * 2 + 1] * longer;
            // Forming: each tile glides in from a wide scatter, one after
            // another.
            const formed = smooth((f.form - this.phase[i] * 0.55) / 0.45);
            const away = (1 - formed) * longer * 0.9;
            const tileHalf =
                shape.spacing * longer * 0.5 * (0.4 + 0.6 * formed);
            let x = f.logo.cx + dx + this.jitter[i * 2] * away;
            let y = f.logo.cy + dy + this.jitter[i * 2 + 1] * away;
            let size = tileHalf;
            let alpha = formed;
            let holo = 0;
            let card = 0;

            if (this.flies[i]) {
                // u is this image's flight: 0 in the logo, 1 past the screen.
                const u = (scrolled - this.launch[i]) / LIFE_PX;

                if (u >= 1) {
                    alpha = 0;
                } else if (u > 0) {
                    // The scale at which the whole card is off the screen.
                    const out = Math.min(
                        MAX_SCALE,
                        Math.abs(dx) > cardHalf
                            ? f.width / 2 / (Math.abs(dx) - cardHalf)
                            : MAX_SCALE,
                        Math.abs(dy) > cardHalf
                            ? f.height / 2 / (Math.abs(dy) - cardHalf)
                            : MAX_SCALE,
                    );
                    const scale = Math.pow(Math.max(1, out * 1.04), u);
                    // Out along the same line, but later than it grows.
                    const reach = Math.pow(
                        Math.max(1, out * 1.04),
                        Math.pow(u, OUTWARD_LAG),
                    );
                    card = smooth(u / 0.2);
                    x = f.logo.cx + dx * reach;
                    y = f.logo.cy + dy * reach;
                    size = tileHalf + (cardHalf * scale - tileHalf) * card;
                    // Solid on the way, a little see-through as it passes.
                    holo = smooth((u - 0.6) / 0.4) * 0.6;
                }
            } else {
                // A small tile: fades away as its neighbour image leaves.
                alpha *=
                    1 -
                    smooth(
                        (scrolled -
                            this.launch[i] -
                            this.phase[i] * SHED_SPREAD_PX) /
                            SHED_PX,
                    );
            }

            this.sx[i] = x;
            this.sy[i] = y;
            this.size[i] = size;
            this.alpha[i] = alpha * this.visibility;
            this.holo[i] = holo;
            this.card[i] = card;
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
            this.data[o] = this.sx[i];
            this.data[o + 1] = this.sy[i];
            this.data[o + 2] = this.size[i] * (1 + hl * 0.06);
            this.data[o + 3] = a;
            this.data[o + 4] = this.project[i] % (ATLAS_GRID * ATLAS_GRID);
            this.data[o + 5] = hl;
            this.data[o + 6] = this.holo[i];
            // The logo tint leaves a tile as it turns into a card.
            this.data[o + 7] = LOGO_TINT * (1 - this.card[i]);
            this.data[o + 8] = colors[i * 3];
            this.data[o + 9] = colors[i * 3 + 1];
            this.data[o + 10] = colors[i * 3 + 2];
            this.data[o + 11] = this.phase[i];
            k++;
        }

        this.count = k;
    }
}
