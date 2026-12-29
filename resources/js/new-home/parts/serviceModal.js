/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { PHONE, REDUCE } from '../shared.js';

/**
 * Service modal: a clear glass lens. The Start Now droplet shrinks to a bead, blooms into
 * the panel, and behaves like the button (hover ripples, press, drag, jelly release).
 * Returns a cleanup function. Skip and Continue fire "opticore:continue" and open
 * /services/all.
 */
export function initServiceModal(trigger, layer, backdrop) {
    const find = (sel) => layer.querySelector(sel);
    const shade = find('.om-shade'),
        panel = find('.om-panel');
    const desktop = matchMedia('(min-width: 920px)'); // the larger desktop sheet (see .om-panel)
    const content = find('.om-content'),
        ghost = find('.om-ghost'),
        canvas = find('.om-lens');
    const select = find('.om-select'),
        value = find('.om-value'),
        menu = find('.om-menu');
    const drop = find('.om-drop'),
        dropLabel = find('.om-drop-label'),
        field = find('.om-field');
    const glow = find('.om-glow'),
        bump = find('.om-bump'),
        dropText = dropLabel.firstElementChild;
    const options = Array.from(layer.querySelectorAll('.om-option'));
    const next = find('.om-continue');
    const skip = find('.om-skip'),
        skipLabel = find('.om-skip-label');
    const slot = find('.om-next'),
        split = find('.om-split'),
        playIcon = find('.om-continue svg');
    const neckFill = find('.om-neck-fill'),
        neckEdge = find('.om-neck-edge');
    const page = document.querySelector('main');
    const offs = [];
    const on = (el, type, fn, opt) => {
        el.addEventListener(type, fn, opt);
        offs.push(() => el.removeEventListener(type, fn, opt));
    };
    const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
    const mix = (a, b, t) => a + (b - a) * t;

    // ----- lens renderer -----
    const flat = window.matchMedia(
        '(prefers-reduced-transparency: reduce)',
    ).matches;
    let gl = null;
    const COLS = 96,
        ROWS = 72;
    let cur = new Float32Array(COLS * ROWS),
        prev = new Float32Array(COLS * ROWS);
    const bytes = new Uint8Array(COLS * ROWS);
    const u = {},
        textures = [];
    const lensStyle = layer.dataset.style === 'lens';
    const sharp = document.createElement('canvas'),
        half = document.createElement('canvas'),
        soft = document.createElement('canvas'),
        mid = document.createElement('canvas'),
        wavesOnly = document.createElement('canvas'); // no logo

    function setup() {
        gl = flat
            ? null
            : canvas.getContext('webgl', {
                  premultipliedAlpha: true,
                  antialias: false,
              });
        if (!gl || !backdrop) return false;
        const vs =
            'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
        const fs = `
      precision highp float;
      uniform sampler2D uSharp, uSoft, uWater, uMid, uWaves;
      uniform vec2 uRes, uC, uHalf, uPull, uGrab, uScale, uMouse, uOrigin;
      uniform float uTall;
      uniform float uDpr, uRad, uSlosh, uHover, uPress, uSolid, uLens, uGloss, uFlash;

      float shape(vec2 p) {
        vec2 q = p - uC;
        float len = length(uPull);
        vec2 dir = uPull / max(len, 0.001);
        float ext = max(length(uHalf * dir), 1.0);
        float t = 1.2 * smoothstep(0.0, 1.7, dot(q, dir) / ext * 0.5 + 0.5);
        vec2 g = q - uGrab;
        g -= dir * dot(g, dir);
        float reach = min(uHalf.x, uHalf.y) + 1.0;
        float near = exp(-dot(g, g) / (reach * reach * 1.6));
        float tear = smoothstep(0.0, 46.0, len);
        q -= uPull * mix(0.62, t * near, tear);
        q /= uScale;
        q.y /= 1.0 + uSlosh * clamp(q.x / uHalf.x, -1.0, 1.0);
        float r = min(uRad, min(uHalf.x, uHalf.y));
        vec2 d = abs(q) - uHalf + r;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
      }
      vec2 uv(vec2 p) { return clamp(p / uRes, 0.001, 0.999); }
      float water(vec2 w) { return texture2D(uWater, clamp(w, 0.0, 1.0)).r - 0.502; }

      void main() {
        vec2 p = uOrigin + vec2(gl_FragCoord.x / uDpr, uTall - gl_FragCoord.y / uDpr);
        float d = shape(p);
        float inside = 1.0 - smoothstep(-0.7, 0.7, d);

        // only a soft shadow lives outside the glass: the same neutral grey as Start Now, a wide
        // soft one that falls below and a tighter one at the base; lifting drops and spreads it
        float hs = clamp(min(uHalf.x, uHalf.y), 8.0, 60.0);             // a small bead casts a small shadow
        float lift = clamp(uHover * 0.6 + uPress, 0.0, 1.6);
        float sd = max(shape(p - vec2(0.0, hs * (0.30 + 0.16 * lift))), 0.0);
        float spread = hs * (0.62 + 0.22 * lift);
        float cd = max(shape(p - vec2(0.0, hs * 0.08)), 0.0);
        float below = smoothstep(uHalf.y * 0.2, uHalf.y + hs * 0.15, p.y - uC.y);   // only below
        float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                      + 0.05 * exp(-cd * cd / (hs * hs * 0.02))) * below * (1.0 - inside)
                     * mix(1.0, 0.72, smoothstep(30.0, 60.0, hs));          // a big sheet: lighter overall

        // The waves are light: where one runs near the border, the border lights up, brighter the
        // closer and brighter the wave, and the glow travels with it as the waves move. Read from
        // a copy of the waves alone, so the logo never makes the edge glow.
        float waveLit = 0.0;
        if (d < 40.0) {
          vec2 nn = normalize(vec2(shape(p + vec2(1.0, 0.0)) - shape(p - vec2(1.0, 0.0)),
                                   shape(p + vec2(0.0, 1.0)) - shape(p - vec2(0.0, 1.0))) + 1e-5);
          vec2 tg = vec2(-nn.y, nn.x);
          vec2 far = p + nn * 95.0;
          float base = dot(texture2D(uWaves, uv(far)).rgb + texture2D(uWaves, uv(far + tg * 48.0)).rgb
                         + texture2D(uWaves, uv(far - tg * 48.0)).rgb, vec3(0.111));
          float sum = 0.0, wsum = 0.0;
          for (int k = 0; k < 6; k++) {
            float dist = 3.0 + 12.5 * float(k);
            float w = exp(-dist / 26.0);                          // nearer light counts more
            for (int j = -1; j <= 1; j++) {
              vec2 q = p + nn * (dist + max(-d, 0.0)) + tg * float(j) * 16.0;
              sum += max(dot(texture2D(uWaves, uv(q)).rgb, vec3(0.333)) - base, 0.0) * w;
              wsum += w;
            }
          }
          waveLit = clamp(sum / wsum * 30.0, 0.0, 1.0);
        }
        float halo = waveLit * 0.3 * exp(-max(d, 0.0) / 3.5) * (1.0 - inside);   // the lit border glows a little outward
        // touched: light rises from under the fingertip and fades outward, the far side stays
        // clear; a little spills onto the surface just outside, by the finger
        vec2 m = p - uC - uMouse;
        float near = 1.0 - smoothstep(26.0, 130.0, length(m));             // a soft disc of light at the fingertip
        float spill = uPress * 0.3 * near * exp(-max(d, 0.0) / 18.0) * (1.0 - inside);
        vec4 outside = vec4(vec3(0.10, 0.10, 0.12) * shadow + spill + halo, shadow + spill + halo);
        if (inside <= 0.0) { gl_FragColor = outside; return; }

        vec2 n = normalize(vec2(shape(p + vec2(1.0, 0.0)) - d, shape(p + vec2(0.0, 1.0)) - d) + 1e-5);
        float depth = max(-d, 0.0);
        float band = clamp(min(uHalf.x, uHalf.y) * 0.55, 14.0, 52.0);
        float edge = 1.0 - smoothstep(0.0, band, depth);
        float curve = edge * edge;

        vec2 w = (p - uC) / (uHalf * 2.0) + 0.5;
        vec2 e = vec2(1.0 / ${COLS}.0, 1.0 / ${ROWS}.0);
        vec2 slope = vec2(water(w + vec2(e.x, 0.0)) - water(w - vec2(e.x, 0.0)),
                          water(w + vec2(0.0, e.y)) - water(w - vec2(0.0, e.y)));

        vec2 q = (p - uC) / uHalf;
        float facing = dot(n, normalize(vec2(0.6, -0.8)));
        float line = 1.0 - smoothstep(0.4, 2.6, depth);
        float lit = pow(max(facing, 0.0), 3.0) + 0.85 * pow(max(-facing, 0.0), 3.0);
        vec3 col;

        if (uLens > 0.5) {
          // LENS style, the same clear glass as Start Now: what is behind keeps its colour and is
          // magnified in the middle (a small drop magnifies more), the rim pulls the surroundings
          // in, and there is only a light blur and a faint milky tint
          float zoom = mix(0.62, 0.86, smoothstep(30.0, 120.0, min(uHalf.x, uHalf.y)));
          vec2 s = uC + (p - uC) * zoom + n * curve * band * 1.15 + slope * 60.0;
          col = texture2D(uSoft, uv(s)).rgb;                       // well blurred, smooth, clear (no milk)
          col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.15), 0.0, 1.0);   // colours stay rich
          col = mix(col, vec3(1.0), 0.03 + 0.02 * uSolid - 0.02 * q.y);   // clear glass: barely any milk
          col = mix(col, vec3(1.0), waveLit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / 8.0)));   // lit by the waves

          // thickness: a faint neutral shade just inside the rim, mostly below
          col = mix(col, vec3(0.55, 0.56, 0.60), curve * 0.10 * smoothstep(-0.3, 1.0, n.y));

          // fine rim: a bright white line, strongest top left and bottom right, soft grey elsewhere
          float toward = dot(n, normalize(vec2(-0.55, -0.83)));
          float spec = pow(max(toward, 0.0), 4.0) + 0.75 * pow(max(-toward, 0.0), 4.0);
          float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
          col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
          col = mix(col, vec3(1.0), rim * (0.55 + 0.45 * spec));
          col = mix(col, vec3(1.0), exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.08 + 0.30 * spec));
          // gloss: a soft bright band just inside the lower edge, a faint one along the top
          col = mix(col, vec3(1.0), 0.24 * exp(-pow((depth - band * 0.24) / (band * 0.18), 2.0)) * smoothstep(0.1, 1.0, n.y));
          col = mix(col, vec3(1.0), 0.12 * exp(-pow((depth - 3.5) / 2.5, 2.0)) * smoothstep(0.1, 1.0, -n.y));
        } else {
          // FROST style, the same glass as Start Now: a soft blurred view of what is behind,
          // a milky body, and the surroundings bending inward along the rim
          vec2 s = p + n * curve * band * 0.6 + slope * 60.0;
          col = mix(texture2D(uSharp, uv(s)).rgb, texture2D(uSoft, uv(s)).rgb, mix(0.65, 1.0, uSolid));
          col = mix(col, vec3(1.0), 0.3 - 0.07 * q.y);
          vec3 plain = mix(col, vec3(1.0), (1.0 - smoothstep(0.4, 1.8, depth)) * 0.4);   // while changing shape

          // thickness: a faint neutral shade just inside the rim, mostly below
          col = mix(col, vec3(0.55, 0.56, 0.60), curve * 0.10 * smoothstep(-0.3, 1.0, n.y));

          // fine rim: a bright white line, strongest top left (facing the light) and bottom
          // right; a soft grey elsewhere, and a faint highlight just inside it
          float toward = dot(n, normalize(vec2(-0.55, -0.83)));
          float spec = pow(max(toward, 0.0), 4.0) + 0.75 * pow(max(-toward, 0.0), 4.0);
          float rim = exp(-pow((depth - 0.9) / 0.95, 2.0));
          col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.30 * (1.0 - spec));
          col = mix(col, vec3(1.0), rim * (0.40 + 0.60 * spec));
          col = mix(col, vec3(1.0), exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.06 + 0.30 * spec));
          col = mix(plain, col, uGloss);
        }

        // soft light around the pointer, and light flooding in while pressed
        col = mix(col, vec3(1.0), uHover * 0.22 * exp(-dot(m, m) / 1600.0));
        col = mix(col, vec3(1.0), uPress * (0.04 + 0.86 * near));
        col += vec3(clamp(dot(slope, vec2(-0.5, -0.8)) * 0.55, -0.035, 0.035));
        col = mix(col, vec3(1.0), uFlash * (0.62 + 0.24 * smoothstep(0.0, band, depth)));

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0) * inside + outside * (1.0 - inside);
      }`;
        const program = gl.createProgram();
        for (const [type, src] of [
            [gl.VERTEX_SHADER, vs],
            [gl.FRAGMENT_SHADER, fs],
        ]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, src);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
                console.error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 3, -1, -1, 3]),
            gl.STATIC_DRAW,
        );
        const a = gl.getAttribLocation(program, 'a');
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        for (const name of [
            'uSharp',
            'uSoft',
            'uWater',
            'uMid',
            'uWaves',
            'uRes',
            'uC',
            'uHalf',
            'uPull',
            'uGrab',
            'uScale',
            'uMouse',
            'uOrigin',
            'uTall',
            'uDpr',
            'uRad',
            'uSlosh',
            'uHover',
            'uPress',
            'uSolid',
            'uLens',
            'uGloss',
            'uFlash',
        ])
            u[name] = gl.getUniformLocation(program, name);
        ['uSharp', 'uSoft', 'uWater', 'uMid', 'uWaves'].forEach((name, i) => {
            const tex = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            for (const [k, v] of [
                [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
                [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
                [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
                [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            ])
                gl.texParameteri(gl.TEXTURE_2D, k, v);
            gl.uniform1i(u[name], i);
            textures.push(tex);
        });
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        return true;
    }
    // (on phones the lens's WebGL layer is created when the modal first opens, not at page load, to stay under
    // the phone's limit on live WebGL contexts; elsewhere it is created now, as in the demo)
    let lens = false,
        lensTried = false;
    function ensureLens() {
        if (lensTried) return;
        lensTried = true;
        lens = setup();
        if (!lens) layer.classList.add('om-flat');
    }
    if (!PHONE) ensureLens();

    // ----- the logo behind the glass, so the lens can bend it too -----
    let markImage = null,
        markBox = null, // the screen area the logo picture covers (the purple ball can reach far beyond the logo's own box)
        nameImage = null,
        markSeq = 0,
        markShown = 0;
    function snapshotLogo() {
        const svg = document.querySelector('.oc-mark');
        if (svg) {
            const clone = svg.cloneNode(true);
            const live = svg.querySelectorAll('*'),
                copy = clone.querySelectorAll('*');
            live.forEach((el, i) => {
                if (!el.getAttribute('class')) return;
                const style = getComputedStyle(el);
                for (const key of [
                    'opacity',
                    'transform',
                    'transform-origin',
                    'transform-box',
                    'fill',
                    'stroke',
                    'stroke-width',
                    'stroke-linecap',
                    'stroke-dasharray',
                    'stroke-dashoffset',
                ]) {
                    copy[i].style.setProperty(key, style.getPropertyValue(key));
                }
            });
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            clone.removeAttribute('class');
            // A picture of the logo is cut off at the logo's own box, but once the page has grown the purple ball over
            // the whole screen it reaches far beyond it (the glass then showed the video mosaic that the ball hides on
            // the page). So the picture covers the whole screen: the viewBox is widened to the screen's area.
            const box = svg.getBoundingClientRect(),
                vb = (svg.getAttribute('viewBox') || '')
                    .split(/[\s,]+/)
                    .map(Number);
            const sw = Math.max(1, innerWidth),
                sh = Math.max(1, innerHeight);
            let area = {
                left: box.left,
                top: box.top,
                width: 700,
                height: 700,
            };
            if (vb.length === 4 && vb.every(Number.isFinite) && box.width > 0) {
                const k = box.width / vb[2]; // (screen pixels per drawing unit)
                clone.setAttribute(
                    'viewBox',
                    `${vb[0] - box.left / k} ${vb[1] - box.top / k} ${sw / k} ${sh / k}`,
                );
                clone.setAttribute('width', String(sw));
                clone.setAttribute('height', String(sh));
                area = { left: 0, top: 0, width: sw, height: sh };
            } else {
                clone.setAttribute('width', '700');
                clone.setAttribute('height', '700');
            }
            const image = new Image(),
                seq = ++markSeq;
            image.onload = () => {
                if (seq > markShown) {
                    markShown = seq;
                    markImage = image;
                    markBox = area;
                }
            }; // (a late still never replaces a newer one)
            image.src =
                'data:image/svg+xml;charset=utf-8,' +
                encodeURIComponent(
                    new XMLSerializer().serializeToString(clone),
                );
        }
        const url = getComputedStyle(document.documentElement)
            .getPropertyValue('--oc-name')
            .match(/url\(["']?(.*?)["']?\)/);
        if (url && !nameImage) {
            const image = new Image();
            image.onload = () => {
                nameImage = image;
            };
            image.src = url[1];
        }
    }

    function copyBehind(w, h) {
        const scale = lensStyle ? 1 : 0.5; // frost hides detail, so copy less
        const sw = Math.ceil(w * scale),
            sh = Math.ceil(h * scale);
        if (sharp.width !== sw || sharp.height !== sh) {
            sharp.width = sw;
            sharp.height = sh;
            half.width = Math.ceil(w / 2);
            half.height = Math.ceil(h / 2);
            mid.width = Math.ceil(w / 4);
            mid.height = Math.ceil(h / 4);
            const k = lensStyle ? 4 : 8; // the clear lens keeps a finer blurred copy
            soft.width = Math.ceil(w / k);
            soft.height = Math.ceil(h / k);
        }
        const ctx = sharp.getContext('2d');
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.fillStyle = '#dcdee8';
        ctx.fillRect(0, 0, w, h);
        const b = backdrop.getBoundingClientRect();
        if (b.width && backdrop.width)
            ctx.drawImage(backdrop, b.left, b.top, b.width, b.height);
        const swarm = document.querySelector('.oc-swarm'); // the video swarm, behind the logo
        if (swarm && swarm.dataset.on === '1' && swarm.width) {
            const sr = swarm.getBoundingClientRect();
            ctx.drawImage(swarm, sr.left, sr.top, sr.width, sr.height);
        }
        const glowCanvas = document.querySelector('.oc-edge-glow'); // the soft glow round the logo's edges
        if (glowCanvas && glowCanvas.dataset.on === '1' && glowCanvas.width) {
            const gr = glowCanvas.getBoundingClientRect();
            ctx.drawImage(glowCanvas, gr.left, gr.top, gr.width, gr.height);
        }
        for (const [image, sel] of [
            [markImage, '.oc-icon'],
            [nameImage, '.oc-name'],
        ]) {
            const el = image && document.querySelector(sel);
            if (!el) continue;
            const r =
                image === markImage && markBox
                    ? markBox
                    : el.getBoundingClientRect();
            const seen = getComputedStyle(el),
                alpha = seen.visibility === 'hidden' ? 0 : +seen.opacity; // (the name fades on scroll)
            if (!alpha) continue;
            ctx.globalAlpha = alpha;
            ctx.drawImage(image, r.left, r.top, r.width, r.height);
            ctx.globalAlpha = 1;
        }
        // on top of the logo, as on the page: the circling reels, then the glass cone (their own canvases)
        for (const sel of ['.oc-reels', '.oc-glass-cone']) {
            const layerEl = document.querySelector(sel);
            if (
                !layerEl ||
                !layerEl.width ||
                (sel === '.oc-reels' && layerEl.dataset.on !== '1')
            )
                continue;
            const r = layerEl.getBoundingClientRect();
            ctx.drawImage(layerEl, r.left, r.top, r.width, r.height);
        }
        // and the service buttons that are showing: their glass, icon and label
        document.querySelectorAll('.oc-svc.on').forEach((item) => {
            if (item.style.visibility === 'hidden') return;
            const fade = +getComputedStyle(item).opacity;
            if (!fade) return;
            ctx.globalAlpha = fade;
            const glass = item.querySelector('.lg-glass');
            if (glass && glass.width) {
                const r = glass.getBoundingClientRect();
                ctx.drawImage(glass, r.left, r.top, r.width, r.height);
            }
            const img = item.querySelector('.oc-svc-icon');
            if (img && img.complete) {
                const r = img.getBoundingClientRect();
                ctx.globalAlpha = fade * +getComputedStyle(img).opacity;
                ctx.filter = 'brightness(1.45) saturate(1.1)';
                ctx.drawImage(img, r.left, r.top, r.width, r.height);
                ctx.filter = 'none';
            }
            const label = item.querySelector('.oc-svc-label');
            if (label) {
                const ls = getComputedStyle(label),
                    r = label.getBoundingClientRect();
                ctx.globalAlpha = fade * +ls.opacity;
                ctx.fillStyle = ls.color;
                ctx.font = `${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const lines = label.textContent.split('\n'),
                    lh = r.height / lines.length;
                lines.forEach((line, i) =>
                    ctx.fillText(
                        line,
                        r.left + r.width / 2,
                        r.top + lh * (i + 0.5),
                    ),
                );
            }
            ctx.globalAlpha = 1;
        });
        // the rising curve that opens onto the waves, and the story's words (initBrandStory)
        const curve = window.ocCurve;
        if (curve && curve.on && b.width && backdrop.width) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(backdrop, b.left, b.top, b.width, b.height);
            ctx.restore();
        }
        const logoBox = document.querySelector('.oc-logos'); // the logos below the curve
        if (
            logoBox &&
            curve &&
            curve.on &&
            getComputedStyle(logoBox).visibility !== 'hidden'
        ) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2);
            ctx.clip();
            logoBox.querySelectorAll('img').forEach((img) => {
                if (!img.complete || !img.naturalWidth) return;
                const e = img.getBoundingClientRect();
                ctx.drawImage(img, e.left, e.top, e.width, e.height);
            });
            ctx.restore();
        }
        const dotsCanvas = document.querySelector('.oc-dots'); // the headline's particles and the space dust
        if (dotsCanvas && dotsCanvas.width) {
            const e = dotsCanvas.getBoundingClientRect();
            if (e.width)
                ctx.drawImage(dotsCanvas, e.left, e.top, e.width, e.height);
        }
        document
            .querySelectorAll('.oc-headline .oc-w, .oc-friends')
            .forEach((word) => {
                const ws = getComputedStyle(word);
                if (ws.visibility === 'hidden' || +ws.opacity < 0.05) return;
                const r = word.getBoundingClientRect();
                ctx.save();
                if (
                    word.classList.contains('oc-friends') &&
                    curve &&
                    curve.on
                ) {
                    ctx.beginPath();
                    ctx.arc(curve.cx, curve.cy, curve.r, 0, Math.PI * 2);
                    ctx.clip();
                }
                ctx.globalAlpha = +ws.opacity;
                ctx.fillStyle = ws.color;
                ctx.font = `${ws.fontWeight} ${(parseFloat(ws.fontSize) * r.width) / (word.offsetWidth || r.width)}px ${ws.fontFamily}`; // (the headline may be scaled)
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(
                    word.textContent,
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                );
                ctx.restore();
            });
        if (window.ocDrawReveal) window.ocDrawReveal(ctx, 0, 0); // and the sprout view (initSproutReveal)
        if (window.ocDrawClients) window.ocDrawClients(ctx, 0, 0); // and the Clients Success section over it
        // the waves alone (no logo), for the reflections in the rim
        if (wavesOnly.width !== mid.width || wavesOnly.height !== mid.height) {
            wavesOnly.width = mid.width;
            wavesOnly.height = mid.height;
        }
        const wc = wavesOnly.getContext('2d');
        wc.setTransform(wavesOnly.width / w, 0, 0, wavesOnly.height / h, 0, 0);
        wc.fillStyle = '#dcdee8';
        wc.fillRect(0, 0, w, h);
        if (b.width && backdrop.width)
            wc.drawImage(backdrop, b.left, b.top, b.width, b.height);
        half.getContext('2d').drawImage(sharp, 0, 0, half.width, half.height);
        mid.getContext('2d').drawImage(half, 0, 0, mid.width, mid.height);
        const small = soft.getContext('2d', { willReadFrequently: true });
        small.drawImage(mid, 0, 0, soft.width, soft.height);
        // a smooth Gaussian (about 15 px across for the lens), read straight by the glass, so no streaks
        return blur(
            small.getImageData(0, 0, soft.width, soft.height),
            lensStyle ? 2 : 5,
        );
    }

    // three box blurs each way make a smooth Gaussian; cheap on the small copy, works in every browser
    let spare = null;
    function blur(image, r) {
        const { width: w, height: h, data } = image;
        if (!spare || spare.length !== data.length)
            spare = new Uint8ClampedArray(data.length);
        const pass = (from, to, lines, length, lineStep, pixelStep) => {
            for (let line = 0; line < lines; line++) {
                for (let c = 0; c < 3; c++) {
                    const base = line * lineStep + c;
                    const at = (i) =>
                        from[
                            base +
                                (i < 0 ? 0 : i >= length ? length - 1 : i) *
                                    pixelStep
                        ];
                    let sum = 0;
                    for (let i = -r; i <= r; i++) sum += at(i);
                    for (let i = 0; i < length; i++) {
                        to[base + i * pixelStep] = sum / (2 * r + 1);
                        sum += at(i + r + 1) - at(i - r);
                    }
                }
            }
        };
        spare.set(data); // keeps the opaque alpha channel
        for (let n = 0; n < 3; n++) {
            pass(data, spare, h, w, w * 4, 4);
            pass(spare, data, w, h, 4, w * 4);
        }
        return image;
    }

    function disturb(x, y, force) {
        // x, y measured from the centre, in px
        const cx = Math.round((x / panel.offsetWidth + 0.5) * COLS),
            cy = Math.round((y / panel.offsetHeight + 0.5) * ROWS);
        for (let j = -6; j <= 6; j++)
            for (let i = -6; i <= 6; i++) {
                const c = cx + i,
                    r = cy + j,
                    k = Math.hypot(i, j) / 6;
                if (k < 1 && c > 0 && r > 0 && c < COLS - 1 && r < ROWS - 1)
                    cur[r * COLS + c] -=
                        force * (0.5 + 0.5 * Math.cos(Math.PI * k));
            }
    }
    function stepWater() {
        for (let y = 1; y < ROWS - 1; y++)
            for (let i = y * COLS + 1, end = i + COLS - 2; i < end; i++) {
                const lap =
                    cur[i - 1] +
                    cur[i + 1] +
                    cur[i - COLS] +
                    cur[i + COLS] -
                    4 * cur[i];
                prev[i] =
                    (cur[i] + (cur[i] - prev[i]) * 0.97 + lap * 0.28) * 0.984;
            }
        [cur, prev] = [prev, cur];
    }

    // ----- motion -----
    const spring = () => ({ x: 0, v: 0 });
    const step = (p, target, k, c, dt) => {
        p.v += ((target - p.x) * k - p.v * c) * dt;
        p.x += p.v * dt;
    };
    const S = {};
    for (const key of [
        'x',
        'y',
        'w',
        'h',
        'show',
        'pullX',
        'pullY',
        'bodyX',
        'bodyY',
        'longX',
        'longY',
        'jiggle',
        'swell',
        'press',
        'hover',
        'mx',
        'my',
        'gx',
        'gy',
        'gloss',
        'flash',
        'wob',
    ])
        S[key] = spring();
    const drag = {
        down: false,
        over: false,
        mx: 0,
        my: 0,
        sx: 0,
        sy: 0,
        released: -1e9,
    };

    let mode = 'closed',
        frame = 0,
        last = 0,
        since = 0,
        timer = 0,
        water = 0,
        chosen = -1,
        active = 0,
        copied = 0,
        room = 0,
        grow = 0,
        kicked = false;
    const aim = { x: 0, y: 0, w: 0, h: 0 };

    function source() {
        // the button's glass exactly as it is on screen (it grows when pressed, rests when hidden)
        const r = trigger.getBoundingClientRect(),
            g = trigger.lgShape || { sx: 1, sy: 1, dx: 0, dy: 0 };
        return {
            x: r.left + r.width / 2 + g.dx,
            y: r.top + r.height / 2 + g.dy,
            w: r.width * g.sx,
            h: r.height * g.sy,
        };
    }
    function destination() {
        return {
            x: layer.clientWidth / 2,
            y: layer.clientHeight / 2,
            w: panel.offsetWidth,
            h: panel.offsetHeight - grow,
        };
    }
    let handAt = -1; // when the glass started handing back to the button
    function go(to) {
        mode = to;
        since = 0;
        handAt = -1;
    }

    function render(now) {
        if (mode === 'closed') return;
        frame = requestAnimationFrame(render);
        const dt = clamp((now - last) / 1000, 0, 0.05);
        last = now;
        since += dt;
        if (dropMode !== 'closed') dropRender(now);
        else if (room > 0 && !pillsOut())
            setRoom(room > 0.5 ? room * Math.exp(-dt / 0.06) : 0); // eases back if cut short
        else if (sweep && room > 0 && (mode === 'light' || mode === 'return'))
            setRoom(room > 0.5 ? room * Math.exp(-dt / 0.1) : 0); // the sheet sheds the pills' room as it falls back

        joinStep(dt);
        if (!sweep) pillsStep(dt); // closing with everything: the pills stay as they are while they melt
        if (closeAfterPills && !pillsOut()) {
            closeAfterPills = false;
            close();
        } // the pills are in: now close
        jellyStep(dt);

        // as in the reference: the bar floods with light, then stretches straight into the sheet;
        // closing lights the sheet and lets it fall straight back into the bar
        if (mode === 'rise' && since > 0.09) go('bloom');
        if (mode === 'bloom' && since > 0.55) go('open');
        if (mode === 'open' && !fieldIn && !closing) fieldAppear(); // the field forms once the sheet is open
        if (mode === 'light' && since > 0.11) go('return');

        const from = source(),
            dest = destination();
        let to = dest,
            k = { pos: [240, 23], w: [260, 25], h: [230, 21] };
        if (mode === 'rise') to = from;
        if (mode === 'return') {
            to = from;
            k = { pos: [300, 33], w: [150, 22], h: [330, 35] }; // width lags, so it spreads as it lands
        }
        const opening = mode === 'bloom' || mode === 'open';
        const showing = mode === 'open' || (mode === 'bloom' && since > 0.14);
        const lit =
            mode === 'rise' ||
            mode === 'light' ||
            ((mode === 'bloom' || mode === 'return') && since < 0.07);
        const pressed = drag.down;
        const glide = 1 - Math.exp(-dt / 0.045);
        for (const key in aim) aim[key] += (to[key] - aim[key]) * glide;

        // same press and drag as Start Now: the whole sheet follows the finger, held back like a
        // rubber band, keeps its shape with only a hint of stretch, and springs home on release
        const band = (d, limit) =>
            Math.sign(d) * limit * (1 - 1 / ((Math.abs(d) * 0.55) / limit + 1));
        let tx = 0,
            ty = 0,
            bx = 0,
            by = 0,
            lx = 0,
            ly = 0;
        if (drag.down) {
            const dx = drag.mx - drag.sx,
                dy = drag.my - drag.sy;
            const dist = Math.hypot(dx, dy) || 1,
                give = dist / (dist + 190);
            bx = band(dx, 90);
            by = band(dy, 62);
            tx = (dx / dist) * give * 20;
            ty = (dy / dist) * give * 24;
            lx = (Math.abs(dx) / dist) * give * 0.35;
            ly = (Math.abs(dy) / dist) * give * 0.35;
        } else if (drag.over && mode === 'open') {
            tx = drag.mx * 0.012;
            ty = drag.my * 0.016;
        }
        // same jelly release as the button: one shared rhythm that fades away
        const rel = (now - drag.released) / 1000;
        const free = !drag.down && rel < 2.2;
        const settle = clamp(rel - 1.2),
            ease = settle * settle * (3 - 2 * settle);
        const damp = (c) => (free ? mix(5.4, c, ease) : c);
        const tune = (v) => (free ? mix(170, v, ease) : v);

        for (let left = dt; left > 0; left -= 1 / 240) {
            const t = Math.min(left, 1 / 240);
            step(S.x, aim.x, ...k.pos, t);
            step(S.y, aim.y, ...k.pos, t);
            step(S.w, aim.w, ...k.w, t);
            step(S.h, aim.h, ...k.h, t);
            step(
                S.show,
                showing ? 1 : 0,
                showing ? 120 : 420,
                showing ? 22 : 41,
                t,
            );
            step(S.pullX, tx, tune(190), damp(22), t);
            step(S.pullY, ty, tune(190), damp(22), t);
            step(S.bodyX, bx, drag.down ? 260 : 300, drag.down ? 26 : 15, t); // follows closely, snaps home
            step(S.bodyY, by, drag.down ? 260 : 300, drag.down ? 26 : 15, t);
            step(S.longX, lx, tune(210), damp(18), t);
            step(S.longY, ly, tune(210), damp(18), t);
            step(
                S.wob,
                0,
                175,
                mode === 'light' || mode === 'return' ? 30 : 4.8,
                t,
            );
            step(
                S.flash,
                lit ? 1 : 0,
                lit ? 900 : mode === 'return' ? 260 : 80,
                lit ? 60 : mode === 'return' ? 32 : 18,
                t,
            ); // gone before the hand-back
            const glossy =
                mode === 'open' || (mode === 'bloom' && since > 0.25);
            step(
                S.gloss,
                glossy ? 1 : 0,
                glossy ? 70 : 900,
                glossy ? 17 : 60,
                t,
            );
            step(S.jiggle, free ? 1.4 * (1 - ease) : 0, 260, 32, t);
            step(S.swell, pressed ? 0.07 : 0, 330, pressed ? 24 : 21, t); // touched: grows evenly
            step(
                S.press,
                pressed ? 1 : 0,
                pressed ? 300 : 75,
                pressed ? 33 : 17.5,
                t,
            );
            step(
                S.hover,
                (drag.over || drag.down) && mode === 'open' ? 1 : 0,
                120,
                22,
                t,
            );
            step(S.mx, drag.mx, 240, 31, t);
            step(S.my, drag.my, 240, 31, t);
            step(S.gx, drag.down ? drag.sx : drag.mx, 130, 20, t);
            step(S.gy, drag.down ? drag.sy : drag.my, 130, 20, t);
        }

        // it lands: give the drop one push, then let it ring down on its own (no ripple in the glass)
        if (mode === 'bloom' && !kicked && since > 0.17) {
            kicked = true;
            S.wob.v += 1.15;
            S.pullY.v += 190;
        }
        if (REDUCE) {
            // Reduce Motion (as in the CMS): the sheet is simply where it goes (no bead, bloom or fall back into
            // the button) and nothing springs; the contents still fade and the light still answers
            for (const key of ['x', 'y', 'w', 'h']) {
                aim[key] = to[key];
                S[key].x = to[key];
                S[key].v = 0;
            }
            for (const sp of [
                S.pullX,
                S.pullY,
                S.bodyX,
                S.bodyY,
                S.longX,
                S.longY,
                S.wob,
                S.jiggle,
                S.swell,
            ]) {
                sp.x = 0;
                sp.v = 0;
            }
        }

        const w = Math.max(S.w.x, 8),
            h = Math.max(S.h.x, 8) + grow; // grows with the open list
        const cx = S.x.x + S.bodyX.x,
            cy = S.y.x + S.bodyY.x;
        const wide = 1 + S.jiggle.x,
            tall = (S.longY.x - S.longX.x) * S.jiggle.x;
        const scaleX =
            (1 + S.swell.x) *
            (1 + (S.longX.x * 0.07 - S.longY.x * 0.045) * wide) *
            (1 - tall * 0.03) *
            (1 + S.wob.x);
        const scaleY =
            (1 + S.swell.x) *
            (1 + (S.longY.x * 0.06 - S.longX.x * 0.045) * wide) *
            (1 + tall * 0.04) *
            (1 - S.wob.x * 0.9);
        const grown = clamp((h - grow - from.h) / Math.max(dest.h - from.h, 1));
        const radius = Math.min(w / 2, h / 2, 54);

        // contents swim into focus inside the glass
        const show = clamp(S.show.x);
        const press = clamp(S.press.x);
        const soften = (1 - show) * 6;
        const still = mode === 'open' && show > 0.995 && press < 0.01;
        content.style.opacity = still ? '' : show;
        // touched: the contents fade into the light near the fingertip only
        if (press > 0.01 && mode === 'open') {
            const fx = S.mx.x - (cx - dest.x) + panel.offsetWidth / 2,
                fy = S.my.x - (cy - dest.y) + panel.offsetHeight / 2;
            const fade = `radial-gradient(circle 130px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${(1 - press * 0.85).toFixed(3)}) 20%, #000)`;
            content.style.webkitMaskImage = content.style.maskImage = fade;
        } else if (content.style.maskImage) {
            content.style.webkitMaskImage = content.style.maskImage = '';
        }
        content.style.filter =
            soften > 0.1 && !still ? `blur(${soften}px)` : '';
        const zoom = 1 + (1 - show) * 0.22;
        const moveX =
            cx - dest.x + S.pullX.x * 0.3 + S.mx.x * 0.006 * S.hover.x;
        const moveY =
            cy - dest.y + S.pullY.x * 0.3 + S.my.x * 0.008 * S.hover.x;
        const fitX = opening
            ? clamp(w / dest.w, 0.5, 1.15)
            : clamp(w / dest.w, 0.3, 1);
        const fitY = opening
            ? clamp((h - grow) / dest.h, 0.5, 1.15)
            : clamp((h - grow) / dest.h, 0.3, 1);
        content.style.transform = `translate(${moveX}px, ${moveY}px) scale(${scaleX * zoom * mix(fitX, 1, show * show)}, ${scaleY * zoom * mix(fitY, 1, show * show)})`;

        // hand over between the real button and the glass, so neither pops in or out
        const smooth = (v) => v * v * (3 - 2 * v);
        // on the way home the hand-back starts only once the glass has landed on the button
        // (same place and size), so the two never cross-fade while they differ
        if (mode === 'return' && handAt < 0) {
            const off =
                Math.abs(S.x.x - from.x) +
                Math.abs(S.y.x - from.y) +
                Math.abs(S.w.x - from.w) +
                Math.abs(S.h.x - from.h);
            if ((off < 3 && since > 0.12) || since > 0.6) handAt = since;
        }
        const hand =
            mode === 'return' && handAt >= 0
                ? smooth(clamp((since - handAt) / 0.14))
                : 0;
        const glassIn =
            mode === 'rise'
                ? smooth(clamp(since / 0.07))
                : mode === 'return'
                  ? 1 - hand
                  : 1;
        // START NOW rides up with the glass as it fades away, and rides back down the same way
        const label =
            mode === 'rise'
                ? 1
                : mode === 'bloom'
                  ? 1 - smooth(clamp(since / 0.24))
                  : mode === 'return'
                    ? smooth(clamp((since - 0.05) / 0.3))
                    : 0;
        canvas.style.opacity = glassIn;
        trigger.style.opacity = 1 - glassIn;
        // once the glass has fully taken over, the real button stays hidden until the glass hands it
        // back on the way home, so no stray frame can show it sitting where it was
        if (glassIn >= 0.999 && mode !== 'return')
            trigger.classList.add('lg-away');
        else if (mode === 'return' && hand > 0)
            trigger.classList.remove('lg-away');
        ghost.style.opacity = label * glassIn;
        // on the way home it settles exactly on the real button's text before handing over
        const home =
            mode === 'return' ? smooth(clamp((since - 0.18) / 0.2)) : 0;
        // it leaves with the same blur the click gave it, and only sharpens once back home
        const enter = mode === 'rise' ? smooth(clamp(since / 0.09)) : 1; // blurs in, as the click lights it
        const hazy =
            (trigger.offsetHeight * 0.085 * (1 - home) +
                (1 - label) * 3 * (1 - home)) *
            enter;
        ghost.style.filter = hazy > 0.08 ? `blur(${hazy}px)` : 'none';
        ghost.style.transform = `translate(${mix(cx, from.x, home)}px, ${mix(cy, from.y, home)}px) translate(-50%, -50%)`;

        if (lens) draw(dt, dest, cx, cy, w, h, radius, scaleX, scaleY, grown);

        if (mode === 'return' && handAt >= 0 && since - handAt > 0.14)
            finishClose();
    }

    // room for the open modal with its list, stretch, wobble and shadow; it only changes
    // when the window does, so nothing is reallocated while animating
    let boxW = 0,
        boxH = 0;
    function sizeCanvas(vw, vh, dpr) {
        const tall = desktop.matches; // (the larger desktop sheet)
        boxW = Math.min(
            Math.ceil(Math.min(tall ? 820 : 580, vw - 28) * 1.25) + 170,
            vw + 80,
        );
        boxH = Math.min(tall ? 800 : 660, vh + 80);
        const pw = Math.round(boxW * dpr),
            ph = Math.round(boxH * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
            canvas.style.width = boxW + 'px';
            canvas.style.height = boxH + 'px';
            gl.viewport(0, 0, pw, ph);
        }
    }
    function refreshBehind(vw, vh) {
        const blurred = copyBehind(vw, vh);
        [lensStyle ? sharp : mid, blurred, null, mid, wavesOnly].forEach(
            (source, i) => {
                if (!source) return; // unit 2 holds the water
                gl.activeTexture(gl.TEXTURE0 + i);
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGB,
                    gl.RGB,
                    gl.UNSIGNED_BYTE,
                    source,
                );
            },
        );
    }
    // do the costly preparation before the animation starts, not during its first frames
    let prepared = false;
    function prepare() {
        if (!lens || mode !== 'closed') return;
        const vw = window.innerWidth,
            vh = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        sizeCanvas(vw, vh, dpr);
        refreshBehind(vw, vh);
        prepared = true;
    }
    // once the intro is over, run the glass once unseen so the first opening does not hitch
    const warm = setTimeout(() => {
        snapshotLogo();
        requestAnimationFrame(() => {
            if (!lens || mode !== 'closed') return;
            prepare();
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0, 0, 2, 2);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            prepared = false;
        });
    }, 5200);

    function draw(dt, dest, cx, cy, w, h, radius, scaleX, scaleY, grown) {
        const vw = layer.clientWidth,
            vh = layer.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        sizeCanvas(vw, vh, dpr);
        // Copying what is behind the glass means reading pixels back, which can stall a frame.
        // So it is never done while the glass is changing shape: one copy is taken up front and
        // held (it is heavily blurred), and refreshing resumes once the modal has settled.
        if (
            lensStyle ||
            !copied ||
            (mode === 'open' && since > 0.9 && ++copied % 3 === 0)
        ) {
            refreshBehind(vw, vh);
            copied = copied || 1;
        }
        water = Math.min(water + dt, 0.1);
        while (water >= 1 / 60) {
            stepWater();
            water -= 1 / 60;
        }
        for (let i = 0; i < bytes.length; i++)
            bytes[i] = clamp(128 + cur[i] * 230, 0, 255);
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.LUMINANCE,
            COLS,
            ROWS,
            0,
            gl.LUMINANCE,
            gl.UNSIGNED_BYTE,
            bytes,
        );

        const ox = Math.round(cx - boxW / 2),
            oy = Math.round(cy - boxH / 2);
        canvas.style.transform = `translate(${ox}px, ${oy}px)`;
        gl.disable(gl.SCISSOR_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(u.uOrigin, ox, oy);
        gl.uniform1f(u.uTall, boxH);

        gl.uniform2f(u.uRes, vw, vh);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform2f(u.uC, cx, cy);
        gl.uniform2f(u.uHalf, w / 2, h / 2);
        gl.uniform1f(u.uRad, radius);
        gl.uniform2f(u.uPull, S.pullX.x, S.pullY.x);
        gl.uniform2f(u.uGrab, S.gx.x, S.gy.x);
        gl.uniform2f(u.uScale, scaleX, scaleY);
        gl.uniform1f(
            u.uSlosh,
            clamp(S.pullX.v / 2600 + S.wob.v * 0.035, -0.06, 0.06),
        );
        gl.uniform2f(u.uMouse, S.mx.x - (cx - vw / 2), S.my.x - (cy - vh / 2)); // from the sheet's centre
        gl.uniform1f(u.uHover, clamp(S.hover.x));
        gl.uniform1f(u.uPress, clamp(S.press.x));
        gl.uniform1f(u.uSolid, 0.35 + 0.65 * grown);
        gl.uniform1f(u.uLens, lensStyle ? 1 : 0);
        gl.uniform1f(u.uGloss, clamp(S.gloss.x));
        gl.uniform1f(u.uFlash, clamp(S.flash.x));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // the page may still be moving under the open sheet (a fast scroll is still gliding in when it opens): retake
    // the still of the logo as it moves, so the glass never shows an old pose (at most every 33 ms, plus once
    // when it settles, like Start Now)
    let markAt = 0;
    const onLogoMove = (e) => {
        if (mode === 'closed') return;
        const now = performance.now();
        if (!(e.detail && e.detail.settled) && now - markAt < 33) return;
        markAt = now;
        snapshotLogo();
    };
    document.addEventListener('opticore:logomove', onLogoMove);
    function open() {
        if (mode !== 'closed') return;
        ensureLens();
        snapshotLogo(); // (always: the logo may have moved on scroll since the last time)
        layer.hidden = false;
        const from = source();
        for (const key in S) S[key].x = S[key].v = 0;
        S.x.x = from.x;
        S.y.x = from.y;
        S.w.x = from.w;
        S.h.x = from.h;
        Object.assign(aim, from);
        copied = prepared ? 1 : 0;
        prepared = false;
        setRoom(0);
        selectionReset();
        joinReset();
        jellyReset();
        fieldHide();
        pillsReset();
        closeAfterPills = false;
        sweep = false;
        closing = false;
        cur.fill(0);
        prev.fill(0);
        drag.down = drag.over = false;
        drag.released = -1e9;
        content.style.opacity = 0;
        go('rise');
        kicked = false;
        last = performance.now();
        const type = getComputedStyle(trigger);
        ghost.style.font = type.font;
        ghost.style.letterSpacing = type.letterSpacing;
        trigger.setAttribute('aria-expanded', 'true');
        if (page) page.inert = true;
        panel.focus({ preventScroll: true });
        if (lens) gl.clear(gl.COLOR_BUFFER_BIT);
        // queued after the waves' own frame callback, so the lens sees the current frame
        render(last);
    }
    // ----- the field forms like a drop of glass once the sheet is open: first the lens appears,
    // then what is inside rises up through it, large and blurred, and settles sharp.
    // Leaving is the same in reverse: the contents swell and blur away, then the glass melts. -----
    const fieldParts = () => [value, find('.om-chevron'), skipLabel];
    let fieldIn = false,
        closing = false;
    const ease = 'cubic-bezier(.2,.7,.2,1)';
    function fieldHide() {
        [select, split, skip, goo, ...pills, ...fieldParts()].forEach((el) =>
            el.getAnimations().forEach((a) => a.cancel()),
        );
        select.style.opacity = skip.style.opacity = '0';
        fieldIn = false;
    }
    function fieldAppear() {
        fieldIn = true;
        select.style.opacity = skip.style.opacity = '';
        // the field forms first, Skip a moment after it
        [
            [select, 0],
            [skip, 90],
        ].forEach(([el, wait]) =>
            el.animate(
                [
                    {
                        opacity: 0,
                        transform: 'scale(1.12)',
                        filter: 'blur(2px) brightness(1.08)',
                    },
                    {
                        opacity: 0.55,
                        transform: 'scale(1.05)',
                        filter: 'blur(0.6px) brightness(1.04)',
                        offset: 0.45,
                    },
                    { opacity: 1, transform: 'none', filter: 'none' },
                ],
                { duration: 420, delay: wait, easing: ease, fill: 'backwards' },
            ),
        );
        fieldParts().forEach((el) =>
            el.animate(
                [
                    {
                        opacity: 0,
                        transform: 'scale(1.7, 2.1)',
                        filter: 'blur(10px)',
                    },
                    {
                        opacity: 0.75,
                        transform: 'scale(1.18, 1.3)',
                        filter: 'blur(3px)',
                        offset: 0.5,
                    },
                    { opacity: 1, transform: 'none', filter: 'none' },
                ],
                {
                    duration: 420,
                    delay: el === skipLabel ? 270 : 180,
                    easing: ease,
                    fill: 'backwards',
                },
            ),
        );
    }
    function fieldVanish(done) {
        fieldParts().forEach((el) =>
            el.animate(
                [
                    { opacity: 1, transform: 'none', filter: 'none' },
                    {
                        opacity: 0,
                        transform: 'scale(1.6, 1.9)',
                        filter: 'blur(9px)',
                    },
                ],
                {
                    duration: 220,
                    easing: 'cubic-bezier(.5,0,.8,.4)',
                    fill: 'forwards',
                },
            ),
        );
        // pills that are out melt away with the field (their own motion stays as it is)
        [goo, ...pills].forEach((el) =>
            el.animate(
                [
                    { opacity: 1, filter: 'none' },
                    { opacity: 0, filter: 'blur(3px)' },
                ],
                {
                    duration: 260,
                    delay: 100,
                    easing: 'cubic-bezier(.4,0,.7,.4)',
                    fill: 'forwards',
                },
            ),
        );
        const glass = [select, split, skip].map((el) =>
            el.animate(
                [
                    { opacity: 1, transform: 'none', filter: 'none' },
                    {
                        opacity: 0,
                        transform: 'scale(1.06)',
                        filter: 'blur(2px) brightness(1.06)',
                    },
                ],
                {
                    duration: 260,
                    delay: 150,
                    easing: 'cubic-bezier(.4,0,.7,.4)',
                    fill: 'forwards',
                },
            ),
        );
        glass[0].onfinish = done;
    }

    function close(all) {
        if (
            mode === 'closed' ||
            mode === 'light' ||
            mode === 'return' ||
            closing
        )
            return;
        // pills out: fold them back into the field first, and close the sheet once they are in;
        // a click outside (all) melts everything away together with the sheet instead
        if (mode === 'open' && pillsOut()) {
            if (!all) {
                pillsToggle(false);
                closeAfterPills = true;
                return;
            }
            sweep = true;
            closeAfterPills = false;
        }
        dropReset();
        drag.down = false;
        // the sheet closes straight away and takes everything inside it along: the contents fade and
        // shrink with the glass as it falls back into the button (no separate melt of the field first)
        fieldIn = false;
        go('light');
    }
    function finishClose() {
        cancelAnimationFrame(frame);
        mode = 'closed';
        layer.hidden = true;
        if (page) page.inert = false;
        trigger.style.opacity = '';
        trigger.classList.remove('lg-away');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.dispatchEvent(new CustomEvent('lg:wobble')); // the droplet quivers as it re-forms
        trigger.focus({ preventScroll: true });
    }

    // ----- the glass answers the pointer like the button does -----
    const local = (e) => [
        e.clientX - layer.clientWidth / 2,
        e.clientY - layer.clientHeight / 2,
    ];
    const letGo = () => {
        if (!drag.down) return;
        drag.down = false;
        if (Math.hypot(S.pullX.x + S.bodyX.x, S.pullY.x + S.bodyY.x) > 6)
            drag.released = performance.now();
    };
    on(panel, 'pointerenter', (e) => {
        [drag.mx, drag.my] = local(e);
        S.mx.x = drag.mx;
        S.my.x = drag.my;
        if (e.pointerType === 'mouse') drag.over = true;
    });
    on(panel, 'pointerleave', (e) => {
        if (e.pointerType === 'mouse') drag.over = false;
    });
    on(panel, 'pointermove', (e) => {
        [drag.mx, drag.my] = local(e); // no waves from hovering, only the light follows
    });
    on(panel, 'pointerdown', (e) => {
        if (isShown() && !e.target.closest('.om-field')) showMenu(false);
        if (pillsOpen && !e.target.closest('.om-field')) pillsToggle(false);
        if (
            mode !== 'open' ||
            e.button !== 0 ||
            e.target.closest('button, a, .om-drop')
        )
            return;
        [drag.mx, drag.my] = local(e);
        drag.sx = drag.mx;
        drag.sy = drag.my;
        drag.down = true;
        panel.setPointerCapture(e.pointerId); // no waves from a click, only the light
    });
    on(panel, 'pointerup', letGo);
    on(panel, 'pointercancel', letGo);
    on(panel, 'lostpointercapture', letGo);

    // ----- dropdown: field -> dome -> bright drop -> list, and the same road back -----
    const D = {
        x: spring(),
        y: spring(),
        w: spring(),
        h: spring(),
        show: spring(),
        glow: spring(),
        bump: spring(),
        wob: spring(),
    };
    let dropKicked = false;
    let dropMode = 'closed',
        dropSince = 0,
        dropLast = 0;
    const isShown = () =>
        dropMode === 'dome' ||
        dropMode === 'egg' ||
        dropMode === 'bloom' ||
        dropMode === 'open';

    // measured inside the field, so the modal's own movement does not disturb it
    function dropShapes() {
        const w = select.offsetWidth,
            h = select.offsetHeight;
        menu.style.width = w + 'px'; // as wide as the field
        const listH = menu.offsetHeight;
        return {
            field: { x: w / 2, y: h / 2, w, h },
            dome: { x: w / 2, y: h / 2, w: w * 0.5, h: h * 0.82 },
            egg: { x: w / 2, y: h * 0.98, w: h * 1.75, h: h * 1.9 },
            list: { x: w / 2, y: listH / 2, w, h: listH },
        };
    }
    function dropDraw(shapes) {
        // jelly: wider and flatter, then narrower and taller, fading away
        const wob = D.wob.x;
        const w = Math.max(D.w.x * (1 + wob), 8),
            h = Math.max(D.h.x * (1 - wob * 0.8), 8);
        drop.style.width = w + 'px';
        drop.style.height = h + 'px';
        drop.style.transform = `translate(${D.x.x - w / 2}px, ${D.y.x - h / 2}px)`;
        const grown =
            dropMode === 'bloom' || dropMode === 'open' || dropMode === 'sink'
                ? clamp(
                      (h - shapes.egg.h) /
                          Math.max(shapes.list.h - shapes.egg.h, 1),
                  )
                : 0;
        const round = Math.min(
            mix(Math.min(w, h) / 2, 36, grown),
            w / 2,
            h / 2,
        );
        const lean = clamp(wob * 7, -0.45, 0.45); // opposite corners swell in turn
        drop.style.borderRadius = `${round * (1 + lean)}px ${round * (1 - lean)}px`;

        const light = clamp(D.glow.x);
        glow.style.opacity = light;
        const rise = Math.max(D.bump.x, 0);
        bump.style.opacity = clamp(rise * 2.5);
        bump.style.transform = `scaleY(${rise})`;

        // items arrive stretched and soft inside the glass, then draw into focus
        const show = clamp(D.show.x);
        menu.style.opacity = show;
        menu.style.filter = show < 0.99 ? `blur(${(1 - show) * 8}px)` : 'none';
        menu.style.transform =
            `translate(-50%, -50%) scale(${(1 + wob * 0.5) * mix(clamp(w / shapes.list.w, 0.62, 1.12), 1, show) * (1 + (1 - show) * 0.12)}, ` +
            `${(1 - wob * 0.45) * mix(clamp(h / shapes.list.h, 0.62, 1.12), 1, show) * (1 + (1 - show) * 0.34)})`;
        // the field's own text leaves with the first squeeze, and returns blurred inside the glow
        const label =
            dropMode === 'dome'
                ? 1 - clamp(dropSince / 0.05)
                : dropMode === 'land'
                  ? clamp(dropSince / 0.12)
                  : 0;
        dropLabel.style.opacity = label;
        dropLabel.style.filter =
            dropMode === 'dome'
                ? 'blur(4.8px)'
                : dropMode === 'land' && light > 0.03
                  ? `blur(${light * 4}px)`
                  : 'none';
        dropLabel.style.zIndex = 1;
        // closing ends with a cross-fade, so the field is there before the glass leaves
        const hand = dropMode === 'land' ? clamp((dropSince - 0.12) / 0.18) : 0;
        select.style.opacity = hand;
        drop.style.opacity = 1 - hand * hand;
        drop.style.pointerEvents = isShown() ? 'auto' : 'none';
        setRoom(Math.max(D.y.x + h / 2 - shapes.field.h, 0));
    }
    // extra height the list needs: Continue moves down with it, and the centred modal
    // grows equally upward and downward
    function setRoom(extra) {
        room = extra;
        const base = Math.min(
            desktop.matches ? 390 : 260,
            layer.clientHeight - 28,
        ); // (same as .om-panel's height)
        grow = Math.min(extra, Math.max(layer.clientHeight - 12 - base, 0));
        field.style.marginBottom = extra > 0.1 ? extra + 'px' : '';
        panel.style.height = grow > 0.1 ? base + grow + 'px' : '';
    }
    function dropRender(now) {
        const dt = clamp((now - dropLast) / 1000, 0, 0.05);
        dropLast = now;
        dropSince += dt;
        const next = (after, mode) => {
            if (dropSince > after) {
                dropMode = mode;
                dropSince = 0;
            }
        };
        if (dropMode === 'dome') next(0.07, 'egg');
        else if (dropMode === 'egg') next(0.12, 'bloom');
        else if (dropMode === 'bloom') next(0.45, 'open');
        // closing retraces the opening: list -> bright drop -> dome -> field
        else if (dropMode === 'sink') next(0.2, 'pinch');
        else if (dropMode === 'pinch') next(0.08, 'land');

        const shapes = dropShapes();
        const opening = dropMode === 'bloom' || dropMode === 'open';
        const egg = dropMode === 'egg' || dropMode === 'sink';
        const dome = dropMode === 'dome' || dropMode === 'pinch';
        const to = opening
            ? shapes.list
            : egg
              ? shapes.egg
              : dome
                ? shapes.dome
                : shapes.field;
        const k = opening
            ? { pos: [240, 25], w: [250, 22], h: [230, 21] }
            : dropMode === 'egg'
              ? { pos: [330, 31], w: [360, 32], h: [330, 30] }
              : dropMode === 'sink'
                ? { pos: [260, 29], w: [280, 29], h: [270, 28] }
                : dome
                  ? { pos: [520, 44], w: [620, 46], h: [520, 44] }
                  : { pos: [400, 33], w: [330, 27], h: [440, 36] };
        const showing =
            dropMode === 'open' || (dropMode === 'bloom' && dropSince > 0.03);
        const lit =
            dropMode === 'dome' ||
            dropMode === 'egg' ||
            dropMode === 'pinch' ||
            (dropMode === 'bloom' && dropSince < 0.04) ||
            (dropMode === 'sink' && dropSince > 0.05);
        const domed = dome || (dropMode === 'land' && dropSince < 0.03);
        for (let left = dt; left > 0; left -= 1 / 240) {
            const t = Math.min(left, 1 / 240);
            step(D.x, to.x, ...k.pos, t);
            step(D.y, to.y, ...k.pos, t);
            step(D.w, to.w, ...k.w, t);
            step(D.h, to.h, ...k.h, t);
            step(
                D.show,
                showing ? 1 : 0,
                showing ? 130 : 300,
                showing ? 22 : 35,
                t,
            );
            step(D.glow, lit ? 1 : 0, lit ? 600 : 90, lit ? 49 : 19, t);
            step(D.bump, domed ? 1 : 0, 420, domed ? 34 : 29, t);
            step(
                D.wob,
                0,
                190,
                dropMode === 'bloom' || dropMode === 'open' ? 5.6 : 30,
                t,
            );
        }
        if (REDUCE) {
            // Reduce Motion: the drop takes its shape at once, without wobble or dome; it still fades and lights
            for (const key of ['x', 'y', 'w', 'h']) {
                D[key].x = to[key];
                D[key].v = 0;
            }
            D.wob.x = D.wob.v = 0;
            D.bump.x = D.bump.v = 0;
        }
        if (dropMode === 'bloom' && !dropKicked && dropSince > 0.13) {
            dropKicked = true;
            D.wob.v += 1.1;
        }
        dropDraw(shapes);
        if (dropMode === 'land' && dropSince > 0.32) {
            dropReset();
            setRoom(0);
        }
    }
    function dropReset() {
        dropMode = 'closed';
        drop.style.visibility = 'hidden';
        select.style.opacity = drop.style.opacity = '';
        select.setAttribute('aria-expanded', 'false');
    }

    // ----- Continue (round play button): separates from the field once a service is chosen -----
    const J = spring(),
        tip = spring();
    let clinging = 0; // how hard the neck is pulling, 0..1
    const dropletQ = spring(),
        fieldQ = spring(); // jelly ring-down of the play button and the field
    let pending = false,
        apart = false;
    function joinStep(dt) {
        if (mode === 'light' || mode === 'return') return;
        const want =
            mode === 'open' && chosen >= 0 && dropMode === 'closed' && !pending
                ? 1
                : 0;
        if (!want && J.x === 0 && !pending) return;
        for (let left = dt; left > 0; left -= 1 / 240) {
            const t = Math.min(left, 1 / 240);
            step(J, want, want ? 78 : 190, want ? 12 : 26, t);
            step(tip, 0, 380, 20, t);
            // water has no sudden kicks: the neck draws both drops out, and when it
            // snaps surface tension takes them back and they ring down by themselves
            step(dropletQ, clinging * 0.13, 230, want ? 4.6 : 30, t);
            step(fieldQ, clinging * 0.055, 140, want ? 4.2 : 30, t);
        }
        if (REDUCE) {
            // Reduce Motion: the neck is simply there (or gone), with no ring-down
            J.x = want;
            J.v = 0;
            for (const sp of [tip, dropletQ, fieldQ]) sp.x = sp.v = 0;
        }
        if (!want && J.x < 0.004) J.x = J.v = 0;
        joinDraw(want);
        if (pending && J.x < 0.05) {
            pending = false;
            J.x = J.v = 0;
            joinDraw(0);
            showMenu(true);
        }
    }
    function joinDraw(want) {
        const size = select.offsetHeight,
            space = 16;
        const at = Math.max(J.x, 0),
            offset = at * (size + space); // how far the button has travelled right
        const gap = offset - size; // space between the two shapes
        const reach = 15; // the neck snaps beyond this gap
        const done = clamp((at - 0.62) / 0.36);
        slot.style.width = offset + 'px';
        slot.style.visibility = at > 0.01 ? 'visible' : 'hidden';
        const round = mix(0.55, 1, clamp(at * 1.12));
        clinging =
            want && gap > -10 && gap < reach
                ? clamp((gap + 10) / (reach + 6))
                : 0; // drawn out while the two still cling
        split.style.left = gap + 'px';
        const q = dropletQ.x;
        split.style.transform = `scale(${round * (1 + q)}, ${round / (1 + q)})`;
        // the surface lags behind the body, so the drop turns slightly egg-shaped as it moves
        const egg = clamp(dropletQ.v * 5, -7, 7);
        next.style.borderRadius =
            Math.abs(egg) > 0.1
                ? `${50 - egg}% ${50 + egg}% ${50 + egg}% ${50 - egg}% / 50%`
                : '';
        // the icon floats inside, moving less than the glass around it
        playIcon.style.transform = `scale(${1 - q * 0.45}, ${1 + q * 0.45})`;

        split.style.opacity = clamp(at * 3.5);
        // whatever is still inside the field stays hidden, so it emerges from the right edge
        const hide =
            gap < 0
                ? `radial-gradient(circle ${size / 2}px at ${-gap - size / 2}px 50%, transparent 98%, #000 100%)`
                : 'none';
        split.style.webkitMaskImage = split.style.maskImage = hide;
        split.style.clipPath =
            gap < 0
                ? `inset(-30px -30px -30px ${Math.max(-gap - size / 2, 0)}px)`
                : 'none';
        next.disabled = !(want && at > 0.8);
        playIcon.style.opacity = done;
        playIcon.style.filter =
            done > 0.02 && done < 0.98 ? `blur(${(1 - done) * 5}px)` : 'none';

        // the neck: broad as they part, thinning to nothing, then both tips spring back
        const pull = clamp(gap / reach),
            cy = size / 2;
        if (gap > reach && !apart) {
            apart = true;
            tip.x = 1;
            tip.v = 0;
        }
        if (gap < reach) apart = false;
        let fill = '',
            edge = '';
        if (gap > -9 && gap < reach) {
            // it joins the two curved outlines and is pinched in the middle
            const r0 = size / 2,
                r1 = r0 * round,
                a = r1 * 0.74;
            const waist = a * 0.66 * Math.pow(1 - pull, 1.2) + 0.5;
            const x0 = -(r0 - Math.sqrt(r0 * r0 - a * a)) - 0.5;
            const x1 =
                Math.max(gap, -4) +
                (r0 - Math.sqrt(Math.max(r1 * r1 - a * a, 0))) +
                0.5;
            const xm = (x0 + x1) / 2,
                bend = 2 * waist - a; // curve passes through the waist
            const top = `M${x0} ${cy - a}Q${xm} ${cy - bend} ${x1} ${cy - a}`;
            fill = `${top}L${x1} ${cy + a}Q${xm} ${cy + bend} ${x0} ${cy + a}Z`;
            edge = `${top}M${x1} ${cy + a}Q${xm} ${cy + bend} ${x0} ${cy + a}`;
        } else if (gap >= reach && tip.x > 0.03) {
            const d = tip.x * 7,
                r = 15;
            fill =
                `M-2 ${cy - r}C-2 ${cy - r / 3} ${d} ${cy - r / 4} ${d} ${cy}S-2 ${cy + r / 3} -2 ${cy + r}Z` +
                `M${gap + 2} ${cy - r}C${gap + 2} ${cy - r / 3} ${gap - d} ${cy - r / 4} ${gap - d} ${cy}S${gap + 2} ${cy + r / 3} ${gap + 2} ${cy + r}Z`;
        }
        neckFill.setAttribute('d', fill);
        neckEdge.setAttribute('d', edge);
    }
    function joinReset() {
        pending = false;
        apart = false;
        J.x = J.v = tip.x = tip.v = 0;
        dropletQ.x = dropletQ.v = fieldQ.x = fieldQ.v = 0;
        clinging = 0;
        joinDraw(0);
    }
    // if Continue is out, it flows back into the field first and the list opens after it
    function openMenu() {
        if (pending) {
            pending = false;
            return;
        }
        if (J.x > 0.05) pending = true;
        else showMenu(true);
    }

    // ----- Company / Individual / Other's: the field opens like a dropdown, but instead of a list
    // three pills bud out of it one after another, exactly the way Continue separates from the
    // field: each starts hidden inside the one above, travels out on a bouncy spring while it grows,
    // held by a pinched liquid neck that snaps once they part, and its label blurs in at the end.
    // Closing runs the other way, last pill first, each flowing back up into the one above it. -----
    const pills = [...layer.querySelectorAll('.om-pill')];
    const goo = find('.om-goo'),
        gooFilter = goo.querySelector('filter'),
        gooShapes = [...goo.querySelectorAll('rect:not(.om-goo-solo)')];
    const gooWaists = [...goo.querySelectorAll('path')];
    const gooSolo = goo.querySelector('.om-goo-solo');
    const pillLabels = pills.map((el) => el.querySelector('.om-pill-label'));
    const P = pills.map(() => ({
        at: spring(),
        tip: spring(),
        q: spring(),
        dy: spring(),
        qd: 7.4,
        dyd: 8,
        apart: false,
        cling: 0,
        want: 0,
        joined: false,
    }));
    const recoil = [spring(), spring(), spring(), spring()]; // the field and each pill spring back when one tears off
    let pillsOpen = false,
        closeAfterPills = false,
        sweep = false; // (a close waits for the pills to fold away)
    const PILLS_OPEN = 1.6,
        PILLS_CLOSE = 1.25; // seconds for all three pills to form (each then wobbles) / to merge back
    const E = spring(); // the whole shape change, 0 (closed) to 1 (open)
    let pace = 0; // moves at a steady speed; E follows it smoothly
    let together = false; // closing from fully open: all pills merge back at once
    const PILLS_TOGETHER = 0.7; // seconds for that merge
    let chain = false; // opening from closed: all three drop out together like a released chain
    const PILLS_CHAIN = 1.0; // seconds for the chain to drop and split (the wobbles ring on after)
    const CHAIN_Q = [5.6, 8.5, 11.6],
        CHAIN_QD = [7.4, 5.8, 4.6]; // each link further down wobbles more, and for longer
    const CHAIN_DY = [50, 95, 150],
        CHAIN_DYD = [9, 7, 5.4]; // and bounces further on its drop
    const pillsOut = () => pillsOpen || E.x > 0.004 || E.v !== 0;
    function pillsToggle(open) {
        if (open && (mode !== 'open' || closing || closeAfterPills)) return;
        if (!open && pillsOpen && E.x > 0.97) together = true; // (from part-way open, they fold back in turn)
        if (open && !pillsOpen && E.x < 0.003 && !together) chain = true; // from fully closed: they open together, as a chain
        pillsOpen = open;
        select.setAttribute('aria-expanded', String(open));
        select.classList.toggle('om-pills-open', open);
    }
    function pillsStep(dt) {
        if (mode === 'light' || mode === 'return' || !pillsOut()) return;
        for (let left = dt; left > 0; left -= 1 / 240) {
            const t = Math.min(left, 1 / 240);
            // out: a little overshoot so the separated pills bounce and settle; back: firm, no bounce
            // slow enough that each pill can form in turn; back in a little quicker
            // a steady pace, so every pill gets the same time, then E follows it smoothly
            const span = together
                ? PILLS_TOGETHER
                : chain
                  ? PILLS_CHAIN
                  : pillsOpen
                    ? PILLS_OPEN
                    : PILLS_CLOSE;
            pace = pillsOpen
                ? Math.min(pace + t / span, 1)
                : Math.max(pace - t / span, 0);
            // (only once the shape itself has fully arrived, not just the timer, or it would switch
            //  back to one-by-one mid-way and show a step)
            if ((pace === 0 && E.x < 0.003) || (pace === 1 && E.x > 0.997))
                together = chain = false;
            step(E, pace, 90, 19, t);
            P.forEach((p) => {
                step(p.q, 0, 280, p.qd, t);
                step(p.dy, 0, 170, p.dyd, t);
            }); // the wobble: a few swings, settled within its turn                         // a free drop wobbles for a while
            recoil.forEach((r) => step(r, 0, 105, 5.7, t));
        }
        if (REDUCE) {
            // Reduce Motion: the pills are simply out (or in), without budding one by one or wobbling
            pace = pillsOpen ? 1 : 0;
            E.x = pace;
            E.v = 0;
            P.forEach((p) => {
                p.q.x = p.q.v = 0;
                p.dy.x = p.dy.v = 0;
            });
            recoil.forEach((r) => (r.x = r.v = 0));
        }
        if (!pillsOpen && pace === 0 && E.x < 0.003 && Math.abs(E.v) < 0.05) {
            E.x = E.v = 0;
            together = chain = false;
        } // fully in: next opening is one by one again
        pillsDraw();
    }
    // As in the reference: the field lights up and swells, the lit body stretches down into one long
    // capsule, lobes swell where each pill will sit with waists between them, and the waists thin,
    // pinch and snap, leaving separate pills that round off and settle. Closing runs it backwards.
    function pillsDraw() {
        const size = select.offsetHeight || 56,
            space = 18;
        const W = select.offsetWidth,
            cx = W / 2,
            n = P.length;
        const shapeOf = (el) => {
            const j = jellies.find((j) => j.el === el);
            return (j && j.shape) || { x: 0, y: 0, sx: 1, sy: 1 };
        };
        const smoothstep = (a, b, v) => {
            const t = clamp((v - a) / (b - a));
            return t * t * (3 - 2 * t);
        };
        const rect = (r, b) => {
            if (!b || b.w < 0.5 || b.h < 0.5) {
                r.setAttribute('width', 0);
                r.setAttribute('height', 0);
                return;
            }
            r.setAttribute('x', b.x.toFixed(2));
            r.setAttribute('y', b.y.toFixed(2));
            r.setAttribute('width', b.w.toFixed(2));
            r.setAttribute('height', b.h.toFixed(2));
            r.setAttribute('rx', (b.rx ?? Math.min(b.w, b.h) / 2).toFixed(2));
        };
        const on = pillsOut();
        goo.classList.toggle('on', on);
        select.classList.toggle('om-goo-on', on);

        const e = E.x;
        const glow = smoothstep(0, 0.04, e) * (1 - smoothstep(0.08, 0.16, e)); // lit as it first starts to stretch
        const swell = glow * 0.06; // and swells a little with the light
        // the body reaches down one pill at a time, just ahead of that pill's turn to split off
        // each pill has its own third of the sequence: reach, swell, pinch and snap, then wobble;
        // the next one only starts reaching once the last has wobbled and settled
        // each pill's own clock: one after another normally; all at once when they merge back together
        // as a chain: one shared drop, each link only a moment behind the one above it
        const ei = (i) =>
            together
                ? i / 3 + e * 0.2
                : chain
                  ? i / 3 + 0.26 * clamp((e - i * 0.08) / 0.6)
                  : e;
        const reachOf = (i) => smoothstep(i / 3, i / 3 + 0.12, ei(i));
        const last = n * (size + space) + size; // bottom of the last pill
        const length = P.reduce(
            (l, p, i) => l + reachOf(i) * (size + space),
            size,
        );
        // merging together: once joined, the whole body draws up into the field at once
        const pull = together ? reachOf(0) : 1;
        const rest = P.map((p, i) => (i + 1) * (size + space) * pull);
        const tops = rest.map((y, i) => y + P[i].dy.x); // (+ the chain's bounce on its drop)

        const f = shapeOf(select);
        const boxes = [
            {
                x: cx - (W * (1 + swell) * f.sx) / 2 + f.x,
                y: size / 2 - (size * (1 + swell) * f.sy) / 2 + f.y,
                w: W * (1 + swell) * f.sx,
                h: size * (1 + swell) * f.sy,
            },
        ];
        const bridges = [];
        let need = 0,
            joinedMost = 0;
        P.forEach((p, i) => {
            // each lobe swells once the body has reached past it, then its waist above thins and snaps
            // normally the body reaches down pill by pill; merging together, every pill draws back into
            // the one above it at the same time (so none is left waiting for the one below)
            const reached = together
                ? pull > 0.01
                    ? 1
                    : 0
                : clamp((length - rest[i]) / size);
            const filled = together
                ? size * smoothstep(0, 0.25, pull)
                : clamp(length - rest[i], 0, size); // how much of it the body has reached
            // one after another: each lobe swells, its waist thins and snaps, then the next begins
            const at = i / 3 + 0.08; // its turn (see reachOf)
            const lobe = smoothstep(at, at + 0.08, ei(i)) * reached;
            const sep = smoothstep(at + 0.04, at + 0.12, ei(i)); // 0: joined, 1: snapped apart (then it wobbles)
            const was = p.at.x;
            p.at.x = sep; // (the rest of the code reads this)
            if (was < 0.9 && sep >= 0.9 && chain) {
                // a link of the chain comes free: lower ones swing more
                p.qd = CHAIN_QD[i];
                p.dyd = CHAIN_DYD[i];
                p.q.v += CHAIN_Q[i];
                p.dy.v += CHAIN_DY[i];
                recoil[i].v -= 2;
                S.wob.v += 0.4;
            } else if (was < 0.9 && sep >= 0.9) {
                p.qd = 7.4;
                p.q.v += 3.2;
                recoil[i].v -= 2;
                S.wob.v += 0.6;
            } // it snaps free: it wobbles, the one above springs back, and the sheet wobbles as it grows
            else if (was >= 0.9 && sep < 0.9) {
                S.wob.v += together ? 0.15 : 0.45;
            } // it merges back: the sheet wobbles as it shrinks (one wobble when all merge at once)
            const q = p.q.x,
                bulge = 1 + lobe * (1 - sep) * 0.1; // lobes round out while still joined
            joinedMost = Math.max(joinedMost, lobe * (1 - sep));
            const s = shapeOf(pills[i]);
            // the wobble keeps its volume: taller and narrower, then wider and shorter, fading away
            const w = W * bulge * (1 - q * 0.05),
                h = size * bulge * (1 + q * 0.32);
            // still part of the stretching body until its turn: the body fills it in from the top
            boxes.push(
                filled > 0.5
                    ? filled < size
                        ? {
                              x: cx - W / 2,
                              y: tops[i],
                              w: W,
                              h: filled,
                              rx: Math.min(filled, size) / 2,
                          }
                        : {
                              x: cx - (w * s.sx) / 2 + s.x,
                              y: tops[i] + size / 2 - (h * s.sy) / 2 + s.y,
                              w: w * s.sx,
                              h: h * s.sy,
                          }
                    : null,
            );
            // the waist above it: an hourglass between the two lobes, straight while they are one body,
            // curving in as the lobes swell, then thinning to a point and gone
            const yA = i === 0 ? size : tops[i - 1] + size,
                yB = tops[i];
            const ends = W / 2 - size * 0.5; // inside the lobes' straight part
            const mid = (W / 2) * (0.86 - lobe * 0.42) * Math.pow(1 - sep, 1.4); // never flat-sided: always a slight waist
            // full width (one body) until this pill's turn, then it narrows to a thread and snaps
            const yEnd = Math.min(yB + size * 0.5, tops[i] + filled);
            bridges.push(
                filled > 0.5 && mid > 0.4
                    ? {
                          yA: yA - size * 0.5,
                          yB: yEnd,
                          ends,
                          mid: Math.min(mid, W / 2),
                      }
                    : null,
            );
            const el = pills[i],
                shown = e > 0.04 && (lobe > 0.01 || reached > 0);
            el.style.visibility = shown ? 'visible' : 'hidden';
            el.style.height = size + 'px';
            el.style.width = W + 'px';
            el.style.top = `${tops[i]}px`; // (not a transform: the press scale would scale it too)
            el.style.transform = '';
            el.style.opacity = '';
            el.style.clipPath = 'none';
            const ready = sep > 0.9 && pillsOpen;
            el.style.pointerEvents = ready ? 'auto' : 'none';
            el.tabIndex = ready ? 0 : -1;
            // the icons appear blurred in the lobes and sharpen as they separate
            const show = smoothstep(at + 0.02, at + 0.09, ei(i)),
                sharp = smoothstep(at + 0.07, at + 0.14, ei(i));
            pillLabels[i].style.opacity = show < 0.999 ? show.toFixed(3) : '';
            const blur = (1 - sharp) * 6;
            pillLabels[i].style.filter =
                blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
            if (shown)
                need = Math.max(
                    need,
                    (together
                        ? rest[i] + filled
                        : Math.min(length, rest[i] + size)) -
                        size +
                        6,
                ); // (the bounce doesn't move the sheet)
        });
        // the field springs back too as the last waist under it lets go
        boxes.forEach((b, k) => {
            if (b) {
                const r = recoil[k].x * size * 0.06;
                b.h += r;
                b.y -= r / 2;
                b.w -= r * 0.5;
                b.x += r * 0.25;
            }
        });
        const body = null; // (the body is the pills and their waists)
        // a pill being pressed or dragged is drawn on its own, so it never runs into its neighbours
        const held = P.findIndex((p, i) => {
            const j = jellies.find((j) => j.el === pills[i]);
            return (
                j &&
                p.at.x > 0.9 &&
                (j.down ||
                    j.pulse > 0 ||
                    j.blur.x > 0.02 ||
                    Math.abs(j.grow.x) > 0.004 ||
                    Math.abs(j.x.x) > 0.3 ||
                    Math.abs(j.y.x) > 0.3)
            );
        });
        rect(gooSolo, held >= 0 ? boxes[held + 1] : null);
        if (held >= 0) boxes[held + 1] = null;
        [...boxes, body].forEach((b, k) => rect(gooShapes[k], b));
        for (
            let k = boxes.length + 1 + bridges.length;
            k < gooShapes.length;
            k++
        )
            rect(gooShapes[k], null);
        // the waists: a rounded bar centred between the lobes, whose width shrinks to a thread and then
        // to nothing; the liquid blur curves its joins into the hourglass on its own
        bridges.forEach((b, k) =>
            rect(
                gooShapes[boxes.length + 1 + k],
                b && {
                    x: cx - b.mid,
                    y: b.yA,
                    w: b.mid * 2,
                    h: b.yB - b.yA,
                    rx: Math.min(b.mid, size / 2),
                },
            ),
        );
        gooWaists.forEach((w) => w.setAttribute('d', ''));
        // the light: the body glows white while it stretches; the field's text blurs into it
        // milky while it is one body splitting (so the waists read as liquid), clear glass once apart
        gooFilter
            .querySelector('.om-goo-body')
            .setAttribute(
                'flood-opacity',
                Math.min(0.2 + 0.45 * glow + 0.4 * joinedMost, 0.7).toFixed(3),
            );
        const fieldBlur = glow * 5;
        [value, find('.om-chevron')].forEach((el) => {
            el.style.filter =
                fieldBlur > 0.05 ? `blur(${fieldBlur.toFixed(2)}px)` : '';
            el.style.opacity = glow > 0.01 ? (1 - glow * 0.6).toFixed(3) : '';
        });
        const h = last + size + 80;
        // room around everything, including a pill pulled out sideways or grown by a press
        gooFilter.setAttribute('x', -W * 0.6);
        gooFilter.setAttribute('y', -size * 3);
        gooFilter.setAttribute('width', W * 2.2);
        gooFilter.setAttribute('height', h + size * 6);
        setRoom(need > 0.5 ? need : 0);
    }
    function pillsReset() {
        pillsToggle(false);
        pace = 0;
        together = chain = false;
        P.forEach((p) => {
            p.at.x =
                p.at.v =
                p.tip.x =
                p.tip.v =
                p.q.x =
                p.q.v =
                p.dy.x =
                p.dy.v =
                    0;
            p.qd = 7.4;
            p.dyd = 8;
            p.apart = false;
            p.cling = 0;
            p.want = 0;
            p.joined = false;
        });
        recoil.forEach((r) => {
            r.x = r.v = 0;
        });
        E.x = E.v = 0;
        pills.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        pillsDraw();
    }
    // each pill is a link to the services page, and announces the choice on the way
    pills.forEach((el, i) => {
        on(el, 'click', () => {
            document.dispatchEvent(
                new CustomEvent('opticore:choose', {
                    detail: { choice: el.dataset.choice },
                }),
            );
        });
        on(el, 'dragstart', (e) => e.preventDefault()); // never the browser's own link drag
        // arrow keys move between the pills, and up from the first returns to the field
        on(el, 'keydown', (e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            const to = i + (e.key === 'ArrowDown' ? 1 : -1);
            (to < 0 ? select : pills[Math.min(to, pills.length - 1)]).focus({
                preventScroll: true,
            });
        });
    });

    // ----- the field and the play button stretch like droplets, but stay where they are -----
    // 'translate' and 'scale' are used so the hover and press styles on 'transform' keep working
    const jellies = [
        { el: select, inner: [value], wobble: () => fieldQ.x },
        { el: next, inner: [playIcon], wobble: () => 0 },
        { el: skip, inner: [skipLabel], wobble: () => 0 },
        ...pills.map((el, i) => ({
            el,
            inner: [pillLabels[i]],
            wobble: () => 0,
        })),
    ].map((j) =>
        Object.assign(j, {
            x: spring(),
            y: spring(),
            down: false,
            id: -1,
            dirX: 1,
            dirY: 1,
            blur: spring(),
            grow: spring(),
            pulse: 0,
            sx: 0,
            sy: 0,
            tx: 0,
            ty: 0,
            moved: false,
        }),
    );
    // the field and Skip move, grow and light up exactly like Start Now, each with its own light
    jellies
        .filter((j) => j.el !== next)
        .forEach((j) => {
            j.likeStart = true;
            j.light = j.el.querySelector('.om-light');
        });

    // pulls easily at first, then resists, and never goes past the limit
    const rubber = (d, limit) =>
        Math.sign(d) * limit * (1 - Math.exp(-Math.abs(d) / (limit * 2.4)));
    // Start Now's rubber band: about half as far as the finger at first, ever less the further it goes
    const band = (d, limit) =>
        Math.sign(d) * limit * (1 - 1 / ((Math.abs(d) * 0.55) / limit + 1));
    // the light sits under the pointer, measured inside the button it belongs to
    const aimLight = (j, e) => {
        const r = j.el.getBoundingClientRect(),
            k = r.width / (j.el.offsetWidth || 1);
        j.light.style.setProperty(
            '--gx',
            `${((e.clientX - r.left) / k).toFixed(1)}px`,
        );
        j.light.style.setProperty(
            '--gy',
            `${((e.clientY - r.top) / k).toFixed(1)}px`,
        );
    };

    jellies.forEach((j) => {
        on(j.el, 'pointerdown', (e) => {
            if (e.button !== 0 || j.el.disabled) return;
            j.down = true;
            j.moved = false;
            j.id = e.pointerId;
            j.pulse = 0.14;
            j.sx = e.clientX;
            j.sy = e.clientY;
            j.tx = j.ty = 0;
            j.el.setPointerCapture(e.pointerId);
            if (j.likeStart) aimLight(j, e);
        });
        on(j.el, 'pointermove', (e) => {
            if (!j.down || e.pointerId !== j.id) return;
            const dx = e.clientX - j.sx,
                dy = e.clientY - j.sy;
            if (Math.hypot(dx, dy) > 8) j.moved = true;
            if (j.likeStart) {
                const h = j.el.offsetHeight || 56;
                j.tx = band(dx, h * 2.0);
                j.ty = band(dy, h * 1.4);
                aimLight(j, e);
            } else {
                j.tx = rubber(dx, 24);
                j.ty = rubber(dy, 18);
            }
            j.dirX = Math.sign(dx) || 1;
            j.dirY = Math.sign(dy) || 1;
        });
        const release = () => {
            j.down = false;
            j.tx = j.ty = 0;
        };
        on(j.el, 'pointerup', release);
        on(j.el, 'pointercancel', release);
        on(j.el, 'lostpointercapture', release);
    });
    // a drag only plays with the droplet; it is not a click
    on(
        content,
        'click',
        (e) => {
            const j = jellies.find((j) => j.el.contains(e.target));
            if (j && j.moved && e.detail) e.stopPropagation();
            if (j) {
                j.moved = false;
                if (!e.detail) j.pulse = 0.14;
            } // keyboard presses blur too
        },
        true,
    );

    let openIn = 0; // the list waits a moment after a click, so the blur is seen (as on Start Now)
    function jellyStep(dt) {
        jellies.forEach((j) => {
            j.pulse = Math.max(j.pulse - dt, 0);
            const pressed = j.down || j.pulse > 0; // even a quick tap shows the blur
            for (let left = dt; left > 0; left -= 1 / 240) {
                const t = Math.min(left, 1 / 240);
                step(
                    j.blur,
                    pressed ? 1 : 0,
                    pressed ? 300 : 75,
                    pressed ? 33 : 17.5,
                    t,
                ); // same as Start Now
                if (j.likeStart) {
                    // as Start Now: follows the finger closely, grows while held, snaps home with a slight overshoot
                    step(j.x, j.tx, j.down ? 260 : 300, j.down ? 26 : 15, t);
                    step(j.y, j.ty, j.down ? 260 : 300, j.down ? 26 : 15, t);
                    step(j.grow, pressed ? 0.17 : 0, 330, pressed ? 24 : 21, t);
                } else {
                    // follows the finger closely; once let go it swings past home and settles
                    step(j.x, j.tx, j.down ? 420 : 190, j.down ? 34 : 6, t);
                    step(j.y, j.ty, j.down ? 420 : 190, j.down ? 34 : 6, t);
                }
            }
            if (REDUCE) {
                // Reduce Motion: the field and pills do not follow a drag or grow; the press light still shows
                j.x.x = j.x.v = j.y.x = j.y.v = 0;
                if (j.grow) j.grow.x = j.grow.v = 0;
            }
            jellyDraw(j);
        });
        if (openIn > 0 && (openIn -= dt) <= 0) {
            openIn = 0;
            if (mode === 'open' || mode === 'bloom') openMenu();
        }
    }
    function jellyDraw(j) {
        if (j.likeStart) return fieldDraw(j);
        const w = j.el.offsetWidth || 56,
            h = j.el.offsetHeight || 56;
        const x = j.x.x,
            y = j.y.x,
            f = j.wobble();
        const still = Math.abs(x) < 0.05 && Math.abs(y) < 0.05;
        // longer along the pull and thinner across it; the far side hardly moves
        // signed against the way it was pulled, so after release it squeezes, stretches, squeezes
        const longX = (x * j.dirX) / w,
            longY = (y * j.dirY) / h;
        const sx = (1 + longX * 0.85) * (1 - longY * 0.12) * (1 + f * 0.4);
        const sy =
            ((1 + longY * 0.6) * (1 - clamp(longX * 0.9, -0.16, 0.16))) /
            (1 + f);
        j.el.style.translate = still ? '' : `${x * 0.45}px ${y * 0.45}px`;
        j.el.style.scale = still && Math.abs(f) < 0.0008 ? '' : `${sx} ${sy}`;
        // what is inside floats: it leans further toward the pull but stretches less
        j.inner.forEach((el) => {
            el.style.translate = still ? '' : `${x * 0.22}px ${y * 0.22}px`;
            el.style.scale = still
                ? ''
                : `${mix(1 / sx, 1, 0.45)} ${mix(1 / sy, 1, 0.45)}`;
            const b = clamp(j.blur.x);
            if (b > 0.02) {
                el.style.filter = `blur(${b * h * 0.085}px)`;
                el.style.opacity = 1 - b * 0.35;
            } else if (j.blurred) {
                el.style.filter = el.style.opacity = '';
                if (el === playIcon) el.style.opacity = 1;
            }
            j.blurred = b > 0.02;
        });
    }
    // the field: moves with the finger as a whole, grows while held, lit by a disc under the pointer
    function fieldDraw(j) {
        const w = j.el.offsetWidth || 56,
            h = j.el.offsetHeight || 56;
        const x = j.x.x,
            y = j.y.x,
            f = j.wobble(),
            g = Math.max(j.grow.x, -0.05);
        const still =
            Math.abs(x) < 0.05 && Math.abs(y) < 0.05 && Math.abs(g) < 0.001;
        // only a hint of liquid stretch along the pull
        const longX = Math.abs(x) / (h * 2.0),
            longY = Math.abs(y) / (h * 1.4);
        const sx = (1 + g) * (1 + longX * 0.06 - longY * 0.03) * (1 + f * 0.4);
        const sy = ((1 + g) * (1 + longY * 0.05 - longX * 0.04)) / (1 + f);
        j.el.style.translate = still ? '' : `${x}px ${y}px`;
        j.el.style.scale = still && Math.abs(f) < 0.0008 ? '' : `${sx} ${sy}`;
        j.shape = { x, y, sx, sy }; // the liquid surface follows it
        const b = clamp(j.blur.x);
        j.light.style.opacity = b > 0.005 ? (b * 0.95).toFixed(3) : '';
        j.el.classList.toggle('om-held', j.down || j.pulse > 0);
    }
    function jellyReset() {
        jellies.forEach((j) => {
            j.down = j.moved = false;
            j.grow.x = j.grow.v = 0;
            openIn = j.pulse = j.blur.x = j.blur.v = 0;
            j.x.x = j.x.v = j.y.x = j.y.v = j.tx = j.ty = 0;
            jellyDraw(j);
        });
    }

    function highlight(i) {
        active = (i + options.length) % options.length;
        options.forEach((el, n) =>
            el.classList.toggle('om-active', n === active),
        );
        menu.setAttribute('aria-activedescendant', options[active].id);
    }
    function showMenu(show) {
        if (show === isShown()) return;
        if (show) {
            const shapes = dropShapes();
            if (dropMode === 'closed') {
                for (const key of ['x', 'y', 'w', 'h']) {
                    D[key].x = shapes.field[key];
                    D[key].v = 0;
                }
                for (const key of ['show', 'glow', 'bump', 'wob'])
                    D[key].x = D[key].v = 0;
            }
            highlight(Math.max(chosen, 0));
            dropText.textContent = value.textContent;
            dropText.style.color = chosen < 0 ? '#565773' : '';
            jellyReset();
            dropMode = 'dome';
            dropSince = 0;
            dropKicked = false;
            drop.style.visibility = 'visible';
            dropDraw(shapes);
            menu.focus({ preventScroll: true });
        } else {
            dropText.textContent = value.textContent;
            dropText.style.color = chosen < 0 ? '#565773' : '';
            dropMode = 'sink';
            dropSince = 0;
        }
        select.setAttribute('aria-expanded', String(show));
        dropLast = performance.now();
    }
    function choose(i) {
        chosen = i;
        options.forEach((el, n) =>
            el.setAttribute('aria-selected', String(n === i)),
        );
        value.textContent = options[i].textContent.trim();
        select.classList.remove('om-empty');
        showMenu(false);
        select.focus({ preventScroll: true });
    }

    // every opening starts fresh (done on open, so nothing changes while the modal is fading out)
    function selectionReset() {
        chosen = -1;
        active = 0;
        options.forEach((el) => {
            el.setAttribute('aria-selected', 'false');
            el.classList.remove('om-active');
        });
        menu.removeAttribute('aria-activedescendant');
        value.textContent = 'Select a platform';
        select.classList.add('om-empty');
    }

    // light follows the pointer across the glossy controls, as on Start Now
    [select, next].forEach((el) =>
        on(el, 'pointermove', (e) => {
            const r = el.getBoundingClientRect();
            el.style.setProperty(
                '--mx',
                ((e.clientX - r.left) / r.width) * 100 + '%',
            );
            el.style.setProperty(
                '--my',
                ((e.clientY - r.top) / r.height) * 100 + '%',
            );
        }),
    );

    // a drag only wobbles the droplet; a tap or click opens the modal
    let downAt = null;
    trigger.removeAttribute('aria-haspopup');
    trigger.removeAttribute('aria-expanded');
    on(trigger, 'pointerdown', (e) => {
        downAt = [e.clientX, e.clientY];
        snapshotLogo();
    });
    on(trigger, 'click', (e) => {
        const dragged =
            e.detail !== 0 &&
            downAt &&
            Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 12;
        if (dragged) return;
        if (leaving) return;
        leaving = true;
        expandToServices();
    });
    // Start Now becomes the services page. The page itself is loaded out of sight as soon as Start Now shows (an iframe,
    // same address), so that pressing the button only uncovers it: the button's own shape grows to the whole screen, and the
    // page is simply there. It then STAYS there: the address changes to /services without any reload (a reload would paint a blank
    // page for a moment: a blink), the page keeps telling us where it goes next so the address bar follows (frame.ts), and Back
    // takes the frame away again, to the home page underneath.
    let leaving = false,
        preview = null,
        attached = false;
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const home = () => document.querySelector('main');
    function preload() {
        if (preview || calm()) return;
        preview = document.createElement('iframe');
        preview.src = '/services';
        preview.title = 'Our services';
        preview.tabIndex = -1;
        preview.setAttribute('aria-hidden', 'true');
        preview.style.cssText =
            'position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff;z-index:2147483000;visibility:hidden;pointer-events:none';
        document.body.appendChild(preview);
    }
    on(document, 'opticore:start-ready', () => setTimeout(preload, 400));
    const homeTitle = document.title;
    function attach() {
        attached = true;
        preview.getAnimations().forEach((a) => a.cancel());
        preview.style.clipPath = 'none';
        preview.style.opacity = '1';
        preview.style.pointerEvents = 'auto';
        preview.removeAttribute('aria-hidden');
        preview.removeAttribute('tabindex');
        const m = home();
        if (m) m.inert = true;
        document.documentElement.style.overflow = 'hidden';
        window.history.pushState({ oslFrame: true }, '', '/services');
        try {
            document.title = preview.contentDocument.title || 'Our services';
        } catch {
            // (the page sets its own title as soon as it reports)
        }
        preview.contentWindow.focus();
    }
    function detach() {
        attached = false;
        leaving = false;
        if (preview) preview.remove();
        preview = null;
        const m = home();
        if (m) m.inert = false;
        document.documentElement.style.overflow = '';
        document.title = homeTitle;
        document.dispatchEvent(new CustomEvent('opticore:start-ready'));
    }
    // the page reports where it is (frame.ts): the address bar and the title follow it
    on(window, 'message', (e) => {
        const d = e.data;
        if (
            !attached ||
            e.origin !== location.origin ||
            !d ||
            d.osl !== 'path' ||
            typeof d.path !== 'string' ||
            !d.path.startsWith('/services')
        )
            return;
        window.history.replaceState(window.history.state, '', d.path);
        if (d.title) document.title = d.title;
    });
    // Back from the services page: the frame goes, the home page is there as it was left
    on(window, 'popstate', () => {
        if (attached && !location.pathname.startsWith('/services')) detach();
        else if (!attached && location.pathname.startsWith('/services'))
            window.location.reload(); // (Forward again: the page itself)
    });
    function expandToServices() {
        document.dispatchEvent(
            new CustomEvent('opticore:continue', { detail: { service: null } }),
        );
        const go = () => {
            try {
                sessionStorage.setItem('osl-instant', '1');
            } catch {
                // (the page then simply plays its arrival)
            }
            window.location.assign('/services');
        };
        if (calm()) return go();
        preload();
        const from = source(),
            W = innerWidth,
            H = innerHeight;
        const left = Math.max(from.x - from.w / 2, 0),
            top = Math.max(from.y - from.h / 2, 0),
            right = Math.max(W - (from.x + from.w / 2), 0),
            bottom = Math.max(H - (from.y + from.h / 2), 0);
        const start = `inset(${top}px ${right}px ${bottom}px ${left}px round ${from.h / 2}px)`;
        preview.style.clipPath = start;
        preview.style.visibility = 'visible';
        const grow = preview.animate(
            [
                { clipPath: start, opacity: 0 },
                { opacity: 1, offset: 0.12 },
                { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
            ],
            {
                duration: 650,
                easing: 'cubic-bezier(0.7, 0, 0.15, 1)',
                fill: 'forwards',
            },
        );
        grow.finished.then(attach, go);
    }
    // coming back with the Back button shows the page as it was left: start it afresh
    on(window, 'pageshow', (e) => {
        if (e.persisted) window.location.reload();
    });

    // close by clicking outside (the press has to start outside too)
    let outside = false;
    on(shade, 'pointerdown', () => {
        outside = true;
    });
    on(panel, 'pointerdown', () => {
        outside = false;
    });
    on(shade, 'click', () => {
        if (outside) close(true);
        outside = false;
    });

    // the field behaves like a dropdown, but opens the pills (the old list stays available in code)
    on(select, 'click', () => {
        jellies[0].pulse = 0.14;
        pillsToggle(!pillsOpen);
    });
    on(select, 'keydown', (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!pillsOpen) pillsToggle(true);
            else pills[0].focus({ preventScroll: true });
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            pillsToggle(false);
        }
    });
    options.forEach((el, i) => {
        on(el, 'click', () => choose(i));
        on(el, 'pointermove', () => highlight(i));
    });
    on(menu, 'keydown', (e) => {
        const moves = {
            ArrowDown: active + 1,
            ArrowUp: active - 1,
            Home: 0,
            End: options.length - 1,
        };
        if (e.key in moves) {
            e.preventDefault();
            highlight(moves[e.key]);
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            choose(active);
        } else if (e.key === 'Tab') {
            showMenu(false);
            select.focus({ preventScroll: true });
        }
    });
    on(document, 'keydown', (e) => {
        if (mode === 'closed' || e.key !== 'Escape') return;
        if (pillsOpen) {
            pillsToggle(false);
            select.focus({ preventScroll: true });
        } else if (isShown()) {
            showMenu(false);
            select.focus({ preventScroll: true });
        } else close();
    });
    // Skip and Continue both lead to the page with every service and its prices; each announces what
    // was picked on the way
    function proceed(detail) {
        document.dispatchEvent(
            new CustomEvent('opticore:continue', { detail }),
        );
        window.location.assign('/services/all');
    }
    on(skip, 'click', () => proceed({ service: null, skipped: true }));
    on(next, 'click', () =>
        proceed({ service: options[chosen].textContent.trim() }),
    );

    return function destroy() {
        document.removeEventListener('opticore:logomove', onLogoMove);
        offs.forEach((off) => off());
        clearTimeout(timer);
        clearTimeout(warm);
        cancelAnimationFrame(frame);
        dropReset();
        textures.forEach((t) => gl.deleteTexture(t));
        layer.hidden = true;
        if (page) page.inert = false;
        trigger.style.opacity = '';
        trigger.classList.remove('lg-away');
    };
}
