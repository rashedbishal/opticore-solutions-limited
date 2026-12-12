import { buildWaveSources } from './waveShaders.js';

/**
 * One shared WebGL layer for the whole CMS: it draws the live wave background and, in the same
 * context, every glass element (buttons, fields, cards, sidebar, top bar) using the demo's lens look.
 * The canvas sits under the page; glass elements have see-through CSS backgrounds (data-gl) so the
 * canvas shows through while their text stays on top.
 */

// What becomes glass. Same families the CSS glass uses, so a failed WebGL start falls back to CSS.
const CONTROLS =
    "button, a[class*='rounded'][class*='px-'][class*='py-'], [role='button'], input:not([type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='hidden'], [type='color'], [type='submit'], [type='button']), textarea";
const PANELS =
    "[class*='bg-[#0'], [class*='bg-[#1'], [class*='bg-white/'], [class*='bg-black/'], [class*='bg-zinc-8'], [class*='bg-zinc-9']";
const SKIP =
    "[role='switch'], [role='checkbox'], [role='option'], [data-plain], .gs-option, .gs-pill, .gs-goo-on, [data-gl-skip]";
// Anything inside a modal keeps the CSS glass (it sits above the page and must blur it).
const MODAL =
    "[role='dialog'], [aria-modal='true'], .fixed.inset-0, .gs-pills, .gs-sheet";

const MAX_ELEMENTS = 260;
const MARGIN = 34; // room around an element for its shadow

type Item = {
    el: HTMLElement;
    kind: 'ctl' | 'panel';
    radius: number;
    nested: boolean;
    clips: HTMLElement[];
    hover: number;
    press: number;
    mx: number;
    my: number;
};

const VERT =
    'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

const BLIT = `
precision mediump float;
uniform sampler2D uW; uniform vec2 uSize;
void main(){ gl_FragColor = vec4(texture2D(uW, gl_FragCoord.xy / uSize).rgb, 1.0); }
`;

const GLASS_VERT = `
attribute vec2 a;
uniform vec2 uView, uBox0, uBox1; // box in css px, y down
void main(){
  vec2 px = mix(uBox0, uBox1, a * 0.5 + 0.5);
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}
`;

