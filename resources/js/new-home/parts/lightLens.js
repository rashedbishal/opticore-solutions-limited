// Light-version phones (lite.js): the glass cone of coneGlass.js, with the same bending, frost, rim and gloss. The full
// version copies the page behind the cone on every frame; that is too much for these phones. Here the shader is given
// the logo's ready-made pictures once (lightLogo.js's parts and the reel band) and works out what lies behind each
// point itself, so a frame costs one small draw and nothing is copied. It is its own small layer over the logo's
// canvas, placed and drawn by the same code in the same step, so what is seen through the glass always moves with
// everything round it. The waves behind the logo are not bent.
//
// Only mid-range phones (lite.js) have it: on the weakest chips a second graphics layer of this kind loses too many
// frames, so they keep the coloured cone.
//
// Everything is in the drawing's units (the SVG's viewBox, as in lightLogo.js).

const MAX = 512; // the most pixels across that are drawn
const DETAIL = 0.75; // of the logo's own sharpness: the glass softens what it shows anyway
// of the logo's own sharpness, on a mid-range phone and on a weak one: the glass softens what it shows anyway
const HALF = (23 * Math.PI) / 180; // half the cone's opening
const TIP = 14;
const BOX = [23, 24, 1358];
const RING = [702, 703, 679];
const HOLE = [722, 702.5, 356.5];

const VERTEX =
    'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
const FRAGMENT = `
precision highp float;
uniform sampler2D uRingPic, uTop, uBall, uBand;
uniform vec2 uOff, uApex, uDir, uShift, uSpin, uHead;
uniform float uUnit, uHeight, uPx, uH, uLen, uBandAlpha;

const vec2 C = vec2(${RING[0]}.0, ${RING[1]}.0);
const float R = ${RING[2]}.0;

vec4 pic(sampler2D s, vec2 p) {
    return texture2D(s, (p - vec2(${BOX[0]}.0, ${BOX[1]}.0)) / ${BOX[2]}.0);
}
vec2 turned(vec2 v, vec2 a) { return vec2(v.x * a.x - v.y * a.y, v.x * a.y + v.y * a.x); }
vec4 above(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }

// the logo without its cone at a point, as lightLogo.js puts it together (colours already times alpha)
vec4 scene(vec2 p) {
    vec4 c = pic(uRingPic, p);
    if (uBandAlpha > 0.0) {
        vec2 q = turned(p - C, vec2(uHead.x, -uHead.y));
        if (mod(atan(q.y, q.x), 6.2831853) <= uLen && dot(q, q) <= R * R)
            c = above(texture2D(uBand, q / (2.0 * R) + 0.5) * uBandAlpha, c);
    }
    vec2 s = C + turned(p - C, uSpin);
    c *= smoothstep(-1.0, 1.0, length(s - vec2(${HOLE[0]}.0, ${HOLE[1]})) - ${HOLE[2]});
    c = above(pic(uTop, s), c);
    return above(pic(uBall, p - uShift), c);
}

// the cone: a wedge from the ball's centre with a rounded point, kept inside the logo's circle
float shape(vec2 p) {
    vec2 v = p - uApex;
    vec2 q = vec2(dot(v, uDir), dot(v, vec2(-uDir.y, uDir.x)));
    q.x -= ${TIP}.0;
    q.y = abs(q.y);
    float d = (q.x * ${Math.cos(HALF)} + q.y * ${Math.sin(HALF)} < 0.0)
        ? length(q)
        : q.y * ${Math.cos(HALF)} - q.x * ${Math.sin(HALF)};
    return max(d - ${TIP}.0, length(p - C) - R);
}

vec4 acc;
void over(vec3 c, float alpha) {
    alpha = clamp(alpha, 0.0, 1.0);
    acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
}

void main() {
    vec2 p = uOff + vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) * uUnit;
    float d = shape(p);
    float inside = 1.0 - smoothstep(-0.7, 0.7, d / uPx);
    if (inside <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec2 e = vec2(0.8 * uPx, 0.0);
    vec2 n = normalize(vec2(shape(p + e.xy) - shape(p - e.xy), shape(p + e.yx) - shape(p - e.yx)) + 1e-5);
    float h = uH;                              // glass thickness, in screen pixels
    float depth = max(-d, 0.0) / uPx;
    float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
    float bend = edge * edge;
    // magnified a little towards the point, and the thick rim pulls the surroundings in along the border
    vec2 view = p - (p - uApex) * 0.12 + n * bend * h * 1.15 * uPx;
    // (frosted only where the rim bends: further in it is too slight to be seen, and costs five times as much)
    if (bend > 0.04) {
        float frost = h * (0.09 + 0.10 * bend) * uPx;
        acc = (scene(view + vec2(frost, frost * 0.4)) + scene(view - vec2(frost, frost * 0.4))
            + scene(view + vec2(-frost * 0.4, frost)) + scene(view - vec2(-frost * 0.4, frost))) * 0.25;
    } else {
        acc = scene(view);
    }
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
    gl_FragColor = acc * inside;
}`;

