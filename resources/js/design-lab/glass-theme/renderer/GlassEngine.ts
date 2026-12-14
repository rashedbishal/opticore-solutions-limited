import type { BodyTarget, StepParams } from '../physics/softBody';
import type { GlassTheme, Physics, ThemeStore } from '../tokens';
import type { Program } from './gl';
import { Floating, makeRoom, GENTLE } from '../physics/content';
import { fillet, flow, holds, neck, waist } from '../physics/liquid';
import { PHYSICS_HZ, SoftBody } from '../physics/softBody';
import { createCanvasTexture, createProgram, RenderTarget } from './gl';
import { LabelAtlas } from './labelAtlas';
import {
    BACKDROP_FRAGMENT,
    COPY_FRAGMENT,
    GAUSS_FRAGMENT,
    GLASS_FRAGMENT,
    LAYER_FRAGMENT,
    MAX_BODIES,
    MAX_NECKS,
    MAX_SHEETS,
    TILE_FRAGMENT,
    TILE_VERTEX,
    VERTEX,
} from './shaders';

export type EngineStatus = 'idle' | 'webgl' | 'fallback';

export interface BodyOptions {
    /** `raised` = a jelly object; `inset` = a well pressed into another body. */
    variant?: 'raised' | 'inset';
    /** Corner radius, px. Defaults to a pill (half the shorter side). */
    radius?: number;
    /** Carries content (text, fields): stiffer jelly, frosted more. */
    content?: boolean;
    /** Override the frost (blur of what's behind), 0–1. */
    frost?: number;
    /** Can be held and dragged (raised bodies only). Default true. */
    draggable?: boolean;
    /** A control's thumb: stretches with its own speed (see BodyInput). */
    elastic?: number;
    /** The element animates its own shape (see BodyInput). */
    exact?: boolean;
    /** A thumb that keeps closer to its element (see BodyInput). */
    follow?: number;
    /** A large sign drawn inside the glass. */
    mark?: 'plus';
    /** Short label drawn inside the jelly (keep the real text in the DOM too). */
    label?: string;
}

/**
 * Image tiles drawn into the scene behind the glass (so the glass bends and
 * blurs them). Instances are 12 floats each:
 * x, y (CSS px), half size (px), alpha;
 * atlas index, highlight, hologram (0-1), tint mix (0-1);
 * tint r, g, b (0-1), shimmer phase (0-1).
 * Draw order is array order (put far tiles first).
 */
export interface TileSource {
    /** Square atlas of `grid × grid` tiles; null until it's ready. */
    atlas: HTMLCanvasElement | null;
    /** Bump when the atlas canvas changes, to re-upload it. */
    atlasVersion: number;
    grid: number;
    data: Float32Array;
    count: number;
}

/** A canvas drawn over the scene behind the glass (CSS px × its own scale). */
export interface LayerSource {
    canvas: HTMLCanvasElement;
    /** Set by the owner after drawing; the engine uploads and clears it. */
    dirty: boolean;
}

/**
 * Something a component draws behind the glass (a track, artwork), in CSS px.
 * It is redrawn when any painter's key changes.
 */
export interface Painter {
    key: () => string;
    draw: (ctx: CanvasRenderingContext2D) => void;
}

/** Simple critically damped follower for UI-state values (0–1). */
class Ease {
    x: number;
    v = 0;

    constructor(x = 0) {
        this.x = x;
    }

    step(target: number, k: number, dt: number, zeta = 1) {
        const c = 2 * zeta * Math.sqrt(k);
        this.v += (-k * (this.x - target) - c * this.v) * dt;
        this.x += this.v * dt;
    }
}

/**
 * Content drawn by a component and shown as part of its glass, bent at its
 * rim and softened while it changes. It is stretched to the glass's current
 * shape, or pinned to its top left at its own size and left to float a little.
 */
export interface Sheet {
    canvas: HTMLCanvasElement;
    /** Its size at rest, CSS px. */
    width: number;
    height: number;
    /** 0-1, set by the component each frame. */
    alpha: number;
    soft: number;
    /** Raised whenever the canvas is redrawn. */
    version: number;
    pinned?: boolean;
}

/** A tail from a body's centre: its tip, and its radius at each end, px. */
export interface Tail {
    x: number;
    y: number;
    root: number;
    end: number;
}

/** The tip left on a body where a neck snapped; it pulls back quickly. */
interface Tip {
    /** Offset from the centre of where it grows, and its direction. */
    x: number;
    y: number;
    ux: number;
    uy: number;
    radius: number;
    age: number;
}

/** How far inside its shape a snapped neck's tip is rooted, px. */
const NECK_INSET = 8;
/** The furthest a panel's content drifts from its place, px. */
const INK_DRIFT = 10;

class Body {
    /** Tells bodies apart when pairing them. */
    id = 0;
    sb: SoftBody | null = null;
    tail: Tail | null = null;
    tip: Tip | null = null;
    sheet: Sheet | null = null;
    /** A pinned sheet, floating inside. */
    inkFloat: Floating | null = null;
    /** Its label or sign, floating inside, and where the page had it. */
    floating: Floating | null = null;
    anchorX = 0;
    anchorY = 0;
    hovered = false;
    pressed = false;
    dragging = false;
    focused = false;
    leaving = false;
    visible = true;
    labelSlot = -1;
    labelVisible = true;
    /** Changing shape: lit softly from inside. */
    changing = false;
    readonly morph = new Ease(0);
    /** Held, dragged or changing: the lens is thicker. */
    readonly lifted = new Ease(0);
    /** Asked to join like liquid, and how liquid it is now, 0-1. */
    liquidWanted = false;
    readonly liquid = new Ease(0);
    readonly appear = new Ease(0);
    readonly labelAlpha = new Ease(1);
    readonly active = new Ease(0);
    /** Pointer while pressed/dragged, and where the press started. */
    pointerX = 0;
    pointerY = 0;
    downX = 0;
    downY = 0;
    grabX = 0;
    grabY = 0;
    /** Layout box (without our own transform), last measured. */
    layout: BodyTarget | null = null;
    /** Transform we applied to the element, so we can measure around it. */
    tx = 0;
    ty = 0;
    sx = 1;
    sy = 1;
    /** Stretch part of that transform: matrix(a, b, b, d). */
    ma = 1;
    mb = 0;
    md = 1;

    constructor(
        readonly el: HTMLElement,
        readonly options: BodyOptions,
    ) {}

    get inset() {
        return this.options.variant === 'inset';
    }

    /** Buttons and plain shapes can join; text panels and fields can't. */
    get mergeable() {
        return !this.inset && !this.options.content;
    }

    get draggable() {
        return !this.inset && this.options.draggable !== false;
    }
}

