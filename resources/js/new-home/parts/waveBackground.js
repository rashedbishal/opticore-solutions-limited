/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, REDUCE } from '../shared.js';

/**
 * Animated silk-wave background.
 * Returns a cleanup function (ready for a React useEffect).
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{ fps?: number }} [options]
 */
export function initWaveBackground(canvas, { fps = 0 } = {}) {
    // (weak phones draw the waves once and the brand story copies them later: the picture must be kept there, or
    // those copies come out black)
    const gl = canvas.getContext('webgl', {
        antialias: false,
        alpha: false,
        preserveDrawingBuffer: LITE,
    });
    if (!gl) {
        canvas.style.display = 'none';
        return () => {};
    }

    // All design coordinates use a 1600 x 900 artboard.

    // Soft colour field, 11 columns x 7 rows
    const COLORS = `
    eeecf0 eaebef e9eaee e9e9ee ececf1 ebecf0 ebecf0 ebecf0 e9eaef e1e3ed d8dae7
    efeff3 ecebf0 e7e8ed e5e5ef e7e7ee e8e8ee e7e8ee e5e7ee e6e7ed d7d9e6 d4d6e3
    ecebed eae9ee e8e9ee e3e4ee e2e3ed e1e4ee dfe1ec e2e5ef d9dbe7 d5d7e3 dfe1ec
    e6e4ea dfe0e7 dddfe8 dfe3ec e0e2eb e0e1eb dadde9 d5d9e5 d5d9e5 d7dbe7 d4d8e4
    e3e2e7 dfe0e6 dedfe8 dfe1e9 dfe1ea d7dae6 d4d8e4 d6d9e4 d0d4e1 cdd2e0 d2d6e2
    e7e5ea e4e4e9 e3e1e7 dddce3 d4d6e2 d5d9e4 d4d6e2 d3d3df d1d4e0 d2d6e2 d3d7e3
    ebe9ef e5e5e9 dfdde3 d6d5de d5d7e4 d5d8e4 d0d1de d0cfdc d0d2df d1d4e0 d0d4e0
  `
        .trim()
        .split(/\s+/);

    // Wave heights (y) sampled every 100 units from x = -100 to x = 1700
    const WAVE_A = [
        205, 237, 275, 329, 397, 469, 527, 553, 552, 534, 499, 449, 386, 302,
        192, 52, -115, -300, -490,
    ];
    const WAVE_B = [
        1150, 1125, 1100, 1065, 1030, 990, 940, 880, 812, 752, 690, 632, 591,
        551, 507, 456, 399, 339, 280,
    ];
    const N = WAVE_A.length;

    // The curves and the colour field never change, so they are worked out once here instead
    // of again for every pixel of every frame. That frees the graphics chip for the rest.
    const COLUMNS = 400; // curve samples across the width (every 4 units)
    const MAP_W = 256,
        MAP_H = 160; // size of the pre-blended colour field

    // Smooth Catmull-Rom spline: returns [height, slope]
    function spline(points, x) {
        const s = Math.min(Math.max((x + 100) / 100, 1), N - 2 - 0.001);
        const k = Math.floor(s),
            t = s - k;
        const [p0, p1, p2, p3] = [
            points[k - 1],
            points[k],
            points[k + 1],
            points[k + 2],
        ];
        const a = -p0 + 3 * p1 - 3 * p2 + p3,
            b = 2 * p0 - 5 * p1 + 4 * p2 - p3,
            c = p2 - p0;
        return [
            p1 + 0.5 * t * (c + t * (b + t * a)),
            (0.5 * (c + t * (2 * b + t * 3 * a))) / 100,
        ];
    }

    // Cubic B-spline blend of the colour grid (no visible cells or banding)
    function colorMap() {
        const grid = COLORS.map((hex) =>
            [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)),
        );
        const out = new Uint8Array(MAP_W * MAP_H * 3);
        const weight = (d) =>
            d <= 1
                ? (4 - 6 * d * d + 3 * d * d * d) / 6
                : Math.pow(2 - d, 3) / 6;
        const at = (v, max) => Math.min(Math.max(v, 0), max);
        // The blend weights of a pixel are the product of one for its column and one for its row, so each is worked out
        // once per column and once per row instead of for every pixel (the result is the same to the last digit; it only
        // stops taking a quarter of a second on a weak phone, in the first moments of the page).
        const taps = (count, span) =>
            Array.from({ length: count }, (_, k) => {
                const v = (k / (count - 1)) * span,
                    i0 = Math.floor(v),
                    f = v - i0;

                return {
                    i0,
                    w: [-1, 0, 1, 2].map((d) => weight(Math.abs(d - f))),
                };
            });
        const across = taps(MAP_W, 10),
            down = taps(MAP_H, 6);
        for (let row = 0; row < MAP_H; row++) {
            const { i0: iy, w: wy } = down[row];

            for (let col = 0; col < MAP_W; col++) {
                const { i0: ix, w: wx } = across[col];
                let r = 0,
                    g = 0,
                    b = 0,
                    total = 0;

                for (let j = 0; j < 4; j++) {
                    const rowAt = at(iy + j - 1, 6) * 11;

                    for (let i = 0; i < 4; i++) {
                        const w = wx[i] * wy[j];
                        const c = grid[rowAt + at(ix + i - 1, 10)];
                        r += c[0] * w;
                        g += c[1] * w;
                        b += c[2] * w;
                        total += w;
                    }
                }

                const o = (row * MAP_W + col) * 3;
                out[o] = Math.round(r / total);
                out[o + 1] = Math.round(g / total);
                out[o + 2] = Math.round(b / total);
            }
        }
        return out;
    }

    // a strip of narrow columns; each carries the two curves' height and slope
    // The 1600 x 900 artwork is scaled evenly to cover the screen and centred, so on a phone it keeps
    // its true shape (the sides are cropped) instead of being squeezed into the narrow width
    const vertexSrc = `
    attribute vec2 p;
    attribute vec4 curve;
    uniform vec2 uRes;
    varying vec4 vCurve;
    void main() {
      vCurve = curve;
      float s = max(uRes.x / 1600.0, uRes.y / 900.0);
      float off = (uRes.x - 1600.0 * s) * 0.5;
      gl_Position = vec4(((p.x * 0.5 + 0.5) * 1600.0 * s + off) / uRes.x * 2.0 - 1.0, p.y, 0.0, 1.0);
    }
  `;

    const fragmentSrc = `
    precision highp float;

    uniform vec2  uRes;
    uniform float uTime;
    uniform vec3  uPointer;   // x, y (artboard units), strength
    uniform sampler2D uColors;
    varying vec4 vCurve;      // height and slope of wave A, then of wave B

    // Travelling swell. Equals zero at t = 0, so the first frame matches the design.
    float swell(float x, float t, float freq, float speed, float phase) {
      return sin(x * freq - t * speed + phase) - sin(x * freq + phase);
    }

    // The cursor gently lifts or presses the silk around it
    float touch(float x, float lineY, float pointerY) {
      float dx = (x - uPointer.x) / 230.0;
      float dy = (pointerY - lineY) / 260.0;
      return uPointer.z * 46.0 * dy * exp(-dx * dx - dy * dy);
    }

    // Layered waves of different size and speed, so the motion never visibly repeats
    float moveA(float x, float t) {
      float breath = 1.0 + 0.3 * sin(t * 0.23);
      return breath * (24.0 * swell(x, t, 0.0042, 0.46, 0.0)
                     + 7.0 * swell(x, t, 0.0091, 0.71, 2.1))
           +  1.0 * swell(x, t, 0.0135, 1.15, 4.0);
    }
    float moveB(float x, float t) {
      float breath = 1.0 + 0.3 * sin(t * 0.19 + 2.0) - 0.3 * sin(2.0);
      return breath * (27.0 * swell(x, t, 0.0038, 0.39, 2.4)
                     + 6.5 * swell(x, t, 0.0083, 0.77, 0.7))
           +  1.0 * swell(x, t, 0.0125, 1.05, 1.3);
    }

    vec3 colorField(vec2 uv) {
      vec2 size = vec2(${MAP_W}.0, ${MAP_H}.0);
      return texture2D(uColors, (clamp(uv, 0.0, 1.0) * (size - 1.0) + 0.5) / size).rgb;
    }

    float gauss(float d, float w) { return exp(-(d * d) / (w * w)); }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      // The artwork covers the screen at one even scale, centred (cropped at the sides on a
      // phone), so the waves keep their natural shape on every screen
      vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
      float sc = max(uRes.x / 1600.0, uRes.y / 900.0);
      vec2 p = (frag - (uRes - vec2(1600.0, 900.0) * sc) * 0.5) / sc;
      vec2 fit = vec2(sc);
      float sy = sc;
      float offA = 0.0, offB = 0.0;
      float yA = p.y;
      float yB = p.y;
      // Line and glow thickness stay even
      float unit = sc;
      vec2 k = vec2(1.0);
      float px = 1.0 / unit;
      float t = uTime;

      vec2 sa = vCurve.xy;
      vec2 sb = vCurve.zw;
      float mA = moveA(p.x, t) + touch(p.x, sa.x, uPointer.y);
      float mB = moveB(p.x, t) + touch(p.x, sb.x, uPointer.y);

      // Signed distance to each wave (positive = below the line)
      float slopeA = sa.y * k.y / k.x;
      float slopeB = sb.y * k.y / k.x;
      float dA = (yA - sa.x - mA) * k.y / sqrt(1.0 + slopeA * slopeA);
      float dB = (yB - sb.x - mB) * k.y / sqrt(1.0 + slopeB * slopeB);

      // The shading drifts together with the waves, like folds of silk
      float wA = gauss(yA - sa.x, 260.0);
      float wB = gauss(yB - sb.x, 220.0);
      vec2 warp = vec2(
        14.0 * sin(t * 0.11 + p.y * 0.004) - 14.0 * sin(p.y * 0.004),
        -(mA * wA + mB * wB) / (1.0 + wA * wB));
      vec3 col = colorField((p + warp) / vec2(1600.0, 900.0));

      vec3 white  = vec3(0.992, 0.990, 0.998);
      vec3 shadow = vec3(0.745, 0.765, 0.845);

      // ---------- Wave A : main sweeping curve ----------
      float breatheA = 0.9 + 0.1 * sin(p.x * 0.005 - t * 0.6);
      float strongA = mix(0.75, 1.0, smoothstep(0.0, 120.0, p.x));

      // soft fold: light rim on the line, gentle shade on either side
      col = mix(col, shadow, 0.10 * gauss(dA - 85.0, 75.0) * step(0.0, dA) * smoothstep(0.0, 45.0, dA));
      col = mix(col, white, 0.30 * (dA > 0.0 ? gauss(dA, 24.0) : gauss(dA, 9.0)));
      col = mix(col, white, 0.16 * (dA < 0.0 ? gauss(dA, 55.0) : 0.0));

      // crisp hairline highlight
      float coreA = gauss(dA, max(1.25, px * 0.9));
      col = mix(col, white, clamp(coreA * 0.80 * breatheA * strongA, 0.0, 1.0));

      // ---------- Wave B : lower curve, fades in from the centre ----------
      float inB   = smoothstep(880.0, 1130.0, p.x);
      float softB = smoothstep(720.0, 1150.0, p.x);
      float breatheB = 0.9 + 0.1 * sin(p.x * 0.006 - t * 0.5 + 1.7);

      col = mix(col, shadow, 0.13 * softB * (dB > 0.0 ? smoothstep(2.0, 40.0, dB) * gauss(dB - 40.0, 80.0) : 0.0));
      col = mix(col, white, 0.42 * softB * (dB < 0.0 ? gauss(dB, 26.0) : gauss(dB, 8.0)));
      col = mix(col, white, 0.14 * softB * gauss(dB + 30.0, 60.0));

      float coreB = gauss(dB, max(1.2, px * 0.9));
      col = mix(col, white, coreB * 0.74 * inB * breatheB);

      // ---------- Faint fold near the right edge ----------
      float xr = max(p.x - 1380.0, 0.0);
      float yC = sb.x + mB - xr * xr * 0.0011;
      float dC = (yB - yC) * k.y / 1.3;
      float inC = smoothstep(1390.0, 1590.0, p.x);
      col = mix(col, white, inC * (0.45 * gauss(dC, 14.0) + 0.35 * gauss(dC, 2.0)));

      // ---------- Slow glints gliding along the lines ----------
      float gA = gauss(p.x - (mod(t * 95.0, 2600.0) - 400.0), 170.0);
      float gB = gauss(p.x - (mod(t * 80.0 + 1500.0, 2600.0) - 400.0), 150.0);
      col += gA * (0.09 * gauss(dA, 7.0) + 0.025 * gauss(dA, 40.0));
      col += gB * inB * (0.09 * gauss(dB, 7.0) + 0.025 * gauss(dB, 40.0));

      // warm pearl glow in the bottom of the bowl
      vec2 g = (vec2(p.x, yA) - vec2(690.0 + 40.0 * sin(t * 0.17), 528.0 + moveA(690.0, t))) / vec2(150.0, 32.0);
      col = mix(col, vec3(0.945, 0.935, 0.930), 0.45 * exp(-dot(g, g)));

      // soft light drifting across the folds
      float sheen = sin(p.x * 0.0035 + p.y * 0.0025 - t * 0.33)
                  * sin(p.x * 0.0017 - p.y * 0.0041 + t * 0.21);
      col += vec3(0.016, 0.015, 0.018) * sheen;

      // faint halo of light that follows the cursor
      vec2 h = (p - uPointer.xy) * fit / unit / 220.0;
      col = mix(col, white, 0.16 * uPointer.z * exp(-dot(h, h)));

      // fine dithering prevents colour banding
      col += (hash(frag) - 0.5) / 255.0;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

    // The shaders are handed to the graphics driver and the page goes on: asking whether they compiled (or using the
    // program) would make the page stand still until the driver has finished, which takes about half a second on a weak
    // phone, in the very first moments. With KHR_parallel_shader_compile the driver works on its own thread and the page
    // looks again every frame until it says it is done. Without the extension (an old phone) it waits, as it always did.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');

    function compile(type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);

        return shader;
    }

    let uRes, uTime, uPointer;

    /** Starts compiling and linking; the program is not used until it is finished (see `boot`). */
    function link() {
        const program = gl.createProgram();
        const shaders = [
            compile(gl.VERTEX_SHADER, vertexSrc),
            compile(gl.FRAGMENT_SHADER, fragmentSrc),
        ];
        shaders.forEach((shader) => gl.attachShader(program, shader));
        gl.linkProgram(program);
        program.shaders = shaders;

        return program;
    }

    function setup(program) {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            program.shaders.forEach((shader) => {
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                    console.error(gl.getShaderInfoLog(shader));
                }
            });
            console.error(gl.getProgramInfoLog(program));
            return false;
        }
        gl.useProgram(program);

        const strip = new Float32Array((COLUMNS + 1) * 2 * 6);
        for (let i = 0, n = 0; i <= COLUMNS; i++) {
            const x = i / COLUMNS,
                a = spline(WAVE_A, x * 1600),
                b = spline(WAVE_B, x * 1600);
            for (const y of [-1, 1]) {
                strip.set([x * 2 - 1, y, a[0], a[1], b[0], b[1]], n);
                n += 6;
            }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
        for (const [name, size, offset] of [
            ['p', 2, 0],
            ['curve', 4, 8],
        ]) {
            const loc = gl.getAttribLocation(program, name);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 24, offset);
        }

        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB,
            MAP_W,
            MAP_H,
            0,
            gl.RGB,
            gl.UNSIGNED_BYTE,
            colorMap(),
        );
        for (const [key, value] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
            gl.texParameteri(gl.TEXTURE_2D, key, value);

        uRes = gl.getUniformLocation(program, 'uRes');
        uTime = gl.getUniformLocation(program, 'uTime');
        uPointer = gl.getUniformLocation(program, 'uPointer');
        return true;
    }

    // Animation speed: 1 = original, higher = faster
    const SPEED = 1.8;

    let frame = 0,
        last = null,
        elapsed = 0;

    // Pointer position is eased toward its target for a fluid, weighted feel
    const pointer = { x: 800, y: 450, s: 0 };
    const target = { x: 800, y: 450, s: 0 };

    function onPointerMove(e) {
        const r = canvas.getBoundingClientRect();
        const sc = Math.max(r.width / 1600, r.height / 900); // the same even, centred fit as the artwork
        target.x = (e.clientX - r.left - (r.width - 1600 * sc) / 2) / sc;
        target.y = (e.clientY - r.top - (r.height - 900 * sc) / 2) / sc;
        target.s = 1;
        if (pointer.s < 0.01) {
            pointer.x = target.x;
            pointer.y = target.y;
        }
    }
    const onPointerLeave = () => {
        target.s = 0;
    };
    const onPointerUp = (e) => {
        if (e.pointerType !== 'mouse') target.s = 0;
    };

    let ready = false,
        booting = 0,
        gone = false;

    /** Waits (a frame at a time, without blocking) until the driver has built the program, then starts the waves. */
    function boot() {
        const program = link();
        const wait = () => {
            if (gone) {
                return;
            }

            if (
                parallel &&
                !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
            ) {
                booting = requestAnimationFrame(wait);

                return;
            }

            if (!setup(program)) {
                canvas.style.display = 'none';

                return;
            }

            ready = true;
            start();
        };
        // (hidden until the first picture is drawn: the canvas is black before that)
        canvas.style.visibility = 'hidden';
        wait();
    }

    function draw() {
        if (!ready) {
            return;
        }

        // Cap resolution: the artwork is soft, so this stays sharp and saves GPU
        // and never more than ~700k pixels, so it leaves time for everything on top of it
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            1.5,
            Math.sqrt(
                (LITE ? 200000 : 700000) /
                    (canvas.clientWidth * canvas.clientHeight || 1),
            ),
        );
        const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
            gl.viewport(0, 0, w, h);
        }
        gl.uniform2f(uRes, w, h);
        gl.uniform1f(uTime, elapsed);
        gl.uniform3f(uPointer, pointer.x, pointer.y, pointer.s);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
        canvas.style.visibility = '';
    }

    function loop(now) {
        // A page that uses the waves as a backdrop can draw them less often; the home page does not ask for it.
        if (fps && last !== null && now - last < 1000 / fps - 2) {
            frame = requestAnimationFrame(loop);
            return;
        }
        // Clamped delta: no jump after the tab has been hidden
        const dt =
            last !== null ? Math.min((now - last) / 1000, fps ? 0.1 : 0.05) : 0;
        elapsed += dt * (REDUCE ? 0.35 : SPEED); // Reduce Motion: as slow as the CMS's waves
        const follow = 1 - Math.exp(-dt * 3.5);
        const fade = 1 - Math.exp(-dt * 2);
        pointer.x += (target.x - pointer.x) * follow;
        pointer.y += (target.y - pointer.y) * follow;
        pointer.s += (target.s - pointer.s) * fade;
        last = now;
        draw();
        // weak phones: one still picture (drawn again only when the screen changes)
        if (!LITE) frame = requestAnimationFrame(loop);
    }

    function start() {
        cancelAnimationFrame(frame);
        last = null;
        frame = requestAnimationFrame(loop);
    }

    const onResize = () => draw();
    const onLost = (e) => {
        e.preventDefault();
        cancelAnimationFrame(frame);
    };
    const onRestored = () => {
        ready = false;
        boot();
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerLeave);
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    boot();

    return function destroy() {
        gone = true;
        cancelAnimationFrame(booting);
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerLeave);
        document.documentElement.removeEventListener(
            'pointerleave',
            onPointerLeave,
        );
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
    };
}