/** The lens over `layers` (lightLogo.js's pictures), or null without WebGL (the coloured cone then stays). */
export function createLightLens(layers) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = MAX;
    const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        antialias: false,
        preserveDrawingBuffer: true, // (so the glass button can copy it: liquidButton.js)
    });

    if (!gl) {
        return null;
    }

    const program = gl.createProgram();

    for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }

    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        return null;
    }

    gl.useProgram(program);
    canvas.className = 'oc-light-lens';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${MAX}px;height:${MAX}px;transform-origin:0 0;pointer-events:none;z-index:1;will-change:transform;visibility:hidden;`;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
    );
    const at = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const u = (name) => gl.getUniformLocation(program, name);
    const names = [
        'uOff',
        'uApex',
        'uDir',
        'uShift',
        'uSpin',
        'uHead',
        'uUnit',
        'uHeight',
        'uPx',
        'uH',
        'uLen',
        'uBandAlpha',
    ];
    const uniform = Object.fromEntries(names.map((name) => [name, u(name)]));

    const texture = (unit, name, picture) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());

        for (const [key, value] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, key, value);
        }

        if (picture) {
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                picture,
            );
        }

        gl.uniform1i(u(name), unit);
    };

    texture(0, 'uRingPic', layers.ring);
    // the crescent with the hole cut out of it and its rim on top turn together: one picture
    const top = document.createElement('canvas');
    top.width = top.height = layers.crescent.width;
    const pen = top.getContext('2d');
    const k = top.width / BOX[2];
    pen.drawImage(layers.crescent, 0, 0);
    pen.globalCompositeOperation = 'destination-out';
    pen.beginPath();
    pen.arc(
        (HOLE[0] - BOX[0]) * k,
        (HOLE[1] - BOX[1]) * k,
        HOLE[2] * k,
        0,
        Math.PI * 2,
    );
    pen.fill();
    pen.globalCompositeOperation = 'source-over';
    pen.drawImage(layers.rim, 0, 0);

    texture(1, 'uTop', top);
    texture(2, 'uBall', layers.ball);
    texture(3, 'uBand');
    // drawn once at a single point, so that the shader and the pictures are ready before the glass first shows
    gl.viewport(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3); // (uploaded as its pictures change; the last unit stays bound to it)
    let bandVersion = -1;

    // the box round the cone: its point, and its edges and middle where they leave the ring
    function box(apex, angle) {
        const xs = [apex[0]],
            ys = [apex[1]];

        for (const turn of [-1, -0.5, 0, 0.5, 1]) {
            const a = angle + turn * HALF,
                dx = Math.cos(a),
                dy = -Math.sin(a),
                ox = apex[0] - RING[0],
                oy = apex[1] - RING[1],
                b = ox * dx + oy * dy,
                t =
                    -b +
                    Math.sqrt(
                        Math.max(b * b - (ox * ox + oy * oy - RING[2] ** 2), 0),
                    );
            xs.push(apex[0] + dx * t);
            ys.push(apex[1] + dy * t);
        }

        const pad = 36;
        const x = Math.max(BOX[0], Math.min(...xs) - pad),
            y = Math.max(BOX[1], Math.min(...ys) - pad);

        return {
            x,
            y,
            w: Math.min(BOX[0] + BOX[2], Math.max(...xs) + pad) - x,
            h: Math.min(BOX[1] + BOX[2], Math.max(...ys) + pad) - y,
        };
    }

    let placed = '', // where the logo's canvas is (its transform)
        place = ''; // where the glass is within it

    const move = () => {
        canvas.style.transform = `${placed} ${place}`;
    };

    return {
        canvas,
        /** The logo's canvas moved (lightLogo.js): the glass goes with it. */
        follow(transform, visible) {
            placed = transform;
            canvas.style.visibility = visible && place ? '' : 'hidden';
            move();
        },
        /** No glass for now: the coloured cone is whole. */
        clear() {
            place = '';
            canvas.style.visibility = 'hidden';
        },
        /**
         * Draws the glass and empties the same cone in the logo's canvas (whose units are the drawing's), which
         * the glass then covers. `pose`: how the parts stand, with the circle's radius on screen; `band`: the reel
         * band now, if it shows; `scale`: canvas pixels per unit.
         */
        draw(ctx, pose, band, scale, amount) {
            if (gl.isContextLost()) {
                place = '';
                canvas.style.visibility = 'hidden';

                return;
            }

            const apex = [layers.apex[0] + pose.dx, layers.apex[1] + pose.dy];
            const angle = ((pose.turn + 180) * Math.PI) / 180;
            const b = box(apex, angle);
            const scaleOf = scale; // (canvas pixels, and the canvas's own CSS pixels, per unit)
            scale *= DETAIL;
            const width = Math.min(MAX, Math.ceil(b.w * scale)),
                height = Math.min(MAX, Math.ceil(b.h * scale));
            const unit = Math.max(b.w / width, b.h / height);
            const perPixel = RING[2] / pose.r; // units in one screen pixel

            if (band && band.version !== bandVersion) {
                bandVersion = band.version;
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGBA,
                    gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    band.picture,
                );
            }

            const spin = (pose.spin * Math.PI) / 180;
            gl.viewport(0, MAX - height, width, height); // (the canvas's top left)
            gl.uniform2f(uniform.uOff, b.x, b.y);
            gl.uniform2f(uniform.uApex, apex[0], apex[1]);
            gl.uniform2f(uniform.uDir, Math.cos(angle), -Math.sin(angle));
            gl.uniform2f(uniform.uShift, pose.dx, pose.dy);
            gl.uniform2f(uniform.uSpin, Math.cos(spin), Math.sin(spin));
            gl.uniform2f(
                uniform.uHead,
                Math.cos(band?.head ?? 0),
                Math.sin(band?.head ?? 0),
            );
            gl.uniform1f(uniform.uLen, band?.length ?? 0);
            gl.uniform1f(uniform.uBandAlpha, band?.alpha ?? 0);
            gl.uniform1f(uniform.uUnit, unit);
            gl.uniform1f(uniform.uHeight, MAX);
            gl.uniform1f(uniform.uPx, perPixel);
            gl.uniform1f(
                uniform.uH,
                Math.min(Math.max(pose.r * 0.06, 12), 34), // as Start Now's
            );
            gl.drawArrays(gl.TRIANGLES, 0, 3);

            canvas.style.opacity = amount < 0.999 ? amount.toFixed(3) : '';
            place = `translate(${(b.x - BOX[0]) * scaleOf}px, ${(b.y - BOX[1]) * scaleOf}px) scale(${unit * scaleOf})`;
            canvas.style.visibility = '';
            move();

            if (amount < 0.999) {
                return;
            }

            // the glass takes the place of what is there, inside the cone
            ctx.save();
            ctx.beginPath();
            ctx.arc(...RING, 0, Math.PI * 2);
            ctx.clip();
            // (the outline of shape() above: rounding the point moves the edges' meeting point back)
            const back = TIP / Math.sin(HALF) - TIP;
            const point = [
                apex[0] - Math.cos(angle) * back,
                apex[1] + Math.sin(angle) * back,
            ];
            ctx.beginPath();
            ctx.moveTo(...point);

            for (const turn of [-HALF, HALF]) {
                ctx.lineTo(
                    point[0] + Math.cos(angle + turn) * BOX[2],
                    point[1] - Math.sin(angle + turn) * BOX[2],
                );
            }

            ctx.clip();

            ctx.clearRect(b.x, b.y, b.w, b.h);
            ctx.restore();
        },
        remove() {
            canvas.remove();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