// The demo's button glass (lens, rim, gloss, lit border, shadow), for a rounded box.
const GLASS_FRAG = `
precision highp float;
uniform sampler2D uW;
uniform vec2 uView, uCenter, uHalf, uMouse;
uniform float uRad, uDpr, uHover, uPress, uNest, uKind, uOverlay;

float sdf(vec2 p) {
  vec2 q = abs(p) - (uHalf - vec2(uRad));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad;
}
vec3 waves(vec2 s) {
  vec2 uv = clamp(s / uView, 0.001, 0.999);
  return texture2D(uW, vec2(uv.x, 1.0 - uv.y)).rgb;
}
vec4 acc = vec4(0.0);
void over(vec3 c, float alpha) {
  alpha = clamp(alpha, 0.0, 1.0);
  acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
}

void main() {
  vec2 s = vec2(gl_FragCoord.x / uDpr, uView.y - gl_FragCoord.y / uDpr);
  vec2 p = s - uCenter;
  float h = min(uHalf.y, 28.0);       // the rim and light keep a steady thickness on big panels
  float d = sdf(p);
  float inside = 1.0 - smoothstep(-0.7, 0.7, d);

  vec3 shade = vec3(0.10, 0.10, 0.12);
  float lift = clamp(uHover * 0.6 + uPress, 0.0, 1.6);
  float sd = max(sdf(p - vec2(0.0, h * (0.30 + 0.16 * lift))), 0.0);
  float spread = h * (0.62 + 0.22 * lift);
  float cd = max(sdf(p - vec2(0.0, h * 0.08)), 0.0);
  float below = smoothstep(-h * 0.5, h * 1.0, p.y);
  float kindScale = uKind > 0.5 ? 0.55 : 1.0;       // panels cast a gentler shadow
  float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                + 0.05 * exp(-cd * cd / (h * h * 0.02))) * below * (1.0 - inside) * kindScale;

  // the waves are light: where one runs near the border it lights up
  float lit = 0.0;
  vec2 e2 = vec2(0.8, 0.0);
  vec2 nn = normalize(vec2(sdf(p + e2.xy) - sdf(p - e2.xy), sdf(p + e2.yx) - sdf(p - e2.yx)) + 1e-5);
  if (d < h * 1.2 && uOverlay < 0.5) {
    vec2 tg = vec2(-nn.y, nn.x);
    vec2 far = s + nn * h * 3.2;
    float base = dot(waves(far) + waves(far + tg * h * 1.6) + waves(far - tg * h * 1.6), vec3(0.111));
    float sum = 0.0, wsum = 0.0;
    for (int k = 0; k < 6; k++) {
      float dist = h * (0.1 + 0.42 * float(k));
      float w = exp(-dist / (h * 0.9));
      for (int j = -1; j <= 1; j++) {
        vec2 q = s + nn * (dist + max(-d, 0.0)) + tg * float(j) * h * 0.55;
        sum += max(dot(waves(q), vec3(0.333)) - base, 0.0) * w;
        wsum += w;
      }
    }
    lit = clamp(sum / wsum * 30.0, 0.0, 1.0);
  }

  float amount = clamp(uPress, 0.0, 1.0);
  vec2 tip = p - uMouse;
  float near = 1.0 - smoothstep(17.0, 85.0, length(tip));
  float spill = amount * 0.32 * near * exp(-max(d, 0.0) / (h * 0.3)) * (1.0 - inside);
  float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);
  if (inside <= 0.0) {
    float a0 = shadow + spill + halo;
    gl_FragColor = vec4(shade * shadow + spill + halo, a0);
    return;
  }

  vec2 n = nn;
  float depth = max(-d, 0.0);
  float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
  float bend = edge * edge;
  vec2 c0 = p;
  vec2 f = p - uMouse;

  // see-through lens: the middle magnifies what is behind, the rim bends it
  float mag = clamp(30.0 / max(uHalf.y, 1.0), 0.0, 1.0);
  vec2 view = s - p * vec2(0.32, 0.42) * mag + n * bend * h * 1.15;
  vec3 behind = waves(view);
  if (uOverlay < 0.5) over(behind, mix(1.0, 0.3, uNest));

  float top = clamp(0.5 - c0.y / (h * 2.0), 0.0, 1.0);
  if (uOverlay < 0.5) over(vec3(1.0), 0.06 + 0.05 * top);

  over(vec3(1.0), lit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / (h * 0.25))));
  over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));

  vec2 L = normalize(vec2(-0.55, -0.83) + uMouse / uHalf * vec2(0.55, 0.35) * uHover);
  float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
  float facing = dot(n, L);
  float spec = pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0);
  over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
  over(vec3(1.0), rim * (0.55 + 0.45 * spec));
  over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
  float gl2 = 1.0 - 0.55 * uOverlay;
  over(vec3(1.0), gl2 * 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
  over(vec3(1.0), gl2 * 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y));

  float gd = dot(f / vec2(h * 1.1, h * 0.82), f / vec2(h * 1.1, h * 0.82));
  float glow = uHover / ((1.0 + gd * 1.3) * (1.0 + gd * 1.3));
  over(vec3(1.0), 0.32 * glow);
  over(vec3(1.0), amount * (0.04 + 0.86 * near));

  gl_FragColor = acc * inside + vec4(shade * shadow + spill + halo, shadow + spill + halo);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
    const sh = gl.createShader(type) as WebGLShader;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);

    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(sh));
    }

    return sh;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
    const p = gl.createProgram() as WebGLProgram;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);

    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

export default class GlassEngine {
    private gl: WebGLRenderingContext;
    private items: Item[] = [];
    private lookup = new Map<HTMLElement, Item>();
    private raf = 0;
    private last: number | null = null;
    private elapsed = 0;
    private dirty = true;
    private observer!: MutationObserver;
    private scanTimer = 0;
    private pointer = { x: 800, y: 450, s: 0 };
    private target = { x: 800, y: 450, s: 0 };
    private cursor = { x: -9999, y: -9999, down: false };
    private view = { w: 1, h: 1, dpr: 1 };
    private wave!: {
        prog: WebGLProgram;
        buf: WebGLBuffer;
        count: number;
        uRes: WebGLUniformLocation | null;
        uTime: WebGLUniformLocation | null;
        uPointer: WebGLUniformLocation | null;
        locs: [number, number];
        tex: WebGLTexture;
    };
    private blit!: {
        prog: WebGLProgram;
        uW: WebGLUniformLocation | null;
        uSize: WebGLUniformLocation | null;
    };
    private glass!: {
        prog: WebGLProgram;
        u: Record<string, WebGLUniformLocation | null>;
    };
    private quad!: WebGLBuffer;
    private fbo!: WebGLFramebuffer;
    private target2!: WebGLTexture;
    private listeners: Array<() => void> = [];
    private lastClip = '';

    static create(
        canvas: HTMLCanvasElement,
        overlay = false,
        root: HTMLElement = document.body,
    ): GlassEngine | null {
        const gl = canvas.getContext('webgl', {
            antialias: false,
            alpha: overlay,
            premultipliedAlpha: true,
        }) as WebGLRenderingContext | null;

        if (!gl) {
            return null;
        }

        const engine = new GlassEngine(canvas, gl, overlay, root);

        return engine.ok ? engine : null;
    }

    ok = false;

    private constructor(
        private canvas: HTMLCanvasElement,
        gl: WebGLRenderingContext,
        private overlay: boolean,
        private root: HTMLElement,
    ) {
        this.gl = gl;
        const src = buildWaveSources();
        const waveProg = program(gl, src.vertexSrc, src.fragmentSrc);
        const blitProg = program(gl, VERT, BLIT);
        const glassProg = program(gl, GLASS_VERT, GLASS_FRAG);

        if (!waveProg || !blitProg || !glassProg) {
            return;
        }

        // wave pass: the artwork strip and its colour field, drawn into a texture
        const buf = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, src.strip, gl.STATIC_DRAW);
        const tex = gl.createTexture() as WebGLTexture;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB,
            src.MAP_W,
            src.MAP_H,
            0,
            gl.RGB,
            gl.UNSIGNED_BYTE,
            src.colors,
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        this.wave = {
            prog: waveProg,
            buf,
            count: (src.COLUMNS + 1) * 2,
            uRes: gl.getUniformLocation(waveProg, 'uRes'),
            uTime: gl.getUniformLocation(waveProg, 'uTime'),
            uPointer: gl.getUniformLocation(waveProg, 'uPointer'),
            locs: [
                gl.getAttribLocation(waveProg, 'p'),
                gl.getAttribLocation(waveProg, 'curve'),
            ],
            tex,
        };
        this.blit = {
            prog: blitProg,
            uW: gl.getUniformLocation(blitProg, 'uW'),
            uSize: gl.getUniformLocation(blitProg, 'uSize'),
        };
        const u: Record<string, WebGLUniformLocation | null> = {};

        for (const n of [
            'uW',
            'uView',
            'uBox0',
            'uBox1',
            'uCenter',
            'uHalf',
            'uMouse',
            'uRad',
            'uDpr',
            'uHover',
            'uPress',
            'uNest',
            'uKind',
            'uOverlay',
        ]) {
            u[n] = gl.getUniformLocation(glassProg, n);
        }

        this.glass = { prog: glassProg, u };
        this.quad = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
        );

        // offscreen target for the waves
        this.target2 = gl.createTexture() as WebGLTexture;
        this.fbo = gl.createFramebuffer() as WebGLFramebuffer;
        this.observer = new MutationObserver(() => this.queueScan());
        this.ok = true;
    }

    start() {
        this.resize();
        this.scan();

        if (!this.overlay) {
            document.documentElement.classList.add('cms-gl');
        }

        this.observer.observe(this.root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'disabled', 'hidden'],
        });

        const on = (
            t: EventTarget,
            type: string,
            fn: (e: never) => void,
            opts?: AddEventListenerOptions,
        ) => {
            t.addEventListener(type, fn as EventListener, opts);
            this.listeners.push(() =>
                t.removeEventListener(type, fn as EventListener, opts),
            );
        };
        on(window, 'resize', () => this.resize());
        on(window, 'scroll', () => (this.dirty = true), {
            capture: true,
            passive: true,
        });
        on(
            window,
            'pointermove',
            ((e: PointerEvent) => this.onMove(e)) as never,
            { passive: true },
        );
        on(
            window,
            'pointerdown',
            ((e: PointerEvent) => {
                this.onMove(e);
                this.cursor.down = true;
            }) as never,
            { passive: true },
        );
        on(window, 'pointerup', (() => (this.cursor.down = false)) as never, {
            passive: true,
        });
        on(
            window,
            'pointercancel',
            (() => (this.cursor.down = false)) as never,
            { passive: true },
        );
        on(document.documentElement, 'pointerleave', (() => {
            this.target.s = 0;
            this.cursor.x = this.cursor.y = -9999;
        }) as never);
        on(this.canvas, 'webglcontextlost', ((e: Event) => {
            e.preventDefault();
            cancelAnimationFrame(this.raf);
        }) as never);
        on(this.canvas, 'webglcontextrestored', (() =>
            window.location.reload()) as never);
        this.raf = requestAnimationFrame((t) => this.loop(t));
    }

    destroy() {
        cancelAnimationFrame(this.raf);
        clearTimeout(this.scanTimer);
        this.observer?.disconnect();
        this.listeners.forEach((f) => f());
        this.listeners = [];
        this.items.forEach((i) => this.untag(i.el));
        this.items = [];
        this.lookup.clear();

        if (!this.overlay) {
            document.documentElement.classList.remove('cms-gl');
        }
    }

    private onMove(e: PointerEvent) {
        this.cursor.x = e.clientX;
        this.cursor.y = e.clientY;
        const sc = Math.max(this.view.w / 1600, this.view.h / 900);
        this.target.x = (e.clientX - (this.view.w - 1600 * sc) / 2) / sc;
        this.target.y = (e.clientY - (this.view.h - 900 * sc) / 2) / sc;
        this.target.s = 1;

        if (this.pointer.s < 0.01) {
            this.pointer.x = this.target.x;
            this.pointer.y = this.target.y;
        }
    }

    private resize() {
        const { gl } = this;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            1.5,
            Math.sqrt(900000 / (w * h || 1)),
        );
        this.view = { w, h, dpr };
        const pw = Math.max(1, Math.round(w * dpr));
        const ph = Math.max(1, Math.round(h * dpr));
        this.canvas.width = pw;
        this.canvas.height = ph;
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
        gl.bindTexture(gl.TEXTURE_2D, this.target2);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            pw,
            ph,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            this.target2,
            0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.dirty = true;
    }

    // ---- which elements are glass ----
    private queueScan() {
        clearTimeout(this.scanTimer);
        this.scanTimer = window.setTimeout(() => this.scan(), 60);
    }

    private tag(el: HTMLElement, kind: 'ctl' | 'panel') {
        if (this.overlay) {
            return; // modals keep their CSS glass body; only the edges are drawn on top
        }

        el.setAttribute('data-gl', kind);
        // the canvas shows through; inline !important beats every stylesheet rule
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    }

    private untag(el: HTMLElement) {
        if (this.overlay) {
            return;
        }

        el.removeAttribute('data-gl');

        for (const prop of [
            'background',
            'box-shadow',
            'backdrop-filter',
            '-webkit-backdrop-filter',
        ]) {
            el.style.removeProperty(prop);
        }
    }

    private scan() {
        const found = new Set<HTMLElement>();
        const list: Item[] = [];
        const nodes = this.root.querySelectorAll<HTMLElement>(
            this.overlay
                ? `${CONTROLS}, ${PANELS}, [role='dialog'], [aria-modal='true']`
                : `${CONTROLS}, ${PANELS}`,
        );

        for (const el of nodes) {
            if (list.length >= MAX_ELEMENTS) {
                break;
            }

            // a sticky bar blurs the content that scrolls under it, which would also blur glass drawn
            // beneath it, so the bar and what is inside it keep the CSS glass
            if (
                el.hasAttribute('data-gl-keep') ||
                el.parentElement?.closest('[data-gl-keep]')
            ) {
                continue;
            }

            if (getComputedStyle(el).position === 'sticky') {
                el.setAttribute('data-gl-keep', '');
                continue;
            }

            const inModal = !!el.closest(MODAL);

            if (
                el.matches(SKIP) ||
                inModal !== this.overlay ||
                el.closest('.cms-wave-bg') ||
                el.closest('svg') ||
                (this.overlay &&
                    (el.matches('.fixed.inset-0') ||
                        el.closest('.gs-pills, .gs-sheet')))
            ) {
                continue;
            }

            const r = el.getBoundingClientRect();

            if (r.width < 6 || r.height < 6) {
                continue;
            }

            const cs = getComputedStyle(el);

            if (cs.display === 'none' || cs.visibility === 'hidden') {
                continue;
            }

            // (a backdrop that covers the whole screen is not a glass pane)
            if (
                this.overlay &&
                r.width > this.view.w * 0.95 &&
                r.height > this.view.h * 0.95
            ) {
                continue;
            }

            const kind: 'ctl' | 'panel' = el.matches(CONTROLS)
                ? 'ctl'
                : 'panel';
            const clips: HTMLElement[] = [];

            for (
                let p = el.parentElement;
                p && p !== this.root && p !== document.body;
                p = p.parentElement
            ) {
                const o = getComputedStyle(p);

                if (
                    /(auto|scroll|hidden|clip)/.test(
                        o.overflow + o.overflowX + o.overflowY,
                    )
                ) {
                    clips.push(p);
                }
            }

            const radius = parseFloat(cs.borderTopLeftRadius) || 0;
            const prev = this.lookup.get(el);
            const item: Item = prev ?? {
                el,
                kind,
                radius,
                nested: false,
                clips,
                hover: 0,
                press: 0,
                mx: 0,
                my: 0,
            };
            item.kind = kind;
            item.radius = radius;
            item.clips = clips;
            list.push(item);
            found.add(el);

            if (!prev) {
                this.lookup.set(el, item);
                this.tag(el, kind);
            }
        }

        for (const item of this.items) {
            if (!found.has(item.el)) {
                this.untag(item.el);
                this.lookup.delete(item.el);
            }
        }

        // nested glass (a button inside a card) lets the card show through
        for (const item of list) {
            item.nested = !!item.el.parentElement?.closest('[data-gl]');
        }

        this.items = list;
        this.dirty = true;
    }

    // ---- frame ----
    private loop(now: number) {
        const dt =
            this.last !== null ? Math.min((now - this.last) / 1000, 0.05) : 0;
        this.last = now;
        this.elapsed += dt * 1.8;
        const follow = 1 - Math.exp(-dt * 3.5);
        this.pointer.x += (this.target.x - this.pointer.x) * follow;
        this.pointer.y += (this.target.y - this.pointer.y) * follow;
        this.pointer.s +=
            (this.target.s - this.pointer.s) * (1 - Math.exp(-dt * 2));

        if (!document.hidden) {
            this.draw(dt);
        }

        this.raf = requestAnimationFrame((t) => this.loop(t));
    }

    private draw(dt: number) {
        const { gl, view } = this;

        // scoped to part of a page (the client portal): the canvas only shows over that part,
        // so the website's own header and footer are left exactly as they were
        if (this.root !== document.body) {
            const rr = this.root.getBoundingClientRect();
            const clip = `inset(${Math.max(rr.top, 0)}px ${Math.max(view.w - rr.right, 0)}px ${Math.max(view.h - rr.bottom, 0)}px ${Math.max(rr.left, 0)}px)`;

            if (clip !== this.lastClip) {
                (this.canvas.parentElement ?? this.canvas).style.clipPath =
                    clip;
                this.lastClip = clip;
            }
        }

        const pw = this.canvas.width;
        const ph = this.canvas.height;

        if (this.overlay) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
            gl.disable(gl.SCISSOR_TEST);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);

            if (this.items.length === 0) {
                return;
            }
        }

        if (!this.overlay) {
            // 1. waves into the offscreen texture
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
            gl.viewport(0, 0, pw, ph);
            gl.disable(gl.BLEND);
            gl.disable(gl.SCISSOR_TEST);
            gl.useProgram(this.wave.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.wave.buf);
            gl.enableVertexAttribArray(this.wave.locs[0]);
            gl.vertexAttribPointer(
                this.wave.locs[0],
                2,
                gl.FLOAT,
                false,
                24,
                0,
            );
            gl.enableVertexAttribArray(this.wave.locs[1]);
            gl.vertexAttribPointer(
                this.wave.locs[1],
                4,
                gl.FLOAT,
                false,
                24,
                8,
            );
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.wave.tex);
            gl.uniform1i(gl.getUniformLocation(this.wave.prog, 'uColors'), 0);
            gl.uniform2f(this.wave.uRes, pw, ph);
            gl.uniform1f(this.wave.uTime, this.elapsed);
            gl.uniform3f(
                this.wave.uPointer,
                this.pointer.x,
                this.pointer.y,
                this.pointer.s,
            );
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.wave.count);
            gl.disableVertexAttribArray(this.wave.locs[1]);

            // 2. the waves to the screen
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
            gl.useProgram(this.blit.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const aBlit = gl.getAttribLocation(this.blit.prog, 'a');
            gl.enableVertexAttribArray(aBlit);
            gl.vertexAttribPointer(aBlit, 2, gl.FLOAT, false, 0, 0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.uniform1i(this.blit.uW, 0);
            gl.uniform2f(this.blit.uSize, pw, ph);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.disableVertexAttribArray(aBlit);
        }

        // 3. glass elements, parents before children
        const g = this.glass;
        gl.useProgram(g.prog);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.SCISSOR_TEST);
        const aq = gl.getAttribLocation(g.prog, 'a');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(aq);
        gl.vertexAttribPointer(aq, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, this.target2);
        gl.uniform1i(g.u.uW, 0);
        gl.uniform1f(g.u.uOverlay, this.overlay ? 1 : 0);
        gl.uniform2f(g.u.uView, view.w, view.h);
        gl.uniform1f(g.u.uDpr, view.dpr);

        const hoverEl = document
            .elementFromPoint(this.cursor.x, this.cursor.y)
            ?.closest('[data-gl]') as HTMLElement | null;
        const k = 1 - Math.exp(-dt * 12);

        for (const item of this.items) {
            const el = item.el;

            if (!el.isConnected) {
                continue;
            }

            const r = el.getBoundingClientRect();

            if (
                r.width < 4 ||
                r.height < 4 ||
                r.bottom < 0 ||
                r.top > view.h ||
                r.right < 0 ||
                r.left > view.w
            ) {
                continue;
            }

            // clip to scrolling parents
            let cl = Math.max(r.left - MARGIN, 0);
            let ct = Math.max(r.top - MARGIN, 0);
            let cr = Math.min(r.right + MARGIN, view.w);
            let cb = Math.min(r.bottom + MARGIN, view.h);

            for (const c of item.clips) {
                const cr2 = c.getBoundingClientRect();
                cl = Math.max(cl, cr2.left);
                ct = Math.max(ct, cr2.top);
                cr = Math.min(cr, cr2.right);
                cb = Math.min(cb, cr2.bottom);
            }

            if (cr <= cl || cb <= ct) {
                continue;
            }

            const over =
                hoverEl === el ||
                (hoverEl && el.contains(hoverEl) && item.kind === 'ctl');
            item.hover += ((over ? 1 : 0) - item.hover) * k;
            item.press +=
                ((over && this.cursor.down ? 1 : 0) - item.press) *
                (1 - Math.exp(-dt * 16));
            item.mx = this.cursor.x - (r.left + r.width / 2);
            item.my = this.cursor.y - (r.top + r.height / 2);

            gl.scissor(
                Math.floor(cl * view.dpr),
                Math.floor((view.h - cb) * view.dpr),
                Math.ceil((cr - cl) * view.dpr),
                Math.ceil((cb - ct) * view.dpr),
            );
            const half = [r.width / 2, r.height / 2];
            const rad = Math.min(item.radius || 0, half[0], half[1]);
            gl.uniform2f(g.u.uBox0, r.left - MARGIN, r.top - MARGIN);
            gl.uniform2f(g.u.uBox1, r.right + MARGIN, r.bottom + MARGIN);
            gl.uniform2f(g.u.uCenter, r.left + half[0], r.top + half[1]);
            gl.uniform2f(g.u.uHalf, half[0], half[1]);
            gl.uniform2f(g.u.uMouse, item.mx, item.my);
            gl.uniform1f(g.u.uRad, rad);
            gl.uniform1f(g.u.uHover, item.hover);
            gl.uniform1f(g.u.uPress, item.press);
            gl.uniform1f(g.u.uNest, item.nested ? 1 : 0);
            gl.uniform1f(g.u.uKind, item.kind === 'panel' ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        gl.disableVertexAttribArray(aq);
        gl.disable(gl.SCISSOR_TEST);
        this.dirty = false;
    }
}