/** A component's handle on its jelly body. */
export interface GlassBodyHandle {
    setHovered: (hovered: boolean) => void;
    /** Finger (or key) down at a client position. */
    press: (clientX: number, clientY: number) => void;
    /** Pointer moved while pressed: may turn the press into a drag. */
    move: (clientX: number, clientY: number) => void;
    /** Finger up. Returns whether the press had become a drag. */
    release: () => boolean;
    setFocused: (focused: boolean) => void;
    setLabelVisible: (visible: boolean) => void;
    setLabel: (text: string) => void;
    /** Materialise (true) or dematerialise (false) without unregistering. */
    setVisible: (visible: boolean) => void;
    /** The shape is changing (a soft glow inside while it does). */
    setChanging: (changing: boolean) => void;
    /** Content shown inside the glass (a few bodies at a time). */
    setSheet: (sheet: Sheet | null) => void;
    /** A droplet's tail, to a point this far from the centre. */
    setTail: (tail: Tail | null) => void;
    /** Join like liquid with other buttons and shapes, without a drag. */
    setLiquid: (liquid: boolean) => void;
    /** Take the element's current place and size at once, without moving. */
    snap: () => void;
    dispose: () => void;
}

type Vec3 = [number, number, number];

function hex(color: string): Vec3 {
    const value = parseInt(color.replace('#', ''), 16);

    return [
        ((value >> 16) & 255) / 255,
        ((value >> 8) & 255) / 255,
        (value & 255) / 255,
    ];
}

/** Largest drawing buffer we render, in device px (keeps 4K screens fast). */
const MAX_PIXELS = 4_200_000;

/** GPU resources; all of them belong to one WebGL2 context. */
interface Gpu {
    gl: WebGL2RenderingContext;
    backdrop: Program;
    glass: Program;
    copy: Program;
    gauss: Program;
    tile: Program;
    layer: Program;
    vao: WebGLVertexArrayObject;
    tileVao: WebGLVertexArrayObject;
    tileBuffer: WebGLBuffer;
    scene: RenderTarget | null;
    half: [RenderTarget, RenderTarget] | null;
    quarter: [RenderTarget, RenderTarget] | null;
    labelTexture: WebGLTexture;
    atlasTexture: WebGLTexture;
    atlasVersion: number;
    layerTexture: WebGLTexture;
    underlayTexture: WebGLTexture;
    paintTexture: WebGLTexture;
    imageTexture: WebGLTexture;
    /** The backdrop picture's size once uploaded, else 0 × 0. */
    imageSize: [number, number];
}

export class GlassEngine {
    private status: EngineStatus = 'idle';
    private readonly listeners = new Set<() => void>();
    private readonly frameListeners = new Set<(dt: number) => void>();
    private readonly bodies: Body[] = [];
    private tiles: TileSource | null = null;
    private layerSource: LayerSource | null = null;
    private underlaySource: LayerSource | null = null;
    private readonly painters = new Set<Painter>();
    private paintSource: LayerSource | null = null;
    private paintKey = '';

    private canvas: HTMLCanvasElement | null = null;
    private gpu: Gpu | null = null;
    private labels: LabelAtlas | null = null;

    // Per-frame uniform data, reused to avoid garbage.
    private readonly rects = new Float32Array(MAX_BODIES * 4);
    private readonly shapes = new Float32Array(MAX_BODIES * 4);
    private readonly states = new Float32Array(MAX_BODIES * 4);
    private readonly labelData = new Float32Array(MAX_BODIES * 4);
    private readonly warps = new Float32Array(MAX_BODIES * 4);
    private readonly extras = new Float32Array(MAX_BODIES * 4);
    private readonly tails = new Float32Array(MAX_BODIES * 4);
    private readonly tailRadii = new Float32Array(MAX_BODIES * 4);
    private readonly neckLines = new Float32Array(MAX_NECKS * 4);
    private readonly neckRadii = new Float32Array(MAX_NECKS * 4);
    private readonly neckBoxes = new Float32Array(MAX_NECKS * 4);
    private readonly neckPairs = new Float32Array(MAX_NECKS * 4);
    private readonly floats4 = new Float32Array(MAX_BODIES * 4);
    /** Necks now holding, by the pair they join, with their waist. */
    private necks = new Map<string, Ease>();
    /** Seconds since the last frame, for the droplet's short animations. */
    private frameDt = 1 / 60;
    private bodyCount = 0;
    /** Sheets on the GPU, to upload only what changed. */
    private readonly sheetTextures = new Map<
        Sheet,
        { texture: WebGLTexture; version: number }
    >();
    private readonly sheetInfo = new Float32Array(MAX_SHEETS * 4);
    private readonly sheetSizes = new Float32Array(MAX_SHEETS * 2);
    private readonly sheetStates = new Float32Array(MAX_SHEETS * 4);

    private raf = 0;
    private last = 0;
    private accumulator = 0;
    private time = 0;
    private width = 0;
    private height = 0;
    private dpr = 1;
    private readonly pointer = { x: -9999, y: -9999 };
    /** Where the backdrop is being pushed, easing after a mouse or pen. */
    private readonly breeze = { x: 0, y: 0, strength: 0 };
    private breezing = false;
    /** Distance scrolled by wheel or finger, px, and its eased copy. */
    private scrolled = 0;
    private scrollEased = 0;
    private touchY: number | null = null;
    private calm = false;
    private motionQuery: MediaQueryList | null = null;

    constructor(
        private readonly store: ThemeStore,
        /**
         * Water-droplet glass: bounce, necks, tips, a white tap, and a
         * rounded edge that refracts like real glass.
         */
        readonly droplet = false,
    ) {}

    /* ---------------------------------------------------------------- */
    /* React-facing API                                                  */
    /* ---------------------------------------------------------------- */

