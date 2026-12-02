import type { BodyTarget } from '../physics/softBody';
import type { GlassTheme, PresetName, ThemeStore } from '../tokens';
import type { Program } from './gl';
import {
    LIQUID_COLUMNS,
    PHYSICS_HZ,
    RIM_NODES,
    SoftBody,
} from '../physics/softBody';
import {
    createCanvasTexture,
    createFloatTexture,
    createProgram,
    MipTarget,
} from './gl';
import { LabelAtlas } from './labelAtlas';
import {
    BACKDROP_FRAGMENT,
    GLASS_FRAGMENT,
    MAX_BODIES,
    MAX_RIPPLES,
    VERTEX,
} from './shaders';

export type EngineStatus = 'idle' | 'webgl' | 'fallback';

export interface BodyOptions {
    /** `raised` = a glass object; `inset` = a well pressed into another body. */
    variant?: 'raised' | 'inset';
    /** Corner radius, px. Defaults to a pill (half the shorter side). */
    radius?: number;
    preset?: PresetName;
    /** Short label drawn inside the glass (keep the real text in the DOM too). */
    label?: string;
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

interface Ripple {
    body: Body;
    x: number;
    y: number;
    age: number;
}

class Body {
    sb: SoftBody | null = null;
    hovered = false;
    pressed = false;
    focused = false;
    leaving = false;
    labelSlot = -1;
    labelVisible = true;
    readonly appear = new Ease(0);
    readonly labelAlpha = new Ease(1);
    readonly active = new Ease(0);
    glowX = 0;
    glowY = 0;
    lastRect: DOMRect | null = null;

    constructor(
        readonly el: HTMLElement,
        readonly options: BodyOptions,
    ) {}
}

/** A component's handle on its glass body. */
export interface GlassBodyHandle {
    setHovered: (hovered: boolean) => void;
    press: (clientX: number, clientY: number) => void;
    release: () => void;
    setFocused: (focused: boolean) => void;
    setLabelVisible: (visible: boolean) => void;
    setLabel: (text: string) => void;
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
    vao: WebGLVertexArrayObject;
    target: MipTarget | null;
    bodyTexture: WebGLTexture;
    labelTexture: WebGLTexture;
}

export class GlassEngine {
    private status: EngineStatus = 'idle';
    private readonly listeners = new Set<() => void>();
    private readonly bodies: Body[] = [];
    private ripples: Ripple[] = [];

    private canvas: HTMLCanvasElement | null = null;
    private gpu: Gpu | null = null;
    private labels: LabelAtlas | null = null;

    // Per-frame uniform data, reused to avoid garbage.
    private readonly rects = new Float32Array(MAX_BODIES * 4);
    private readonly shapes = new Float32Array(MAX_BODIES * 4);
    private readonly states = new Float32Array(MAX_BODIES * 4);
    private readonly labelData = new Float32Array(MAX_BODIES * 4);
    private readonly ptrs = new Float32Array(MAX_BODIES * 4);
    private readonly rippleData = new Float32Array(MAX_RIPPLES * 4);
    private readonly rippleBody = new Float32Array(MAX_RIPPLES);
    private readonly bodyData = new Float32Array(RIM_NODES * MAX_BODIES * 4);

