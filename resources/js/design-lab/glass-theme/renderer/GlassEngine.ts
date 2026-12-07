import type { BodyTarget, StepParams } from '../physics/softBody';
import type { GlassTheme, Physics, Press, ThemeStore } from '../tokens';
import type { Program } from './gl';
import { PHYSICS_HZ, RIM_NODES, SoftBody } from '../physics/softBody';
import {
    createCanvasTexture,
    createFloatTexture,
    createProgram,
    RenderTarget,
} from './gl';
import { LabelAtlas } from './labelAtlas';
import {
    BACKDROP_FRAGMENT,
    COPY_FRAGMENT,
    GAUSS_FRAGMENT,
    GLASS_FRAGMENT,
    LAYER_FRAGMENT,
    MAX_BODIES,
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

class Body {
    sb: SoftBody | null = null;
    hovered = false;
    pressed = false;
    dragging = false;
    focused = false;
    leaving = false;
    visible = true;
    labelSlot = -1;
    labelVisible = true;
    /** The label sits over something pale: draw it in the dark ink. */
    labelDark = false;
    readonly darkness = new Ease(0);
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

    constructor(
        readonly el: HTMLElement,
        readonly options: BodyOptions,
    ) {}

    get inset() {
        return this.options.variant === 'inset';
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
    /** Draw the label in the light mode's ink, whatever the mode. */
    setLabelDark: (dark: boolean) => void;
    setLabel: (text: string) => void;
    /** Materialise (true) or dematerialise (false) without unregistering. */
    setVisible: (visible: boolean) => void;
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
    bodyTexture: WebGLTexture;
    labelTexture: WebGLTexture;
    atlasTexture: WebGLTexture;
    atlasVersion: number;
    layerTexture: WebGLTexture;
    imageTexture: WebGLTexture;
    /** The backdrop picture's size once uploaded, else 0 × 0. */
    imageSize: [number, number];
}

interface BodyParams {
    params: StepParams;
    press: Press;
}

export class GlassEngine {
    private status: EngineStatus = 'idle';
    private readonly listeners = new Set<() => void>();
    private readonly frameListeners = new Set<(dt: number) => void>();
    private readonly bodies: Body[] = [];
    private tiles: TileSource | null = null;
    private layerSource: LayerSource | null = null;

    private canvas: HTMLCanvasElement | null = null;
    private gpu: Gpu | null = null;
    private labels: LabelAtlas | null = null;

    // Per-frame uniform data, reused to avoid garbage.
    private readonly rects = new Float32Array(MAX_BODIES * 4);
    private readonly shapes = new Float32Array(MAX_BODIES * 4);
    private readonly states = new Float32Array(MAX_BODIES * 4);
    private readonly labelData = new Float32Array(MAX_BODIES * 4);
    private readonly ptrs = new Float32Array(MAX_BODIES * 4);
    private readonly extras = new Float32Array(MAX_BODIES * 4);
    private readonly bodyData = new Float32Array(RIM_NODES * MAX_BODIES * 4);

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
    private calm = false;
    private motionQuery: MediaQueryList | null = null;

    constructor(private readonly store: ThemeStore) {}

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
                bodyTexture: createFloatTexture(gl, RIM_NODES, MAX_BODIES),
                labelTexture: createCanvasTexture(gl),
                atlasTexture: createCanvasTexture(gl),
                atlasVersion: -1,
                layerTexture: createCanvasTexture(gl),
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
        this.setStatus('webgl');
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
    }

    unmount() {
        cancelAnimationFrame(this.raf);
        window.removeEventListener('pointermove', this.onPointerMove);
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
                gpu.bodyTexture,
                gpu.labelTexture,
                gpu.atlasTexture,
                gpu.layerTexture,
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
        this.gpu = null;
        this.canvas = null;
        this.labels = null;
        this.status = 'idle';
    }

    register(el: HTMLElement, options: BodyOptions): GlassBodyHandle {
        const body = new Body(el, options);
        this.bodies.push(body);
        this.claimLabel(body);

        return {
            setHovered: (hovered) => {
                if (hovered && !body.hovered) {
                    this.touch(body, 'hover');
                }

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
            setLabelDark: (dark) => {
                body.labelDark = dark;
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
            snap: () => {
                // The next frame builds a fresh body where the element is.
                this.clearTransform(body);
                body.sb = null;
            },
            dispose: () => {
                // Dematerialise (lensing fades out) before removal.
                body.leaving = true;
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
        sb.press(clientX - sb.cx.x, clientY - sb.cy.x);
        this.touch(body, 'click', clientX, clientY);
    }

    /**
     * A touch on the jelly: a soft wave from a hover, a hard one from a
     * click. A sine wave starts in the skin at the touch point and runs round
     * the outline. Each one is a little different.
     */
    private touch(
        body: Body,
        kind: 'hover' | 'click',
        clientX = this.pointer.x,
        clientY = this.pointer.y,
    ) {
        const sb = body.sb;

        if (!sb || body.inset || this.calm) {
            return;
        }

        const { interaction, physics } = this.store.get();
        const hard = kind === 'click';
        // Panels that carry content are firmer: their waves are smaller.
        const firmness = body.options.content
            ? Math.max(1, physics.contentFirmness)
            : 1;
        sb.poke(
            clientX - sb.cx.x,
            clientY - sb.cy.x,
            (hard ? interaction.clickWave : interaction.hoverWave) / firmness,
            interaction.randomness,
        );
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
            // The press becomes a drag: the jelly lets go of the dent and
            // follows the finger instead.
            body.dragging = true;
            body.sb?.release();
        }
    }

    private release(body: Body) {
        const dragged = body.dragging;
        body.pressed = false;
        body.dragging = false;

        if (!dragged) {
            body.sb?.release();
        }

        return dragged;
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

    private stepBreeze(dt: number) {
        const breeze = this.breeze;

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
                body.layout = {
                    cx: r.left + r.width / 2 - body.tx,
                    cy: r.top + r.height / 2 - body.ty,
                    w: r.width / body.sx,
                    h: r.height / body.sy,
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

    /** Physics for one body: content panels are firmer jelly. */
    private paramsFor(body: Body, theme: GlassTheme): BodyParams {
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
                      rimStiffness: theme.physics.rimStiffness * f,
                      rimDamping: theme.physics.rimDamping * f * 1.6,
                  };
        const press: Press =
            f === 1
                ? theme.press
                : {
                      ...theme.press,
                      squash: theme.press.squash / (f * 2),
                      bulge: theme.press.bulge / f,
                      wave: theme.press.wave / f,
                  };

        return {
            press,
            params: {
                physics,
                press,
                drag: theme.drag,
                interaction: theme.interaction,
                calm: this.calm,
            },
        };
    }

    private stepPhysics(theme: GlassTheme, dt: number) {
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

                const { interaction } = theme;
                const excitation =
                    body.pressed || body.dragging
                        ? interaction.pressExcitation
                        : body.hovered || body.focused
                          ? interaction.hoverExcitation
                          : 0;

                body.sb.step(
                    target,
                    {
                        pressed: body.pressed && !body.dragging,
                        dragging: body.dragging,
                        excitation,
                    },
                    params[i].params,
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
                body.darkness.step(body.labelDark ? 1 : 0, 220, step);
                body.active.step(
                    body.hovered || body.pressed || body.focused ? 1 : 0,
                    160,
                    step,
                );
            });
        }

        this.bodies.forEach((body, i) => this.applyTransform(body, layouts[i]));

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
     * The DOM follows the jelly: the element is moved and scaled to where
     * the body actually is, so its content and hit area wobble, squash and
     * get dragged along with the glass.
     */
    private applyTransform(body: Body, layout: BodyTarget | null) {
        const sb = body.sb;

        if (!sb || !layout || !body.draggable || body.leaving) {
            return;
        }

        const { w, h } = sb.size();
        const tx = sb.cx.x - layout.cx;
        const ty = sb.cy.x - layout.cy;
        const sx = w / Math.max(1, layout.w);
        const sy = h / Math.max(1, layout.h);
        const still =
            Math.abs(tx) < 0.25 &&
            Math.abs(ty) < 0.25 &&
            Math.abs(sx - 1) < 0.002 &&
            Math.abs(sy - 1) < 0.002;

        if (still) {
            this.clearTransform(body);

            return;
        }

        body.tx = tx;
        body.ty = ty;
        body.sx = sx;
        body.sy = sy;
        body.el.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    }

    private clearTransform(body: Body) {
        if (body.tx === 0 && body.ty === 0 && body.sx === 1 && body.sy === 1) {
            return;
        }

        body.tx = 0;
        body.ty = 0;
        body.sx = 1;
        body.sy = 1;
        body.el.style.transform = '';
    }

    private render(theme: GlassTheme) {
        const gpu = this.gpu;
        const labels = this.labels;

        if (!gpu || !gpu.scene || !gpu.half || !gpu.quarter || !labels) {
            return;
        }

        const { gl, scene, half, quarter } = gpu;
        const mode = theme.mode;
        const palette = theme.palette[mode];
        const light = theme.lighting[mode];
        const m = theme.material;
        const dark = mode === 'dark' ? 1 : 0;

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

        live.forEach((body, i) => {
            const sb = body.sb as SoftBody;
            const { w, h } = sb.size();
            const inset = body.inset;
            const radius = Math.min(
                body.options.radius ?? Math.min(w, h) / 2,
                Math.min(w, h) / 2,
            );
            const bevel = inset ? 6 : Math.min(m.bevel, h * 0.45);
            const layout = body.layout ?? { w, h };
            const frost =
                body.options.frost ??
                (body.options.content ? m.panelFrost : m.frost);
            const o = i * 4;

            this.rects.set([sb.cx.x, sb.cy.x, w / 2, h / 2], o);
            this.shapes.set(
                [radius, bevel, inset ? 4 : m.thickness, inset ? 1 : 0],
                o,
            );
            this.states.set(
                [
                    Math.max(0, sb.excitation.x),
                    body.active.x,
                    0,
                    Math.min(1.2, Math.max(0, body.appear.x)),
                ],
                o,
            );
            this.labelData.set(
                [
                    body.labelSlot,
                    Math.max(0, body.labelAlpha.x),
                    Math.min(1, Math.max(0, body.active.x)),
                    Math.min(1, Math.max(0, body.darkness.x)),
                ],
                o,
            );
            this.ptrs.set([this.pointer.x, this.pointer.y, 0, 0], o);
            this.extras.set([layout.w / 2, layout.h / 2, frost, 0], o);

            for (let n = 0; n < RIM_NODES; n++) {
                const d = (i * RIM_NODES + n) * 4;
                this.bodyData[d] = inset ? 0 : sb.rim[n];
            }
        });

        /* Textures ------------------------------------------------------- */
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, gpu.bodyTexture);
        gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            RIM_NODES,
            MAX_BODIES,
            gl.RGBA,
            gl.FLOAT,
            this.bodyData,
        );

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
            gl.uniform1f(p.uniform('uDark'), dark);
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
        gl.uniform3fv(b.uniform('uCanvasTop'), hex(palette.canvasTop));
        gl.uniform3fv(b.uniform('uCanvasBottom'), hex(palette.canvasBottom));
        gl.uniform3fv(b.uniform('uCaustic'), hex(palette.caustic));
        gl.uniform3fv(b.uniform('uShadowColor'), hex(palette.shadow));
        gl.uniform1f(b.uniform('uCaustics'), light.caustics);
        gl.uniform1f(b.uniform('uShadow'), light.shadow);
        gl.uniform1f(b.uniform('uSpill'), light.spill);

        gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
        gl.viewport(0, 0, scene.width, scene.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* Pass 1b: image tiles and the canvas layer, still in the scene --- */
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        this.drawTiles(gpu);
        this.drawLayer(gpu);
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
        gl.uniform1i(g.uniform('uBodyData'), 2);
        gl.uniform1i(g.uniform('uBlur1'), 3);
        gl.uniform1i(g.uniform('uBlur2'), 4);
        gl.uniform2f(
            g.uniform('uLabelSize'),
            Math.max(1, labels.width),
            Math.max(1, labels.height),
        );
        gl.uniform1f(g.uniform('uLabelRow'), labels.rowHeight);
        gl.uniform4fv(g.uniform('uLabel'), this.labelData);
        gl.uniform4fv(g.uniform('uPtr'), this.ptrs);
        gl.uniform4fv(g.uniform('uExtra'), this.extras);

        const key = (light.keyAngle * Math.PI) / 180;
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
            ['uDispersion', m.dispersion],
            ['uTintAmount', m.tint],
            ['uFresnel', m.fresnel],
            ['uRim', m.rim],
            ['uReflect', m.reflect],
            ['uSpectral', m.spectral],
            ['uKeyIntensity', light.keyIntensity],
            ['uShininess', light.shininess],
            ['uPointerLight', light.pointerLight],
            ['uPointerHeight', light.pointerHeight],
        ];
        floats.forEach(([name, value]) => gl.uniform1f(g.uniform(name), value));

        const colors: [string, string][] = [
            ['uTint', palette.tint],
            ['uEnvTop', palette.envTop],
            ['uEnvBottom', palette.envBottom],
            ['uKeyColor', palette.keyLight],
            ['uInk', palette.ink],
            ['uInkActive', palette.inkActive],
            ['uInkDark', theme.palette.light.inkActive],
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

    private drawLayer(gpu: Gpu) {
        const layer = this.layerSource;

        if (!layer || layer.canvas.width === 0) {
            return;
        }

        const { gl } = gpu;
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, gpu.layerTexture);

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
