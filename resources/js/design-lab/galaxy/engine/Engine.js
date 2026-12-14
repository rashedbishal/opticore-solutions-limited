import * as THREE from 'three';
import { LANE, createField } from './field.js';
import { createFlight } from './flight.js';
import { createStage } from './stage.js';
import { createPicking } from './picking.js';
import { createBlurPass } from './blurPass.js';
import { createLife } from './life.js';
import { createSheetStreamer } from './sheets.js';
import { createHires } from './hires.js';

// The portrait cosmos engine: plain three.js, no React inside (decision D5). React mounts it on a canvas
// and (from P4) feeds it layout; the engine owns the camera, the field and the frame loop.
THREE.ColorManagement.enabled = false; // colours and textures are used exactly as authored (sRGB in, sRGB out)

const BG = [10 / 255, 10 / 255, 11 / 255]; // #0a0a0b, same as the page background behind the transparent canvas
const PIXEL_BUDGET = 5.5e6; // drawing-buffer pixels (lowered automatically if frames keep running slow, P9)
const PIXEL_BUDGET_MIN = 1.4e6;
const params = new URLSearchParams(location.search);
// Safari: no worker decode or createImageBitmap, and a filter-free signature (P9). ?safari=1 tests that path.
export const SAFARI =
    /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(
        navigator.userAgent,
    ) || params.get('safari') === '1';
const POINTER_DRIFT = 0.5; // world units the camera drifts with the pointer at the portrait (pulls the halftone apart a hair)
const POINTER_DRIFT_FLY = 2.5; // ... plus this much once flying
const AWAY = 120; // distance over which the portrait look hands over to the flight look
const CLOSE_SCROLL = 120; // a deliberate scroll this long on the field closes an open box (a nudge never does)
const CLICK_SLOP_PX = 8,
    CLICK_MAX_MS = 600; // a press counts as a click only if it barely moved and was short