    private raf = 0;
    private last = 0;
    private accumulator = 0;
    private time = 0;
    private width = 0;
    private height = 0;
    private dpr = 1;
    private readonly pointer = { x: -9999, y: -9999 };
    private readonly smoothPointer = { x: 0.5, y: 0.5 };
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
            this.gpu = {
                gl,
                backdrop: createProgram(gl, VERTEX, BACKDROP_FRAGMENT),
                glass: createProgram(gl, VERTEX, GLASS_FRAGMENT),
                vao: gl.createVertexArray() as WebGLVertexArrayObject,
                target: null,
                bodyTexture: createFloatTexture(gl, RIM_NODES, MAX_BODIES),
                labelTexture: createCanvasTexture(gl),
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
        canvas.addEventListener('webglcontextlost', this.onContextLost);
        window.addEventListener('pointermove', this.onPointerMove, {
            passive: true,
        });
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
        this.motionQuery?.removeEventListener('change', this.onMotionChange);
        this.canvas?.removeEventListener(
            'webglcontextlost',
            this.onContextLost,
        );

        const gpu = this.gpu;

        if (gpu && !gpu.gl.isContextLost()) {
            const { gl } = gpu;
            gpu.target?.dispose();
            gl.deleteTexture(gpu.bodyTexture);
            gl.deleteTexture(gpu.labelTexture);
            gl.deleteProgram(gpu.backdrop.program);
            gl.deleteProgram(gpu.glass.program);
            gl.deleteVertexArray(gpu.vao);
        }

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
                body.hovered = hovered;
            },
            press: (clientX, clientY) => this.press(body, clientX, clientY),
            release: () => {
                body.pressed = false;
            },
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
            dispose: () => {
                // Dematerialise (lensing fades out) before removal.
                body.leaving = true;
                body.hovered = false;
                body.pressed = false;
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

    private claimLabel(body: Body) {
        if (body.options.label && body.labelSlot < 0 && this.labels) {
            body.labelSlot = this.labels.claim(body.options.label);
        }
    }

    private press(body: Body, clientX: number, clientY: number) {
        body.pressed = true;
        const sb = body.sb;

        if (!sb) {
            return;
        }

        const x = clientX - sb.cx.x;
        const y = clientY - sb.cy.x;
        body.glowX = clientX;
        body.glowY = clientY;
        sb.press(x, y, this.store.get().interaction, this.calm);

        if (!this.calm) {
            this.ripples.push({ body, x, y, age: 0 });

            if (this.ripples.length > MAX_RIPPLES) {
                this.ripples.shift();
            }
        }
    }

    private onPointerMove = (event: PointerEvent) => {
        this.pointer.x = event.clientX;
        this.pointer.y = event.clientY;
    };

    private onMotionChange = (event: MediaQueryListEvent) => {
        this.calm = event.matches;
    };

    private onContextLost = (event: Event) => {
        event.preventDefault();
        cancelAnimationFrame(this.raf);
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

        if (gpu.target) {
            gpu.target.resize(bw, bh);
        } else {
            gpu.target = new MipTarget(gpu.gl, bw, bh);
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

        this.stepPhysics(theme, dt);
        this.render(theme);
    };

    private targetFor(body: Body, theme: GlassTheme): BodyTarget | null {
        if (body.el.isConnected) {
            body.lastRect = body.el.getBoundingClientRect();
        }

        const rect = body.lastRect;

        if (!rect || rect.width === 0) {
            return null;
        }

        const inset = body.options.variant === 'inset';
        const { hoverScale, pressScale } = theme.interaction;
        const scale = inset
            ? 1
            : (body.hovered || body.pressed ? hoverScale : 1) *
              (body.pressed ? pressScale : 1);
        // Hover grows mostly in width, like the reference: liquid flows along the pill.
        const sx = scale;
        const sy = 1 + (scale - 1) * 0.6;

        return {
            cx: rect.left + rect.width / 2,
            cy: rect.top + rect.height / 2,
            w: rect.width * sx,
            h: rect.height * sy,
        };
    }

    private stepPhysics(theme: GlassTheme, dt: number) {
        const step = 1 / PHYSICS_HZ;
        this.accumulator += dt;

        const targets = this.bodies.map((body) => this.targetFor(body, theme));

        while (this.accumulator >= step) {
            this.accumulator -= step;

            this.bodies.forEach((body, i) => {
                const target = targets[i];

                if (!target) {
                    return;
                }

                if (!body.sb) {
                    body.sb = new SoftBody(target, theme.liquid.fill);
                }

                const preset =
                    theme.physics[
                        body.options.preset ??
                            (body.options.variant === 'inset'
                                ? 'firm'
                                : 'water')
                    ];
                const { interaction } = theme;
                const excitation = body.pressed
                    ? interaction.pressExcitation
                    : body.hovered || body.focused
                      ? interaction.hoverExcitation
                      : 0;

                body.sb.step(
                    target,
                    {
                        hovered: body.hovered,
                        pointerX: this.pointer.x - body.sb.cx.x,
                        pointerY: this.pointer.y - body.sb.cy.x,
                        excitation,
                    },
                    {
                        preset,
                        liquid: theme.liquid,
                        interaction,
                        calm: this.calm,
                    },
                    step,
                );

                const k = this.calm ? 400 : 90;
                body.appear.step(
                    body.leaving ? 0 : 1,
                    k,
                    step,
                    this.calm ? 1 : 0.75,
                );
                body.labelAlpha.step(body.labelVisible ? 1 : 0, 220, step);
                body.active.step(
                    body.hovered || body.pressed || body.focused ? 1 : 0,
                    160,
                    step,
                );
            });
        }

        // Remove bodies that have finished dematerialising.
        for (let i = this.bodies.length - 1; i >= 0; i--) {
            const body = this.bodies[i];

            if (body.leaving && body.appear.x < 0.01) {
                this.labels?.release(body.labelSlot);
                this.ripples = this.ripples.filter((r) => r.body !== body);
                this.bodies.splice(i, 1);
            }
        }

        const decay = theme.ripple.decay;
        this.ripples.forEach((r) => {
            r.age += dt;
        });
        this.ripples = this.ripples.filter(
            (r) => Math.exp(-decay * r.age) > 0.01,
        );

        const ease = 1 - Math.exp(-dt * 2.5);
        const tx =
            this.pointer.x < -9000
                ? 0.5
                : this.pointer.x / Math.max(1, this.width);
        const ty =
            this.pointer.y < -9000
                ? 0.5
                : this.pointer.y / Math.max(1, this.height);
        this.smoothPointer.x += (tx - this.smoothPointer.x) * ease;
        this.smoothPointer.y += (ty - this.smoothPointer.y) * ease;
    }

    private render(theme: GlassTheme) {
        const gpu = this.gpu;
        const labels = this.labels;

        if (!gpu || !gpu.target || !labels) {
            return;
        }

        const { gl, target } = gpu;
        const mode = theme.mode;
        const palette = theme.palette[mode];
        const light = theme.lighting[mode];
        const m = theme.material;
        const dark = mode === 'dark' ? 1 : 0;

        /* Per-body data ------------------------------------------------- */
        // Draw order: raised bodies first, then insets on top of them (a
        // field is carved into the panel it sits in). Children register
        // before parents, so registration order can't be relied on.
        const isInset = (body: Body) =>
            body.options.variant === 'inset' ? 1 : 0;
        const live = this.bodies
            .filter((body) => body.sb)
            .sort((a, b) => isInset(a) - isInset(b))
            .slice(0, MAX_BODIES);

        live.forEach((body, i) => {
            const sb = body.sb as SoftBody;
            const { w, h } = sb.size();
            const inset = body.options.variant === 'inset';
            const radius = body.options.radius ?? Math.min(w, h) / 2;
            const bevel = inset ? 6 : Math.min(m.bevel, h * 0.45);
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
                    sb.glow,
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
            this.ptrs.set(
                [this.pointer.x, this.pointer.y, body.glowX, body.glowY],
                o,
            );

            for (let n = 0; n < RIM_NODES; n++) {
                const d = (i * RIM_NODES + n) * 4;
                this.bodyData[d] = inset ? 0 : sb.rim[n];
                this.bodyData[d + 1] = n < LIQUID_COLUMNS ? sb.liquid[n] : 0;
            }
        });

        const activeRipples = this.ripples
            .filter((r) => live.includes(r.body))
            .slice(0, MAX_RIPPLES);
        activeRipples.forEach((r, i) => {
            const sb = r.body.sb as SoftBody;
            this.rippleData.set(
                [sb.cx.x + r.x, sb.cy.x + r.y, r.age, theme.ripple.amplitude],
                i * 4,
            );
            this.rippleBody[i] = live.indexOf(r.body);
        });

        /* Textures ------------------------------------------------------- */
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
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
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
            gl.uniform3fv(p.uniform('uLiq0'), hex(palette.liquid[0]));
            gl.uniform3fv(p.uniform('uLiq1'), hex(palette.liquid[1]));
            gl.uniform3fv(p.uniform('uLiq2'), hex(palette.liquid[2]));
        };

        gl.bindVertexArray(gpu.vao);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);

        /* Pass 1: backdrop into the mip-mapped target -------------------- */
        const b = gpu.backdrop;
        gl.useProgram(b.program);
        shared(b);
        gl.uniform2f(
            b.uniform('uPointer'),
            this.smoothPointer.x,
            this.smoothPointer.y,
        );
        gl.uniform3fv(b.uniform('uCanvasTop'), hex(palette.canvasTop));
        gl.uniform3fv(b.uniform('uCanvasBottom'), hex(palette.canvasBottom));
        gl.uniform3fv(b.uniform('uSilk'), hex(palette.silk));
        gl.uniform3fv(b.uniform('uSilkShade'), hex(palette.silkShade));
        gl.uniform3fv(b.uniform('uCaustic'), hex(palette.caustic));
        gl.uniform3fv(b.uniform('uShadowColor'), hex(palette.shadow));
        gl.uniform1f(b.uniform('uDrift'), this.calm ? 0 : theme.backdrop.drift);
        gl.uniform1f(
            b.uniform('uPointerReact'),
            this.calm ? 0 : theme.backdrop.pointerReact,
        );
        gl.uniform1f(b.uniform('uSilkContrast'), theme.backdrop.silkContrast);
        gl.uniform1f(b.uniform('uCaustics'), light.caustics);
        gl.uniform1f(b.uniform('uShadow'), light.shadow);
        gl.uniform1f(b.uniform('uSpill'), light.spill);

        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.viewport(0, 0, target.width, target.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, target.texture);
        gl.generateMipmap(gl.TEXTURE_2D);

        /* Pass 2: glass onto the screen --------------------------------- */
        const g = gpu.glass;
        gl.useProgram(g.program);
        shared(g);
        gl.uniform1i(g.uniform('uScene'), 0);
        gl.uniform1i(g.uniform('uLabels'), 1);
        gl.uniform1i(g.uniform('uBodyData'), 2);
        gl.uniform2f(
            g.uniform('uLabelSize'),
            Math.max(1, labels.width),
            Math.max(1, labels.height),
        );
        gl.uniform1f(g.uniform('uLabelRow'), labels.rowHeight);
        gl.uniform4fv(g.uniform('uLabel'), this.labelData);
        gl.uniform4fv(g.uniform('uPtr'), this.ptrs);
        gl.uniform4fv(g.uniform('uRipple'), this.rippleData);
        gl.uniform1fv(g.uniform('uRippleBody'), this.rippleBody);
        gl.uniform1i(g.uniform('uRippleCount'), activeRipples.length);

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
            ['uFrost', m.frost],
            ['uTintAmount', m.tint],
            ['uFresnel', m.fresnel],
            ['uRim', m.rim],
            ['uSpectral', m.spectral],
            ['uKeyIntensity', light.keyIntensity],
            ['uShininess', light.shininess],
            ['uPointerLight', light.pointerLight],
            ['uPointerHeight', light.pointerHeight],
            ['uAbsorption', theme.liquid.absorption],
            ['uLiquidGlow', theme.liquid.glow],
            ['uPressTint', theme.liquid.pressTint],
            ['uRipSpeed', theme.ripple.speed],
            ['uRipK', (Math.PI * 2) / Math.max(1, theme.ripple.wavelength)],
            ['uRipDecay', theme.ripple.decay],
            ['uRipWidth', theme.ripple.width],
        ];
        floats.forEach(([name, value]) => gl.uniform1f(g.uniform(name), value));

        const colors: [string, string][] = [
            ['uTint', palette.tint],
            ['uEnvTop', palette.envTop],
            ['uEnvBottom', palette.envBottom],
            ['uKeyColor', palette.keyLight],
            ['uInk', palette.ink],
            ['uInkActive', palette.inkActive],
        ];
        colors.forEach(([name, value]) =>
            gl.uniform3fv(g.uniform(name), hex(value)),
        );

        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
