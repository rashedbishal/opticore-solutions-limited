import type { Item, MarkLook, PageSpot, Spot } from './engine/types';
import {
    MODAL_EXIT_HOLD,
    MODAL_EXIT_SECONDS,
} from '@/components/Admin/cmsModalMotion';
import { alphaOf, lumOf, mediaLum } from './engine/colour';
import {
    CONTROLS,
    GENERIC,
    MARGIN,
    MAX_ELEMENTS,
    MODAL,
    OVERSCAN,
    PANELS,
    MARKS_REACH,
    SCROLL_REST,
    SKIP,
    WAVE_SCALE,
    Z_HELD,
    Z_REACTING,
} from './engine/config';
import { program } from './engine/gl';
import { bodyOf } from './engine/physics';
import {
    BLIT,
    GLASS_FRAG,
    GLASS_VERT,
    SHEET_FRAG,
    SOFT_FRAG,
    VERT,
} from './engine/shaders';
import { newSprings, newState, sp, stepSpring } from './engine/springs';
import { buildWaveSources } from './waveShaders.js';

/**
 * One shared WebGL layer for the whole CMS: it draws the live wave background and, in the same
 * context, every glass element (buttons, fields, cards, sidebar, top bar) using the demo's lens look.
 * The canvas sits under the page; glass elements have see-through CSS backgrounds (data-gl) so the
 * canvas shows through while their text stays on top.
 */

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
    /**
     * While a page is being switched (and for a moment after the engine starts), the glass lenses do not refract the
     * text under them: the scene they read from is still the old page's, or the new cards' own text taken for page
     * text, and a lens showed it as slices of the old page's words, or as a second, bolder copy of a card's words.
     * The page's own text is untouched; only what is seen through the glass waits until the new page is read.
     */
    private sceneHoldUntil = 0;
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
    /** a small picture of the pieces on the page (their colours and parts), which the glass over them bends */
    private raised = new Map<HTMLElement, { z: string; pos: string }>();
    /** the scene a piece's lens bends: what lies under it, without its own contents */
    private lens!: {
        tex: WebGLTexture;
        canvas: HTMLCanvasElement;
        ctx: CanvasRenderingContext2D;
    };
    private pendingHoles = new Map<
        Item,
        { x: number; y: number; w: number; h: number; r: number }[]
    >();
    private holed = new Set<Item>();
    /** the page's own text that lies under a held card: it is cut out there, so only the lens's copy is seen */
    private pageHoles = new Map<
        HTMLElement,
        { x: number; y: number; w: number; h: number; r: number }[]
    >();
    private pageHoled = new Set<HTMLElement>();
    private pageSpots?: PageSpot[];
    private pageSpotsAt = 0;
    /** when the page last changed (content, fonts, size); marks read before this are out of date */
    private marksStaleAt = 0;
    /** while the page is still settling after a change (a page switch, a sidebar sliding in) marks are read again often */
    private settleFrom = 0;
    private settleUntil = 0;

    /**
     * The page changed. Its text may keep moving for a moment (a page switch, the sidebar sliding in), so for
     * a short while the marks are read again every few frames; otherwise the glass would keep a copy of the
     * text where it used to be and show it as a ghost beside the real text.
     */
    private markStale() {
        const now = performance.now();

        this.marksStaleAt = now;

        if (now > this.settleUntil + 1500) {
            this.settleFrom = now;
        }

        this.settleUntil = Math.min(now + 700, this.settleFrom + 2500);
        this.dirty = true;
    }
    private blit!: {
        prog: WebGLProgram;
        uW: WebGLUniformLocation | null;
        uSize: WebGLUniformLocation | null;
    };
    private glass!: {
        prog: WebGLProgram;
        u: Record<string, WebGLUniformLocation | null>;
    };
    private sheetGl!: {
        prog: WebGLProgram;
        u: Record<string, WebGLUniformLocation | null>;
    };
    private soft!: {
        prog: WebGLProgram;
        uSrc: WebGLUniformLocation | null;
        uTexel: WebGLUniformLocation | null;
        uSize: WebGLUniformLocation | null;
        texA: WebGLTexture;
        fboA: WebGLFramebuffer;
        texB: WebGLTexture;
        fboB: WebGLFramebuffer;
        wA: number;
        hA: number;
        wB: number;
        hB: number;
    };
    private waveCanvas: HTMLCanvasElement | null = null;
    private waveCtx: CanvasRenderingContext2D | null = null;
    /** how far the glass canvas reaches above and below the screen, so a fast scroll never uncovers bare glass */
    private over = 0;
    private lastScroll = -1e9;
    /** how sharp the glass is drawn: lowered on a computer that cannot keep up */
    private quality = 1;
    private slow = 0;
    private steady = 0;
    private quad!: WebGLBuffer;
    private fbo!: WebGLFramebuffer;
    private target2!: WebGLTexture;
    private listeners: Array<() => void> = [];
    private lastClip = '';
    private place = '';
    private waveW = 1;
    private waveH = 1;
    private lastActivity = 0;
    private anyAwake = false;
    private frame = 0;
    /** the system's accessibility settings, which change how the glass is drawn and how much it moves */
    private a11y = { motion: false, frost: false, contrast: false };
    /** the strongest touch on any piece: its neighbours pick up some of its light */
    private lightSrc = { x: 0, y: 0, z: 0, item: null as Item | null };
    private hit = { x: -1, y: -1, raw: null as Element | null, at: 0 };

    static create(
        canvas: HTMLCanvasElement,
        overlay = false,
        root: HTMLElement = document.body,
        waves: HTMLCanvasElement | null = null,
    ): GlassEngine | null {
        const gl = canvas.getContext('webgl', {
            antialias: false,
            alpha: true,
            premultipliedAlpha: true,
        }) as WebGLRenderingContext | null;

        if (!gl) {
            return null;
        }

        const engine = new GlassEngine(canvas, gl, overlay, root, waves);

        return engine.ok ? engine : null;
    }

    ok = false;

    private constructor(
        private canvas: HTMLCanvasElement,
        gl: WebGLRenderingContext,
        private overlay: boolean,
        private root: HTMLElement,
        /** the still picture of the waves behind everything; the glass itself is on `canvas`, which moves with the page */
        waves: HTMLCanvasElement | null,
    ) {
        this.gl = gl;
        this.waveCanvas = waves;
        // not alpha: false: an opaque canvas is black until its first picture (and again after every resize), which
        // flashed the whole portal dark on load; a clear one shows the still gradient under it (.cms-wave-bg)
        this.waveCtx = waves?.getContext('2d') ?? null;
        const src = buildWaveSources();
        const waveProg = program(gl, src.vertexSrc, src.fragmentSrc);
        const blitProg = program(gl, VERT, BLIT);
        const glassProg = program(gl, GLASS_VERT, GLASS_FRAG);
        const sheetProg = program(gl, GLASS_VERT, SHEET_FRAG);
        const softProg = program(gl, VERT, SOFT_FRAG);

        if (!waveProg || !blitProg || !glassProg || !sheetProg || !softProg) {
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
            'uS',
            'uSceneOn',
            'uView',
            'uSpan',
            'uSMap',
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
            'uPull',
            'uGrab',
            'uBody',
            'uScale',
            'uSlosh',
            'uDeform',
            'uFade',
            'uFrost',
            'uHiCon',
            'uMilk',
            'uHaze',
            'uOutline',
            'uSrc',
            'uTint',
            'uShadowK',
            'uFlip',
        ]) {
            u[n] = gl.getUniformLocation(glassProg, n);
        }

        this.glass = { prog: glassProg, u };
        const su: Record<string, WebGLUniformLocation | null> = {};

        for (const n of [
            'uW',
            'uS',
            'uSceneOn',
            'uSoft',
            'uView',
            'uSpan',
            'uSMap',
            'uBox0',
            'uBox1',
            'uC',
            'uHalf',
            'uPull',
            'uGrab',
            'uScale',
            'uMouse',
            'uDpr',
            'uRad',
            'uSlosh',
            'uHover',
            'uPress',
            'uSolid',
            'uOverlay',
            'uFade',
            'uFrost',
            'uHiCon',
            'uMilk',
            'uHaze',
            'uSrc',
        ]) {
            su[n] = gl.getUniformLocation(sheetProg, n);
        }

        this.sheetGl = { prog: sheetProg, u: su };
        this.soft = {
            prog: softProg,
            uSrc: gl.getUniformLocation(softProg, 'uSrc'),
            uTexel: gl.getUniformLocation(softProg, 'uTexel'),
            uSize: gl.getUniformLocation(softProg, 'uSize'),
            texA: gl.createTexture() as WebGLTexture,
            fboA: gl.createFramebuffer() as WebGLFramebuffer,
            texB: gl.createTexture() as WebGLTexture,
            fboB: gl.createFramebuffer() as WebGLFramebuffer,
            wA: 1,
            hA: 1,
            wB: 1,
            hB: 1,
        };
        this.quad = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            // one large triangle (what lies outside is cut off): two would show their seam as a hairline across a card
            new Float32Array([-1, -1, 3, -1, -1, 3]),
            gl.STATIC_DRAW,
        );

        // offscreen target for the waves
        this.target2 = gl.createTexture() as WebGLTexture;
        this.fbo = gl.createFramebuffer() as WebGLFramebuffer;

        const lcanvas = document.createElement('canvas');
        lcanvas.width = lcanvas.height = 2;
        const ltex = gl.createTexture() as WebGLTexture;
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, ltex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([0, 0, 0, 0]),
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        this.lens = {
            tex: ltex,
            canvas: lcanvas,
            ctx: lcanvas.getContext('2d') as CanvasRenderingContext2D,
        };
        gl.activeTexture(gl.TEXTURE0);
        this.observer = new MutationObserver((mutations) => {
            // the page changed: what lies under the glass has to be read again
            this.markStale();

            // A large block of content came or went (a tab or view switched, a table's rows replaced, a section opened):
            // for a moment the lenses would show the text that was there before, so they wait until it has been read.
            if (!this.overlay && this.bigSwap(mutations)) {
                this.sceneHoldUntil = Math.max(
                    this.sceneHoldUntil,
                    performance.now() + 450,
                );
                // and the new pieces are found at once, before they are first painted, or their words would show
                // for a moment with no glass under them
                clearTimeout(this.scanTimer);
                this.scan();

                return;
            }

            // a tab or filter was chosen: its tint starts to fade in at once, not after the usual short wait
            if (
                !this.overlay &&
                mutations.some(
                    (m) =>
                        m.type === 'attributes' &&
                        (m.attributeName === 'data-chosen' ||
                            m.attributeName === 'data-state'),
                )
            ) {
                clearTimeout(this.scanTimer);
                this.scan();

                return;
            }

            // a modal that has just been added is picked up at once, before it is first painted, so it can
            // start as a small bead and bloom instead of flashing at full size
            if (
                this.overlay &&
                mutations.some((m) =>
                    [...m.addedNodes].some(
                        (n) =>
                            n instanceof HTMLElement &&
                            (n.matches(MODAL) || !!n.querySelector(MODAL)),
                    ),
                )
            ) {
                clearTimeout(this.scanTimer);
                this.scan();

                return;
            }

            this.queueScan();
        });
        this.ok = true;
    }

    /** Whether these changes added or removed a lot of the page (about thirty elements or more, counting what is inside). */
    private bigSwap(mutations: MutationRecord[]): boolean {
        let count = 0;

        for (const m of mutations) {
            if (m.type !== 'childList') {
                continue;
            }

            for (const list of [m.addedNodes, m.removedNodes]) {
                for (const node of Array.from(list)) {
                    if (node instanceof Element) {
                        count += 1 + node.querySelectorAll('*').length;

                        if (count >= 30) {
                            return true;
                        }
                    }
                }
            }
        }

        return false;
    }

    /** A page switch has begun (a visit to another address): hold the lens scene until it has arrived and been read. */
    holdScene(ms = 3000) {
        this.sceneHoldUntil = Math.max(
            this.sceneHoldUntil,
            performance.now() + ms,
        );
        this.dirty = true;
    }

    /**
     * The new page is in. The old page's marks are thrown away, the glass pieces are found again at once, the page
     * is read again, and the lenses stay off a little longer, until that has happened.
     */
    pageSwitched() {
        this.pageSpots = undefined;

        for (const item of this.items) {
            item.spots = undefined;
        }

        this.markStale();
        // (React has just drawn the page: look once it is on screen)
        requestAnimationFrame(() => {
            clearTimeout(this.scanTimer);
            this.scan();
            this.markStale();
        });
        this.sceneHoldUntil = performance.now() + 650;
        this.dirty = true;
    }

    start() {
        this.sceneHoldUntil = performance.now() + 600;
        this.resize();
        this.scan();

        if (!this.overlay) {
            document.documentElement.classList.add('cms-gl');
        }

        this.observer.observe(this.root, {
            childList: true,
            subtree: true,
            attributes: true,
            // ('open': a collapsible section opening or closing shows or hides the glass pieces inside it)
            attributeFilter: [
                'class',
                'disabled',
                'hidden',
                'open',
                'data-chosen',
                'data-state',
            ],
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
        on(window, 'resize', () => {
            this.markStale();
            this.resize();
        });

        // Reduce Motion, Reduce Transparency and Increase Contrast follow the system settings, live
        for (const [key, query] of [
            ['motion', '(prefers-reduced-motion: reduce)'],
            ['frost', '(prefers-reduced-transparency: reduce)'],
            ['contrast', '(prefers-contrast: more)'],
        ] as const) {
            const mq = window.matchMedia(query);
            const apply = () => {
                this.a11y[key] = mq.matches;
                this.dirty = true;
            };
            apply();
            mq.addEventListener('change', apply);
            this.listeners.push(() => mq.removeEventListener('change', apply));
        }

        // the page's layout settles after load (grids reflow, images arrive): read what it holds again
        if (typeof ResizeObserver !== 'undefined') {
            const layout = new ResizeObserver(() => {
                this.markStale();
                this.dirty = true;
            });
            layout.observe(document.body);
            this.listeners.push(() => layout.disconnect());
        }

        // text wraps again once the page font has loaded
        if (document.fonts) {
            on(document.fonts as unknown as EventTarget, 'loadingdone', () => {
                this.markStale();
                this.dirty = true;
            });
            void document.fonts.ready.then(() => {
                this.markStale();
                this.dirty = true;
            });
        }

        on(
            window,
            'scroll',
            () => {
                this.lastScroll = this.lastActivity = performance.now();
            },
            {
                capture: true,
                passive: true,
            },
        );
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

                if (e.button !== 0) {
                    return;
                }

                const item = this.itemAt(e.target as HTMLElement | null);

                // as in the modal: pressing a control inside the sheet does not drag the sheet, and neither
                // does grabbing its scrollbar or pressing on its text (which is then selected, to be copied).
                // A control that is switched off does not answer a press.
                if (
                    item &&
                    !this.isSwitchedOff(item.el) &&
                    !(
                        item.sheet &&
                        (this.isControlOrScrollbar(item, e) ||
                            this.isOnText(item, e))
                    )
                ) {
                    this.press(item, e);
                }
            }) as never,
            { passive: true, capture: true },
        );
        on(
            window,
            'pointerup',
            ((e: PointerEvent) => {
                this.cursor.down = false;
                this.release(e);
            }) as never,
            { passive: true, capture: true },
        );
        on(
            window,
            'pointercancel',
            ((e: PointerEvent) => {
                this.cursor.down = false;
                this.release(e);
            }) as never,
            { passive: true },
        );
        // the last control pressed is where a modal that opens next blooms from
        on(
            window,
            'pointerdown',
            ((e: PointerEvent) => this.rememberTrigger(e)) as never,
            { capture: true, passive: true },
        );
        on(
            window,
            'keydown',
            ((e: KeyboardEvent) => {
                if (e.key !== ' ' && e.key !== 'Enter') {
                    return;
                }

                this.rememberTrigger(e);

                if (e.repeat) {
                    return;
                }

                // Space and Enter press a glass control just as a pointer does (as in the demo)
                const el = (e.target as HTMLElement | null)?.closest?.(
                    '[data-gl="ctl"], [data-gl-ov="ctl"]',
                ) as HTMLElement | null;
                const item = el && this.lookup.get(el);

                if (item?.draggable) {
                    this.pressKey(item);
                }
            }) as never,
            { capture: true },
        );
        on(
            window,
            'keyup',
            ((e: KeyboardEvent) => {
                const a = this.active;

                if (
                    (e.key === ' ' || e.key === 'Enter') &&
                    a?.st.down &&
                    a.st.sx === 0 &&
                    a.st.sy === 0
                ) {
                    a.st.down = false;
                    a.S.squash.v -= 0.5;
                    this.active = null;
                }
            }) as never,
            { capture: true },
        );
        // a drag that ended well outside the control cancels its click, as on iOS
        on(
            window,
            'click',
            ((e: MouseEvent) => {
                const item = this.itemAt(e.target as HTMLElement | null);

                if (item?.st.cancelled && e.detail !== 0) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                }

                if (item) {
                    item.st.cancelled = false;
                }
            }) as never,
            { capture: true },
        );
        on(window, 'dragstart', ((e: DragEvent) => {
            // never the browser's own link/image drag while a glass control or card is being held
            if (
                this.active?.st.down ||
                (e.target as HTMLElement | null)?.closest?.(
                    '[data-gl="ctl"], [data-gl-ov="ctl"], [data-gl-sheet]',
                )
            ) {
                e.preventDefault();
            }
        }) as never);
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
        this.pageHoled.forEach((e) => e.style.removeProperty('clip-path'));
        this.pageHoled.clear();
        this.pageHoles.clear();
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

    private active: Item | null = null;

    /**
     * The control or sheet a press belongs to: the nearest glass ancestor that is a control or a card. Small
     * glass parts inside a card (chips, rows, cells) do not take the press, so a table or card is always
     * handled as the one sheet it is.
     */
    private itemAt(target: HTMLElement | null): Item | undefined {
        for (let n = target; n; n = n.parentElement) {
            if (n.hasAttribute('data-gl') || n.hasAttribute('data-gl-ov')) {
                const item = this.lookup.get(n);

                if (item && (item.kind === 'ctl' || item.sheet)) {
                    return item;
                }
            }
        }

        return undefined;
    }
    /** the control that was pressed last: a modal that opens soon after blooms out of it */
    private trigger: {
        cx: number;
        cy: number;
        w: number;
        h: number;
        at: number;
    } | null = null;

    private rememberTrigger(e: Event) {
        const t = (e.target as HTMLElement | null)?.closest?.(
            "button, a, [role='button']",
        ) as HTMLElement | null;

        if (t) {
            const r = t.getBoundingClientRect();
            this.trigger = {
                cx: r.left + r.width / 2,
                cy: r.top + r.height / 2,
                w: r.width,
                h: r.height,
                at: performance.now(),
            };
        }
    }

    private beginEnter(item: Item, r: DOMRect) {
        void r;
        // The modal materialises where it stands: the glass is there first, slightly flattened, and settles round;
        // its contents come through the glass magnified and soft, then shrink and sharpen into place. It never
        // slides or grows out of a control.
        item.enter = {
            x: sp(),
            y: sp(),
            w: { x: 0.97, v: 0 },
            h: { x: 0.9, v: 0 },
            show: { x: 0, v: 0 },
            since: 0,
            kicked: true,
        };
        this.contentOrigin = new WeakMap();
        item.el.style.setProperty('scale', '0.97 0.9');
        item.dom.sx = 0.97;
        item.dom.sy = 0.9;
        item.dom.on = true;
        this.shapeContents(item.el, 0, 1.0);
    }

    /**
     * How the contents of a modal show through its glass. `shown` is 0 (not there) to 1 (clear); `lens` is 0 to 1,
     * how much the glass still magnifies them (they are drawn larger and stretched about the middle of the modal).
     */
    /** how much of the glass of the pieces inside a fading modal is still shown (this frame, and the next) */
    private leaveFade = 1;
    private leaveFadeNext = 1;

    private contentOrigin = new WeakMap<HTMLElement, string>();

    private shapeContents(el: HTMLElement, shown: number, lens: number) {
        const a = Math.min(Math.max(shown, 0), 1);
        const l = Math.min(Math.max(lens, 0), 1);

        for (const child of Array.from(el.children) as HTMLElement[]) {
            if (a >= 0.999 && l <= 0.001) {
                child.style.removeProperty('opacity');
                child.style.removeProperty('filter');
                child.style.removeProperty('transform');
                child.style.removeProperty('transform-origin');
                continue;
            }

            let origin = this.contentOrigin.get(child);

            if (!origin) {
                // read once, before anything is moved: the middle of the modal, in this child's own terms
                const box = el.getBoundingClientRect();
                const r = child.getBoundingClientRect();
                origin = `${(box.left + box.width / 2 - r.left).toFixed(1)}px ${(box.top + box.height / 2 - r.top).toFixed(1)}px`;
                this.contentOrigin.set(child, origin);
            }

            const sx = 1 + 0.5 * l * l;
            const sy = 1 + 0.9 * l * l;
            child.style.setProperty('opacity', a.toFixed(3));
            child.style.setProperty('filter', `blur(${(l * 7).toFixed(2)}px)`);
            child.style.setProperty('transform-origin', origin);
            child.style.setProperty(
                'transform',
                `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
            );
        }
    }

    private pressKey(item: Item) {
        const { st, S } = item;
        st.down = true;
        st.mx = st.my = st.sx = st.sy = 0;
        st.tapUntil = performance.now() + 260;
        st.cancelled = false;
        S.squash.v += 0.5;
        this.active = item;
    }

    private isSwitchedOff(el: HTMLElement) {
        return (
            (el as HTMLButtonElement).disabled === true ||
            el.getAttribute('aria-disabled') === 'true'
        );
    }

    /** Whether the press landed on a letter of the card's text (not beside it, not on the empty part of a line). */
    private isOnText(item: Item, e: PointerEvent) {
        const doc = document as Document & {
            caretPositionFromPoint?: (
                x: number,
                y: number,
            ) => { offsetNode: Node } | null;
        };
        const node = doc.caretPositionFromPoint
            ? doc.caretPositionFromPoint(e.clientX, e.clientY)?.offsetNode
            : document.caretRangeFromPoint?.(e.clientX, e.clientY)
                  ?.startContainer;

        if (
            !node ||
            node.nodeType !== Node.TEXT_NODE ||
            !(node.textContent ?? '').trim() ||
            !item.el.contains(node)
        ) {
            return false;
        }

        const range = document.createRange();
        range.selectNodeContents(node);

        for (const r of range.getClientRects()) {
            if (
                e.clientX >= r.left &&
                e.clientX <= r.right &&
                e.clientY >= r.top &&
                e.clientY <= r.bottom
            ) {
                return true;
            }
        }

        return false;
    }

    private isControlOrScrollbar(item: Item, e: PointerEvent) {
        const target = e.target as HTMLElement;

        // an interactive element INSIDE the card; a card that is itself a link or button still drags
        for (
            let n: HTMLElement | null = target;
            n && n !== item.el;
            n = n.parentElement
        ) {
            if (
                n.matches(
                    "button, a, input, textarea, select, label, summary, [role='button'], [role='option'], [contenteditable='true']",
                )
            ) {
                return true;
            }
        }

        // grabbing a scrollbar of the card must scroll, not drag
        const el = item.el;
        const r = el.getBoundingClientRect();

        return (
            (el.scrollHeight > el.clientHeight + 1 &&
                e.clientX > r.left + el.clientLeft + el.clientWidth) ||
            (el.scrollWidth > el.clientWidth + 1 &&
                e.clientY > r.top + el.clientTop + el.clientHeight)
        );
    }

    private press(item: Item, e: PointerEvent) {
        const { st, S, base } = item;
        st.down = true;
        st.id = e.pointerId;
        st.mx = e.clientX - base.cx;
        st.my = e.clientY - base.cy;
        st.sx = st.mx;
        st.sy = st.my;
        st.tapUntil = performance.now() + 260; // even a quick tap shows the full response
        st.cancelled = false;

        // (a card, and a modal, does not squash or swell when it is pressed: the project lead's order, 2026-12-31;
        // a button keeps its small press)
        if (!item.sheet) {
            S.squash.v += 0.5;
            S.slosh.v += (st.sx / Math.max(base.w, 1)) * 1.4;
        }

        this.active = item;
        // (nothing in the CMS can be dragged any more: the project lead's order, 2026-12-31; the press still answers)
    }

    private release(e: PointerEvent) {
        const item = this.active;

        if (!item || !item.st.down) {
            return;
        }

        const { st, S, base } = item;
        st.mx = e.clientX - base.cx;
        st.my = e.clientY - base.cy;
        st.cancelled =
            Math.abs(st.mx) > base.w / 2 + 20 ||
            Math.abs(st.my) > base.h / 2 + 20;

        if (item.sheet && Math.hypot(st.mx - st.sx, st.my - st.sy) > 12) {
            st.cancelled = true; // a drag only plays with the card; it is not a click
        }

        st.down = false;
        st.id = null;
        const h = base.h;
        const px = (S.pullX.x + S.bodyX.x) / h;
        const py = (S.pullY.x + S.bodyY.x * 2) / h;

        // after a drag the springs swing free from where it was held; a plain tap keeps its small bounce
        if (item.sheet) {
            // the modal: it swings free once it has been pulled more than a few pixels
            if (Math.hypot(S.pullX.x + S.bodyX.x, S.pullY.x + S.bodyY.x) > 6) {
                st.wobbleFrom = performance.now();
            }
        } else if (Math.hypot(px, py) > 0.08) {
            st.wobbleFrom = performance.now();
        } else {
            S.squash.v -= 0.5;
        }

        this.active = null;
    }

    private onMove(e: PointerEvent) {
        this.cursor.x = e.clientX;
        this.cursor.y = e.clientY;
        this.lastActivity = performance.now();

        if (this.active?.st.down) {
            const { st } = this.active;
            st.mx = e.clientX - this.active.base.cx;
            st.my = e.clientY - this.active.base.cy;
        }

        const sc = Math.max(this.view.w / 1600, this.view.h / 900);
        this.target.x = (e.clientX - (this.view.w - 1600 * sc) / 2) / sc;
        this.target.y = (e.clientY - (this.view.h - 900 * sc) / 2) / sc;
        this.target.s = 1;

        if (this.pointer.s < 0.01) {
            this.pointer.x = this.target.x;
            this.pointer.y = this.target.y;
        }
    }

    /** the canvas was given a new size, which empties it: it is drawn again in the very next frame */
    private wiped = false;

    private resize() {
        const { gl } = this;
        const w = window.innerWidth;
        const h = window.innerHeight;
        // The rim of the glass is about a pixel wide, so it needs the screen's own sharpness. Only the pieces cost
        // anything to draw, not the empty canvas between them.
        const dpr =
            Math.min(
                window.devicePixelRatio || 1,
                1.5,
                Math.sqrt(2600000 / (w * h || 1)),
            ) * this.quality;
        this.view = { w, h, dpr };
        this.over = this.overlay ? 0 : OVERSCAN;
        const full = h + this.over * 2;
        const pw = Math.max(1, Math.round(w * dpr));
        const ph = Math.max(1, Math.round(full * dpr));
        this.canvas.width = pw;
        this.canvas.height = ph;
        this.wiped = true;
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${full}px`;
        // the waves are soft, so they are drawn at a smaller size and stretched: much cheaper per frame
        const soft = Math.min(1, Math.sqrt(600000 / (w * h || 1)));
        this.waveW = Math.min(
            pw,
            Math.max(1, Math.round(w * soft * WAVE_SCALE)),
        );
        this.waveH = Math.min(
            ph,
            Math.max(1, Math.round(h * soft * WAVE_SCALE)),
        );

        if (this.waveCanvas) {
            this.waveCanvas.width = this.waveW;
            this.waveCanvas.height = this.waveH;
        }

        gl.bindTexture(gl.TEXTURE_2D, this.target2);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            this.waveW,
            this.waveH,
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
        // the blurred copies of the waves the sheet glass looks through (each a quarter of the one before)
        const so = this.soft;
        so.wA = Math.max(2, Math.round(this.waveW / 4));
        so.hA = Math.max(2, Math.round(this.waveH / 4));
        so.wB = Math.max(2, Math.round(so.wA / 4));
        so.hB = Math.max(2, Math.round(so.hA / 4));

        for (const [tex, fbo, tw, th] of [
            [so.texA, so.fboA, so.wA, so.hA],
            [so.texB, so.fboB, so.wB, so.hB],
        ] as const) {
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                tw,
                th,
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

            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(
                gl.FRAMEBUFFER,
                gl.COLOR_ATTACHMENT0,
                gl.TEXTURE_2D,
                tex,
                0,
            );
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.dirty = true;
    }

    // ---- which elements are glass ----
    private queueScan() {
        clearTimeout(this.scanTimer);
        // not while a card is being held, and never more often than needed: a scan reads every candidate's style
        this.scanTimer = window.setTimeout(
            () => (this.active ? this.queueScan() : this.scan()),
            this.active ? 300 : 150,
        );
    }

    /**
     * The lines of a text node, each with the box it occupies, so every line can be drawn in its own place.
     * The browser's own line boxes decide how many lines there are; each character is then given to the line
     * it sits on, so the text of a line is always exactly what the page shows on it.
     */
    private textLines(
        t: Text,
        range: Range,
    ): { text: string; rect: DOMRect }[] {
        const str = t.textContent ?? '';
        range.selectNodeContents(t);

        // the browser's line boxes, merged when they sit on the same line
        const lines: {
            top: number;
            bottom: number;
            left: number;
            right: number;
        }[] = [];

        for (const r of Array.from(range.getClientRects())) {
            if (r.width < 0.5 || r.height < 0.5) {
                continue;
            }

            const mid = (r.top + r.bottom) / 2;
            const hit = lines.find(
                (l) =>
                    mid > l.top - r.height * 0.1 &&
                    mid < l.bottom + r.height * 0.1,
            );

            if (hit) {
                hit.top = Math.min(hit.top, r.top);
                hit.bottom = Math.max(hit.bottom, r.bottom);
                hit.left = Math.min(hit.left, r.left);
                hit.right = Math.max(hit.right, r.right);
            } else {
                lines.push({
                    top: r.top,
                    bottom: r.bottom,
                    left: r.left,
                    right: r.right,
                });
            }
        }

        if (lines.length === 0) {
            return [];
        }

        const box = (l: (typeof lines)[number]) =>
            new DOMRect(l.left, l.top, l.right - l.left, l.bottom - l.top);

        if (lines.length === 1) {
            return [{ text: str, rect: box(lines[0]) }];
        }

        // several lines: every visible character belongs to the line whose box holds its centre
        lines.sort((x, y) => x.top - y.top);
        const parts: string[] = lines.map(() => '');
        const limit = Math.min(str.length, 1500);
        let current = 0;

        for (let i = 0; i < limit; i++) {
            if (/\s/.test(str[i])) {
                if (parts[current] !== '') {
                    parts[current] += ' ';
                }

                continue;
            }

            range.setStart(t, i);
            range.setEnd(t, i + 1);
            const cr = range.getBoundingClientRect();

            if (cr.width === 0 && cr.height === 0) {
                continue;
            }

            const mid = (cr.top + cr.bottom) / 2;
            let best = current;
            let bestDist = Infinity;

            lines.forEach((l, k) => {
                const d = Math.abs(mid - (l.top + l.bottom) / 2);

                if (d < bestDist) {
                    bestDist = d;
                    best = k;
                }
            });
            current = best;
            parts[current] += str[i];
        }

        return lines.map((l, k) => ({ text: parts[k], rect: box(l) }));
    }

    /** Whether an element is really on screen (not hidden, not inside a collapsed section). */
    private isShown(el: Element): boolean {
        if (el.closest('details:not([open])') && !el.closest('summary')) {
            return false;
        }

        const e = el as Element & {
            checkVisibility?: (o?: { visibilityProperty?: boolean }) => boolean;
        };

        return e.checkVisibility
            ? e.checkVisibility({ visibilityProperty: true })
            : true;
    }

    /**
     * Everything visible inside a root, as marks: coloured areas (with their corner radius), icons (as the real
     * svg) and every line of text (as the real string in its real font and colour). This is what a glossy border
     * would literally mirror, so nothing is blurred, boosted or approximated by a bar.
     */
    private collectMarks(
        root: Element,
        belongs: (n: Element) => boolean,
        emit: (
            x: number,
            y: number,
            w: number,
            h: number,
            look: MarkLook,
        ) => void,
        skipBig: { w: number; h: number } | null,
    ) {
        const nodes = root.querySelectorAll<HTMLElement>('*');
        const limit = Math.min(nodes.length, 260);
        // the loading veil comes and goes over the page: a picture taken while it fades would keep its bars on the
        // glass after it has gone
        const veil = root.querySelector('.cms-spinner-veil');
        let svgs = 0;
        // what has been scrolled out of its own box (old chat messages) is not on the page: the glass must not
        // show it, or it turns up as dark marks under buttons far away from that box
        const boxes = new Map<Element, DOMRect | null>();
        const scrollBox = (el: Element | null): DOMRect | null => {
            if (!el || el === document.body) {
                return null;
            }

            let found = boxes.get(el);

            if (found === undefined) {
                found = /auto|scroll/.test(getComputedStyle(el).overflowY)
                    ? el.getBoundingClientRect()
                    : scrollBox(el.parentElement);
                boxes.set(el, found);
            }

            return found;
        };
        const scrolledAway = (el: Element, r: DOMRect) => {
            const b = scrollBox(el);
            const mid = r.top + r.height / 2;

            return b !== null && (mid < b.top || mid > b.bottom);
        };

        for (let i = 0; i < limit; i++) {
            const n = nodes[i];

            if (!belongs(n) || !this.isShown(n) || veil?.contains(n)) {
                continue;
            }

            const nr = n.getBoundingClientRect();

            if (
                nr.width < 2 ||
                nr.height < 2 ||
                scrolledAway(n.parentElement ?? n, nr)
            ) {
                continue;
            }

            if (
                skipBig &&
                nr.width > skipBig.w * 0.9 &&
                nr.height > skipBig.h * 0.9
            ) {
                continue;
            }

            const cs = getComputedStyle(n);

            if (n.tagName.toLowerCase() === 'svg') {
                if (svgs++ < 14) {
                    const clone = n.cloneNode(true) as SVGElement;
                    clone.setAttribute('width', String(nr.width));
                    clone.setAttribute('height', String(nr.height));
                    let xml = new XMLSerializer()
                        .serializeToString(clone)
                        .replace(/currentColor/g, cs.color);

                    if (!xml.includes('xmlns=')) {
                        xml = xml.replace(
                            '<svg',
                            '<svg xmlns="http://www.w3.org/2000/svg"',
                        );
                    }

                    emit(nr.left, nr.top, nr.width, nr.height, {
                        c: cs.color,
                        a: 1,
                        svg: xml,
                        el: n,
                    });
                }

                continue;
            }

            const ba = alphaOf(cs.backgroundColor);

            if (ba > 0.03) {
                emit(nr.left, nr.top, nr.width, nr.height, {
                    c: cs.backgroundColor,
                    a: ba,
                    el: n,
                    r: Math.min(
                        parseFloat(cs.borderTopLeftRadius) || 0,
                        nr.height / 2,
                    ),
                });
            }
        }

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        let lines = 0;

        while (walker.nextNode() && lines < 240) {
            const t = walker.currentNode as Text;
            const parent = t.parentElement;

            if (
                !parent ||
                !(t.textContent ?? '').trim() ||
                // text for screen readers only is not on the page, so the glass must not show it
                parent.closest('.sr-only') ||
                // phone card tables keep their headings for screen readers only (11-shell.css)
                (parent.closest('thead')?.clientHeight ?? 9) <= 1 ||
                !belongs(parent) ||
                !this.isShown(parent)
            ) {
                continue;
            }

            const cs = getComputedStyle(parent);

            if (cs.visibility === 'hidden' || cs.display === 'none') {
                continue;
            }

            const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const upper = cs.textTransform === 'uppercase';

            for (const line of this.textLines(t, range)) {
                let text = line.text.replace(/\s+/g, ' ').trim();

                if (
                    text === '' ||
                    line.rect.width < 2 ||
                    line.rect.height < 2 ||
                    scrolledAway(parent, line.rect)
                ) {
                    continue;
                }

                if (upper) {
                    text = text.toUpperCase();
                }

                let width = line.rect.width;

                // a name cut off with "…" ends at its box: the hidden rest must not show under the next glass piece
                if (
                    cs.textOverflow === 'ellipsis' &&
                    parent.scrollWidth > parent.clientWidth
                ) {
                    const shown = parent.clientWidth / parent.scrollWidth;
                    text = text.slice(0, Math.floor(text.length * shown));
                    width *= shown;
                }

                emit(line.rect.left, line.rect.top, width, line.rect.height, {
                    c: cs.color,
                    a: 1,
                    t: text,
                    el: parent,
                    f: font,
                    ls:
                        cs.letterSpacing === 'normal'
                            ? undefined
                            : cs.letterSpacing,
                });
                lines++;
            }
        }
    }

    private captureSpots(item: Item, r: DOMRect): Spot[] {
        const spots: Spot[] = [];
        const sx = item.dom.sx || 1;
        const sy = item.dom.sy || 1;

        this.collectMarks(
            item.el,
            (n) => n.closest('[data-gl]') === item.el,
            (x, y, w, h, look) => {
                spots.push({
                    ...look,
                    dx: (x - r.left) / sx,
                    dy: (y - r.top) / sy,
                    dw: w / sx,
                    dh: h / sy,
                });
            },
            { w: r.width, h: r.height },
        );

        return spots;
    }

    /** Text and coloured areas of the page that sit outside every glass piece, in page coordinates. */
    private capturePage(): PageSpot[] {
        const root = document.querySelector('main') ?? document.body;
        const spots: PageSpot[] = [];
        const sx = window.scrollX;
        const sy = window.scrollY;

        this.collectMarks(
            root,
            (n) => !n.closest('[data-gl]'),
            (x, y, w, h, look) => {
                if (w <= window.innerWidth * 0.9) {
                    spots.push({ ...look, x: x + sx, y: y + sy, w, h });
                }
            },
            null,
        );

        return spots;
    }

    /**
     * Back to front: pieces at rest, then pieces that are only reacting (leaning, settling), and last the one
     * being held. A reacting neighbour must never be painted over the held piece, or its glass would cover the
     * held piece's border and everything seen through it.
     */
    private paintOrder(): Item[] {
        const held = (i: Item) => i.el.hasAttribute('data-gl-lift');
        const own = (i: Item) => (held(i) ? 2 : i.dom.on ? 1 : 0);
        const rank = new Map<Item, number>();
        const depth = new Map<Item, number>();

        // A piece is painted at least as late as every glass piece it sits inside, and always after them: a card
        // that is reacting (the pointer is somewhere over it) must never be painted over the buttons it holds,
        // which would hide their glass.
        for (const item of this.items) {
            let r = own(item);
            let d = 0;

            for (
                let n = item.el.parentElement;
                n && n !== this.root;
                n = n.parentElement
            ) {
                const up = this.lookup.get(n);

                if (up) {
                    r = Math.max(r, own(up));
                    d++;
                }
            }

            rank.set(item, r);
            depth.set(item, d);
        }

        return this.items
            .map((item, index) => ({ item, index }))
            .sort(
                (a, b) =>
                    (rank.get(a.item) ?? 0) - (rank.get(b.item) ?? 0) ||
                    (depth.get(a.item) ?? 0) - (depth.get(b.item) ?? 0) ||
                    a.index - b.index,
            )
            .map((x) => x.item);
    }

    private svgImages = new Map<string, HTMLImageElement>();

    private svgImage(xml: string): HTMLImageElement {
        let img = this.svgImages.get(xml);

        if (!img) {
            img = new Image();
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
            this.svgImages.set(xml, img);
        }

        return img;
    }

    /** Paint one mark into the picture a lens looks through. */
    private paintMark(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        m: MarkLook,
        sx = 1,
        sy = 1,
    ) {
        ctx.globalAlpha = m.a;

        if (m.t && m.f) {
            // a piece that is being stretched while it is held scales its text with it
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sx, sy);
            ctx.font = m.f;
            ctx.fillStyle = m.c;
            ctx.textBaseline = 'middle';
            (ctx as unknown as { letterSpacing: string }).letterSpacing =
                m.ls ?? '0px';
            ctx.fillText(m.t, 0, h / sy / 2);
            ctx.restore();

            return;
        }

        if (m.svg) {
            const img = this.svgImage(m.svg);

            if (img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, x, y, w, h);
            }

            return;
        }

        ctx.fillStyle = m.c;

        if (m.r && m.r > 0) {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, m.r);
            ctx.fill();
        } else {
            ctx.fillRect(x, y, w, h);
        }
    }

    /**
     * Keep every piece's marks up to date and note where each piece is this frame. Marks are read again
     * when the page, fonts or a piece's size change, and now and then, never from an empty read.
     */
    private refreshMarks(view: { w: number; h: number }, ordered: Item[]) {
        const now = performance.now();
        // reading the page takes several milliseconds: never in the middle of a scroll, only just after it
        const scrolling = now - this.lastScroll < SCROLL_REST || this.quiet();

        // the page itself: text and coloured areas that are not inside any glass piece
        if (
            !this.pageSpots ||
            (!scrolling &&
                ((this.pageSpotsAt < this.marksStaleAt &&
                    now - this.marksStaleAt > 150) ||
                    (now < this.settleUntil && now - this.pageSpotsAt > 120) ||
                    (!this.active && now - this.pageSpotsAt > 4000)))
        ) {
            this.pageSpots = this.capturePage();
            this.pageSpotsAt = now;
        }

        for (const item of ordered) {
            item.rect = undefined;

            if (!item.el.isConnected) {
                continue;
            }

            const r = item.el.getBoundingClientRect();

            if (
                r.width < 4 ||
                r.height < 4 ||
                r.bottom < -MARKS_REACH ||
                r.top > view.h + MARKS_REACH ||
                r.right < 0 ||
                r.left > view.w ||
                (r.width > view.w * 0.92 && r.height > view.h * 0.7)
            ) {
                continue;
            }

            const age = now - (item.spotsAt ?? 0);
            const isx = item.dom.sx || 1;
            const isy = item.dom.sy || 1;
            const resized =
                !!item.capSize &&
                (Math.abs(r.width / isx - item.capSize.w) > 1.5 ||
                    Math.abs(r.height / isy - item.capSize.h) > 1.5);

            if (
                !item.spots ||
                (resized && !scrolling) ||
                (!scrolling &&
                    (((item.spotsAt ?? 0) < this.marksStaleAt &&
                        now - this.marksStaleAt > 150) ||
                        (now < this.settleUntil && age > 120) ||
                        (item.spots.length === 0 && age > 300) ||
                        (!this.active && age > 4000)))
            ) {
                const captured = this.captureSpots(item, r);

                // an empty read (an element caught between two states) never replaces a good one
                if (captured.length > 0 || !item.spots) {
                    item.spots = captured;
                }

                item.spotsAt = now;
                item.capSize = { w: r.width / isx, h: r.height / isy };
            }

            item.rect = {
                l: r.left,
                t: r.top,
                w: r.width,
                h: r.height,
                sx: isx,
                sy: isy,
            };
        }
    }

    /**
     * Paint the page into a canvas: the page's own text, then every piece's marks back to front. `upTo` keeps
     * only the pieces painted before that index (the ones beneath), and `skip` leaves some pieces out.
     */
    private paintScene(
        ctx: CanvasRenderingContext2D,
        ordered: Item[],
        upTo: number,
        skip: Set<Item> | null,
        area: {
            x0: number;
            y0: number;
            x1: number;
            y1: number;
            over?: DOMRect;
        },
    ) {
        const o = area.over;
        const onTop = (x: number, y: number, w: number, h: number) =>
            !!o &&
            x >= o.left &&
            y >= o.top &&
            x + w <= o.right &&
            y + h <= o.bottom;

        for (const sp of this.pageSpots ?? []) {
            const x = sp.x - window.scrollX;
            const y = sp.y - window.scrollY;

            if (
                y + sp.h < area.y0 ||
                y > area.y1 ||
                x + sp.w < area.x0 ||
                x > area.x1 ||
                onTop(x, y, sp.w, sp.h)
            ) {
                continue;
            }

            this.paintMark(ctx, x, y, sp.w, sp.h, sp);
        }

        for (let k = 0; k < upTo; k++) {
            const item = ordered[k];

            if (!item.rect || !item.spots || skip?.has(item)) {
                continue;
            }

            const rc = item.rect;

            for (const sp of item.spots) {
                const left = rc.l + sp.dx * rc.sx;
                const top = rc.t + sp.dy * rc.sy;

                if (
                    top + sp.dh * rc.sy < area.y0 ||
                    top > area.y1 ||
                    left + sp.dw * rc.sx < area.x0 ||
                    left > area.x1 ||
                    onTop(left, top, sp.dw * rc.sx, sp.dh * rc.sy)
                ) {
                    continue;
                }

                this.paintMark(
                    ctx,
                    left,
                    top,
                    sp.dw * rc.sx,
                    sp.dh * rc.sy,
                    sp,
                    rc.sx,
                    rc.sy,
                );
            }
        }

        ctx.globalAlpha = 1;
    }

    /**
     * What lies under a piece: the pieces painted before it whose marks reach into its box, and whether any of
     * the page's own marks do.
     */
    /**
     * How bright the ground under a control is, 0 (black) to 1 (white): what is painted at three points across it,
     * looking through glass (see-through) down to the first solid colour, picture or video. Null when it is only
     * the page's light background.
     */
    private groundLum(piece: Item, r: DOMRect): number | null {
        const total: number[] = [];

        for (const fx of [0.2, 0.5, 0.8]) {
            const x = r.left + r.width * fx;
            const y = r.top + r.height / 2;

            if (x < 0 || y < 0 || x > this.view.w || y > this.view.h) {
                continue;
            }

            for (const el of document.elementsFromPoint(x, y)) {
                if (el === piece.el || piece.el.contains(el)) {
                    continue;
                }

                if (
                    el instanceof HTMLImageElement ||
                    el instanceof HTMLVideoElement
                ) {
                    const l = mediaLum(el);

                    if (l !== null) {
                        total.push(l);
                    }

                    break;
                }

                const lum = lumOf(getComputedStyle(el).backgroundColor);

                if (lum && lum.a >= 0.6) {
                    total.push(lum.l);

                    break;
                }
            }
        }

        return total.length
            ? total.reduce((a, b) => a + b, 0) / total.length
            : null;
    }

    /**
     * How much text and icon lies in the zone a piece's shadow falls on (its own width, down to a little below it):
     * 0 over plain ground, 1 over a block of text. Marks of the page and of the pieces below it both count.
     */
    private busyUnder(piece: Item, r: DOMRect, ordered: Item[], index: number) {
        const x0 = r.left - 6;
        const x1 = r.right + 6;
        const y0 = r.top;
        const y1 = r.bottom + Math.min(r.height, 28) * 0.9;
        const zone = Math.max((x1 - x0) * (y1 - y0), 1);
        let area = 0;
        const add = (ax: number, ay: number, aw: number, ah: number) => {
            const w = Math.min(ax + aw, x1) - Math.max(ax, x0);
            const h = Math.min(ay + ah, y1) - Math.max(ay, y0);

            if (w > 0 && h > 0) {
                area += w * h;
            }
        };

        for (const sp of this.pageSpots ?? []) {
            if (sp.t || sp.svg) {
                add(sp.x - window.scrollX, sp.y - window.scrollY, sp.w, sp.h);
            }
        }

        for (let k = 0; k < index; k++) {
            const lower = ordered[k];

            if (
                lower === piece ||
                !lower.rect ||
                !lower.spots ||
                piece.el.contains(lower.el)
            ) {
                continue;
            }

            const lr = lower.rect;

            for (const sp of lower.spots) {
                if (sp.t || sp.svg) {
                    add(
                        lr.l + sp.dx * lr.sx,
                        lr.t + sp.dy * lr.sy,
                        sp.dw * lr.sx,
                        sp.dh * lr.sy,
                    );
                }
            }
        }

        return Math.min(area / (zone * 0.2), 1);
    }

    private underPiece(
        piece: Item,
        r: DOMRect,
        ordered: Item[],
        index: number,
    ) {
        const x0 = r.left - 2;
        const x1 = r.right + 2;
        const y0 = r.top - 2;
        const y1 = r.bottom + 2;
        const hit = (ax: number, ay: number, aw: number, ah: number) =>
            ax < x1 && ax + aw > x0 && ay < y1 && ay + ah > y0;
        const items: Item[] = [];
        let page = false;

        for (let k = 0; k < index; k++) {
            const lower = ordered[k];

            if (
                lower === piece ||
                !lower.rect ||
                !lower.spots ||
                piece.el.contains(lower.el) ||
                // a card the piece sits inside is not "under" it: cutting a hole in the card would cut the piece's
                // own contents out too (the icon of a button in a hovered table row)
                lower.el.contains(piece.el)
            ) {
                continue;
            }

            const lr = lower.rect;

            if (!hit(lr.l, lr.t, lr.w, lr.h)) {
                continue;
            }

            for (const sp of lower.spots) {
                if (
                    hit(
                        lr.l + sp.dx * lr.sx,
                        lr.t + sp.dy * lr.sy,
                        sp.dw * lr.sx,
                        sp.dh * lr.sy,
                    )
                ) {
                    items.push(lower);

                    break;
                }
            }
        }

        for (const sp of this.pageSpots ?? []) {
            if (hit(sp.x - window.scrollX, sp.y - window.scrollY, sp.w, sp.h)) {
                page = true;

                break;
            }
        }

        return { items, page };
    }

    /**
     * The scene the lens of one piece bends: everything under it, drawn sharp, without the piece's own
     * contents (those are on top of it already and would show twice). Only the area around the piece is painted.
     */
    private buildLens(
        view: { w: number; h: number },
        ordered: Item[],
        index: number,
        piece: Item,
        r: DOMRect,
    ): [number, number, number, number] {
        const gl = this.gl;
        const ln = this.lens;
        const reach = 90;
        const x0 = Math.max(Math.floor(r.left - reach), 0);
        const y0 = Math.max(Math.floor(r.top - reach), 0);
        const w = Math.max(
            2,
            Math.min(Math.ceil(r.right + reach), view.w) - x0,
        );
        const h = Math.max(
            2,
            Math.min(Math.ceil(r.bottom + reach), view.h) - y0,
        );
        const scale = Math.min(1, 2048 / Math.max(w, h));

        // (setting the size also clears it)
        ln.canvas.width = Math.ceil(w * scale);
        ln.canvas.height = Math.ceil(h * scale);

        const skip = new Set(ordered.filter((i) => piece.el.contains(i.el)));
        const ctx = ln.ctx;
        ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
        this.paintScene(ctx, ordered, index, skip, {
            x0,
            y0,
            x1: x0 + w,
            y1: y0 + h,
            // what lies wholly inside a field is on top of it (its calendar or search icon), not under it
            over: piece.el.matches('input, textarea') ? r : undefined,
        });
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, ln.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            ln.canvas,
        );
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.activeTexture(gl.TEXTURE0);

        return [x0, y0, ln.canvas.width / scale, ln.canvas.height / scale];
    }

    /**
     * Under a piece the page's own text would show through next to the lens's bent copy of it. So the lower
     * piece is cut open where the piece above sits; the lens draws that part instead.
     */
    /** Finds the page text under a held piece and queues a hole in each such element. */
    private holePageText(piece: Item, r: DOMRect) {
        const radius = piece.radius * (piece.dom.sx || 1);

        for (const sp of this.pageSpots ?? []) {
            if (
                !(sp.t || sp.svg || sp.r !== undefined) ||
                !sp.el ||
                !sp.el.isConnected ||
                sp.el.contains(piece.el)
            ) {
                continue;
            }

            const x = sp.x - window.scrollX;
            const y = sp.y - window.scrollY;

            if (
                x < r.right &&
                x + sp.w > r.left &&
                y < r.bottom &&
                y + sp.h > r.top &&
                !piece.el.contains(sp.el)
            ) {
                this.pageHoles.set(sp.el as HTMLElement, [
                    {
                        x: r.left,
                        y: r.top,
                        w: r.width,
                        h: r.height,
                        r: radius,
                    },
                ]);
            }
        }
    }

    private applyHoles() {
        const next = new Set<Item>();

        for (const [lower, holes] of this.pendingHoles) {
            const rc = lower.rect;

            if (!rc) {
                continue;
            }

            const W = rc.w / rc.sx;
            const H = rc.h / rc.sy;
            let d = `M0 0H${W.toFixed(1)}V${H.toFixed(1)}H0Z`;

            for (const hole of holes) {
                const x = (hole.x - rc.l) / rc.sx;
                const y = (hole.y - rc.t) / rc.sy;
                const w = hole.w / rc.sx;
                const h = hole.h / rc.sy;
                const k = Math.max(0, Math.min(hole.r / rc.sx, w / 2, h / 2));
                d += `M${(x + k).toFixed(1)} ${y.toFixed(1)}H${(x + w - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + w).toFixed(1)} ${(y + k).toFixed(1)}V${(y + h - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + w - k).toFixed(1)} ${(y + h).toFixed(1)}H${(x + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${(y + h - k).toFixed(1)}V${(y + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + k).toFixed(1)} ${y.toFixed(1)}Z`;
            }

            lower.el.style.setProperty('clip-path', `path(evenodd, "${d}")`);
            lower.el.setAttribute('data-gl-hole', '');
            next.add(lower);
        }

        for (const lower of this.holed) {
            if (!next.has(lower)) {
                lower.el.style.removeProperty('clip-path');
                lower.el.removeAttribute('data-gl-hole');
            }
        }

        this.holed = next;
        this.pendingHoles.clear();

        // the page's own text under a held card
        const nextText = new Set<HTMLElement>();

        for (const [e, holes] of this.pageHoles) {
            const er = e.getBoundingClientRect();
            let d = 'M-4000 -4000H4000V4000H-4000Z';

            for (const hole of holes) {
                const x = hole.x - er.left;
                const y = hole.y - er.top;
                const k = Math.max(0, Math.min(hole.r, hole.w / 2, hole.h / 2));
                d += `M${(x + k).toFixed(1)} ${y.toFixed(1)}H${(x + hole.w - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + hole.w).toFixed(1)} ${(y + k).toFixed(1)}V${(y + hole.h - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + hole.w - k).toFixed(1)} ${(y + hole.h).toFixed(1)}H${(x + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${(y + hole.h - k).toFixed(1)}V${(y + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + k).toFixed(1)} ${y.toFixed(1)}Z`;
            }

            e.style.setProperty('clip-path', `path(evenodd, "${d}")`);
            nextText.add(e);
        }

        for (const e of this.pageHoled) {
            if (!nextText.has(e)) {
                e.style.removeProperty('clip-path');
            }
        }

        this.pageHoled = nextText;
        this.pageHoles.clear();
    }

    /**
     * A card or control that is held and moved over another one. The glass is drawn on the canvas under the
     * page, so whatever the lower card holds (its text and fields) would stay sharp on top of it. While lifted
     * the element frosts what is behind it, as Apple's glass does: the lower content blurs and softens, and
     * the element sits above its neighbours even when it has no position of its own.
     */
    /**
     * A raised z-index only counts inside its own stacking context. A card in a grid is often wrapped (a
     * transform, an animation wrapper), and every wrapper is painted in page order, so the cards in later
     * wrappers would paint over a card that is being held. While it is held, its wrappers are raised with it.
     */
    private raiseWrappers(el: HTMLElement) {
        const stop = el.closest('main') ?? document.body;
        let node = el.parentElement;

        while (node && node !== stop && node !== document.body) {
            const prev = {
                z: node.style.getPropertyValue('z-index'),
                pos: node.style.getPropertyValue('position'),
            };
            this.raised.set(node, prev);

            if (getComputedStyle(node).position === 'static') {
                node.style.setProperty('position', 'relative');
            }

            node.style.setProperty('z-index', Z_HELD);
            node = node.parentElement;
        }
    }

    private lowerWrappers() {
        for (const [node, prev] of this.raised) {
            if (prev.z) {
                node.style.setProperty('z-index', prev.z);
            } else {
                node.style.removeProperty('z-index');
            }

            if (prev.pos) {
                node.style.setProperty('position', prev.pos);
            } else {
                node.style.removeProperty('position');
            }
        }

        this.raised.clear();
    }

    private frost(el: HTMLElement, lift: number) {
        if (this.overlay) {
            return;
        }

        const on = el.hasAttribute('data-gl-lift');

        if (!on && lift > 10) {
            el.setAttribute('data-gl-lift', '');
            this.raiseWrappers(el);

            // z-index only counts on a positioned element
            if (getComputedStyle(el).position === 'static') {
                el.style.setProperty('position', 'relative');
                el.setAttribute('data-gl-lift-pos', '');
            }
        } else if (on && lift < 3) {
            el.removeAttribute('data-gl-lift');
            this.lowerWrappers();

            if (el.hasAttribute('data-gl-lift-pos')) {
                el.style.removeProperty('position');
                el.removeAttribute('data-gl-lift-pos');
            }
        }
    }

    private tag(el: HTMLElement, kind: 'ctl' | 'panel') {
        if (this.overlay) {
            // modals keep their CSS glass body; only the edges are drawn on top, and the control can still be dragged
            el.setAttribute('data-gl-ov', kind);

            return;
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
            el.removeAttribute('data-gl-ov');
            el.style.removeProperty('translate');
            el.style.removeProperty('scale');

            return;
        }

        el.removeAttribute('data-gl');
        el.removeAttribute('data-gl-dark');
        el.removeAttribute('data-gl-lift');

        // everything the layer did to the piece while it was alive: a piece can leave in the middle of a press (a
        // dropdown's field steps aside as its panel opens), and must not keep the press's size, blur or fade
        for (const prop of [
            'background',
            'box-shadow',
            'backdrop-filter',
            '-webkit-backdrop-filter',
            'translate',
            'scale',
            'transform',
            'filter',
            'mask-image',
            '-webkit-mask-image',
            'z-index',
            'will-change',
        ]) {
            el.style.removeProperty(prop);
        }

        if (this.active?.el === el) {
            this.active = null;
        }
    }

    private scan() {
        const found = new Set<HTMLElement>();
        const list: Item[] = [];
        const nodes = this.root.querySelectorAll<HTMLElement>(
            this.overlay
                ? `${CONTROLS}, ${PANELS}, ${GENERIC}, a[href], [role='dialog'], [aria-modal='true']`
                : `${CONTROLS}, ${PANELS}, ${GENERIC}, a[href]`,
        );

        // With two dialogs open (a lock screen or a confirmation over a form), only the top one is drawn on the
        // overlay canvas, which sits above every dialog's backdrop: the one underneath keeps its CSS glass so the top
        // dialog's backdrop dims and blurs it like the rest of the page.
        let topDialog: Element | null = null;

        if (this.overlay) {
            const all = document.querySelectorAll("[role='dialog']");
            topDialog = all.length > 1 ? all[all.length - 1] : null;
        }

        for (const el of nodes) {
            if (
                topDialog &&
                el !== topDialog &&
                !topDialog.contains(el) &&
                (el.closest("[role='dialog']") || el.matches("[role='dialog']"))
            ) {
                continue;
            }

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

            // the parts of a table (rows, cells) are not glass of their own: the table's panel is the sheet
            if (
                /^(TR|TD|TH|THEAD|TBODY|TFOOT|TABLE|CAPTION)$/.test(el.tagName)
            ) {
                continue;
            }

            const inModal = !!el.closest(MODAL);

            if (
                el.matches(SKIP) ||
                inModal !== this.overlay ||
                el.closest('.cms-wave-bg, .cms-glass-layer') ||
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

            // a generic bordered shape only counts as a card when it is card-sized (not a chip or badge)
            if (
                el.matches(GENERIC) &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches("[role='dialog'], [aria-modal='true']") &&
                (r.width < 140 || r.height < 64)
            ) {
                continue;
            }

            const cs = getComputedStyle(el);

            // a plain link is only a control when it stands on its own (not a word inside a sentence)
            if (
                el.tagName === 'A' &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                (cs.display === 'inline' || r.width < 24 || r.height < 20)
            ) {
                continue;
            }

            // a link that is only text (no padding, no rounded shape of its own, such as "Open" in a table row) is
            // not a glass control: it would only leave a square of glass behind the words
            if (
                el.tagName === 'A' &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                !el.hasAttribute('data-gl-sheet') &&
                (parseFloat(cs.paddingLeft) || 0) < 2 &&
                (parseFloat(cs.paddingTop) || 0) < 2 &&
                (parseFloat(cs.borderTopLeftRadius) || 0) < 2
            ) {
                continue;
            }

            // (also inside a closed <details>: the browser keeps laying those out, so without this their glass
            // stays drawn under the collapsed section)
            if (
                cs.display === 'none' ||
                cs.visibility === 'hidden' ||
                !this.isShown(el)
            ) {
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

            // any link that stands on its own (not a word inside a sentence) is a control like a button
            const linkControl =
                el.tagName === 'A' &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                cs.display !== 'inline' &&
                r.height < 64;
            const kind: 'ctl' | 'panel' =
                el.matches(CONTROLS) || linkControl ? 'ctl' : 'panel';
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
                // buttons and links can be pressed and dragged like the demo's droplet; fields and panels only light up
                sheet: el.hasAttribute('data-gl-sheet'),
                draggable:
                    el.hasAttribute('data-gl-sheet') ||
                    (kind === 'ctl' &&
                        el.matches("button, a, [role='button']")),
                S: newSprings(),
                st: { ...newState(), over: el.matches(':hover') },
                base: { cx: 0, cy: 0, w: 1, h: 1 },
                dom: { tx: 0, ty: 0, sx: 1, sy: 1, on: false },
            };
            item.kind = kind;
            item.radius = radius;
            const tv = cs.getPropertyValue('--gl-tint').trim().split(/\s+/);

            // The tint fades in and out (see tintK where it is drawn): a chosen tab turns blue smoothly. When the tint is
            // taken away its colour is kept, so it can fade out instead of vanishing.
            if (tv.length === 3 && tv.every((n) => n !== '' && !isNaN(+n))) {
                item.tint = [+tv[0] / 255, +tv[1] / 255, +tv[2] / 255, 0.92];
                item.tintGoal = 1;
            } else {
                item.tintGoal = 0;
            }

            // (a piece seen for the first time shows its tint at once: only a change is faded)
            item.tintK ??= item.tintGoal;
            item.clips = clips;
            // Cards, table panels and modals behave like the demo's modal sheet. Page-level wrappers, bars that
            // stay in place (sidebar, top bar) and small chips do not.
            const explicit = el.hasAttribute('data-gl-sheet');
            const bigEnough = r.width >= 140 && r.height >= 64;
            const wholePage =
                r.width > this.view.w * 0.92 && r.height > this.view.h * 0.7;
            const pinned = cs.position === 'fixed' || cs.position === 'sticky';
            const modalPane = this.overlay
                ? el.matches("[role='dialog'], [aria-modal='true']") ||
                  (kind === 'panel' && r.width >= 260 && r.height >= 120)
                : false;
            item.sheet =
                explicit ||
                (kind === 'panel' &&
                    (this.overlay
                        ? modalPane
                        : bigEnough && !wholePage && !pinned));
            // A table card (the card whose own content is a table) is not a sheet and cannot be dragged: the project
            // lead's order, 2026-12-31.
            const tableCard =
                kind === 'panel' &&
                !!el.querySelector('table') &&
                el.querySelector('table')?.closest(`${PANELS}, ${GENERIC}`) ===
                    el;
            // Every card (a panel big enough to be one, not a bar that stays in place and not the whole page) is drawn
            // milky too, not only the table cards: the project lead's order, 2026-12-31.
            item.solid =
                tableCard ||
                (kind === 'panel' &&
                    !this.overlay &&
                    bigEnough &&
                    !wholePage &&
                    !pinned);

            // a table card keeps its milky fill as it was (1); any other card is hazier and lighter (0.6): frosted and
            // cloudy but still seen through (the project lead, 2026-12-31)
            item.milk = 0.6;
            item.haze = 2.2;
            item.tableCard = tableCard;

            // A field or button inside a hazy card is glass over the card, so it must see the card's tone: left alone
            // it looked through the card at the dark page behind and came out as a grey pill.
            item.inCard = false;

            // (a coloured button, the blue tick for example, keeps its own colour: a white wash would pale it)
            if (kind === 'ctl' && !this.overlay && !item.tintGoal) {
                for (
                    let a = el.parentElement;
                    a && a !== this.root;
                    a = a.parentElement
                ) {
                    const up = this.lookup.get(a);

                    if (up?.solid) {
                        item.inCard = true;
                        // white like paper, with a fine edge line and a lift (uOutline): seen on the card without a
                        // grey fill that would look like the waves
                        item.milk = 0.75;
                        break;
                    }
                }
            }

            if (tableCard) {
                item.sheet = false;
            }

            item.draggable =
                !tableCard &&
                (item.sheet ||
                    (kind === 'ctl' &&
                        el.matches("button, a, [role='button']")));
            list.push(item);
            found.add(el);

            if (
                this.overlay &&
                !prev &&
                item.sheet &&
                !el.parentElement?.closest('[data-gl-ov]')
            ) {
                this.beginEnter(item, r);
            }

            if (!prev) {
                this.lookup.set(el, item);
                this.tag(el, kind);
            }
        }

        // Pieces came or went: what was read as the page's own text is thrown away, not merely marked old. It was
        // read before the new pieces were known, so it holds their words, and the lenses showed those a second time.
        if (
            list.length !== this.items.length ||
            this.items.some((item) => !found.has(item.el))
        ) {
            this.pageSpots = undefined;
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
        // which parts of the page are glass pieces has just been settled: what they and the page hold is read again
        this.markStale();
        this.dirty = true;
    }

    // ---- frame ----
    private loop(now: number) {
        const dt =
            this.last !== null ? Math.min((now - this.last) / 1000, 0.05) : 0;
        this.last = now;
        this.elapsed += dt * (this.a11y.motion ? 0.35 : 1.8);
        const follow = 1 - Math.exp(-dt * 3.5);
        this.pointer.x += (this.target.x - this.pointer.x) * follow;
        this.pointer.y += (this.target.y - this.pointer.y) * follow;
        this.pointer.s +=
            (this.target.s - this.pointer.s) * (1 - Math.exp(-dt * 2));

        // idle (nothing touched, nothing moving): the waves are drawn at half the rate, which is
        // plenty for a slow drift and saves half the work
        this.frame++;
        const busy = this.anyAwake || now - this.lastActivity < 800;

        // (before the drawing: a change of size wipes the canvas, and wiped after it the page stood without its glass
        // and waves for a frame, a flicker while the pointer moved on a slower computer)
        this.keepPace(dt, busy);

        if (!document.hidden && (busy || this.wiped || this.frame % 2 === 0)) {
            this.wiped = false;
            this.draw(dt);
        }

        this.raf = requestAnimationFrame((t) => this.loop(t));
    }

    /** the side panel is moving and the page makes room for it: nothing is read until it has settled */
    private quiet() {
        return document.documentElement.hasAttribute('data-gl-quiet');
    }

    /** A computer that cannot keep up while something moves gets slightly softer glass instead of a stutter. */
    private keepPace(dt: number, busy: boolean) {
        if (
            this.overlay ||
            document.hidden ||
            !busy ||
            performance.now() < this.settleUntil
        ) {
            return;
        }

        this.steady++;
        this.slow += dt > 0.026 ? 1 : 0;

        if (this.steady < 90) {
            return;
        }

        if (this.slow > 30 && this.quality > 0.55) {
            this.quality = Math.max(this.quality * 0.8, 0.5);
            this.resize();
        }

        this.steady = this.slow = 0;
    }

    private draw(dt: number) {
        const { gl, view } = this;

        // scoped to part of a page (the client portal): the canvas only shows over that part,
        // so the website's own header and footer are left exactly as they were
        if (this.root !== document.body) {
            const rr = this.root.getBoundingClientRect();
            const box = this.waveCanvas?.parentElement;
            const clip = `inset(${Math.max(rr.top, 0)}px ${Math.max((box?.offsetWidth ?? view.w) - rr.right, 0)}px ${Math.max(view.h - rr.bottom, 0)}px ${Math.max(rr.left, 0)}px)`;

            if (clip !== this.lastClip) {
                if (this.waveCanvas?.parentElement) {
                    this.waveCanvas.parentElement.style.clipPath = clip;
                }

                this.lastClip = clip;
            }
        }

        const pw = this.canvas.width;
        const ph = this.canvas.height;
        const frameAt = performance.now();
        const scrolling =
            frameAt - this.lastScroll < SCROLL_REST || this.quiet();

        // The canvas lies on the page and is moved to where the screen is, in the same step as it is drawn. When the
        // browser scrolls ahead of us, the glass travels along with its text instead of coming apart from it.
        if (!this.overlay) {
            const layer = this.canvas.parentElement?.getBoundingClientRect();
            const place = `translate3d(${(-(layer?.left ?? 0)).toFixed(2)}px, ${(-(layer?.top ?? 0) - this.over).toFixed(2)}px, 0)`;

            if (place !== this.place) {
                this.canvas.style.transform = place;
                this.place = place;
            }
        }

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
            gl.viewport(0, 0, this.waveW, this.waveH);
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
            gl.uniform2f(this.wave.uRes, this.waveW, this.waveH);
            gl.uniform1f(this.wave.uTime, this.elapsed);
            gl.uniform3f(
                this.wave.uPointer,
                this.pointer.x,
                this.pointer.y,
                this.pointer.s,
            );
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.wave.count);
            gl.disableVertexAttribArray(this.wave.locs[1]);

            // 2. the waves to their own still canvas behind the page, then a clear sheet for the glass
            const ww = this.waveW;
            const wh = this.waveH;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, ww, wh);
            gl.useProgram(this.blit.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const aBlit = gl.getAttribLocation(this.blit.prog, 'a');
            gl.enableVertexAttribArray(aBlit);
            gl.vertexAttribPointer(aBlit, 2, gl.FLOAT, false, 0, 0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.uniform1i(this.blit.uW, 0);
            gl.uniform2f(this.blit.uSize, ww, wh);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.disableVertexAttribArray(aBlit);
            this.waveCtx?.drawImage(
                this.canvas,
                0,
                ph - wh,
                ww,
                wh,
                0,
                0,
                ww,
                wh,
            );
            gl.viewport(0, 0, pw, ph);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
        }

        // the blurred waves the sheet glass looks through (only when a sheet is on the page)
        if (!this.overlay && this.items.some((i) => i.sheet)) {
            const so = this.soft;
            gl.disable(gl.SCISSOR_TEST);
            gl.disable(gl.BLEND);
            gl.useProgram(so.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const asoft = gl.getAttribLocation(so.prog, 'a');
            gl.enableVertexAttribArray(asoft);
            gl.vertexAttribPointer(asoft, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(so.uSrc, 0);

            for (const [from, fbo, tw, th, sw, sh] of [
                [this.target2, so.fboA, so.wA, so.hA, this.waveW, this.waveH],
                [so.texA, so.fboB, so.wB, so.hB, so.wA, so.hA],
            ] as const) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
                gl.viewport(0, 0, tw, th);
                gl.bindTexture(gl.TEXTURE_2D, from);
                gl.uniform2f(so.uTexel, 1 / sw, 1 / sh);
                gl.uniform2f(so.uSize, tw, th);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            }

            gl.disableVertexAttribArray(asoft);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
        }

        // whatever is being held or is still swinging is drawn last, so it stays on top of its neighbours
        const ordered = this.paintOrder();

        if (!this.overlay) {
            this.refreshMarks(view, ordered);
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
        gl.uniform1i(g.u.uS, 3);
        gl.uniform1f(g.u.uOverlay, this.overlay ? 1 : 0);
        gl.uniform2f(g.u.uView, view.w, view.h);
        gl.uniform1f(g.u.uDpr, view.dpr);

        // where the canvas stands this frame
        const spanH = view.h + this.over * 2;
        const placeGlass = (u: Record<string, WebGLUniformLocation | null>) => {
            gl.uniform2f(u.uSpan, spanH, this.over);
        };
        placeGlass(g.u);

        // two glass programs: the button's lens, and the demo modal's lens for cards, tables and sheets
        let usingSheet = false;
        const sg = this.sheetGl;
        const bindGlass = () => {
            if (!usingSheet) {
                return;
            }

            usingSheet = false;
            gl.useProgram(g.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            gl.enableVertexAttribArray(aq);
            gl.vertexAttribPointer(aq, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.uniform1i(g.u.uW, 0);
            gl.uniform1i(g.u.uS, 3);
            gl.uniform1f(g.u.uOverlay, this.overlay ? 1 : 0);
            gl.uniform2f(g.u.uView, view.w, view.h);
            gl.uniform1f(g.u.uDpr, view.dpr);
            placeGlass(g.u);
        };
        const bindSheet = () => {
            if (usingSheet) {
                return;
            }

            usingSheet = true;
            gl.useProgram(sg.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const asheet = gl.getAttribLocation(sg.prog, 'a');
            gl.enableVertexAttribArray(asheet);
            gl.vertexAttribPointer(asheet, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.soft.texB);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(sg.u.uW, 0);
            gl.uniform1i(sg.u.uSoft, 1);
            gl.uniform1i(sg.u.uS, 3);
            gl.uniform2f(sg.u.uView, view.w, view.h);
            gl.uniform1f(sg.u.uDpr, view.dpr);
            placeGlass(sg.u);
        };

        // hit testing is not free: only redo it when the pointer moved, or now and then for scrolling pages
        const nowHit = performance.now();

        if (
            this.cursor.x !== this.hit.x ||
            this.cursor.y !== this.hit.y ||
            (!scrolling && nowHit - this.hit.at > 250)
        ) {
            this.hit = {
                x: this.cursor.x,
                y: this.cursor.y,
                raw: document.elementFromPoint(this.cursor.x, this.cursor.y),
                at: nowHit,
            };
        }

        const rawEl = this.hit.raw;
        let sawAwake = false;
        this.leaveFade = this.leaveFadeNext;
        this.leaveFadeNext = 1;
        const hoverEl = rawEl?.closest(
            '[data-gl], [data-gl-ov]',
        ) as HTMLElement | null;
        const now = performance.now();

        let lensBudget = 6;

        // the strongest touch on any piece lights the pieces near it
        {
            let best: Item | null = null;
            let amt = 0.02;

            for (const it of ordered) {
                const a = Math.min(Math.max(it.S.blur.x, 0), 1);

                if (a > amt) {
                    amt = a;
                    best = it;
                }
            }

            this.lightSrc = best
                ? {
                      x: best.base.cx + best.S.mouseX.x,
                      y: best.base.cy + best.S.mouseY.x,
                      z: amt,
                      item: best,
                  }
                : { x: 0, y: 0, z: 0, item: null };
        }

        for (const [oi, item] of ordered.entries()) {
            const el = item.el;

            if (!el.isConnected) {
                continue;
            }

            const r = el.getBoundingClientRect();

            if (
                r.width < 4 ||
                r.height < 4 ||
                r.bottom < -this.over - 60 ||
                r.top > view.h + this.over + 60 ||
                r.right < -400 ||
                r.left > view.w + 400
            ) {
                continue;
            }

            const { S, st, dom } = item;

            // where the control sits when nothing is pulling it (the page may have moved it by translate/scale)
            // (a leaning button takes a wider box on the screen than it has: its own size is the one it had at rest)
            if (!dom.on || !item.size) {
                item.size = { w: r.width / dom.sx, h: r.height / dom.sy };
            } else if (!item.lean) {
                item.size.w = r.width / dom.sx;
                item.size.h = r.height / dom.sy;
            }

            const { w, h } = item.size;
            const cx = r.left + r.width / 2 - dom.tx;
            const cy = r.top + r.height / 2 - dom.ty;
            item.base = { cx, cy, w, h };

            const over =
                hoverEl === el ||
                (!!hoverEl && el.contains(hoverEl) && item.kind === 'ctl') ||
                // a card does not lean toward the pointer while the page scrolls under it: its text would swim
                (item.sheet && !!rawEl && el.contains(rawEl) && !scrolling);

            // (no squash or slosh when the pointer arrives or leaves: nothing moves or zooms on hover, the project
            // lead's order, 2026-12-31; the light still follows the pointer)

            st.over = over;

            if (st.down || over) {
                st.mx = this.cursor.x - cx;
                st.my = this.cursor.y - cy;
            } else {
                // not touched: the light settles back to the centre, so an idle control can fall asleep
                st.mx = 0;
                st.my = 0;
            }

            // a card being dragged must not leave its text highlighted
            if (
                item.sheet &&
                st.down &&
                Math.hypot(st.mx - st.sx, st.my - st.sy) > 3
            ) {
                window.getSelection()?.removeAllRanges();
            }

            // a button shows a press for at least a quarter second even on a quick tap; the modal sheet only
            // while the pointer is actually down
            const pressed = st.down || (!item.sheet && now < st.tapUntil);
            const drag = item.draggable;

            // how this piece moves: its weight, its reach and how far it can stretch (engine/physics.ts)
            const body = bodyOf(w, h, item.sheet);
            const tx = 0;
            const ty = 0;
            const bx = 0;
            const by = 0;
            const stretchX = 0;
            const stretchY = 0;

            const sheet = item.sheet;

            // (no branch for a held and moved piece: nothing is dragged any more)
            // (no lean toward the pointer on hover, for a card or a control)

            const since = (now - st.wobbleFrom) / 1000;
            const free = !st.down && since < (sheet ? 1.6 : 1.9);
            const settle = Math.min(Math.max((since - 0.8) / 0.8, 0), 1);
            const ease = settle * settle * (3 - 2 * settle);
            const lo = sheet ? 8.5 : 9.5;
            const damp = (held: number) =>
                free ? lo + (held - lo) * ease : held;
            const tune = (k: number) =>
                (free ? 170 + (k - 170) * ease : k) / body.mass;

            const awake =
                !!item.enter ||
                !!item.leaving ||
                st.over ||
                st.down ||
                now < st.tapUntil ||
                Object.values(S).some(
                    (x) => Math.abs(x.x) > 0.002 || Math.abs(x.v) > 0.01,
                );

            if (awake) {
                sawAwake = true;

                for (let left = dt; left > 0; left -= 1 / 240) {
                    const t = Math.min(left, 1 / 240);

                    const E = item.enter;

                    if (E) {
                        // the demo's bloom: the sheet grows out of the control that opened it
                        stepSpring(E.x, 0, 240, 23, t);
                        stepSpring(E.y, 0, 240, 23, t);
                        stepSpring(E.w, 1, 260, 25, t);
                        stepSpring(E.h, 1, 230, 21, t);
                        stepSpring(E.show, 1, 120, 22, t);
                        E.since += t;

                        if (!E.kicked && E.since > 0.17) {
                            // it lands: one push, then it rings down on its own
                            E.kicked = true;
                            S.pullY.v += 190;
                            S.wob.v += 1.15;
                        }
                    }

                    if (sheet) {
                        // the demo modal's springs, number for number
                        stepSpring(S.pullX, tx, tune(190), damp(22), t);
                        stepSpring(S.pullY, ty, tune(190), damp(22), t);
                        stepSpring(
                            S.bodyX,
                            bx,
                            (st.down ? 260 : 300) / body.mass,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.bodyY,
                            by,
                            (st.down ? 260 : 300) / body.mass,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(S.longX, stretchX, tune(210), damp(18), t);
                        stepSpring(S.longY, stretchY, tune(210), damp(18), t);
                        stepSpring(S.wob, 0, 175, 4.8, t);
                        stepSpring(
                            S.jiggle,
                            free ? 1.4 * (1 - ease) : 0,
                            260,
                            32,
                            t,
                        );
                        stepSpring(
                            S.swell,
                            pressed ? 1 : 0,
                            330,
                            pressed ? 24 : 21,
                            t,
                        );
                        // where the glass is held: the press point while down, the pointer otherwise
                        stepSpring(S.gx, st.down ? st.sx : st.mx, 130, 20, t);
                        stepSpring(S.gy, st.down ? st.sy : st.my, 130, 20, t);
                    } else if (drag) {
                        stepSpring(
                            S.pullX,
                            tx,
                            tune(st.down ? 105 : 190),
                            damp(st.down ? 10 : 12),
                            t,
                        );
                        stepSpring(
                            S.pullY,
                            ty,
                            tune(st.down ? 105 : 190),
                            damp(st.down ? 10 : 12),
                            t,
                        );
                        stepSpring(
                            S.bodyX,
                            bx,
                            (st.down ? 260 : 300) / body.mass,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.bodyY,
                            by,
                            (st.down ? 260 : 300) / body.mass,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.grabX,
                            st.down ? st.sx + (st.mx - st.sx) * 0.42 : st.mx,
                            st.down ? 85 : 130,
                            st.down ? 12 : 20,
                            t,
                        );
                        stepSpring(
                            S.grabY,
                            st.down ? st.sy + (st.my - st.sy) * 0.42 : st.my,
                            st.down ? 85 : 130,
                            st.down ? 12 : 20,
                            t,
                        );
                        stepSpring(S.squash, 0, 190, 12, t);
                        stepSpring(S.slosh, 0, 105, 8.5, t);
                        stepSpring(S.swell, pressed ? 1 : 0, 320, 17, t);
                        stepSpring(
                            S.grow,
                            pressed ? 1 : 0,
                            330,
                            pressed ? 24 : 21,
                            t,
                        );
                        stepSpring(
                            S.longX,
                            stretchX,
                            tune(st.down ? 115 : 210),
                            damp(st.down ? 8 : 18),
                            t,
                        );
                        stepSpring(
                            S.longY,
                            stretchY,
                            tune(st.down ? 115 : 210),
                            damp(st.down ? 8 : 18),
                            t,
                        );
                        stepSpring(
                            S.jiggle,
                            free ? 0.65 * (1 - ease) : 0,
                            260,
                            32,
                            t,
                        );
                    }

                    stepSpring(S.hover, st.over || st.down ? 1 : 0, 120, 22, t);
                    stepSpring(
                        S.blur,
                        pressed ? 1 : 0,
                        pressed ? 300 : 75,
                        pressed ? 33 : 17.5,
                        t,
                    );
                    stepSpring(S.mouseX, st.mx, 240, 31, t);
                    stepSpring(S.mouseY, st.my, 240, 31, t);
                }
            }

            // Reduce Motion: no elastic movement; the light (hover, press glow) still answers
            if (this.a11y.motion) {
                for (const k of [
                    'pullX',
                    'pullY',
                    'bodyX',
                    'bodyY',
                    'squash',
                    'slosh',
                    'swell',
                    'grow',
                    'longX',
                    'longY',
                    'jiggle',
                    'wob',
                ] as const) {
                    S[k].x = 0;
                    S[k].v = 0;
                }
            }

            // Squash and stretch. What is gained along the pull is lost across it, so the volume stays the same; the
            // jelly of a release rings in the same measure.
            const ring = 1 + S.jiggle.x;
            const long =
                (S.longX.x - S.longY.x) * (sheet ? 0.03 : 0.13) * ring +
                S.squash.x * (sheet ? 0 : 0.35) +
                S.wob.x;
            const size = sheet
                ? 1
                : 1 + S.swell.x * body.hover + S.grow.x * body.press;
            const scaleX = size * Math.exp(long * body.supple);
            const scaleY = size * Math.exp(-long * (sheet ? 0.8 : 0.75));
            // a button on the page is a droplet drawn by the shader; one in a dialog carries its own CSS body, so it
            // only grows and squashes, as one piece with its rim
            const droplet = drag && !sheet && !this.overlay;

            // the control's own contents float inside the glass, a little behind its surface
            if (drag) {
                const en = item.enter;
                // (the pointer's position does not push the contents about any more: nothing moves on hover)
                const nx = S.pullX.x * 0.3 + S.bodyX.x + (en ? en.x.x : 0);
                const ny = S.pullY.x * 0.3 + S.bodyY.x + (en ? en.y.x : 0);
                // a sheet's contents are not scaled, only moved with it (except while it blooms)
                // In the demo's modal the contents grow and stretch together with the sheet (the field is wider while the
                // sheet is held), so a sheet's contents take its whole scale; a button's label takes 70% of it.
                const nsx =
                    (droplet ? 1 + (scaleX - 1) * 0.7 : scaleX) *
                    (en ? en.w.x : 1) *
                    (item.leaveK ?? 1);
                const nsy =
                    (droplet ? 1 + (scaleY - 1) * 0.7 : scaleY) *
                    (en ? en.h.x : 1) *
                    (item.leaveK ?? 1);
                const moving = awake || dom.on;

                if (moving) {
                    const rest =
                        !awake &&
                        Math.abs(nx) < 0.05 &&
                        Math.abs(ny) < 0.05 &&
                        Math.abs(nsx - 1) < 0.001 &&
                        Math.abs(nsy - 1) < 0.001;

                    if (rest) {
                        el.style.removeProperty('translate');
                        el.style.removeProperty('scale');
                        dom.tx = dom.ty = 0;
                        dom.sx = dom.sy = 1;
                        dom.on = false;
                        el.style.removeProperty('z-index');
                        el.style.removeProperty('will-change');
                        this.frost(el, 0);
                    } else {
                        el.style.setProperty(
                            'translate',
                            `${nx.toFixed(2)}px ${ny.toFixed(2)}px`,
                        );
                        el.style.setProperty(
                            'scale',
                            `${nsx.toFixed(4)} ${nsy.toFixed(4)}`,
                        );
                        dom.tx = nx;
                        dom.ty = ny;
                        dom.sx = nsx;
                        dom.sy = nsy;
                        dom.on = true;
                        // a piece that is only reacting sits above its neighbours; the one being held above all of them
                        el.style.setProperty(
                            'z-index',
                            el.hasAttribute('data-gl-lift')
                                ? Z_HELD
                                : Z_REACTING,
                        );
                        el.style.setProperty('will-change', 'translate, scale');
                        this.frost(
                            el,
                            Math.hypot(
                                S.pullX.x,
                                S.pullY.x,
                                S.bodyX.x,
                                S.bodyY.x,
                            ),
                        );
                    }
                }
            }

            // a modal materialising: its contents come through the glass, then it is left alone
            const entering = item.enter;

            if (entering) {
                const c = Math.min(
                    Math.max((entering.since - 0.06) / 0.42, 0),
                    1,
                );
                const ease = c * c * (3 - 2 * c);
                this.shapeContents(
                    el,
                    Math.min(ease * 1.6, 1),
                    (1 - ease) * (1 - ease),
                );

                if (
                    c >= 1 &&
                    Math.abs(entering.w.x - 1) < 0.002 &&
                    Math.abs(entering.h.x - 1) < 0.002
                ) {
                    item.enter = undefined;
                    this.shapeContents(el, 1, 0);
                }
            } else if (this.overlay && sheet) {
                // A modal on its way out plays its way in backwards: first the contents go back through the glass
                // (they grow soft and magnified, then clear), leaving the empty glass, which then flattens and fades.
                // Its own animation holds the modal at 0.99 for that long, then fades it; that is the signal.
                const op = parseFloat(getComputedStyle(el).opacity);

                if (op < 0.995) {
                    const now2 = performance.now();

                    if (!item.leaving) {
                        item.leaving = true;
                        item.leaveAt = now2;
                        this.contentOrigin = new WeakMap();
                    }

                    const r = Math.min(
                        (now2 - (item.leaveAt ?? now2)) /
                            (MODAL_EXIT_SECONDS * 1000),
                        1,
                    );
                    const c = 1 - Math.min(r / MODAL_EXIT_HOLD, 1);
                    const ease = c * c * (3 - 2 * c);
                    this.shapeContents(
                        el,
                        Math.min(ease * 1.6, 1),
                        (1 - ease) * (1 - ease),
                    );
                    // the glass follows the modal's own fade exactly, so the two can never disagree at the end
                    item.fadeA = Math.min(Math.max(op / 0.99, 0), 1);
                    item.leaveK = 1 - (1 - item.fadeA) * 0.1;
                    // the glass of the pieces inside (fields, buttons) fades with their own contents, so no outline is
                    // left standing after the text in it has gone
                    this.leaveFadeNext = Math.min(
                        this.leaveFadeNext,
                        Math.min(ease * 1.6, 1) * ease,
                    );
                } else if (item.leaving) {
                    item.leaving = false;
                    item.leaveK = 1;
                    this.shapeContents(el, 1, 0);
                }
            }

            // The button's label, as in the demo: it blurs a little while it moves fast, leans with the
            // droplet, and the part under the fingertip sinks into the light.
            if (drag && !sheet && !entering) {
                if (awake || dom.on) {
                    const speed = Math.min(
                        Math.hypot(
                            S.pullX.v + S.bodyX.v,
                            S.pullY.v + S.bodyY.v,
                        ) / 2200,
                        1.2,
                    );
                    const skew = droplet
                        ? -S.pullX.x * S.pullY.x * 0.008 - S.slosh.x * 9
                        : 0;
                    const press = Math.min(Math.max(S.blur.x, 0), 1);
                    // the part under the fingertip sinks into the light: it blurs and fades
                    const soft = Math.max(
                        speed,
                        this.a11y.motion ? 0 : press * Math.min(h, 40) * 0.02,
                    );
                    item.lean = Math.abs(skew) > 0.05;

                    if (soft > 0.08) {
                        el.style.setProperty(
                            'filter',
                            `blur(${soft.toFixed(2)}px)`,
                        );
                    } else {
                        el.style.removeProperty('filter');
                    }

                    if (Math.abs(skew) > 0.05) {
                        el.style.setProperty(
                            'transform',
                            `skewX(${skew.toFixed(2)}deg)`,
                            'important',
                        );
                    } else {
                        el.style.removeProperty('transform');
                    }

                    if (press > 0.01) {
                        const fx = S.mouseX.x - dom.tx + w / 2;
                        const fy = S.mouseY.x - dom.ty + h / 2;
                        const fade = `radial-gradient(circle ${Math.min(Math.max(h * 1.5, 46), 85).toFixed(0)}px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${(1 - press * 0.45).toFixed(3)}) 20%, #000)`;
                        el.style.setProperty('mask-image', fade);
                        el.style.setProperty('-webkit-mask-image', fade);
                    } else {
                        el.style.removeProperty('mask-image');
                        el.style.removeProperty('-webkit-mask-image');
                    }

                    item.fx = true;
                } else if (item.fx) {
                    for (const prop of [
                        'filter',
                        'transform',
                        'mask-image',
                        '-webkit-mask-image',
                    ]) {
                        el.style.removeProperty(prop);
                    }

                    item.fx = false;
                    item.lean = false;
                }
            }

            // touched: a sheet's contents fade into the light near the fingertip only (as in the modal).
            // A modal pane carries its blurred body itself, so only its contents are faded, never the pane.
            if (sheet) {
                const press = Math.min(Math.max(S.blur.x, 0), 1);
                const targets: HTMLElement[] = this.overlay
                    ? (Array.from(el.children) as HTMLElement[])
                    : [el];

                if (press > 0.01) {
                    const alpha = (1 - press * 0.5).toFixed(3);

                    for (const t of targets) {
                        let fx: number;
                        let fy: number;

                        if (this.overlay) {
                            const tr = t.getBoundingClientRect();
                            fx = this.cursor.x - tr.left;
                            fy = this.cursor.y - tr.top;
                        } else {
                            fx = S.mouseX.x - dom.tx + w / 2;
                            fy = S.mouseY.x - dom.ty + h / 2;
                        }

                        const fade = `radial-gradient(circle 110px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${alpha}) 20%, #000)`;
                        t.style.setProperty('mask-image', fade);
                        t.style.setProperty('-webkit-mask-image', fade);
                    }

                    item.fading = true;
                } else if (item.fading) {
                    for (const t of targets) {
                        t.style.removeProperty('mask-image');
                        t.style.removeProperty('-webkit-mask-image');
                    }

                    item.fading = false;
                }
            }

            // The glass is drawn around the control as it will be shown (its own translate and scale), so the
            // text can never leave it; only the droplet stretch toward the pointer is added by the shader.
            const dcx = droplet ? cx + S.bodyX.x : cx + dom.tx;
            const dcy = droplet ? cy + S.bodyY.x : cy + dom.ty;
            const pull = droplet ? Math.hypot(S.pullX.x, S.pullY.x) : 0;
            const stretching = sheet && drag && (awake || dom.on);
            // room for the stretch: a card only moves a little (it is the same body, not a thin droplet), so it
            // needs far less than a button does; a huge card must not make a full-screen quad
            const padX = sheet
                ? stretching
                    ? 170
                    : 150
                : MARGIN + w * 0.18 + pull;
            const padY = sheet
                ? stretching
                    ? 190
                    : 170
                : MARGIN + h * 0.45 + pull;

            // clip to scrolling parents
            let cl = Math.max(dcx - w / 2 - padX, 0);
            let ct = Math.max(dcy - h / 2 - padY, -this.over);
            let cr = Math.min(dcx + w / 2 + padX, view.w);
            let cb = Math.min(dcy + h / 2 + padY, view.h + this.over);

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

            gl.scissor(
                Math.floor(cl * view.dpr),
                Math.floor((view.h + this.over - cb) * view.dpr),
                Math.ceil((cr - cl) * view.dpr),
                Math.ceil((cb - ct) * view.dpr),
            );
            // (in a dialog the piece is drawn at the size its element has been grown to)
            const own = this.overlay && !sheet;
            const half = [
                (w / 2) * (own ? dom.sx : 1),
                (h / 2) * (own ? dom.sy : 1),
            ];
            const rad = Math.min(item.radius || 0, half[0], half[1]);

            let area: [number, number, number, number] = [0, 0, 1, 1];

            // what lies under this piece is drawn sharp and bent by its lens (a few pieces at most per frame)
            let lens = false;

            if (
                !this.overlay &&
                lensBudget > 0 &&
                performance.now() >= this.sceneHoldUntil
            ) {
                const under = this.underPiece(item, r, ordered, oi);

                if (under.items.length > 0 || under.page) {
                    lens = true;
                    lensBudget--;
                    area = this.buildLens(view, ordered, oi, item, r);

                    // a card or button that is held and moved over the page's text: that text (real page text, drawn
                    // above the canvas) would stay sharp through it next to the lens's soft copy of it
                    if (el.hasAttribute('data-gl-lift')) {
                        this.holePageText(item, r);
                    }

                    for (const lower of under.items) {
                        const list = this.pendingHoles.get(lower) ?? [];
                        list.push({
                            x: r.left,
                            y: r.top,
                            w: r.width,
                            h: r.height,
                            r: item.radius * (item.dom.sx || 1),
                        });
                        this.pendingHoles.set(lower, list);
                    }
                }
            }

            if (sheet) {
                // the demo modal's glass: it sits at the sheet's body position and is scaled by the sheet's own scale
                bindSheet();
                gl.uniform1f(sg.u.uSceneOn, lens ? 1 : 0);
                gl.uniform4f(sg.u.uSMap, ...area);
                // A dialog's body is drawn by the browser and moves by its own translate and scale, so its rim is
                // drawn at exactly that place and size (no stretch, no skew): it can never come away from the card.
                const own = this.overlay;
                const ccx = own ? cx + dom.tx : cx + S.bodyX.x;
                const ccy = own ? cy + dom.ty : cy + S.bodyY.x;
                const rimScaleX = own ? dom.sx || 1 : scaleX;
                const rimScaleY = own ? dom.sy || 1 : scaleY;
                const reachX = half[0] * rimScaleX + padX;
                const reachY = half[1] * rimScaleY + padY;
                gl.uniform2f(sg.u.uBox0, ccx - reachX, ccy - reachY);
                gl.uniform2f(sg.u.uBox1, ccx + reachX, ccy + reachY);
                gl.uniform2f(sg.u.uC, ccx, ccy);
                gl.uniform2f(sg.u.uHalf, half[0], half[1]);
                gl.uniform1f(sg.u.uRad, rad);
                gl.uniform2f(
                    sg.u.uPull,
                    own ? 0 : S.pullX.x,
                    own ? 0 : S.pullY.x,
                );
                gl.uniform2f(sg.u.uGrab, S.gx.x, S.gy.x);
                gl.uniform2f(sg.u.uScale, rimScaleX, rimScaleY);
                gl.uniform1f(
                    sg.u.uSlosh,
                    own
                        ? 0
                        : Math.min(
                              Math.max(
                                  S.pullX.v / 2600 + S.wob.v * 0.035,
                                  -0.06,
                              ),
                              0.06,
                          ),
                );
                gl.uniform2f(
                    sg.u.uMouse,
                    S.mouseX.x - S.bodyX.x,
                    S.mouseY.x - S.bodyY.x,
                );
                gl.uniform1f(sg.u.uHover, Math.min(Math.max(S.hover.x, 0), 1));
                gl.uniform1f(sg.u.uPress, Math.min(Math.max(S.blur.x, 0), 1));
                gl.uniform1f(sg.u.uSolid, 1);
                gl.uniform1f(sg.u.uMilk, item.solid ? (item.milk ?? 1) : 0);
                gl.uniform1f(sg.u.uHaze, item.solid ? (item.haze ?? 0) : 0);
                gl.uniform1f(sg.u.uFrost, this.a11y.frost ? 1 : 0);
                gl.uniform1f(sg.u.uHiCon, this.a11y.contrast ? 1 : 0);
                const ls = this.lightSrc;
                gl.uniform3f(
                    sg.u.uSrc,
                    ls.x,
                    ls.y,
                    ls.item === item ? 0 : ls.z,
                );
                gl.uniform1f(sg.u.uOverlay, this.overlay ? 1 : 0);
                // a sheet inside a closing modal (an upload drop zone, a card) is one of the pieces inside it: its glass
                // fades with the contents, like the fields and buttons, instead of standing on (and growing with them)
                gl.uniform1f(
                    sg.u.uFade,
                    item.leaving
                        ? (item.fadeA ?? 1)
                        : this.leaveFade < 1 &&
                            item.el.parentElement?.closest('[data-gl-ov]')
                          ? this.leaveFade
                          : 1,
                );
                gl.drawArrays(gl.TRIANGLES, 0, 3);

                continue;
            }

            bindGlass();
            gl.uniform1f(g.u.uSceneOn, lens ? 1 : 0);
            gl.uniform4f(g.u.uSMap, ...area);
            gl.uniform2f(g.u.uBox0, dcx - half[0] - padX, dcy - half[1] - padY);
            gl.uniform2f(g.u.uBox1, dcx + half[0] + padX, dcy + half[1] + padY);
            // where the piece rests, and how far its body has travelled from there
            const bodyX = droplet ? S.bodyX.x : 0;
            const bodyY = droplet ? S.bodyY.x : 0;
            const offX = droplet ? 0 : dom.tx;
            const offY = droplet ? 0 : dom.ty;
            gl.uniform2f(g.u.uCenter, dcx - bodyX, dcy - bodyY);
            gl.uniform2f(g.u.uHalf, half[0], half[1]);
            gl.uniform2f(g.u.uMouse, S.mouseX.x - offX, S.mouseY.x - offY);
            gl.uniform1f(g.u.uRad, rad);
            gl.uniform1f(g.u.uHover, Math.max(S.hover.x, 0));
            gl.uniform1f(g.u.uPress, Math.min(Math.max(S.blur.x, 0), 1));
            gl.uniform1f(g.u.uNest, item.nested ? 1 : 0);
            gl.uniform1f(g.u.uKind, item.kind === 'panel' ? 1 : 0);
            gl.uniform2f(
                g.u.uPull,
                droplet ? S.pullX.x : 0,
                droplet ? S.pullY.x : 0,
            );
            gl.uniform2f(g.u.uGrab, S.grabX.x - offX, S.grabY.x - offY);
            gl.uniform2f(g.u.uBody, bodyX, bodyY);
            gl.uniform2f(
                g.u.uScale,
                droplet ? scaleX : 1,
                droplet ? scaleY : 1,
            );
            gl.uniform1f(
                g.u.uSlosh,
                droplet ? Math.min(Math.max(S.slosh.x, -0.35), 0.35) : 0,
            );
            // at rest the plain rounded box is enough, and much cheaper
            gl.uniform1f(g.u.uDeform, droplet && (awake || dom.on) ? 1 : 0);
            gl.uniform1f(g.u.uFade, this.leaveFade);
            // (only the system's Reduce Transparency: a table card used to get a frost layer of its own, which made it white)
            gl.uniform1f(g.u.uFrost, this.a11y.frost ? 1 : 0);
            gl.uniform1f(
                g.u.uMilk,
                item.solid || item.inCard ? (item.milk ?? 1) : 0,
            );
            gl.uniform1f(
                g.u.uHaze,
                item.solid || item.inCard ? (item.haze ?? 0) : 0,
            );
            gl.uniform1f(g.u.uOutline, item.inCard ? 1 : 0);

            // the shadow answers what is under it: stronger over text and icons, lighter over plain ground
            if (
                item.busyTarget === undefined ||
                (!scrolling && now - (item.busyAt ?? 0) > (dom.on ? 100 : 1000))
            ) {
                item.busyAt = now;
                item.busyTarget = this.busyUnder(item, r, ordered, oi);
            }

            const busyNow = (item.busy ?? item.busyTarget) as number;
            const busyNext =
                busyNow +
                ((item.busyTarget as number) - busyNow) * Math.min(dt * 6, 1);
            item.busy = busyNext;

            if (Math.abs((item.busyTarget as number) - busyNext) > 0.01) {
                sawAwake = true;
            }

            gl.uniform1f(g.u.uShadowK, 0.85 + 0.9 * busyNext);

            // light/dark: a small control over a dark ground turns dark (with light text); big panels do not flip
            if (item.kind === 'ctl' && h < 64 && !this.overlay) {
                if (
                    item.flipTarget === undefined ||
                    (!scrolling &&
                        now - (item.groundAt ?? 0) > (dom.on ? 200 : 1500))
                ) {
                    item.groundAt = now;
                    const gl0 = this.groundLum(item, r);
                    const was = item.flipTarget ?? 0;
                    item.flipTarget =
                        gl0 === null
                            ? 0
                            : gl0 < 0.36
                              ? 1
                              : gl0 > 0.48
                                ? 0
                                : was;
                }
            } else {
                item.flipTarget = 0;
            }

            const flipNow = item.flip ?? 0;
            const flipNext =
                flipNow +
                ((item.flipTarget as number) - flipNow) * Math.min(dt * 7, 1);
            item.flip = flipNext;

            if (Math.abs((item.flipTarget as number) - flipNext) > 0.01) {
                sawAwake = true;
            }

            const nowDark = flipNext > 0.5;

            if (nowDark !== !!item.flipDark) {
                item.flipDark = nowDark;
                el.toggleAttribute('data-gl-dark', nowDark);
                // the page's picture or panel under it is solid (the canvas cannot show through), so over a dark
                // ground the control carries its own dark frosted glass; back on light ground it is clear again
                const skin = (name: string, value: string) =>
                    el.style.setProperty(name, value, 'important');
                skin(
                    'background',
                    nowDark
                        ? 'linear-gradient(180deg, rgba(46,50,64,0.5), rgba(22,24,34,0.42))'
                        : 'transparent',
                );
                skin(
                    'box-shadow',
                    nowDark
                        ? 'inset 0 1px 1px rgba(255,255,255,0.32), 0 0 0 0.5px rgba(255,255,255,0.22)'
                        : 'none',
                );
                skin(
                    'backdrop-filter',
                    nowDark ? 'blur(14px) saturate(1.4)' : 'none',
                );
                skin(
                    '-webkit-backdrop-filter',
                    nowDark ? 'blur(14px) saturate(1.4)' : 'none',
                );
            }

            gl.uniform1f(g.u.uFlip, flipNext);
            const tn = item.tint;
            // the tint's strength moves toward its goal (about a quarter of a second): no sudden pop of colour
            const tintGoal = item.tintGoal ?? (tn ? 1 : 0);
            let tintK = item.tintK ?? tintGoal;

            if (tintK !== tintGoal) {
                tintK += (tintGoal - tintK) * Math.min(dt * 9, 1);

                if (Math.abs(tintGoal - tintK) < 0.01) {
                    tintK = tintGoal;
                } else {
                    sawAwake = true;
                }
            }

            item.tintK = tintK;
            gl.uniform4f(
                g.u.uTint,
                tn ? tn[0] : 0,
                tn ? tn[1] : 0,
                tn ? tn[2] : 0,
                tn ? tn[3] * tintK : 0,
            );
            gl.uniform1f(g.u.uHiCon, this.a11y.contrast ? 1 : 0);
            gl.uniform3f(
                g.u.uSrc,
                this.lightSrc.x,
                this.lightSrc.y,
                this.lightSrc.item === item ? 0 : this.lightSrc.z,
            );
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        gl.disableVertexAttribArray(aq);
        gl.disable(gl.SCISSOR_TEST);
        gl.activeTexture(gl.TEXTURE0);
        this.applyHoles();
        this.anyAwake = sawAwake;
        this.dirty = false;
    }
}
