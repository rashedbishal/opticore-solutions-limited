/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, PHONE } from '../shared.js';

/**
 * The glass cone. As the logo zooms in on scroll, the coloured cone turns into clear, colourless
 * glass with the same look as Start Now (see-through, magnifying, bending at the rim, a thin bright
 * rim and gloss), without its shadow, hover, press or wobble. It is drawn on its own canvas between
 * the logo and Start Now, from a copy of the waves and of the logo without its cone, so it bends the
 * rings behind it. initLogoScroll hands it the cone's place, angle and how far it has turned to glass
 * (icon.coneGlass). Without WebGL nothing changes: the coloured cone stays. Returns a cleanup function.
 */
export function initConeGlass(icon, backdrop) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    const mark = icon && icon.querySelector('.oc-mark');
    if (LITE || !page || !mark || !backdrop) return () => {}; // (the drawn cone stays)
    const canvas = document.createElement('canvas');
    canvas.className = 'oc-glass-cone';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    // (keeps its last frame, so the modal's glass can copy it at any point in a frame)
    const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        antialias: false,
        preserveDrawingBuffer: true,
    });
    if (!gl) return () => {};
    hero.after(canvas); // above the logo, below Start Now

    const vs =
        'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
    const fs = `
    precision highp float;
    uniform sampler2D uBg;
    uniform vec2 uRes, uApex, uDir;
    uniform vec3 uRing;
    uniform float uDpr, uSin, uCos, uTip, uH, uAmount;

    // the cone: a wedge from the ball's centre with a rounded point, kept inside the logo's circle
    float shape(vec2 p) {
      vec2 v = p - uApex;
      vec2 q = vec2(dot(v, uDir), dot(v, vec2(-uDir.y, uDir.x)));
      q.x -= uTip;                                     // a rounded point, its tip right at the ball's centre
      q.y = abs(q.y);
      float d = (q.x * uCos + q.y * uSin < 0.0) ? length(q) : q.y * uCos - q.x * uSin;
      d -= uTip;
      return max(d, length(p - uRing.xy) - uRing.z);
    }
    vec3 bg(vec2 p) { return texture2D(uBg, clamp(p / uRes, 0.001, 0.999)).rgb; }
    vec4 acc = vec4(0.0);
    void over(vec3 c, float alpha) { alpha = clamp(alpha, 0.0, 1.0); acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha); }
    vec3 frosted(vec2 c, float radius) {
      vec3 sum = bg(c) * 2.0;
      float weight = 2.0;
      for (int i = 0; i < 16; i++) {
        float fi = float(i), a = fi * 2.39996, rr = radius * sqrt((fi + 0.5) / 16.0);
        sum += bg(c + vec2(cos(a), sin(a)) * rr);
        weight += 1.0;
      }
      return sum / weight;
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
      float h = uH;
      float d = shape(p);
      float inside = 1.0 - smoothstep(-0.7, 0.7, d);
      if (inside <= 0.0) { gl_FragColor = vec4(0.0); return; }
      vec2 e = vec2(0.8, 0.0);
      vec2 n = normalize(vec2(shape(p + e.xy) - shape(p - e.xy), shape(p + e.yx) - shape(p - e.yx)) + 1e-5);
      float depth = max(-d, 0.0);
      float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
      float bend = edge * edge;
      // see-through like a clear lens (as Start Now): what is behind keeps its colour, magnified a
      // little towards the point, and the thick rim pulls the surroundings in along the border
      vec2 view = p - (p - uApex) * 0.12 + n * bend * h * 1.15;
      over(frosted(view, h * (0.09 + 0.10 * bend)), 1.0);
      over(vec3(1.0), 0.08);                                           // a faint milky tint
      over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));   // thickness, mostly below
      // fine rim: bright white where it faces the light (top left) and on the opposite edge
      vec2 L = normalize(vec2(-0.55, -0.83));
      float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
      float facing = dot(n, L);
      float spec = pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0);
      over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
      over(vec3(1.0), rim * (0.55 + 0.45 * spec));
      over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
      // gloss: a soft bright band just inside the lower edge, a faint one along the top
      over(vec3(1.0), 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
      over(vec3(1.0), 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y));
      gl_FragColor = acc * inside * uAmount;
    }
  `;
    const program = gl.createProgram();
    for (const [type, src] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
    ]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(sh));
            canvas.remove();
            return () => {};
        }
        gl.attachShader(program, sh);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    for (const name of [
        'uBg',
        'uRes',
        'uApex',
        'uDir',
        'uRing',
        'uDpr',
        'uSin',
        'uCos',
        'uTip',
        'uH',
        'uAmount',
    ])
        u[name] = gl.getUniformLocation(program, name);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u.uBg, 0);
    gl.clearColor(0, 0, 0, 0);
    // the cone's own opening: half-angle of its two edges in the drawing (about 23 degrees)
    const HALF = (23 * Math.PI) / 180;
    gl.uniform1f(u.uSin, Math.sin(HALF));
    gl.uniform1f(u.uCos, Math.cos(HALF));

    // what is behind the cone: the waves, and a still of the logo with its cone left out
    let logoImage = null,
        seq = 0,
        shown = 0;
    function snapshot() {
        const clone = mark.cloneNode(true);
        const live = mark.querySelectorAll('*'),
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
        const coneCopy = clone.querySelector('.oc-cone');
        if (coneCopy) coneCopy.parentNode.remove(); // (its clip wrapper with it)
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.removeAttribute('class');
        const size = String(
            Math.min(512, Math.ceil(icon.getBoundingClientRect().width / 4)),
        ); // the glass softens it anyway
        clone.setAttribute('width', size);
        clone.setAttribute('height', size);
        const image = new Image(),
            mine = ++seq;
        image.onload = () => {
            if (mine <= shown) return;
            shown = mine;
            const still = document.createElement('canvas'); // a bitmap: cheap to draw at any size
            still.width = still.height = +size;
            still.getContext('2d').drawImage(image, 0, 0, +size, +size);
            logoImage = still;
        };
        image.src =
            'data:image/svg+xml;charset=utf-8,' +
            encodeURIComponent(new XMLSerializer().serializeToString(clone));
    }
    const behind = document.createElement('canvas');
    const b2d = behind.getContext('2d');

    let frame = 0,
        drawn = false;
    function render() {
        frame = 0;
        const s = icon.coneGlass;
        if (!s || s.amount <= 0.001) {
            // not glass (yet): leave the canvas empty
            if (drawn) {
                gl.clear(gl.COLOR_BUFFER_BIT);
                drawn = false;
            }
            return;
        }
        frame = requestAnimationFrame(render); // keeps going: the waves move behind it
        const vw = page.clientWidth,
            vh = page.clientHeight,
            pageBox = page.getBoundingClientRect();
        const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (
            canvas.width !== Math.round(vw * dpr) ||
            canvas.height !== Math.round(vh * dpr)
        ) {
            canvas.width = Math.round(vw * dpr);
            canvas.height = Math.round(vh * dpr);
        }
        // the copy of what is behind, at half size (the glass softens it anyway)
        const cw = Math.ceil(vw / 2),
            ch = Math.ceil(vh / 2);
        if (behind.width !== cw || behind.height !== ch) {
            behind.width = cw;
            behind.height = ch;
        }
        b2d.setTransform(cw / vw, 0, 0, ch / vh, 0, 0);
        b2d.fillStyle = '#dcdee8';
        b2d.fillRect(0, 0, vw, vh);
        const b = backdrop.getBoundingClientRect();
        if (b.width && backdrop.width)
            b2d.drawImage(
                backdrop,
                b.left - pageBox.left,
                b.top - pageBox.top,
                b.width,
                b.height,
            );
        if (logoImage) {
            const r = icon.getBoundingClientRect();
            b2d.drawImage(
                logoImage,
                r.left - pageBox.left,
                r.top - pageBox.top,
                r.width,
                r.height,
            );
        }
        const reels = page.querySelector('.oc-reels'); // the circling reels are behind it too
        if (reels && reels.dataset.on === '1' && reels.width)
            b2d.drawImage(reels, 0, 0, vw, vh);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB,
            gl.RGB,
            gl.UNSIGNED_BYTE,
            behind,
        );

        const a = (s.angle * Math.PI) / 180;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.uRes, vw, vh);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform2f(u.uApex, s.apex[0], s.apex[1]);
        gl.uniform2f(u.uDir, Math.cos(a), -Math.sin(a));
        gl.uniform3f(u.uRing, s.ring[0], s.ring[1], s.ring[2]);
        gl.uniform1f(u.uTip, 14 * s.k); // the rounded point, as in the drawing
        gl.uniform1f(u.uH, Math.min(Math.max(s.ring[2] * 0.06, 12), 34)); // glass thickness, like Start Now's
        gl.uniform1f(u.uAmount, s.amount);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        drawn = true;
    }
    let stillAt = -1e9;
    const onMove = (e) => {
        if (!icon.coneGlass || icon.coneGlass.amount <= 0.001) {
            if (!frame) frame = requestAnimationFrame(render);
            return;
        }
        const now = performance.now();
        if ((e.detail && e.detail.settled) || now - stillAt >= 33) {
            stillAt = now;
            snapshot();
        } // (only while the glass shows)
        if (!frame) frame = requestAnimationFrame(render);
    };
    document.addEventListener('opticore:logomove', onMove);
    icon.coneGlassReady = true;

    return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('opticore:logomove', onMove);
        icon.coneGlassReady = false;
        canvas.remove();
    };
}