export class Engine {
    // callbacks (all optional, called only on change): onReady(cosmos), onFlags({ away, far }), onNow(k),
    // onOpen(project, media) when a tile is clicked, onCloseRequest() when a deliberate scroll should close the box.
    // getLayout() -> { top, box }: box is the open glass box's DOMRect, or null when no box is open.
    // hud: { el, label } DOM elements for the hover label (positioned here every frame, no React renders)
    // loader: { setProgress(0..1), drawn(): Promise, done() } (P8); signature: { bake(): Promise, update(state) } (P8);
    // onArrive() once the loader has gone and the portrait starts forming (deep links are handled from then on)
    constructor(
        canvas,
        {
            baseUrl = '/',
            getLayout = () => ({ top: 0, box: null }),
            hud = null,
            loader = null,
            signature = null,
            onReady,
            onFlags,
            onNow,
            onOpen,
            onCloseRequest,
            onArrive,
        } = {},
    ) {
        this.canvas = canvas;
        this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
        this.getLayout = getLayout;
        this.callbacks = {
            onReady,
            onFlags,
            onNow,
            onOpen,
            onCloseRequest,
            onArrive,
        };
        this.loader = loader;
        this.signature = signature;
        this.hud = hud;
        this.hover = -1;
        this.closeAcc = 0;
        this.boxOpen = false;
        // fly-to (Selected work): the camera slides sideways onto the piece while flying to it, then eases back
        this.aim = { x: 0, y: 0, tx: 0, ty: 0, on: false, at: 0 };
        this.pendingOpen = null;
        this.flags = { away: null, far: null };
        this.nowK = null;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        // phones get half-size sheets (a quarter of the bytes); close-ups swap to sharp copies anyway. ?sm=1 / ?sm=0 force it
        this.small =
            (Math.min(innerWidth, innerHeight) * this.dpr < 1200 ||
                params.get('sm') === '1') &&
            params.get('sm') !== '0';
        this.pixelBudget = PIXEL_BUDGET;
        this.perf = [];
        this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.pointer = {
            x: 0,
            y: 0,
            sx: 0,
            sy: 0,
            cx: 0,
            cy: 0,
            in: false,
            down: null,
        };
        this.disposed = false;

        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: this.dpr < 1.5,
            alpha: true,
            powerPreference: 'high-performance',
        });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 8000);

        this.onResize = () => this.resize();
        this.onPointer = (e) => {
            const p = this.pointer;
            p.x = (e.clientX / innerWidth) * 2 - 1;
            p.y = (e.clientY / innerHeight) * 2 - 1;
            p.cx = e.clientX;
            p.cy = e.clientY;
            p.in = e.target === canvas;
        };
        this.onPointerLeave = () => {
            this.pointer.in = false;
        };
        this.onPointerDown = (e) => {
            this.pointer.down = {
                x: e.clientX,
                y: e.clientY,
                t: performance.now(),
            };
        };
        this.onPointerUp = (e) => {
            const p = this.pointer,
                d = p.down;
            p.down = null;
            if (!d || e.target !== canvas || !this.field) return;
            if (
                Math.hypot(e.clientX - d.x, e.clientY - d.y) > CLICK_SLOP_PX ||
                performance.now() - d.t > CLICK_MAX_MS
            )
                return;
            p.cx = e.clientX;
            p.cy = e.clientY;
            p.in = true;
            const picked = this.pickAtPointer();
            const i =
                this.hover >= 0 && picked !== this.hover ? this.hover : picked; // open what the label shows
            if (i >= 0) {
                const image = this.D.images[this.field.tileImg[i]];
                this.callbacks.onOpen?.(image[0], image[1]);
            }
        };
        addEventListener('resize', this.onResize);
        addEventListener('pointermove', this.onPointer, { passive: true });
        document.documentElement.addEventListener(
            'pointerleave',
            this.onPointerLeave,
        );
        addEventListener('pointerdown', this.onPointerDown);
        addEventListener('pointerup', this.onPointerUp);
    }

    async start() {
        const D = await (await fetch(`${this.baseUrl}data/cosmos.json`)).json();
        if (this.disposed) return;
        this.D = D;
        this.stage = createStage(this.camera, D);
        this.field = createField(D, {
            tilePx: this.small ? [128, 96] : [256, 192],
            bg: BG,
            onTileChange: (i) => this.hires?.drop(i),
        });
        this.scene.add(this.field.mesh);
        this.picking = createPicking({
            camera: this.camera,
            field: this.field,
        });
        this.blur = createBlurPass(this.renderer);
        // while a box is open, scrolling the field means "keep going": a deliberate scroll closes the box and the
        // flight carries on; smaller nudges are ignored
        this.flight = createFlight({
            reduced: this.reduced,
            onDeliberateScroll: (dy) => {
                if (!this.boxOpen) {
                    this.closeAcc = 0;
                    return true;
                }
                this.closeAcc += Math.abs(dy);
                if (this.closeAcc < CLOSE_SCROLL) return false;
                this.closeAcc = 0;
                this.callbacks.onCloseRequest?.();
                return true;
            },
        });
        this.life = createLife(this.field, D);
        this.streamer = createSheetStreamer(this.renderer, { safari: SAFARI });
        this.hires = createHires({
            scene: this.scene,
            camera: this.camera,
            field: this.field,
            D,
            baseUrl: this.baseUrl,
            renderer: this.renderer,
            loadTexture: (url) => this.loadTexture(url, () => {}),
        });
        // the canvas can change size without a window resize (iOS toolbars, zoom): follow it
        if (window.ResizeObserver) {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.canvas);
        }
        window.visualViewport?.addEventListener('resize', this.onResize);
        this.resize();
        this.t0 = performance.now(); // the shader clock starts before any sheet can arrive (same timebase as rAF)
        this.last = performance.now();
        this.renderer.setAnimationLoop((now) => this.tick(now));
        this.callbacks.onReady?.(D);

        // everything heavy happens behind the loader, so the portrait then forms in one continuous motion:
        // every sheet (85% of the progress, by bytes), shader compile, the signature bake, then the loader closes
        this.loader?.setProgress(0.05);
        await this.loadSheets((share) =>
            this.loader?.setProgress(0.05 + 0.65 * share),
        );
        if (this.disposed) return;
        await this.uploadBehindLoader();
        if (this.disposed) return;
        this.sheetsReady = true; // from here the signature is live (on the reference it starts signing behind the loader)
        this.loader?.setProgress(0.72);
        try {
            this.renderer.compile(this.scene, this.camera);
        } catch {
            /* compiles on first draw instead */
        }
        try {
            await this.signature?.bake();
        } catch {
            /* the live (unbaked) signature stays */
        }
        if (this.disposed) return;
        this.loader?.setProgress(1);
        await this.loader?.drawn();
        if (this.disposed) return;
        this.loader?.done();
        this.life.startIntro(performance.now());
        this.arrived = true;
        this.callbacks.onArrive?.();
        this.openShared();
    }

    // opened from a shared link (?work=<media id>): fly in a little and open that work once the portrait has formed
    openShared() {
        const id = new URLSearchParams(location.search).get('work');
        if (!id) return;
        const j = this.D.images.findIndex(
            ([pi, mi]) => this.D.projects[pi].media[mi]?.id === id,
        );
        if (j < 0) return;
        const [pi, mi] = this.D.images[j];
        setTimeout(() => {
            if (this.disposed) return;
            this.flight.state.target = Math.max(this.flight.state.target, 260);
            setTimeout(() => {
                if (!this.disposed) this.callbacks.onOpen?.(pi, mi);
            }, 1400);
        }, 2600);
    }

    // fly to a project's first piece in the lane and open it on arrival (from the Selected list and the About clients)
    flyToProject(project) {
        if (!this.D) return;
        const j = this.D.images.findIndex(([pi]) => pi === project),
            k = this.D.seq.indexOf(j);
        if (j < 0 || k < 0) return;
        const q = this.field.lanePos(k);
        const depth = Math.min(60, Math.max(40, q.h * 5.7)); // close enough to read (~a quarter of the screen tall), far enough to stay whole
        const at = q.z - depth;
        // the projection centre already sits in the free part of the screen (beside the box); a touch higher than its middle
        const lift =
            this.W > 860 ? (this.H * 0.075 * depth) / this.stage.focal : 0;
        Object.assign(this.aim, { tx: q.x, ty: q.y - lift, on: true, at });
        this.flight.state.rewind = null;
        this.flight.state.target = at;
        this.pendingOpen = {
            project,
            media: this.D.images[j][1],
            at,
            t0: performance.now(),
        };
    }

    pickAtPointer() {
        if (!this.pointer.in) return -1;
        return this.picking.pick(
            this.pointer.cx,
            this.pointer.cy,
            this.W,
            this.H,
            this.stage.focal,
            this.field.material.uniforms.uFog.value > 0.3,
        );
    }

    setHover(i) {
        if (i === this.hover) return;
        this.hover = i;
        this.field.material.uniforms.uHover.value = i;
        this.canvas.classList.toggle('hot', i >= 0);
        if (!this.hud) return;
        if (i >= 0) {
            this.hud.label.textContent =
                this.D.projects[this.D.images[this.field.tileImg[i]][0]].title;
            this.hud.el.hidden = false;
        } else this.hud.el.hidden = true;
    }

    // discrete state for the UI: the hero steps away past 8 units, the fly bar shows past 60 (not while rewinding),
    // and the caption names the next lane piece still ahead of you
    report(dist) {
        const away = dist > 8,
            far = dist > 60 && !this.flight.state.rewind;
        if (away !== this.flags.away || far !== this.flags.far) {
            this.flags = { away, far };
            this.callbacks.onFlags?.(this.flags);
        }
        const k = Math.max(0, Math.ceil((dist + 28 - LANE.z0) / LANE.step));
        if (k !== this.nowK) {
            this.nowK = k;
            this.callbacks.onNow?.(k);
        }
    }

    // send every queued strip to the GPU while the loader is still up (~10 ms of uploads per frame), then warm the GPU:
    // draw once into a tiny target and wait, so the driver moves every sheet into video memory now, not on the
    // portrait's first frames
    async uploadBehindLoader() {
        const total = Math.max(1, this.streamer.pending);
        await new Promise((resolve) => {
            const step = () => {
                if (this.disposed) {
                    resolve();
                    return;
                }
                this.streamer.drain(10);
                if (this.streamer.pending) {
                    this.loader?.setProgress(
                        0.72 + 0.26 * (1 - this.streamer.pending / total),
                    );
                    requestAnimationFrame(step);
                } else resolve();
            };
            requestAnimationFrame(step);
        });
        try {
            const rt = new THREE.WebGLRenderTarget(64, 64),
                px = new Uint8Array(4);
            this.renderer.setRenderTarget(rt);
            this.renderer.render(this.scene, this.camera);
            this.renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
            this.renderer.setRenderTarget(null);
            rt.dispose();
        } catch {
            /* warm-up is an optimisation only */
        }
    }

    // the sheets, two at a time, with byte progress (onShare(0..1) over all sheets). Off the main thread where possible
    // (sheets.js: worker decode, mip strips, one upload per frame); otherwise decoded here in one go.
    // Resolves when every sheet is fetched (and either shown or queued for upload).
    async loadSheets(onShare) {
        const sheets = this.D.atlases,
            prog = sheets.map(() => [0, 0]);
        const report = () => {
            let got = 0,
                total = 0,
                known = 0;
            for (const [g, t] of prog)
                if (t) {
                    got += g;
                    total += t;
                    known += 1;
                }
            total += (prog.length - known) * (known ? total / known : 1);
            onShare(total ? got / total : 0);
        };
        let next = 0;
        const worker = async () => {
            while (next < sheets.length) {
                const i = next++;
                const src = this.small
                    ? sheets[i].src.replace(/\.webp$/, '-sm.webp')
                    : sheets[i].src;
                const url = `${this.baseUrl}${src}?v=${this.D.version}`,
                    onBytes = (g, t) => {
                        prog[i] = [g, t];
                        report();
                    };
                try {
                    const decoded = await this.streamer.decode(
                        new URL(url, location.href).href,
                        onBytes,
                    );
                    if (this.disposed) return;
                    if (decoded) {
                        prog[i] = [1, 1];
                        report();
                        this.streamer.queue(
                            decoded,
                            (texture) =>
                                this.field.setSheet(
                                    i,
                                    texture,
                                    (performance.now() - this.t0) / 1000 + 0.05,
                                ),
                            () => {},
                        );
                        continue;
                    }
                    const texture = await this.loadTexture(url, onBytes);
                    if (this.disposed) {
                        texture.dispose();
                        return;
                    }
                    this.field.setSheet(
                        i,
                        texture,
                        (performance.now() - this.t0) / 1000,
                    );
                } catch (error) {
                    console.error(`atlas sheet ${src} failed to load`, error); // its tiles keep their mean colour
                    prog[i] = [1, 1];
                    report();
                }
            }
        };
        await Promise.all([worker(), worker()]);
    }

    async loadTexture(url, onBytes) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const total = Number(res.headers.get('Content-Length')) || 0;
        let blob;
        if (res.body && total) {
            const reader = res.body.getReader(),
                chunks = [];
            let got = 0;
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                got += value.length;
                onBytes(got, total);
            }
            blob = new Blob(chunks);
        } else {
            blob = await res.blob();
            onBytes(1, 1);
        }
        let texture;
        if (window.createImageBitmap && !SAFARI) {
            // flipped while decoding, so the texture needs no flip on upload (same orientation as TextureLoader's)
            const bitmap = await createImageBitmap(blob, {
                imageOrientation: 'flipY',
            });
            texture = new THREE.Texture(bitmap);
            texture.flipY = false;
        } else {
            const objectUrl = URL.createObjectURL(blob);
            try {
                texture = await new THREE.TextureLoader().loadAsync(objectUrl);
            } finally {
                URL.revokeObjectURL(objectUrl);
            }
        }
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        texture.needsUpdate = true;
        return texture;
    }

    // screen position (CSS px) of a point of the portrait plane, given as a share of its width and height (signature)
    projectPortrait(fx, fy) {
        const D = this.D;
        const p = new THREE.Vector3(
            (fx - 0.5) * D.cols * D.cell[0],
            (0.5 - fy) * D.rows * D.cell[1],
            -D.D0,
        ).project(this.camera);
        return [((p.x + 1) / 2) * this.W, ((1 - p.y) / 2) * this.H];
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.W = Math.round(rect.width) || innerWidth;
        this.H = Math.round(rect.height) || innerHeight;
        const gl = this.renderer.getContext();
        const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
        const max = Math.min(
            vp[0],
            vp[1],
            gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        );
        this.renderer.setPixelRatio(
            Math.max(
                0.5,
                Math.min(
                    this.dpr,
                    max / this.W,
                    max / this.H,
                    Math.sqrt(this.pixelBudget / (this.W * this.H)),
                ),
            ),
        );
        this.renderer.setSize(this.W, this.H, false);
        this.camera.aspect = this.W / this.H;
        if (this.stage) {
            this.stage.reset();
            this.stage.update({ W: this.W, H: this.H, ...this.getLayout() });
        }
    }

    tick(now) {
        // adaptive quality: if frames keep running slow on this device, draw fewer pixels (sharpness drops a little,
        // smoothness returns). Never while the portrait forms or sheets stream in (a resize there is itself a pause).
        if (
            !document.hidden &&
            now - this.last < 250 &&
            this.life.introStart < 0 &&
            this.arrived &&
            !this.streamer.pending
        ) {
            this.perf.push(now - this.last);
            if (this.perf.length >= 90) {
                this.perf.sort((a, b) => a - b);
                if (this.perf[45] > 21 && this.pixelBudget > PIXEL_BUDGET_MIN) {
                    this.pixelBudget *= 0.7;
                    this.resize();
                }
                this.perf.length = 0;
            }
        }
        const dt = Math.min(0.05, (now - this.last) / 1000);
        this.last = now;
        const p = this.pointer;
        const k = this.reduced ? 1 : 1 - Math.exp(-dt * 1.5);
        p.sx += (p.x - p.sx) * k;
        p.sy += (p.y - p.sy) * k;
        const layout = { W: this.W, H: this.H, ...this.getLayout() };
        this.boxOpen = !!layout.box;
        if (!this.boxOpen) this.closeAcc = 0;
        const dist = this.flight.update(dt, now);
        if (
            this.pendingOpen &&
            (Math.abs(dist - this.pendingOpen.at) < 4 ||
                performance.now() - this.pendingOpen.t0 > 9000)
        ) {
            const o = this.pendingOpen;
            this.pendingOpen = null;
            this.callbacks.onOpen?.(o.project, o.media);
            this.boxOpen = true; // it opened this frame: keep the aim (the layout read above predates the open)
        }
        const aim = this.aim;
        if (
            aim.on &&
            !this.pendingOpen &&
            (!this.boxOpen || Math.abs(dist - aim.at) > 12)
        )
            aim.on = false;
        const ak = 1 - Math.exp(-dt * (aim.on ? 3 : 2));
        aim.x += ((aim.on ? aim.tx : 0) - aim.x) * ak;
        aim.y += ((aim.on ? aim.ty : 0) - aim.y) * ak;
        const away = Math.min(1, dist / AWAY),
            ease = away * away * (3 - 2 * away); // 0 at the portrait, 1 a little way in
        const u = this.field.material.uniforms;
        u.uFog.value = ease;
        u.uFogV.value = ease;
        u.uBlur.value = ease;
        const drift = this.reduced
            ? 0
            : POINTER_DRIFT + ease * POINTER_DRIFT_FLY;
        this.camera.position.set(
            p.sx * drift + aim.x,
            -p.sy * drift + aim.y,
            -dist,
        );
        this.camera.lookAt(
            p.sx * drift * 0.6 + aim.x,
            -p.sy * drift * 0.6 + aim.y,
            -dist - 200,
        );
        this.stage.update(layout, dt);
        this.camera.updateMatrixWorld();
        this.field.update(dist, ease);
        this.life.update(now, dist, ease);
        if (this.sheetsReady)
            this.signature?.update({
                now,
                dist,
                introStart: this.life.introStart,
                introEnd: this.life.introEnd,
                project: (fx, fy) => this.projectPortrait(fx, fy),
            });
        this.report(dist);
        this.hires.update(now, {
            focal: this.stage.focal,
            grow: ease,
            laneOn: u.uFogV.value > 0.9,
        });
        if (this.streamer.pending) this.streamer.drain(0); // after the loader: one strip per frame at most
        this.setHover(this.pickAtPointer());
        if (this.hover >= 0 && this.hud) {
            this.hud.el.style.left = `${this.pointer.cx}px`;
            this.hud.el.style.top = `${this.pointer.cy}px`;
        }
        // the field steps back (softer, dimmer, blurred) while a box is open
        u.uSoft.value +=
            ((this.boxOpen ? 1 : 0) - u.uSoft.value) * (1 - Math.exp(-dt * 6));
        u.uTime.value = (now - this.t0) / 1000;
        this.blur.render(this.scene, this.camera, u.uSoft.value, this.reduced);
    }

    // for the UI (P4): the "Explore the work" button and "Back to home"
    explore() {
        this.flight?.explore();
    }
    work() {
        this.flight?.work();
    }
    backToPortrait() {
        this.flight?.backToPortrait();
    }

    dispose() {
        this.disposed = true;
        this.flight?.dispose();
        removeEventListener('resize', this.onResize);
        window.visualViewport?.removeEventListener('resize', this.onResize);
        this.resizeObserver?.disconnect();
        this.hires?.dispose();
        this.streamer?.dispose();
        removeEventListener('pointermove', this.onPointer);
        document.documentElement.removeEventListener(
            'pointerleave',
            this.onPointerLeave,
        );
        removeEventListener('pointerdown', this.onPointerDown);
        removeEventListener('pointerup', this.onPointerUp);
        this.blur?.dispose();
        this.renderer.setAnimationLoop(null);
        if (this.field) {
            for (let i = 0; i < this.D.atlases.length; i += 1)
                this.field.material.uniforms[`uSheet${i}`].value.dispose();
            this.field.dispose();
        }
        this.renderer.dispose();
    }
}
