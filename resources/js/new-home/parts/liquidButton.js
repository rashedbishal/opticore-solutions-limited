/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, PHONE, REDUCE, REST } from '../shared.js';

/**
 * Water-droplet / jelly behaviour for a .lg-btn. The button stays anchored;
 * its glass surface and label are driven by springs.
 * Returns a cleanup function (ready for a React useEffect).
 */
// opts (all optional, Start Now uses none): round (a round button: a smaller margin around it for
// its glass), icon (keep the button's own content, e.g. an icon, instead of splitting text into letters)
export function initLiquidButton(button, backdrop, opts = {}) {
    if (LITE && !REST) return () => {}; // (the page's plain CSS glass)
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-glass';
    canvas.setAttribute('aria-hidden', 'true');
    // (round service buttons keep their last frame, so the modal's glass can copy them)
    const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        antialias: false,
        preserveDrawingBuffer: !!opts.round,
    });
    if (!gl || !backdrop) return () => {};

    const vs =
        'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
    const fs = `
    precision highp float;
    uniform sampler2D uBg;
    uniform vec2 uCanvas, uHalf, uPull, uGrab, uBody, uScale, uMouse;
    uniform float uDpr, uHover, uPress, uSlosh;
    uniform float uThick, uWaveLit, uTopLight; // glass thickness (1 = Start Now), edge light from the waves and light from above (1 / 0)
    uniform sampler2D uWater, uWaves;           // uWaves: the waves alone, without the logo
    uniform vec2 uMin, uMax;                   // part of the copy that lies on the page
    const float GLOW = 85.0;                   // radius of the light under the fingertip, in px

    // Droplet outline: the side facing the pull draws out into a soft teardrop.
    // rest() maps a point back to where it sits on the unstretched button.
    vec2 rest(vec2 p) {
      float len = length(uPull);
      vec2 dir = uPull / max(len, 0.001);
      // size of the body along the pull; a long pull spreads the taper further, so the
      // outline never folds over itself and opens a hole in the glass
      float ext = max(length(uHalf * dir), len * 0.62);
      float t = 1.25 * smoothstep(0.0, 1.7, dot(p, dir) / ext * 0.5 + 0.5);
      vec2 g = p - uGrab;                               // for sideways pulls, stay near the finger
      g -= dir * dot(g, dir);
      float near = exp(-dot(g, g) / (uHalf.y * uHalf.y * 7.0));
      float tear = smoothstep(0.0, uHalf.y * 0.7, len);   // small pulls move the whole drop evenly
      vec2 q = p - uPull * mix(0.62, t * near, tear) - uBody;
      vec2 across = q - dir * dot(q, dir);
      float k = len / uHalf.y;
      q += across * k * tear * (0.3 * t - 0.06) * dir.x * dir.x;   // thins toward the tip
      return q / uScale;
    }
    float shape(vec2 p) {
      vec2 q = rest(p);
      float side = clamp(q.x / uHalf.x, -1.0, 1.0);
      q.y /= 1.0 + uSlosh * side;                      // liquid shifting from end to end
      float r = uHalf.y;
      vec2 c = vec2(max(abs(q.x) - (uHalf.x - r), 0.0), q.y);
      return length(c) - r;
    }

    vec3 bg(vec2 p) {
      return texture2D(uBg, clamp(clamp(p, uMin, uMax) / uCanvas + 0.5, 0.001, 0.999)).rgb;
    }
    vec3 waves(vec2 p) {
      return texture2D(uWaves, clamp(clamp(p, uMin, uMax) / uCanvas + 0.5, 0.001, 0.999)).rgb;
    }

    // Premultiplied "paint over" so the real, moving page stays visible through the glass
    vec4 acc = vec4(0.0);
    void over(vec3 c, float alpha) {
      alpha = clamp(alpha, 0.0, 1.0);
      acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
    }

    // frosted view of what is behind: a soft blur, like thick milky glass
    vec3 frosted(vec2 c, float radius) {
      vec3 sum = bg(c) * 2.0;
      float weight = 2.0;
      for (int i = 0; i < 16; i++) {
        float fi = float(i);
        float a = fi * 2.39996;                      // golden angle: even coverage, no pattern
        float rr = radius * sqrt((fi + 0.5) / 16.0);
        sum += bg(c + vec2(cos(a), sin(a)) * rr);
        weight += 1.0;
      }
      return sum / weight;
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x / uDpr, uCanvas.y - gl_FragCoord.y / uDpr) - 0.5 * uCanvas;
      float h = uHalf.y * uThick;                       // (a thinner glass: its rim, bevel and gloss bands are narrower)
      float d = shape(p);
      float inside = 1.0 - smoothstep(-0.7, 0.7, d);

      // neutral grey shadow: a wide soft one that falls below, and a tighter one at the base.
      // When the glass lifts (hover, press) the shadow drops further and spreads.
      vec3 shade = vec3(0.10, 0.10, 0.12);
      float lift = clamp(uHover * 0.6 + uPress, 0.0, 1.6);
      float sd = max(shape(p - vec2(0.0, h * (0.30 + 0.16 * lift))), 0.0);
      float spread = h * (0.62 + 0.22 * lift);
      float cd = max(shape(p - vec2(0.0, h * 0.08)), 0.0);
      float below = smoothstep(h * 0.2, h * 1.15, p.y - uBody.y);   // the shadow falls only below
      float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                    + 0.05 * exp(-cd * cd / (h * h * 0.02))) * below * (1.0 - inside);

      // The waves are light: where one runs near the border, the border lights up, brighter the
      // closer and brighter the wave, and the glow travels with it as the waves move. Only the
      // waves count (the logo is left out of this copy), so nothing else makes the edge glow.
      float lit = 0.0;
      if (d < h * 1.2) {
        vec2 e2 = vec2(0.8, 0.0);
        vec2 nn = normalize(vec2(shape(p + e2.xy) - shape(p - e2.xy), shape(p + e2.yx) - shape(p - e2.yx)) + 1e-5);
        vec2 tg = vec2(-nn.y, nn.x);
        vec2 far = p + nn * h * 3.2;
        float base = dot(waves(far) + waves(far + tg * h * 1.6) + waves(far - tg * h * 1.6), vec3(0.111));
        float sum = 0.0, wsum = 0.0;
        for (int k = 0; k < 6; k++) {
          float dist = h * (0.1 + 0.42 * float(k));
          float w = exp(-dist / (h * 0.9));                     // nearer light counts more
          for (int j = -1; j <= 1; j++) {
            vec2 q = p + nn * (dist + max(-d, 0.0)) + tg * float(j) * h * 0.55;
            sum += max(dot(waves(q), vec3(0.333)) - base, 0.0) * w;
            wsum += w;
          }
        }
        lit = clamp(sum / wsum * 30.0, 0.0, 1.0) * uWaveLit;
      }

      // touched: light rises from under the fingertip and fades outward, so the far side
      // stays clear; a little of it spills onto the surface just outside, by the finger
      float amount = clamp(uPress, 0.0, 1.0);
      vec2 tip = p - uMouse;
      float near = 1.0 - smoothstep(GLOW * 0.2, GLOW, length(tip));     // a soft disc of light at the fingertip
      float spill = amount * 0.32 * near * exp(-max(d, 0.0) / (h * 0.3)) * (1.0 - inside);
      if (inside <= 0.0) {
        float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);   // the lit border glows a little outward
        gl_FragColor = vec4(shade * shadow + spill + halo, shadow + spill + halo);
        return;
      }

      vec2 e = vec2(0.8, 0.0);
      vec2 n = normalize(vec2(shape(p + e.xy) - shape(p - e.xy),
                              shape(p + e.yx) - shape(p - e.yx)) + 1e-5);
      float depth = max(-d, 0.0);
      float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
      float bend = edge * edge;
      vec2 c0 = p - uBody;
      vec2 f = p - uMouse;

      // See-through, like a clear glass lens: what is behind keeps its full colour, the
      // middle magnifies it, and the thick rim pulls the surroundings in and squeezes them
      // along the border. Only a light blur, a little stronger toward the rim.
      vec2 slope = texture2D(uWater, clamp((p - uBody) / (uHalf * 2.0) + 0.5, 0.0, 1.0)).ra * 2.0 - 1.0039;
      // (magnified around the stretched glass itself, so a drop pulled over the logo shows it)
      vec2 q0 = rest(p) * uScale;
      vec2 view = p - q0 * vec2(0.32, 0.42) + n * bend * h * 1.15 + slope * h * 0.6;
      vec3 behind = frosted(view, h * (0.09 + 0.10 * bend));
      over(behind, 1.0);

      // only a faint milky tint, lightest near the top
      float top = clamp(0.5 - c0.y / (h * 2.0), 0.0, 1.0);
      over(vec3(1.0), 0.06 + 0.05 * top * uTopLight);

      // the border lit by the waves nearby (see above): a bright line with a soft glow inside it
      over(vec3(1.0), lit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / (h * 0.25))));

      // thickness: the glass gathers a faint neutral shade just inside the rim, mostly below
      over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));

      // fine rim: a bright white line, strongest where it faces the light (top left)
      // and on the opposite edge (bottom right); a soft grey elsewhere
      vec2 L = normalize(vec2(-0.55, -0.83) + uMouse / uHalf * vec2(0.55, 0.35) * uHover);
      float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
      float facing = dot(n, L);
      float spec = (pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0)) * uTopLight;
      over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
      over(vec3(1.0), rim * (0.55 + 0.45 * spec));
      over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
      // gloss: a soft bright band just inside the lower edge, a faint one along the top
      over(vec3(1.0), 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
      over(vec3(1.0), 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y) * uTopLight);

      // light and shade on the faces of the moving waves
      float tilt = dot(slope, L);
      over(vec3(1.0), 0.42 * (1.0 - exp(-max(tilt, 0.0) * 4.0)));
      over(vec3(0.45, 0.46, 0.50), 0.15 * (1.0 - exp(-max(-tilt, 0.0) * 4.0)));

      // soft glow that travels with the pointer, fading away with no visible outline
      float gd = dot(f / vec2(h * 1.1, h * 0.82), f / vec2(h * 1.1, h * 0.82));
      float glow = uHover / ((1.0 + gd * 1.3) * (1.0 + gd * 1.3));
      over(vec3(1.0), 0.32 * glow);

      // touched: bright at the fingertip, fading outward (see above)
      over(vec3(1.0), amount * (0.04 + 0.86 * near));

      float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);
      gl_FragColor = acc * inside + vec4(shade * shadow + spill + halo, shadow + spill + halo);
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
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
            console.error(gl.getShaderInfoLog(sh));
        gl.attachShader(program, sh);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
    );
    const attr = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) {
        gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    const u = {};
    for (const name of [
        'uCanvas',
        'uHalf',
        'uPull',
        'uGrab',
        'uBody',
        'uScale',
        'uMouse',
        'uSlosh',
        'uDpr',
        'uHover',
        'uPress',
        'uWater',
        'uWaves',
        'uMin',
        'uMax',
        'uThick',
        'uWaveLit',
        'uTopLight',
    ]) {
        u[name] = gl.getUniformLocation(program, name);
    }
    // round service buttons sit on the logo, not on the waves: no wave light on their edge, thinner glass
    gl.uniform1f(u.uThick, opts.round ? 0.6 : 1);
    gl.uniform1f(u.uWaveLit, opts.round ? 0 : 1);
    gl.uniform1f(u.uTopLight, opts.round ? 0 : 1); // (no white light from above on the purple)

    // Label: split into letters so each can react like it sits inside the droplet
    const text = button.textContent.trim();
    const original = button.innerHTML;
    if (!opts.icon) button.setAttribute('aria-label', text);
    const label = document.createElement('span');
    label.className = 'lg-label';
    label.setAttribute('aria-hidden', 'true');
    const letters = opts.icon
        ? [...button.children].map((el) => {
              label.appendChild(el);
              return el;
          }) // (the icon floats as one piece)
        : [...text].map((ch) => {
              const el = document.createElement('span');
              el.textContent = ch;
              label.appendChild(el);
              return el;
          });
    button.textContent = '';
    button.append(canvas, label);
    button.classList.add('lg-liquid');

    // ---- water: a small height-field wave simulation covering the button ----
    const COLS = 96,
        ROWS = 28;
    let height = new Float32Array(COLS * ROWS),
        previous = new Float32Array(COLS * ROWS);
    const slopes = new Uint8Array(COLS * ROWS * 2);
    const waterTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, waterTex);
    for (const [key, val] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) {
        gl.texParameteri(gl.TEXTURE_2D, key, val);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uWater, 1);
    // the waves alone (no logo): what lights the border
    const wavesTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, wavesTex);
    for (const [key, val] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) {
        gl.texParameteri(gl.TEXTURE_2D, key, val);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uWaves, 2);

    // push the surface down around (x, y), given relative to the button centre
    function disturb(x, y, strength) {
        const cx = (x / button.offsetWidth + 0.5) * COLS,
            cy = (y / button.offsetHeight + 0.5) * ROWS;
        const R = 7;
        for (
            let j = Math.max(1, Math.floor(cy - R));
            j <= Math.min(ROWS - 2, cy + R);
            j++
        ) {
            for (
                let i = Math.max(1, Math.floor(cx - R));
                i <= Math.min(COLS - 2, cx + R);
                i++
            ) {
                const d = Math.hypot(i - cx, j - cy) / R;
                if (d < 1)
                    height[j * COLS + i] -=
                        strength * (0.5 + 0.5 * Math.cos(d * Math.PI));
            }
        }
    }

    const trail = { x: 0, y: 0 };
    function stepWater() {
        // no wake from the pointer: pressing and dragging only light the glass

        for (let j = 1; j < ROWS - 1; j++) {
            for (let i = 1; i < COLS - 1; i++) {
                const c = j * COLS + i;
                const around =
                    height[c - 1] +
                    height[c + 1] +
                    height[c - COLS] +
                    height[c + COLS];
                previous[c] =
                    (height[c] +
                        (height[c] - previous[c]) * 0.975 +
                        (around - 4 * height[c]) * 0.28) *
                    0.988;
            }
        }
        [height, previous] = [previous, height];
        // surface tension rounds off sharp creases (both buffers, so the motion stays calm)
        for (const field of [height, previous]) {
            for (let j = 1; j < ROWS - 1; j++) {
                for (let c = j * COLS + 1; c < j * COLS + COLS - 1; c++) {
                    field[c] +=
                        (field[c - 1] +
                            field[c + 1] +
                            field[c - COLS] +
                            field[c + COLS] -
                            4 * field[c]) *
                        0.07;
                }
            }
        }
    }

    const at = (i, j) =>
        height[
            Math.max(0, Math.min(ROWS - 1, j)) * COLS +
                Math.max(0, Math.min(COLS - 1, i))
        ];
    const encode = (v) => Math.max(0, Math.min(255, Math.round(128 + v * 127)));
    function uploadWater() {
        for (let j = 0; j < ROWS; j++) {
            for (let i = 0; i < COLS; i++) {
                const c = (j * COLS + i) * 2;
                slopes[c] = encode((at(i + 1, j) - at(i - 1, j)) * 1.3);
                slopes[c + 1] = encode((at(i, j + 1) - at(i, j - 1)) * 1.3);
            }
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.LUMINANCE_ALPHA,
            COLS,
            ROWS,
            0,
            gl.LUMINANCE_ALPHA,
            gl.UNSIGNED_BYTE,
            slopes,
        );
        gl.activeTexture(gl.TEXTURE0);
    }
    let waterClock = 0;

    // part of the wave canvas behind the button
    const grab = document.createElement('canvas');
    const g2d = grab.getContext('2d');

    const spring = (value = 0) => ({ x: value, v: 0 });
    const step = (s, target, k, c, dt) => {
        s.v += ((target - s.x) * k - s.v * c) * dt;
        s.x += s.v * dt;
    };

    const pullX = spring(),
        pullY = spring(),
        squash = spring(),
        swell = spring();
    const floats = letters.map(() => spring());
    const bodyX = spring(),
        bodyY = spring(),
        slosh = spring();
    const grabX = spring(),
        grabY = spring();
    const longX = spring(),
        longY = spring(),
        jiggle = spring();
    const hover = spring(),
        blur = spring(),
        mouseX = spring(),
        mouseY = spring(),
        grow = spring();
    const state = {
        over: false,
        down: false,
        id: null,
        sx: 0,
        sy: 0,
        mx: 0,
        my: 0,
        cancelled: false,
        tapUntil: 0,
        enteredAt: -1e9,
        wobbleFrom: -1e9,
    };

    // a still picture of the logo, so the clear glass can show it (taken once the intro is over)
    // (one still shared by every glass button, so more buttons don't mean more redraws of the logo)
    const logo =
        initLiquidButton.logo ||
        (initLiquidButton.logo = {
            mark: null,
            name: null,
            taken: false,
            seq: 0,
            shown: 0,
            stillAt: -1e9,
        });
    function snapshotLogo() {
        if (logo.taken || document.querySelector('.oc-forming')) return;
        logo.taken = true;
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
            clone.setAttribute('width', '700');
            clone.setAttribute('height', '700');
            const image = new Image();
            const seq = ++logo.seq; // (a still that loads late never replaces a newer one)
            image.onload = () => {
                if (seq <= logo.shown) return;
                logo.shown = seq;
                // turned into a bitmap once: drawing an SVG image at a new size every frame redraws all of it
                const still = document.createElement('canvas');
                still.width = still.height = 700;
                still.getContext('2d').drawImage(image, 0, 0, 700, 700);
                logo.mark = still;
            };
            image.src =
                'data:image/svg+xml;charset=utf-8,' +
                encodeURIComponent(
                    new XMLSerializer().serializeToString(clone),
                );
        }
        const url = getComputedStyle(document.documentElement)
            .getPropertyValue('--oc-name')
            .match(/url\(["']?(.*?)["']?\)/);
        if (url && !logo.name) {
            // (the name never changes, so it is loaded once)
            const image = new Image();
            image.onload = () => {
                logo.name = image;
            };
            image.src = url[1];
        }
    }

    // forms like a drop of glass: starts as a small bright drop, blooms out, wobbles and settles
    // the reverse: lights up and shrinks back into a small bright drop (the caller then hides it)
    // (smooth: one even shrink all the way down to nothing, with no kick, bounce or hang on the way)
    button.lgUnform = (smooth) => {
        state.leaving = true;
        state.smoothLeave = !!smooth;
        if (!smooth) squash.v -= 0.8;
    };
    button.lgForm = () => {
        state.leaving = false;
        state.smoothLeave = false;
        state.formedAt = performance.now();
        grow.x = -0.85;
        grow.v = 0;
        blur.x = 1;
        blur.v = 0;
        squash.v += 1.4;
        state.mx = state.my = 0;
        mouseX.x = mouseY.x = 0;
        state.wobbleFrom = performance.now();
        logo.taken = false;
        snapshotLogo();
    };
    const local = (e) => {
        const r = button.getBoundingClientRect();
        return [
            e.clientX - r.left - r.width / 2,
            e.clientY - r.top - r.height / 2,
        ];
    };

    function press(x, y) {
        state.down = true; // no waves from a press, only the light
        state.sx = x;
        state.sy = y;
        state.tapUntil = performance.now() + 260; // even a quick tap shows the full response
        state.cancelled = false;
        squash.v += 0.5;
        slosh.v += (x / button.offsetWidth) * 1.4;
    }
    function release() {
        if (!state.down) return;
        state.down = false;
        state.id = null;
        // Jelly release: after a drag the springs simply swing free from where it was held,
        // so there is no jolt. A plain tap keeps its small bounce.
        const h = button.offsetHeight;
        const px = (pullX.x + bodyX.x) / h,
            py = (pullY.x + bodyY.x * 2) / h;
        if (Math.hypot(px, py) > 0.08) state.wobbleFrom = performance.now();
        else squash.v -= 0.5;
    }

    const handlers = {
        pointerenter(e) {
            snapshotLogo();
            [state.mx, state.my] = local(e);
            mouseX.x = state.mx;
            mouseY.x = state.my;
            trail.x = state.mx;
            trail.y = state.my;
            if (e.pointerType === 'mouse') {
                state.over = true;
                state.enteredAt = performance.now();
                squash.v += 1.25;
                slosh.v += Math.sign(state.mx) * 0.8;
            }
        },
        pointerleave(e) {
            if (e.pointerType === 'mouse') {
                state.over = false;
                if (!state.down && performance.now() - state.wobbleFrom > 1200)
                    squash.v -= 0.5;
            }
        },
        pointermove(e) {
            [state.mx, state.my] = local(e);
        },
        pointerdown(e) {
            if (e.button !== 0) return;
            snapshotLogo();
            state.id = e.pointerId;
            button.setPointerCapture(e.pointerId);
            [state.mx, state.my] = local(e);
            press(state.mx, state.my);
        },
        pointerup(e) {
            // as on iOS: sliding off the button before letting go cancels the tap
            const [x, y] = local(e);
            state.cancelled =
                Math.abs(x) > button.offsetWidth / 2 + 20 ||
                Math.abs(y) > button.offsetHeight / 2 + 20;
            if (e.pointerType !== 'mouse' || state.cancelled)
                state.over = false;
            release();
        },
        'lg:wobble'() {
            squash.v += 1.4;
        },
        pointercancel: release,
        lostpointercapture: release,
        keydown(e) {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(0, 0);
        },
        keyup(e) {
            if (e.key === ' ' || e.key === 'Enter') release();
        },
        blur: release,
    };
    for (const type in handlers) button.addEventListener(type, handlers[type]);

    const onClick = (e) => {
        if (state.cancelled && e.detail !== 0) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
        state.cancelled = false;
    };
    button.addEventListener('click', onClick, true);

    let frame = 0,
        last = performance.now();
    const intro = button.getAnimations
        ? button.getAnimations().find((a) => a.animationName === 'lg-in')
        : null;

    let drawnAt = 0,
        seenFrame = 0,
        movedAt = 0;
    const icon = document.querySelector('.oc-icon');
    function render(now) {
        frame = requestAnimationFrame(render);
        // a mid-range phone (lite.js) draws the glass 20 times a second while the page is scrolled and 8 times while
        // it rests, unless the button is touched: drawing it on every frame cost several frames a second
        const scrolledTo = icon?.logoState?.f ?? 0;
        if (Math.abs(scrolledTo - seenFrame) >= 0.2) {
            seenFrame = scrolledTo;
            movedAt = now;
        }
        if (
            REST &&
            !state.down &&
            !state.over &&
            !state.leaving &&
            now >= state.tapUntil &&
            now - (state.formedAt || -1e9) > 1500 &&
            now - state.wobbleFrom > 3000
        ) {
            if (now - drawnAt < (now - movedAt < 300 ? 48 : 120)) {
                return;
            }
        }
        drawnAt = now;
        // the modal has taken its place; the press blur is cleared so the label returns clean
        if (
            button.style.opacity === '0' ||
            button.classList.contains('lg-away')
        ) {
            // hidden behind the modal: come to rest, so it is back at exactly its resting size and place
            // when the glass lands on it (nothing left over from the press that opened the modal)
            for (const sp of [
                blur,
                grow,
                swell,
                squash,
                slosh,
                bodyX,
                bodyY,
                pullX,
                pullY,
                longX,
                longY,
                jiggle,
                hover,
            ])
                sp.x = sp.v = 0;
            state.down = false;
            state.tapUntil = 0;
            state.wobbleFrom = -1e9;
            button.lgShape = { sx: 1, sy: 1, dx: 0, dy: 0 };
            last = now;
            return;
        }
        // hidden by the page's own CSS (Start Now before the category buttons are out, and after they have gone): there is
        // nothing to see, so nothing is drawn. A frame is still drawn for a moment after it forms, while it is invisible,
        // so that its first visible frame is the drop and not a flash of the last one.
        if (
            button.classList.contains('oc-start-off') &&
            now - (state.formedAt || -1e9) > 600
        ) {
            last = now;
            return;
        }
        // still invisible: leave the whole frame to the logo
        if (
            intro &&
            intro.playState === 'running' &&
            intro.currentTime < intro.effect.getTiming().delay
        ) {
            last = now;
            return;
        }
        let dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        const w = button.offsetWidth,
            h = button.offsetHeight;
        const pad = Math.round(h * (opts.round ? 2.6 : 3.2)),
            padX = Math.round(h * (opts.round ? 2.6 : 5)); // wider sideways, for long stretches
        const cw = w + padX * 2,
            ch = h + pad * 2;
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            opts.round || PHONE ? 1.5 : 2,
        );
        const pw = Math.round(cw * dpr),
            ph = Math.round(ch * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
            canvas.style.cssText = `left:${-padX}px;top:${-pad}px;width:${cw}px;height:${ch}px`;
            grab.width = cw;
            grab.height = ch;
        }

        // Drag: the whole glass follows the finger, held back like a rubber band (it moves about
        // half as far as the finger, ever less the further it goes), keeping its shape with only
        // a hint of liquid stretch. On release it springs straight home.
        const FOLLOW_X = opts.round ? 0.4 : 2.0,
            FOLLOW_Y = opts.round ? 0.3 : 1.4; // how far it can travel, in button heights (round: less)
        const band = (d, limit) =>
            Math.sign(d) * limit * (1 - 1 / ((Math.abs(d) * 0.55) / limit + 1));
        const pressed = state.down || now < state.tapUntil;
        let tx = 0,
            ty = 0,
            bx = 0,
            by = 0,
            stretchX = 0,
            stretchY = 0;
        if (state.down) {
            const dx = state.mx - state.sx,
                dy = state.my - state.sy;
            const dist = Math.hypot(dx, dy) || 1;
            const give = dist / (dist + h * 1.35); // 0 -> 1, ever slower
            bx = band(dx, h * FOLLOW_X);
            by = band(dy, h * FOLLOW_Y);
            tx = (dx / dist) * give * h * 0.22;
            ty = (dy / dist) * give * h * 0.35;
            // a round service button keeps its circle while it is dragged: it follows the finger but is never stretched
            stretchX = opts.round ? 0 : (Math.abs(dx) / dist) * give * 0.6;
            stretchY = opts.round ? 0 : (Math.abs(dy) / dist) * give * 0.6;
        } else if (state.over) {
            tx = state.mx * 0.03;
            ty = state.my * 0.13; // surface tension reaches for the cursor
        }

        // After a drag, shape, position and stretch share one rhythm and fade together;
        // the damping then thickens gradually, so there is no visible change of gear.
        const since = (now - state.wobbleFrom) / 1000;
        const free = !state.down && since < 3;
        const settle = Math.min(Math.max((since - 1.7) / 1.3, 0), 1);
        const ease = settle * settle * (3 - 2 * settle);
        const damp = (held) => (free ? 8.6 + (held - 8.6) * ease : held);
        const tune = (k) => (free ? 170 + (k - 170) * ease : k);

        for (let left = dt; left > 0; left -= 1 / 240) {
            const s = Math.min(left, 1 / 240);
            step(
                pullX,
                tx,
                tune(state.down ? 105 : 190),
                damp(state.down ? 10 : 12),
                s,
            );
            step(
                pullY,
                ty,
                tune(state.down ? 105 : 190),
                damp(state.down ? 10 : 12),
                s,
            );
            // follows the finger closely; on release snaps home with a slight overshoot
            step(bodyX, bx, state.down ? 260 : 300, state.down ? 26 : 15, s);
            step(bodyY, by, state.down ? 260 : 300, state.down ? 26 : 15, s);
            step(
                grabX,
                state.down ? state.sx + (state.mx - state.sx) * 0.42 : state.mx,
                state.down ? 85 : 130,
                state.down ? 12 : 20,
                s,
            );
            step(
                grabY,
                state.down ? state.sy + (state.my - state.sy) * 0.42 : state.my,
                state.down ? 85 : 130,
                state.down ? 12 : 20,
                s,
            );
            step(squash, 0, 190, 12, s);
            step(slosh, 0, 105, 8.5, s);
            // grows when pressed; on release it dips a touch below rest, then settles
            step(swell, pressed || state.over ? 0.07 : 0, 320, 17, s);
            step(
                grow,
                state.leaving
                    ? state.smoothLeave
                        ? -0.985
                        : -0.92
                    : pressed
                      ? 0.17
                      : 0,
                state.leaving ? (state.smoothLeave ? 150 : 260) : 330,
                state.leaving && state.smoothLeave ? 24.5 : pressed ? 24 : 21, // (24.5 = critically damped at 150)
                s,
            ); // touched: the glass grows evenly (leaving: shrinks to a drop)
            step(
                longX,
                stretchX,
                tune(state.down ? 115 : 210),
                damp(state.down ? 8 : 18),
                s,
            );
            step(
                longY,
                stretchY,
                tune(state.down ? 115 : 210),
                damp(state.down ? 8 : 18),
                s,
            );
            step(jiggle, free ? 0.65 * (1 - ease) : 0, 260, 32, s); // eases the wobble's strength in and out
            step(hover, state.over || state.down ? 1 : 0, 120, 22, s);
            step(
                blur,
                pressed || state.leaving ? 1 : 0,
                pressed || state.leaving ? 300 : 75,
                pressed || state.leaving ? 33 : 17.5,
                s,
            ); // lights fast, fades gently
            step(mouseX, state.mx, 240, 31, s);
            step(mouseY, state.my, 240, 31, s);
        }
        if (REDUCE) {
            // Reduce Motion (as in the CMS): no elastic movement (no squash, stretch, wobble, drag or growth);
            // the light (hover glow, press light) still answers
            for (const sp of [
                pullX,
                pullY,
                squash,
                swell,
                bodyX,
                bodyY,
                slosh,
                grabX,
                grabY,
                longX,
                longY,
                jiggle,
                grow,
            ]) {
                sp.x = 0;
                sp.v = 0;
            }
        }

        // squash and stretch, roughly keeping the droplet's area constant
        const wide = 1 + jiggle.x,
            tall = (longY.x - longX.x) * jiggle.x;
        const scaleX =
            (1 + swell.x * 0.8) *
            (1 + grow.x) *
            (1 + squash.x * 0.6) *
            (1 + (longX.x * 0.14 - longY.x * 0.09) * wide) *
            (1 - tall * 0.05);
        const scaleY =
            (((1 + swell.x * 1.5) * (1 + grow.x)) / (1 + squash.x)) *
            (1 + (longY.x * 0.04 - longX.x * 0.08) * wide) *
            (1 + tall * 0.07);
        // the glass as it is on screen right now, so the modal can take over (and hand back) seamlessly
        button.lgShape = {
            sx: scaleX,
            sy: scaleY,
            dx: bodyX.x + pullX.x * 0.3,
            dy: bodyY.x + pullY.x * 0.3,
        };

        // label floats inside the glass, a little behind the surface
        const b = Math.max(blur.x, 0);
        // (the smooth leave: the text shrinks with the glass and fades out gradually while it does)
        const fading = state.leaving && state.smoothLeave;
        const tie = fading ? 1 : 0.7;
        label.style.transform =
            `translate(${pullX.x * 0.3 + bodyX.x + mouseX.x * 0.012 * hover.x}px, ` +
            `${pullY.x * 0.3 + bodyY.x + mouseY.x * 0.04 * hover.x}px) ` +
            `scale(${1 + (scaleX - 1) * tie}, ${1 + (scaleY - 1) * tie}) ` +
            `skewX(${(opts.round ? 0 : -pullX.x * pullY.x * 0.008) - slosh.x * 14}deg)`;
        const motion =
            Math.min(Math.hypot(pullX.v, pullY.v) / (h * 14), 1) * 1.2;
        // touched: only the letters near the fingertip sink into the light (see each letter below)
        const soft = motion;
        label.style.filter = soft > 0.08 ? `blur(${soft}px)` : 'none';
        label.style.opacity = fading
            ? String(Math.max(0, Math.min(1, (1 + grow.x - 0.15) / 0.55)))
            : '';
        letters.forEach((el, index) => {
            const x = el.offsetLeft + el.offsetWidth / 2 - w / 2; // offsetParent is the button
            const col = Math.round((x / w + 0.5) * COLS);
            // average the water over a wide patch, so neighbouring letters move together
            let swellHere = 0;
            for (let i = -9; i <= 9; i += 3)
                swellHere += at(col + i, ROWS >> 1);
            const lift = Math.tanh((swellHere / 7) * 5) * h * 0.022;
            const float = floats[index];
            const target = -lift;
            for (let left = dt; left > 0; left -= 1 / 120)
                step(float, target, 55, 11, Math.min(left, 1 / 120));
            el.style.transform = `translate3d(0, ${float.x.toFixed(3)}px, 0)`;
            // washed out and softened by the light, most right under the fingertip
            const lx = x + bodyX.x - mouseX.x,
                ly = bodyY.x - mouseY.x;
            const glowR = 85,
                reach = Math.hypot(lx, ly); // the same disc of light as the glass (GLOW in the shader)
            const t = Math.min(
                Math.max((reach - glowR * 0.2) / (glowR * 0.8), 0),
                1,
            );
            // (while it forms, its icon shows with the glass rather than being washed out by the drop's light)
            const forming = now - (state.formedAt || -1e9) < 700;
            const lit = forming
                ? 0
                : Math.min(b, 1) * (1 - t * t * (3 - 2 * t));
            el.style.opacity = lit > 0.01 ? 1 - lit * 0.85 : '';
            el.style.filter =
                lit > 0.03 ? `blur(${(lit * h * 0.09).toFixed(2)}px)` : '';
        });

        // copy what is behind the glass (same frame, right after the waves were drawn)
        const r = button.getBoundingClientRect();
        const bgRect = backdrop.getBoundingClientRect();
        const k = backdrop.width / bgRect.width;
        g2d.fillStyle = '#dcdee8';
        g2d.fillRect(0, 0, cw, ch);
        if (backdrop.width) {
            g2d.drawImage(
                backdrop,
                (r.left + r.width / 2 - cw / 2 - bgRect.left) * k,
                (r.top + r.height / 2 - ch / 2 - bgRect.top) * k,
                cw * k,
                ch * k,
                0,
                0,
                cw,
                ch,
            );
        }
        // the waves alone light the border, so take them before the logo is added
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, grab);
        gl.activeTexture(gl.TEXTURE0);
        // the video swarm behind the logo (only the part around the button is copied)
        const swarm = document.querySelector('.oc-swarm');
        if (swarm && swarm.dataset.on === '1' && swarm.width) {
            const sr = swarm.getBoundingClientRect(),
                ks = swarm.width / sr.width;
            const qx = r.left + r.width / 2 - cw / 2 - sr.left,
                qy = r.top + r.height / 2 - ch / 2 - sr.top;
            const x0 = Math.max(qx, 0),
                y0 = Math.max(qy, 0),
                x1 = Math.min(qx + cw, sr.width),
                y1 = Math.min(qy + ch, sr.height);
            if (x1 > x0 && y1 > y0)
                g2d.drawImage(
                    swarm,
                    x0 * ks,
                    y0 * ks,
                    (x1 - x0) * ks,
                    (y1 - y0) * ks,
                    x0 - qx,
                    y0 - qy,
                    x1 - x0,
                    y1 - y0,
                );
        }
        // a mid-range phone's own drawing of the logo with its circles and reel band (lightLogo.js), which the full
        // version's copies below do not know. (The videos over the mosaic are not copied, only the stills under them:
        // copying them cost a third of the frames, and behind the glass the difference hardly shows.)
        if (REST) {
            const left = r.left + r.width / 2 - cw / 2,
                top = r.top + r.height / 2 - ch / 2;
            const over = (box) =>
                box.right > left &&
                box.left < left + cw &&
                box.bottom > top &&
                box.top < top + ch;
            // (the logo's canvas, and the glass cone that lies over it: lightLens.js)
            for (const drawing of document.querySelectorAll(
                '.oc-light-logo, .oc-light-lens',
            )) {
                if (drawing.style.visibility === 'hidden') continue;
                const box = drawing.getBoundingClientRect();
                if (over(box)) {
                    g2d.drawImage(
                        drawing,
                        box.left - left,
                        box.top - top,
                        box.width,
                        box.height,
                    );
                }
            }
        }
        // the weak phones' growing ball (growBall.js) is a circle in front of the swarm: without it the glass of a
        // mid-range phone (lite.js) would show tiles that are covered
        const ball = document.querySelector('.oc-grow');
        if (ball && ball.style.visibility !== 'hidden') {
            const b = ball.getBoundingClientRect();
            const x = b.left + b.width / 2 - (r.left + r.width / 2 - cw / 2),
                y = b.top + b.height / 2 - (r.top + r.height / 2 - ch / 2),
                radius = b.width / 2;
            const paint = g2d.createRadialGradient(x, y, 0, x, y, radius);
            paint.addColorStop(0, '#fffff7');
            paint.addColorStop(0.25, '#e9a6ff');
            paint.addColorStop(0.5, '#c657fa');
            paint.addColorStop(0.74, '#9932ea');
            paint.addColorStop(1, '#7425d7');
            g2d.fillStyle = paint;
            g2d.beginPath();
            g2d.arc(x, y, radius, 0, Math.PI * 2);
            g2d.fill();
        }
        // the soft glow round the logo's edges (initLogoGlow), behind the logo like the swarm
        const glowCanvas = document.querySelector('.oc-edge-glow');
        if (glowCanvas && glowCanvas.dataset.on === '1' && glowCanvas.width) {
            const gr = glowCanvas.getBoundingClientRect();
            g2d.drawImage(
                glowCanvas,
                gr.left - (r.left + r.width / 2 - cw / 2),
                gr.top - (r.top + r.height / 2 - ch / 2),
                gr.width,
                gr.height,
            );
        }
        // the logo too, so it shows through the clear glass when the drop is pulled over it
        for (const [image, sel] of [
            [logo.mark, '.oc-icon'],
            [logo.name, '.oc-name'],
        ]) {
            const el = image && document.querySelector(sel);
            if (!el) continue;
            const e = el.getBoundingClientRect();
            if (
                e.bottom < r.top + r.height / 2 - ch / 2 ||
                e.top > r.top + r.height / 2 + ch / 2
            )
                continue;
            const seen = getComputedStyle(el),
                alpha = seen.visibility === 'hidden' ? 0 : +seen.opacity; // (the name fades on scroll)
            if (!alpha) continue;
            g2d.globalAlpha = alpha;
            g2d.drawImage(
                image,
                e.left - (r.left + r.width / 2 - cw / 2),
                e.top - (r.top + r.height / 2 - ch / 2),
                e.width,
                e.height,
            );
            g2d.globalAlpha = 1;
        }
        // and the circling reels when they pass behind it (only the part around the button is copied)
        const reels = document.querySelector('.oc-reels');
        if (reels && reels.dataset.on === '1' && reels.width) {
            const rr = reels.getBoundingClientRect(),
                kr = reels.width / rr.width;
            const sx = r.left + r.width / 2 - cw / 2 - rr.left,
                sy = r.top + r.height / 2 - ch / 2 - rr.top;
            const x0 = Math.max(sx, 0),
                y0 = Math.max(sy, 0);
            const x1 = Math.min(sx + cw, rr.width),
                y1 = Math.min(sy + ch, rr.height);
            if (x1 > x0 && y1 > y0)
                g2d.drawImage(
                    reels,
                    x0 * kr,
                    y0 * kr,
                    (x1 - x0) * kr,
                    (y1 - y0) * kr,
                    x0 - sx,
                    y0 - sy,
                    x1 - x0,
                    y1 - y0,
                );
        }
        // and the other service buttons near it (their glass, icon and label), so a button dragged over
        // a neighbour shows it through its glass
        const sx0 = r.left + r.width / 2 - cw / 2,
            sy0 = r.top + r.height / 2 - ch / 2;
        document.querySelectorAll('.oc-svc.on').forEach((item) => {
            const own = item.contains(button); // (its own label is behind its glass too)
            if (item.style.visibility === 'hidden') return;
            const ib = item.getBoundingClientRect();
            if (
                ib.right < sx0 ||
                ib.left > sx0 + cw ||
                ib.bottom < sy0 ||
                ib.top > sy0 + ch
            )
                return;
            const fade = +getComputedStyle(item).opacity;
            if (!fade) return;
            g2d.globalAlpha = fade;
            const glass = !own && item.querySelector('.lg-glass');
            if (glass && glass.width) {
                const e = glass.getBoundingClientRect();
                g2d.drawImage(
                    glass,
                    e.left - sx0,
                    e.top - sy0,
                    e.width,
                    e.height,
                );
            }
            const img = !own && item.querySelector('.oc-svc-icon');
            if (img && img.complete) {
                const e = img.getBoundingClientRect();
                g2d.globalAlpha = fade * +getComputedStyle(img).opacity;
                g2d.filter = 'brightness(1.45) saturate(1.1)';
                g2d.drawImage(
                    img,
                    e.left - sx0,
                    e.top - sy0,
                    e.width,
                    e.height,
                );
                g2d.filter = 'none';
            }
            const text = item.querySelector('.oc-svc-label');
            if (text) {
                const ls = getComputedStyle(text),
                    e = text.getBoundingClientRect();
                g2d.globalAlpha = fade * +ls.opacity;
                g2d.fillStyle = ls.color;
                g2d.font = `${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
                g2d.textAlign = 'center';
                g2d.textBaseline = 'middle';
                const lines = text.textContent.split('\n'),
                    lh = e.height / lines.length;
                lines.forEach((line, i) =>
                    g2d.fillText(
                        line,
                        e.left + e.width / 2 - sx0,
                        e.top + lh * (i + 0.5) - sy0,
                    ),
                );
            }
            g2d.globalAlpha = 1;
        });
        // and the rising curve that opens onto the waves (initBrandStory)
        const curve = window.ocCurve;
        if (curve && curve.on && backdrop.width) {
            g2d.save();
            g2d.beginPath();
            g2d.arc(curve.cx - sx0, curve.cy - sy0, curve.r, 0, Math.PI * 2);
            g2d.clip();
            g2d.drawImage(
                backdrop,
                (sx0 - bgRect.left) * k,
                (sy0 - bgRect.top) * k,
                cw * k,
                ch * k,
                0,
                0,
                cw,
                ch,
            );
            g2d.restore();
        }
        // the logos below the curve (only inside it, as on the page)
        const logoBox = document.querySelector('.oc-logos');
        if (
            logoBox &&
            curve &&
            curve.on &&
            getComputedStyle(logoBox).visibility !== 'hidden'
        ) {
            g2d.save();
            g2d.beginPath();
            g2d.arc(curve.cx - sx0, curve.cy - sy0, curve.r, 0, Math.PI * 2);
            g2d.clip();
            logoBox.querySelectorAll('img').forEach((img) => {
                if (!img.complete || !img.naturalWidth) return;
                const e = img.getBoundingClientRect();
                if (
                    e.right < sx0 ||
                    e.left > sx0 + cw ||
                    e.bottom < sy0 ||
                    e.top > sy0 + ch
                )
                    return;
                g2d.drawImage(
                    img,
                    e.left - sx0,
                    e.top - sy0,
                    e.width,
                    e.height,
                );
            });
            g2d.restore();
        }
        // the headline's particles and the space dust (initBrandStory), drawn unblended like the words
        const dotsCanvas = document.querySelector('.oc-dots');
        if (dotsCanvas && dotsCanvas.width) {
            const e = dotsCanvas.getBoundingClientRect();
            if (e.width)
                g2d.drawImage(
                    dotsCanvas,
                    e.left - sx0,
                    e.top - sy0,
                    e.width,
                    e.height,
                );
        }
        // and the story's words over it: the headline, and "friends" (only inside the curve, as on the page)
        document
            .querySelectorAll('.oc-headline .oc-w, .oc-friends')
            .forEach((word) => {
                const ws = getComputedStyle(word);
                if (ws.visibility === 'hidden' || +ws.opacity < 0.05) return;
                const e = word.getBoundingClientRect();
                if (
                    e.right < sx0 ||
                    e.left > sx0 + cw ||
                    e.bottom < sy0 ||
                    e.top > sy0 + ch
                )
                    return;
                g2d.save();
                if (
                    word.classList.contains('oc-friends') &&
                    curve &&
                    curve.on
                ) {
                    g2d.beginPath();
                    g2d.arc(
                        curve.cx - sx0,
                        curve.cy - sy0,
                        curve.r,
                        0,
                        Math.PI * 2,
                    );
                    g2d.clip();
                }
                g2d.globalAlpha = +ws.opacity;
                g2d.fillStyle = ws.color;
                g2d.font = `${ws.fontWeight} ${(parseFloat(ws.fontSize) * e.width) / (word.offsetWidth || e.width)}px ${ws.fontFamily}`; // (the headline may be scaled)
                g2d.letterSpacing = ws.letterSpacing;
                g2d.textAlign = 'center';
                g2d.textBaseline = 'middle';
                g2d.fillText(
                    word.textContent,
                    e.left + e.width / 2 - sx0,
                    e.top + e.height / 2 - sy0,
                );
                g2d.restore();
            });
        if (window.ocDrawReveal) window.ocDrawReveal(g2d, sx0, sy0); // and the sprout view (initSproutReveal)

        gl.viewport(0, 0, pw, ph);
        const ox = r.left + r.width / 2,
            oy = r.top + r.height / 2;
        gl.uniform2f(u.uMin, bgRect.left - ox + 2, bgRect.top - oy + 2);
        gl.uniform2f(u.uMax, bgRect.right - ox - 2, bgRect.bottom - oy - 2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, grab);
        gl.uniform2f(u.uCanvas, cw, ch);
        gl.uniform2f(u.uHalf, w / 2, h / 2);
        gl.uniform2f(u.uPull, pullX.x, pullY.x);
        gl.uniform2f(u.uGrab, grabX.x, grabY.x);
        gl.uniform2f(u.uBody, bodyX.x, bodyY.x);
        gl.uniform1f(u.uSlosh, slosh.x * 0.9);
        gl.uniform2f(u.uScale, scaleX, scaleY);
        gl.uniform2f(u.uMouse, mouseX.x, mouseY.x);
        // fixed 60 steps a second, so the waves move alike on every screen
        waterClock = Math.min(waterClock + dt, 0.1);
        while (waterClock >= 1 / 60) {
            stepWater();
            waterClock -= 1 / 60;
        }
        uploadWater();
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform1f(u.uHover, Math.max(hover.x, 0));
        gl.uniform1f(u.uPress, Math.min(b, 1));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // The first time the glass is drawn its picture buffers are made at their full size (a few megabytes for each button),
    // which took 10-30 ms inside the very frame in which the buttons form, as the mosaic arrives. Start Now's are made now
    // instead, while the page stands still at its opening: the same sizes that render() would ask for.
    const sizeAhead = () => {
        const w = button.offsetWidth,
            h = button.offsetHeight;

        // (the round service buttons are not the size at rest that they have when they form: only Start Now is done)
        if (!w || !h || opts.round) {
            return;
        }

        const pad = Math.round(h * (opts.round ? 2.6 : 3.2)),
            padX = Math.round(h * (opts.round ? 2.6 : 5));
        const cw = w + padX * 2,
            ch = h + pad * 2;
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            opts.round || PHONE ? 1.5 : 2,
        );
        const pw = Math.round(cw * dpr),
            ph = Math.round(ch * dpr);

        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
            canvas.style.cssText = `left:${-padX}px;top:${-pad}px;width:${cw}px;height:${ch}px`;
            grab.width = cw;
            grab.height = ch;
        }
    };
    const aheadTimer = setTimeout(() => {
        if (window.requestIdleCallback) {
            window.requestIdleCallback(sizeAhead, { timeout: 3000 });
        } else {
            sizeAhead();
        }
    }, 1500);
    frame = requestAnimationFrame(render);
    // the logo moves on scroll: retake the still of it, so the glass shows it without a hover first
    // (only while the logo is behind the button: each still costs the graphics chip a full redraw of it)
    const onLogoMove = (e) => {
        const mark = document.querySelector('.oc-icon');
        if (!mark || button.style.opacity === '0') return; // (a hidden button needs none)
        const now = performance.now();
        if (!(e.detail && e.detail.settled) && now - logo.stillAt < 33) return; // (each still redraws the whole logo)
        logo.stillAt = now;
        const m = mark.getBoundingClientRect(),
            r = button.getBoundingClientRect(),
            pad = r.height;
        const behind =
            m.right > r.left - pad &&
            m.left < r.right + pad &&
            m.bottom > r.top - pad &&
            m.top < r.bottom + pad;
        if (behind) {
            logo.taken = false;
            snapshotLogo();
        }
    };
    document.addEventListener('opticore:logomove', onLogoMove);

    return function destroy() {
        clearTimeout(aheadTimer);
        cancelAnimationFrame(frame);
        document.removeEventListener('opticore:logomove', onLogoMove);
        for (const type in handlers)
            button.removeEventListener(type, handlers[type]);
        button.removeEventListener('click', onClick, true);
        button.classList.remove('lg-liquid');
        button.innerHTML = original;
    };
}