    getStatus = () => this.status;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    };

    /** Run `fn(dt)` at the start of every frame, before physics and drawing. */
    onFrame(fn: (dt: number) => void) {
        this.frameListeners.add(fn);

        return () => {
            this.frameListeners.delete(fn);
        };
    }

    /** Whether reduced motion is on (frame listeners should calm down too). */
    isCalm() {
        return this.calm;
    }

    setTiles(source: TileSource | null) {
        this.tiles = source;
    }

    setLayer(source: LayerSource | null) {
        this.layerSource = source;

        if (source) {
            source.dirty = true;
        }
    }

    /** Draw behind the glass, above the page's layer. Returns a remover. */
    addPainter(painter: Painter) {
        this.painters.add(painter);
        this.paintKey = '';

        return () => {
            this.painters.delete(painter);
            this.paintKey = '';
        };
    }

    /** A picture behind the tiles and the layer (page content to be bent). */
    setUnderlay(source: LayerSource | null) {
        this.underlaySource = source;

        if (source) {
            source.dirty = true;
        }
    }

    mount(canvas: HTMLCanvasElement) {
        const gl = canvas.getContext('webgl2', {
            antialias: false,
            alpha: false,
            depth: false,
            stencil: false,
            premultipliedAlpha: false,
            powerPreference: 'high-performance',
        });

        if (!gl) {
            this.setStatus('fallback');

            return;
        }

        try {
            const tileVao = gl.createVertexArray() as WebGLVertexArrayObject;
            const tileBuffer = gl.createBuffer() as WebGLBuffer;
            gl.bindVertexArray(tileVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
            gl.vertexAttribDivisor(0, 1);
            gl.enableVertexAttribArray(1);
            gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
            gl.vertexAttribDivisor(1, 1);
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
            gl.vertexAttribDivisor(2, 1);
            gl.bindVertexArray(null);

            this.gpu = {
                gl,
                backdrop: createProgram(gl, VERTEX, BACKDROP_FRAGMENT),
                glass: createProgram(gl, VERTEX, GLASS_FRAGMENT),
                copy: createProgram(gl, VERTEX, COPY_FRAGMENT),
                gauss: createProgram(gl, VERTEX, GAUSS_FRAGMENT),
                tile: createProgram(gl, TILE_VERTEX, TILE_FRAGMENT),
                layer: createProgram(gl, VERTEX, LAYER_FRAGMENT),
                vao: gl.createVertexArray() as WebGLVertexArrayObject,
                tileVao,
                tileBuffer,
                scene: null,
                half: null,
                quarter: null,
                labelTexture: createCanvasTexture(gl),
                atlasTexture: createCanvasTexture(gl),
                atlasVersion: -1,
                layerTexture: createCanvasTexture(gl),
                underlayTexture: createCanvasTexture(gl),
                paintTexture: createCanvasTexture(gl),
                imageTexture: createCanvasTexture(gl),
                imageSize: [0, 0],
            };
        } catch (error) {
            // A shader that fails to compile (old driver, GPU quirk) must
            // never leave a black screen: use the CSS rendition instead.
            console.error('[glass] shader error, using CSS fallback', error);
            this.setStatus('fallback');

            return;
        }

        this.canvas = canvas;
        this.labels = new LabelAtlas();
        this.loadBackdrop(this.gpu);
        canvas.addEventListener('webglcontextlost', this.onContextLost);
        window.addEventListener('pointermove', this.onPointerMove, {
            passive: true,
        });
        window.addEventListener('wheel', this.onWheel, { passive: true });
        window.addEventListener('touchmove', this.onTouchMove, {
            passive: true,
        });
        window.addEventListener('touchend', this.onTouchEnd);
        document.documentElement.addEventListener(
            'pointerleave',
            this.onPointerLeave,
        );
        this.motionQuery = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        );
        this.calm = this.motionQuery.matches;
        this.motionQuery.addEventListener('change', this.onMotionChange);

        // Bodies registered before mount (children mount first) get labels now.
        // React StrictMode mounts twice; slots from an earlier atlas are stale.
        this.bodies.forEach((body) => {
            body.labelSlot = -1;

            if (!body.leaving) {
                this.claimLabel(body);
            }
        });

        this.width = 0; // force a resize on the first frame
        this.paintKey = '';
        this.setStatus('webgl');
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
    }

    unmount() {
        cancelAnimationFrame(this.raf);
        window.removeEventListener('pointermove', this.onPointerMove);
        window.removeEventListener('wheel', this.onWheel);
        window.removeEventListener('touchmove', this.onTouchMove);
        window.removeEventListener('touchend', this.onTouchEnd);
        document.documentElement.removeEventListener(
            'pointerleave',
            this.onPointerLeave,
        );
        this.motionQuery?.removeEventListener('change', this.onMotionChange);
        this.canvas?.removeEventListener(
            'webglcontextlost',
            this.onContextLost,
        );

        const gpu = this.gpu;

        if (gpu && !gpu.gl.isContextLost()) {
            const { gl } = gpu;
            gpu.scene?.dispose();
            gpu.half?.forEach((t) => t.dispose());
            gpu.quarter?.forEach((t) => t.dispose());
            [
                gpu.labelTexture,
                ...[...this.sheetTextures.values()].map((s) => s.texture),
                gpu.atlasTexture,
                gpu.layerTexture,
                gpu.underlayTexture,
                gpu.paintTexture,
                gpu.imageTexture,
            ].forEach((t) => gl.deleteTexture(t));
            [
                gpu.backdrop,
                gpu.glass,
                gpu.copy,
                gpu.gauss,
                gpu.tile,
                gpu.layer,
            ].forEach((p) => gl.deleteProgram(p.program));
            gl.deleteBuffer(gpu.tileBuffer);
            gl.deleteVertexArray(gpu.vao);
            gl.deleteVertexArray(gpu.tileVao);
        }

        this.bodies.forEach((body) => this.clearTransform(body));
        this.sheetTextures.clear();
        this.gpu = null;
        this.canvas = null;
        this.labels = null;
        this.status = 'idle';
    }

    register(el: HTMLElement, options: BodyOptions): GlassBodyHandle {
        const body = new Body(el, options);
        body.id = ++this.bodyCount;
        this.bodies.push(body);
        this.claimLabel(body);

        return {
            setHovered: (hovered) => {
                body.hovered = hovered;
            },
            press: (clientX, clientY) => this.press(body, clientX, clientY),
            move: (clientX, clientY) => this.move(body, clientX, clientY),
            release: () => this.release(body),
            setFocused: (focused) => {
                body.focused = focused;
            },
            setLabelVisible: (visible) => {
                body.labelVisible = visible;
            },
            setLabel: (text) => {
                body.options.label = text;

                if (body.labelSlot >= 0) {
                    this.labels?.update(body.labelSlot, text);
                } else {
                    this.claimLabel(body);
                }
            },
            setVisible: (visible) => {
                body.visible = visible;
            },
            setChanging: (changing) => {
                body.changing = changing;
            },
            setSheet: (sheet) => {
                body.sheet = sheet;
            },
            setTail: (tail) => {
                body.tail = tail;
            },
            setLiquid: (liquid) => {
                body.liquidWanted = liquid;
            },
            snap: () => {
                // The next frame builds a fresh body where the element is.
                this.clearTransform(body);
                body.sb = null;
            },
            dispose: () => {
                // Dematerialise (lensing fades out) before removal.
                body.leaving = true;
                // Its content leaves with the page's copy, at once.
                body.sheet = null;
                body.hovered = false;
                body.pressed = false;
                body.dragging = false;
                this.clearTransform(body);
            },
        };
    }

    /* ---------------------------------------------------------------- */
    /* Internals                                                         */
    /* ---------------------------------------------------------------- */

    private setStatus(status: EngineStatus) {
        this.status = status;
        this.listeners.forEach((listener) => listener());
    }

    private loadBackdrop(gpu: Gpu) {
        const image = new Image();
        image.onload = () => {
            // Ignore a load that finishes after this context was dropped.
            if (this.gpu !== gpu) {
                return;
            }

            const { gl } = gpu;
            gl.activeTexture(gl.TEXTURE8);
            gl.bindTexture(gl.TEXTURE_2D, gpu.imageTexture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                image,
            );
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_MIN_FILTER,
                gl.LINEAR_MIPMAP_LINEAR,
            );
            gpu.imageSize = [image.naturalWidth, image.naturalHeight];
        };
        image.src = this.store.get().backdrop.image;
    }

    private claimLabel(body: Body) {
        if (body.options.label && body.labelSlot < 0 && this.labels) {
            body.labelSlot = this.labels.claim(body.options.label);
        }
    }

    private press(body: Body, clientX: number, clientY: number) {
        body.pressed = true;
        body.dragging = false;
        body.pointerX = body.downX = clientX;
        body.pointerY = body.downY = clientY;
        const sb = body.sb;

        if (!sb) {
            return;
        }

        body.grabX = sb.cx.x - clientX;
        body.grabY = sb.cy.x - clientY;
        sb.press();
    }

    private move(body: Body, clientX: number, clientY: number) {
        if (!body.pressed) {
            return;
        }

        body.pointerX = clientX;
        body.pointerY = clientY;

        if (
            !body.dragging &&
            body.draggable &&
            Math.hypot(clientX - body.downX, clientY - body.downY) >
                this.store.get().drag.threshold
        ) {
            // The press becomes a drag: it follows the finger.
            body.dragging = true;
        }
    }

    private release(body: Body) {
        const dragged = body.dragging;
        body.pressed = false;
        body.dragging = false;

        return dragged;
    }

    /**
     * Droplet necks: join pairs that come close while one is liquid, thin
     * them as the pair parts, and snap them, leaving a tip on each side.
     * Returns how many to draw.
     */
    private stepNecks(live: Body[]) {
        if (!this.droplet || this.calm) {
            this.necks.clear();

            return 0;
        }

        const drop = (body: Body) => {
            const sb = body.sb as SoftBody;
            const { w, h } = sb.size();

            return {
                x: sb.cx.x,
                y: sb.cy.x,
                hw: (w * sb.scale) / 2,
                hh: (h * sb.scale) / 2,
            };
        };
        const shapes = live.filter(
            (body) => body.mergeable && body.appear.x > 0.5,
        );
        // Rebuilt each frame, so necks of bodies that left are forgotten.
        const holding = new Map<string, Ease>();
        let count = 0;

        shapes.forEach((a, i) => {
            shapes.slice(i + 1).forEach((b) => {
                if (a.liquid.x <= 0.01 && b.liquid.x <= 0.01) {
                    return;
                }

                const key = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`;
                const held = this.necks.get(key);
                const first = drop(a);
                const second = drop(b);
                const n = neck(first, second);

                if (!holds(n.gap, held !== undefined)) {
                    if (held) {
                        this.snapTips(a, first, n.ax, n.ay, n.bx, n.by, n.ra);
                        this.snapTips(b, second, n.bx, n.by, n.ax, n.ay, n.rb);
                    }

                    return;
                }

                // It starts thin and widens in about a tenth of a second.
                const thick = held ?? new Ease(0.1);
                thick.step(waist(n.gap), 500, this.frameDt);
                // Already overlapping, there is no gap left to reach across.
                thick.x = Math.max(thick.x, Math.min(1, -n.gap / 14));
                holding.set(key, thick);

                if (count >= MAX_NECKS) {
                    return;
                }

                // Deeply overlapped there is nothing to draw, but the pair
                // is still one piece of glass.
                const side = fillet(n, Math.min(n.ra, n.rb) * thick.x) ?? {
                    x: 0,
                    y: 0,
                    radius: 0,
                };

                this.neckLines.set([n.ax, n.ay, n.bx, n.by], count * 4);
                this.neckRadii.set([side.x, side.y, side.radius, 0], count * 4);
                const left = Math.min(first.x - first.hw, second.x - second.hw);
                const right = Math.max(
                    first.x + first.hw,
                    second.x + second.hw,
                );
                const top = Math.min(first.y - first.hh, second.y - second.hh);
                const bottom = Math.max(
                    first.y + first.hh,
                    second.y + second.hh,
                );
                this.neckBoxes.set(
                    [
                        (left + right) / 2,
                        (top + bottom) / 2,
                        (right - left) / 2,
                        (bottom - top) / 2,
                    ],
                    count * 4,
                );
                this.neckPairs.set(
                    [
                        live.indexOf(a),
                        live.indexOf(b),
                        Math.min(1, Math.max(0, (thick.x - 0.22) * 1.6)),
                        flow(n) * Math.min(1, Math.max(0, thick.x)),
                    ],
                    count * 4,
                );
                count++;
            });
        });

        this.necks = holding;

        return count;
    }

    /**
     * Droplet content floats: it lags and overshoots with the glass, and two
     * joined labels move aside for each other.
     */
    private stepContent(live: Body[]) {
        this.floats4.fill(0);

        if (!this.droplet || this.calm) {
            live.forEach((body) => (body.floating = null));

            return;
        }

        // Half the size of what each body carries (0 = nothing).
        const half = (body: Body) => {
            const sb = body.sb as SoftBody;
            const { w, h } = sb.size();

            if (body.options.mark) {
                const arm = Math.min(w, h) * sb.scale * 0.2;

                return { hw: arm, hh: arm };
            }

            return body.labelSlot >= 0 && this.labels
                ? // A little over the drawn size: the lens enlarges it.
                  { hw: this.labels.halfWidth(body.labelSlot) * 1.12, hh: 7 }
                : null;
        };
        const target = new Map<Body, { x: number; y: number }>();
        const joined = new Set<Body>();
        const carrying = live.filter((body) => half(body) !== null);
        carrying.forEach((body) => {
            const sb = body.sb as SoftBody;
            target.set(body, { x: sb.cx.x, y: sb.cy.x });
        });

        carrying.forEach((a, i) => {
            carrying.slice(i + 1).forEach((b) => {
                const key = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`;

                if (!this.necks.has(key)) {
                    return;
                }

                // The one in hand goes above when they sit on each other.
                const [first, second] = b.dragging ? [b, a] : [a, b];
                const one = target.get(first)!;
                const two = target.get(second)!;
                const places = makeRoom(
                    { ...one, ...half(first)! },
                    { ...two, ...half(second)! },
                );
                target.set(first, places.a);
                target.set(second, places.b);
                joined.add(first);
                joined.add(second);
            });
        });

        live.forEach((body, i) => {
            const to = target.get(body);
            const layout = body.layout;

            if (!to || !layout || body.options.elastic) {
                return;
            }

            const sb = body.sb as SoftBody;
            const size = half(body)!;

            if (!body.floating) {
                body.floating = new Floating(to.x, to.y);
            } else {
                // The page moving (scroll, layout) carries it without slosh.
                body.floating.carry(
                    layout.cx - body.anchorX,
                    layout.cy - body.anchorY,
                );
            }

            body.anchorX = layout.cx;
            body.anchorY = layout.cy;
            const inJoin = joined.has(body);
            body.floating.step(to.x, to.y, inJoin, this.frameDt);
            const { w, h } = sb.size();

            if (!inJoin) {
                body.floating.keepWithin(
                    sb.cx.x,
                    sb.cy.x,
                    // Clear of the rounded rim, where it would be bent.
                    Math.max(0, (w * sb.scale) / 2 - size.hw - 14),
                    Math.max(0, (h * sb.scale) / 2 - size.hh - 6),
                );
            }

            const speed = Math.hypot(
                body.floating.vx - sb.cx.v,
                body.floating.vy - sb.cy.v,
            );
            this.floats4.set(
                [
                    body.floating.x - sb.cx.x,
                    body.floating.y - sb.cy.x,
                    // Sloshing hard, it smears a little.
                    Math.min(0.55, Math.max(0, speed - 120) / 900),
                    // The lens enlarges it, more while held up.
                    0.05 + 0.08 * Math.min(1, Math.max(0, body.lifted.x)),
                ],
                i * 4,
            );
        });
    }

    /** The bodies' sheets, each uploaded when it has changed. */
    private bindSheets(gpu: Gpu, g: Program, live: Body[]) {
        const { gl } = gpu;
        const held = new Set(this.bodies.map((body) => body.sheet));
        this.sheetTextures.forEach((stored, sheet) => {
            if (!held.has(sheet)) {
                gl.deleteTexture(stored.texture);
                this.sheetTextures.delete(sheet);
            }
        });
        let count = 0;

        live.forEach((body, i) => {
            const sheet = body.sheet;

            if (!sheet || sheet.canvas.width === 0 || count >= MAX_SHEETS) {
                return;
            }

            gl.activeTexture(gl.TEXTURE9 + count);
            let stored = this.sheetTextures.get(sheet);

            if (!stored) {
                stored = { texture: createCanvasTexture(gl), version: -1 };
                this.sheetTextures.set(sheet, stored);
            }

            gl.bindTexture(gl.TEXTURE_2D, stored.texture);

            if (stored.version !== sheet.version) {
                // Premultiplied, so its smaller copies get no dark fringes.
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGBA,
                    gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    sheet.canvas,
                );
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(
                    gl.TEXTURE_2D,
                    gl.TEXTURE_MIN_FILTER,
                    gl.LINEAR_MIPMAP_LINEAR,
                );
                stored.version = sheet.version;
            }

            const shift = this.floatSheet(body);
            this.sheetInfo.set(
                [i, sheet.canvas.width / sheet.width, sheet.pinned ? 1 : 0, 0],
                count * 4,
            );
            this.sheetSizes.set([sheet.width, sheet.height], count * 2);
            this.sheetStates.set(
                [sheet.alpha, sheet.soft, shift.x, shift.y],
                count * 4,
            );
            count++;
        });

        ['uSheet0', 'uSheet1', 'uSheet2'].forEach((name, unit) => {
            gl.uniform1i(g.uniform(name), 9 + unit);
        });
        gl.uniform1i(g.uniform('uSheets'), count);
        gl.uniform4fv(g.uniform('uSheetInfo'), this.sheetInfo);
        gl.uniform2fv(g.uniform('uSheetSize'), this.sheetSizes);
        gl.uniform4fv(g.uniform('uSheetState'), this.sheetStates);
        gl.activeTexture(gl.TEXTURE0);
    }

    /** How far a pinned sheet lags behind its glass right now, px. */
    private floatSheet(body: Body) {
        const sb = body.sb as SoftBody;

        if (!body.sheet?.pinned || !this.droplet || this.calm) {
            body.inkFloat = null;

            return { x: 0, y: 0 };
        }

        body.inkFloat ??= new Floating(sb.cx.x, sb.cy.x);
        body.inkFloat.step(sb.cx.x, sb.cy.x, false, this.frameDt, GENTLE);
        body.inkFloat.keepWithin(sb.cx.x, sb.cy.x, INK_DRIFT, INK_DRIFT);

        return {
            x: body.inkFloat.x - sb.cx.x,
            y: body.inkFloat.y - sb.cy.x,
        };
    }

    /** One side of a snapped neck: a tip toward (tx, ty), and a wobble. */
    private snapTips(
        body: Body,
        at: { x: number; y: number },
        fx: number,
        fy: number,
        tx: number,
        ty: number,
        radius: number,
    ) {
        const far = Math.hypot(tx - fx, ty - fy) || 1;
        const ux = (tx - fx) / far;
        const uy = (ty - fy) / far;
        body.tip = { x: fx - at.x, y: fy - at.y, ux, uy, radius, age: 0 };
        body.sb?.wobble(ux, uy, 0.12);
    }

    private setTailData(
        body: Body,
        sb: SoftBody,
        w: number,
        h: number,
        o: number,
    ) {
        let line = [0, 0, 0, 0];
        let radii = [0, 0];
        const { tail, tip } = body;

        if (tail) {
            const x = sb.cx.x;
            const y = sb.cy.x;
            line = [x, y, x + tail.x, y + tail.y];
            radii = [tail.root, tail.end];
        } else if (tip) {
            tip.age += this.frameDt;
            const out = Math.exp(-tip.age / 0.09);
            const x = sb.cx.x + tip.x;
            const y = sb.cy.x + tip.y;
            // A round end that starts a little proud and sinks back in.
            const end = tip.radius * 0.42;
            const reach =
                tip.radius * (1 + 0.24 * out) - end - NECK_INSET * (1 - out);
            line = [x, y, x + tip.ux * reach, y + tip.uy * reach];
            radii = [tip.radius - NECK_INSET, end];

            if (out < 0.03) {
                body.tip = null;
            }
        }

        this.tails.set(line, o);
        // A control's thumb keeps its coloured light.
        const white = this.droplet && !body.options.elastic ? 1 : 0;
        const mark =
            body.options.mark === 'plus' ? Math.min(w, h) * sb.scale * 0.2 : 0;
        this.tailRadii.set([radii[0], radii[1], white, mark], o);
    }

    private onPointerMove = (event: PointerEvent) => {
        this.pointer.x = event.clientX;
        this.pointer.y = event.clientY;
        // A finger is not a cursor: touch screens keep only the sway.
        this.breezing = event.pointerType !== 'touch';
    };

    private onPointerLeave = () => {
        this.breezing = false;
    };

    private onWheel = (event: WheelEvent) => {
        this.scrolled += event.deltaY;
    };

    private onTouchMove = (event: TouchEvent) => {
        const y = event.touches[0]?.clientY;

        if (y !== undefined && this.touchY !== null) {
            this.scrolled += this.touchY - y;
        }

        this.touchY = y ?? null;
    };

    private onTouchEnd = () => {
        this.touchY = null;
    };

    /**
     * How far the key light has turned from its rest angle, -1 to 1: with
     * the cursor across the screen, and back and forth as the page scrolls.
     */
    private lightTurn() {
        if (this.calm) {
            return 0;
        }

        const across = (this.breeze.x / Math.max(1, this.width)) * 2 - 1;
        const turn =
            across * this.breeze.strength +
            0.6 * Math.sin(this.scrollEased / 700);

        return Math.max(-1, Math.min(1, turn));
    }

    private stepBreeze(dt: number) {
        const breeze = this.breeze;
        this.scrollEased +=
            (this.scrolled - this.scrollEased) * (1 - Math.exp(-4 * dt));

        // Coming back from nothing: start at the cursor, don't sweep to it.
        if (breeze.strength < 0.01) {
            breeze.x = this.pointer.x;
            breeze.y = this.pointer.y;
        }

        const follow = 1 - Math.exp(-4 * dt);
        const fade = 1 - Math.exp(-2.5 * dt);
        breeze.x += (this.pointer.x - breeze.x) * follow;
        breeze.y += (this.pointer.y - breeze.y) * follow;
        breeze.strength +=
            ((this.breezing && !this.calm ? 1 : 0) - breeze.strength) * fade;
    }

    private onMotionChange = (event: MediaQueryListEvent) => {
        this.calm = event.matches;
    };

    private onContextLost = (event: Event) => {
        event.preventDefault();
        cancelAnimationFrame(this.raf);
        this.bodies.forEach((body) => this.clearTransform(body));
        this.setStatus('fallback');
    };

    private resize() {
        const gpu = this.gpu;
        const canvas = this.canvas;

        if (!gpu || !canvas) {
            return;
        }

        const w = window.innerWidth;
        const h = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (w * h * dpr * dpr > MAX_PIXELS) {
            dpr = Math.sqrt(MAX_PIXELS / (w * h));
        }

        if (w === this.width && h === this.height && dpr === this.dpr) {
            return;
        }

        this.width = w;
        this.height = h;
        this.dpr = dpr;

        const bw = Math.max(1, Math.round(w * dpr));
        const bh = Math.max(1, Math.round(h * dpr));
        canvas.width = bw;
        canvas.height = bh;

        const { gl } = gpu;
        const hw = Math.max(1, Math.round(bw / 2));
        const hh = Math.max(1, Math.round(bh / 2));
        const qw = Math.max(1, Math.round(bw / 4));
        const qh = Math.max(1, Math.round(bh / 4));

        if (gpu.scene && gpu.half && gpu.quarter) {
            gpu.scene.resize(bw, bh);
            gpu.half.forEach((t) => t.resize(hw, hh));
            gpu.quarter.forEach((t) => t.resize(qw, qh));
        } else {
            gpu.scene = new RenderTarget(gl, bw, bh);
            gpu.half = [
                new RenderTarget(gl, hw, hh),
                new RenderTarget(gl, hw, hh),
            ];
            gpu.quarter = [
                new RenderTarget(gl, qw, qh),
                new RenderTarget(gl, qw, qh),
            ];
        }
    }

    private frame = (now: number) => {
        this.raf = requestAnimationFrame(this.frame);
        const dt = Math.min(0.1, (now - this.last) / 1000);
        this.last = now;
        this.time += dt;

        const theme = this.store.get();
        this.resize();
        this.labels?.configure(this.dpr, theme.typography);
        this.frameListeners.forEach((fn) => fn(dt));

        this.stepPhysics(theme, dt);
        this.stepBreeze(dt);
        this.render(theme);
    };

    /** The element's layout box, with our own transform taken back out. */
    private measure(body: Body): BodyTarget | null {
        if (body.el.isConnected) {
            const r = body.el.getBoundingClientRect();

            if (r.width > 0 && r.height > 0) {
                // The box around a stretched, scaled rectangle, undone.
                const b = Math.abs(body.mb);
                const det = body.ma * body.md - b * b;
                body.layout = {
                    cx: r.left + r.width / 2 - body.tx,
                    cy: r.top + r.height / 2 - body.ty,
                    w: (body.md * r.width - b * r.height) / det / body.sx,
                    h: (body.ma * r.height - b * r.width) / det / body.sy,
                };
            }
        }

        return body.layout;
    }

    private targetFor(body: Body, layout: BodyTarget): BodyTarget {
        // Hover never changes the target: hover is light only.
        if (body.dragging) {
            return {
                ...layout,
                cx: body.pointerX + body.grabX,
                cy: body.pointerY + body.grabY,
            };
        }

        return layout;
    }

    /** Physics for one body: content panels are firmer. */
    private paramsFor(body: Body, theme: GlassTheme): StepParams {
        const f =
            body.options.content || body.inset
                ? Math.max(1, theme.physics.contentFirmness)
                : 1;
        const physics: Physics =
            f === 1
                ? theme.physics
                : {
                      ...theme.physics,
                      stiffness: theme.physics.stiffness * f,
                      damping: theme.physics.damping * f * 1.6,
                  };

        return {
            physics,
            drag: theme.drag,
            interaction: theme.interaction,
            calm: this.calm,
        };
    }

    private stepPhysics(theme: GlassTheme, dt: number) {
        this.frameDt = Math.min(dt, 1 / 30);
        const step = 1 / PHYSICS_HZ;
        this.accumulator += dt;

        const layouts = this.bodies.map((body) => this.measure(body));
        const params = this.bodies.map((body) => this.paramsFor(body, theme));

        while (this.accumulator >= step) {
            this.accumulator -= step;

            this.bodies.forEach((body, i) => {
                const layout = layouts[i];

                if (!layout) {
                    return;
                }

                const target = this.targetFor(body, layout);

                if (!body.sb) {
                    body.sb = new SoftBody(target);
                }

                body.sb.step(
                    target,
                    {
                        pressed: body.pressed && !body.dragging,
                        dragging: body.dragging,
                        hovered: body.hovered && !body.inset,
                        tappable: !body.inset && !body.options.content,
                        elastic: body.options.elastic,
                        exact: body.options.exact,
                        follow: body.options.follow,
                        droplet: this.droplet,
                        give: theme.scroll.give,
                    },
                    params[i],
                    step,
                );

                const k = this.calm ? 400 : 90;
                body.appear.step(
                    body.leaving || !body.visible ? 0 : 1,
                    k,
                    step,
                    this.calm ? 1 : 0.75,
                );
                body.labelAlpha.step(body.labelVisible ? 1 : 0, 220, step);
                body.liquid.step(
                    !this.calm &&
                        body.mergeable &&
                        (body.liquidWanted || body.sb.adrift)
                        ? 1
                        : 0,
                    160,
                    step,
                );
                body.lifted.step(
                    !this.calm &&
                        !body.inset &&
                        (body.pressed || body.dragging || body.changing)
                        ? 1
                        : 0,
                    160,
                    step,
                );
                body.morph.step(body.changing && !this.calm ? 1 : 0, 160, step);
                body.active.step(
                    body.hovered || body.pressed || body.focused ? 1 : 0,
                    160,
                    step,
                );
            });
        }

        this.bodies.forEach((body, i) =>
            this.applyTransform(body, layouts[i], theme.drag.stretch),
        );

        // Remove bodies that have finished dematerialising.
        for (let i = this.bodies.length - 1; i >= 0; i--) {
            const body = this.bodies[i];

            if (body.leaving && body.appear.x < 0.01) {
                this.labels?.release(body.labelSlot);
                this.bodies.splice(i, 1);
            }
        }
    }

    /**
     * The DOM follows the glass, so its content and hit area lift, stretch
     * and get dragged with it. A body that can't be dragged only lifts.
     */
    private applyTransform(
        body: Body,
        layout: BodyTarget | null,
        maxStretch: number,
    ) {
        const sb = body.sb;

        if (!sb || !layout || body.inset || body.leaving) {
            return;
        }

        const drag = body.draggable;
        const { w, h } = drag ? sb.size() : layout;
        const stretch = sb.stretch(maxStretch);
        const tx = drag ? sb.cx.x - layout.cx : 0;
        const ty = drag ? sb.cy.x - layout.cy : 0;
        const sx = (w / Math.max(1, layout.w)) * sb.scale;
        const sy = (h / Math.max(1, layout.h)) * sb.scale;
        const still =
            Math.abs(tx) < 0.25 &&
            Math.abs(ty) < 0.25 &&
            Math.abs(sx - 1) < 0.002 &&
            Math.abs(sy - 1) < 0.002 &&
            Math.hypot(stretch.x, stretch.y) < 0.002;

        if (still) {
            this.clearTransform(body);

            return;
        }

        body.tx = tx;
        body.ty = ty;
        body.sx = sx;
        body.sy = sy;
        body.ma = 1 + stretch.x;
        body.mb = stretch.y;
        body.md = 1 - stretch.x;
        body.el.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) matrix(${body.ma.toFixed(4)}, ${body.mb.toFixed(4)}, ${body.mb.toFixed(4)}, ${body.md.toFixed(4)}, 0, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    }

    private clearTransform(body: Body) {
        if (!body.el.style.transform && body.tx === 0 && body.sx === 1) {
            return;
        }

        body.tx = 0;
        body.ty = 0;
        body.sx = 1;
        body.sy = 1;
        body.ma = 1;
        body.mb = 0;
        body.md = 1;
        body.el.style.transform = '';
    }

    private render(theme: GlassTheme) {
        const gpu = this.gpu;
        const labels = this.labels;

        if (!gpu || !gpu.scene || !gpu.half || !gpu.quarter || !labels) {
            return;
        }

        const { gl, scene, half, quarter } = gpu;
        const { palette } = theme;
        const light = theme.lighting;
        const m = theme.material;

        /* Per-body data ------------------------------------------------- */
        // Draw order: raised bodies first, then insets on top of them (a
        // field is carved into the panel it sits in). Within each group a
        // body nested in another is drawn after it (a button on a panel
        // must not be buried under the panel's glass). Children register
        // before parents, so registration order can't be relied on.
        const isInset = (body: Body) => (body.inset ? 1 : 0);
        const domDepth = (el: Element) => {
            let depth = 0;

            for (let n = el.parentElement; n; n = n.parentElement) {
                depth++;
            }

            return depth;
        };
        const live = this.bodies
            .filter((body) => body.sb && body.appear.x > 0.002)
            .map((body) => ({ body, depth: domDepth(body.el) }))
            .sort(
                (a, b) =>
                    isInset(a.body) - isInset(b.body) || a.depth - b.depth,
            )
            .map(({ body }) => body)
            .slice(0, MAX_BODIES);

        // How liquid the glass is: bodies join only while one of them is.
        const liquid = Math.max(
            0,
            ...live.map((body) => Math.min(1, body.liquid.x)),
        );
        // Droplets make their necks themselves. Blending their surfaces too
        // would swell the outline into lumps where two shapes overlap.
        const reach = this.droplet ? 1 : theme.interaction.mergeReach;
        const mergeK = liquid > 0.01 ? 2 * reach * liquid : 0;
        const necks = this.stepNecks(live);

        live.forEach((body, i) => {
            const sb = body.sb as SoftBody;
            const { w, h } = sb.size();
            const inset = body.inset;
            // A body that animates its own shape also rounds itself.
            const own = body.options.exact
                ? parseFloat(getComputedStyle(body.el).borderTopLeftRadius)
                : NaN;
            const radius = Math.min(
                own || (body.options.radius ?? Math.min(w, h) / 2),
                Math.min(w, h) / 2,
            );
            const bevel = inset ? 6 : Math.min(m.bevel, h * 0.45);
            const layout = body.layout ?? { w, h };
            const frost =
                body.options.frost ??
                (body.options.content ? m.panelFrost : m.frost);
            const o = i * 4;

            const stretch = sb.stretch(theme.drag.stretch);
            this.rects.set(
                [sb.cx.x, sb.cy.x, (w * sb.scale) / 2, (h * sb.scale) / 2],
                o,
            );
            this.shapes.set(
                [radius, bevel, inset ? 4 : m.thickness, inset ? 1 : 0],
                o,
            );
            // A label leaving or arriving is soft, as on a tap.
            const unsettled = this.calm
                ? 0
                : 1 -
                  Math.min(1, Math.max(0, body.labelAlpha.x)) *
                      Math.min(1, Math.max(0, body.appear.x));
            this.states.set(
                [
                    Math.min(1, Math.max(sb.soft, unsettled)),
                    body.active.x,
                    Math.max(0, sb.glow.x),
                    Math.min(1.2, Math.max(0, body.appear.x)),
                ],
                o,
            );
            this.labelData.set(
                [
                    body.labelSlot,
                    Math.max(0, body.labelAlpha.x),
                    Math.min(1, Math.max(0, body.active.x)),
                    0,
                ],
                o,
            );
            this.warps.set(
                [
                    stretch.x,
                    stretch.y,
                    Math.max(0, body.morph.x),
                    body.mergeable ? (body.liquid.x > 0.01 ? 2 : 1) : 0,
                ],
                o,
            );
            // A quick tap lifts too, for as long as it stays up.
            const lifted = Math.min(1, Math.max(0, body.lifted.x, sb.soft));
            this.extras.set([layout.w / 2, layout.h / 2, frost, lifted], o);
            this.setTailData(body, sb, w, h, o);
        });

        this.stepContent(live);

        /* Textures ------------------------------------------------------- */
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, gpu.labelTexture);

        if (labels.dirty && labels.width > 0) {
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                labels.canvas,
            );
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_MIN_FILTER,
                gl.LINEAR_MIPMAP_LINEAR,
            );
            labels.dirty = false;
        }

        /* Shared uniforms -------------------------------------------------- */
        const shared = (p: Program) => {
            gl.uniform2f(p.uniform('uRes'), this.width, this.height);
            gl.uniform1f(p.uniform('uDpr'), this.dpr);
            gl.uniform1f(p.uniform('uTime'), this.time);
            gl.uniform1i(p.uniform('uCount'), live.length);
            gl.uniform4fv(p.uniform('uRect'), this.rects);
            gl.uniform4fv(p.uniform('uShape'), this.shapes);
            gl.uniform4fv(p.uniform('uState'), this.states);
        };

        gl.bindVertexArray(gpu.vao);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);

        /* Pass 1: backdrop into the scene target ------------------------- */
        const b = gpu.backdrop;
        gl.useProgram(b.program);
        shared(b);
        gl.activeTexture(gl.TEXTURE8);
        gl.bindTexture(gl.TEXTURE_2D, gpu.imageTexture);
        gl.uniform1i(b.uniform('uImage'), 8);
        gl.uniform2f(b.uniform('uImageSize'), ...gpu.imageSize);
        gl.uniform1f(b.uniform('uSway'), this.calm ? 0 : theme.backdrop.sway);
        gl.uniform3f(
            b.uniform('uBreeze'),
            this.breeze.x,
            this.breeze.y,
            this.calm ? 0 : theme.backdrop.bend * this.breeze.strength,
        );
        gl.uniform1f(b.uniform('uOneShadow'), this.droplet ? 1 : 0);
        gl.uniform3fv(b.uniform('uCanvasTop'), hex(palette.canvasTop));
        gl.uniform3fv(b.uniform('uCanvasBottom'), hex(palette.canvasBottom));
        gl.uniform3fv(b.uniform('uCaustic'), hex(palette.caustic));
        gl.uniform3fv(b.uniform('uShadowColor'), hex(palette.shadow));
        gl.uniform1f(b.uniform('uCaustics'), light.caustics);
        gl.uniform1f(b.uniform('uShadow'), light.shadow);
        const key =
            ((light.keyAngle + light.swing * this.lightTurn()) * Math.PI) / 180;
        gl.uniform1f(b.uniform('uShadowSide'), -Math.sin(key));

        gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
        gl.viewport(0, 0, scene.width, scene.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* Pass 1b: image tiles and the canvas layer, still in the scene --- */
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        this.drawLayer(gpu, this.underlaySource, gpu.underlayTexture);
        this.drawTiles(gpu);
        this.drawLayer(gpu, this.layerSource, gpu.layerTexture);
        this.repaint();
        this.drawLayer(gpu, this.paintSource, gpu.paintTexture);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(gpu.vao);

        /* Pass 2: blur at half and quarter resolution -------------------- */
        const blur = (
            source: RenderTarget,
            pair: [RenderTarget, RenderTarget],
            spread: number,
        ) => {
            const [a, tmp] = pair;
            gl.useProgram(gpu.copy.program);
            gl.uniform1i(gpu.copy.uniform('uSource'), 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, source.texture);
            gl.bindFramebuffer(gl.FRAMEBUFFER, a.framebuffer);
            gl.viewport(0, 0, a.width, a.height);
            gl.drawArrays(gl.TRIANGLES, 0, 3);

            gl.useProgram(gpu.gauss.program);
            gl.uniform1i(gpu.gauss.uniform('uSource'), 0);
            const passes: [RenderTarget, RenderTarget, number, number][] = [
                [a, tmp, spread / a.width, 0],
                [tmp, a, 0, spread / a.height],
                [a, tmp, (spread * 1.6) / a.width, 0],
                [tmp, a, 0, (spread * 1.6) / a.height],
            ];
            passes.forEach(([from, to, x, y]) => {
                gl.bindTexture(gl.TEXTURE_2D, from.texture);
                gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer);
                gl.uniform2f(gpu.gauss.uniform('uStep'), x, y);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            });
        };
        blur(scene, half, 1);
        blur(half[0], quarter, 1.4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        /* Pass 3: glass onto the screen --------------------------------- */
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, scene.texture);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, half[0].texture);
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, quarter[0].texture);

        const g = gpu.glass;
        gl.useProgram(g.program);
        shared(g);
        gl.uniform1i(g.uniform('uScene'), 0);
        gl.uniform1i(g.uniform('uLabels'), 1);
        this.bindSheets(gpu, g, live);
        gl.uniform1i(g.uniform('uBlur1'), 3);
        gl.uniform1i(g.uniform('uBlur2'), 4);
        gl.uniform2f(
            g.uniform('uLabelSize'),
            Math.max(1, labels.width),
            Math.max(1, labels.height),
        );
        gl.uniform1f(g.uniform('uLabelRow'), labels.rowHeight);
        gl.uniform4fv(g.uniform('uLabel'), this.labelData);
        gl.uniform4fv(g.uniform('uWarp'), this.warps);
        gl.uniform1f(g.uniform('uMergeK'), mergeK);
        gl.uniform1f(g.uniform('uGlow'), light.spill);
        gl.uniform4fv(g.uniform('uExtra'), this.extras);
        gl.uniform4fv(g.uniform('uFloat'), this.floats4);
        gl.uniform4fv(g.uniform('uTail'), this.tails);
        gl.uniform4fv(g.uniform('uTailR'), this.tailRadii);
        gl.uniform4fv(g.uniform('uNeck'), this.neckLines);
        gl.uniform4fv(g.uniform('uNeckR'), this.neckRadii);
        gl.uniform4fv(g.uniform('uNeckBox'), this.neckBoxes);
        gl.uniform4fv(g.uniform('uNeckPair'), this.neckPairs);
        gl.uniform1i(g.uniform('uNecks'), necks);

        const elevation = (light.keyElevation * Math.PI) / 180;
        // Direction TO the light, y down like the DOM.
        const kx = Math.sin(key) * Math.cos(elevation);
        const ky = -Math.cos(key) * Math.cos(elevation);
        const kz = Math.sin(elevation);
        const kl = Math.hypot(kx, ky, kz) || 1;
        gl.uniform3f(g.uniform('uKeyDir'), kx / kl, ky / kl, kz / kl);

        const floats: [string, number][] = [
            ['uIor', m.ior],
            ['uRefraction', m.refraction],
            ['uMagnify', m.magnify],
            ['uRim', m.rim],
            ['uEdge', m.edge],
        ];
        floats.forEach(([name, value]) => gl.uniform1f(g.uniform(name), value));
        gl.uniform2f(
            g.uniform('uRound'),
            this.droplet ? m.edgeRound : 0,
            m.floatHeight,
        );

        const colors: [string, string][] = [
            ['uInk', palette.ink],
            ['uInkActive', palette.inkActive],
        ];
        colors.forEach(([name, value]) =>
            gl.uniform3fv(g.uniform(name), hex(value)),
        );

        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    private drawTiles(gpu: Gpu) {
        const tiles = this.tiles;

        if (!tiles || !tiles.atlas || tiles.count === 0) {
            return;
        }

        const { gl } = gpu;
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, gpu.atlasTexture);

        if (gpu.atlasVersion !== tiles.atlasVersion) {
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                tiles.atlas,
            );
            // Tiles are drawn far smaller than the atlas: mipmaps keep the
            // small ones from shimmering.
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_MIN_FILTER,
                gl.LINEAR_MIPMAP_LINEAR,
            );
            gpu.atlasVersion = tiles.atlasVersion;
        }

        gl.bindVertexArray(gpu.tileVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gpu.tileBuffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            tiles.data.subarray(0, tiles.count * 12),
            gl.STREAM_DRAW,
        );

        const t = gpu.tile;
        gl.useProgram(t.program);
        gl.uniform2f(t.uniform('uRes'), this.width, this.height);
        gl.uniform1f(t.uniform('uGrid'), tiles.grid);
        gl.uniform1f(t.uniform('uTime'), this.time);
        gl.uniform1i(t.uniform('uAtlas'), 5);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, tiles.count);
    }

    private repaint() {
        if (!this.painters.size && !this.paintSource) {
            return;
        }

        const painters = [...this.painters];
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        const key = [
            this.width,
            this.height,
            scale,
            ...painters.map((painter) => painter.key()),
        ].join('|');

        if (key === this.paintKey) {
            return;
        }

        this.paintKey = key;
        const source = (this.paintSource ??= {
            canvas: document.createElement('canvas'),
            dirty: true,
        });
        source.canvas.width = Math.round(this.width * scale);
        source.canvas.height = Math.round(this.height * scale);
        const ctx = source.canvas.getContext('2d');

        painters.forEach((painter) => {
            if (!ctx) {
                return;
            }

            ctx.save();
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            painter.draw(ctx);
            ctx.restore();
        });
        source.dirty = true;
    }

    private drawLayer(
        gpu: Gpu,
        layer: LayerSource | null,
        texture: WebGLTexture,
    ) {
        if (!layer || layer.canvas.width === 0) {
            return;
        }

        const { gl } = gpu;
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, texture);

        if (layer.dirty) {
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                layer.canvas,
            );
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            layer.dirty = false;
        }

        gl.bindVertexArray(gpu.vao);
        const l = gpu.layer;
        gl.useProgram(l.program);
        gl.uniform1i(l.uniform('uLayer'), 6);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
