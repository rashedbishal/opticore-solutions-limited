/**
 * GLSL (WebGL2 / GLSL ES 3.00) for the jelly glass renderer.
 *
 * Pass 1, BACKDROP: the studio scene the glass sits in, rendered into the
 * scene target. It already contains each body's contact shadow, the
 * caustic light it focuses below itself and the coloured light it spills,
 * so neighbouring glass sees (and refracts) each other's light.
 * Pass 1b, TILES / LAYER: image tiles (the logo and the projects galaxy)
 * and an optional canvas layer, drawn into the same scene target, so the
 * glass bends and blurs them like everything else behind it.
 * Pass 2, BLUR: the scene is blurred at half and quarter resolution with a
 * separable Gaussian. Glass mixes sharp, half and quarter by its frost.
 * Pass 3, GLASS: draws the scene to the screen, then every body on top.
 *
 * Coordinates are CSS px with y pointing down, matching the DOM.
 */

export const MAX_BODIES = 8;
export const MAX_RIPPLES = 8;

export const VERTEX = /* glsl */ `
out vec2 vUv;

// One triangle covering the screen; no vertex buffers needed.
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const COMMON = /* glsl */ `
precision highp float;
precision highp int;

#define MAXB ${MAX_BODIES}
#define MAXR ${MAX_RIPPLES}

uniform vec2 uRes;      // viewport, CSS px
uniform float uDpr;     // drawing-buffer px per CSS px
uniform float uTime;
uniform int uCount;
uniform vec4 uRect[MAXB];   // centre x, centre y, half width, half height
uniform vec4 uShape[MAXB];  // corner radius, bevel, thickness, variant (0 raised, 1 inset)
uniform vec4 uState[MAXB];  // excitation, hover/focus, press glow, appear

float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 pixel() {
    return vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
}

vec3 spectrum(float t) {
    // Smooth rainbow, t in 0..1.
    return clamp(abs(mod(t * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
${COMMON}
uniform vec2 uPointer;        // smoothed pointer, 0..1
uniform vec3 uCanvasTop;
uniform vec3 uCanvasBottom;
uniform vec3 uSilk;
uniform vec3 uSilkShade;
uniform vec3 uCaustic;
uniform vec3 uShadowColor;
uniform vec3 uLiq0;
uniform vec3 uLiq1;
uniform vec3 uLiq2;
uniform float uDrift;
uniform float uPointerReact;
uniform float uSilkContrast;
uniform float uCaustics;
uniform float uShadow;
uniform float uSpill;
uniform float uDark;

in vec2 vUv;
out vec4 fragColor;

// One fold of silk: a bright crest line with shade falling away below it.
vec3 fold(vec3 col, vec2 uv, float base, float amp, float freq, float phase, float width, float strength) {
    float y = base
        + amp * sin(uv.x * freq + phase)
        + amp * 0.35 * sin(uv.x * freq * 2.1 + phase * 1.7 + 1.3);
    float d = uv.y - y;
    float crest = exp(-(d * d) / (width * width));
    float below = smoothstep(0.0, width * 6.0, d) * (1.0 - smoothstep(width * 6.0, width * 22.0, d));
    col = mix(col, uSilk, crest * 0.55 * strength * uSilkContrast);
    col = mix(col, uSilkShade, below * 0.22 * strength * uSilkContrast);
    return col;
}

void main() {
    vec2 p = pixel();
    vec2 uv = vec2(p.x / uRes.y, p.y / uRes.y); // aspect-correct, height = 1
    float t = uTime * uDrift;
    vec2 ptr = (uPointer - 0.5) * uPointerReact;

    vec3 col = mix(uCanvasTop, uCanvasBottom, smoothstep(0.0, 1.0, p.y / uRes.y));

    // Silk folds. They lean toward the cursor (parallax) and drift slowly.
    col = fold(col, uv + vec2(0.0, -ptr.y * 0.04), 0.38 + ptr.y * 0.03, 0.16, 2.2, t * 6.0 + ptr.x * 0.9, 0.006, 1.0);
    col = fold(col, uv + vec2(ptr.x * 0.03, -ptr.y * 0.02), 0.62, 0.12, 1.6, 2.4 - t * 4.0 + ptr.x * 0.6, 0.004, 0.75);
    col = fold(col, uv, 0.2 - ptr.y * 0.02, 0.1, 3.1, 4.1 + t * 5.0 - ptr.x * 0.5, 0.003, 0.5);

    // A broad soft light follows the cursor, like a lamp being moved.
    vec2 lamp = vec2(uPointer.x * uRes.x / uRes.y, uPointer.y);
    float lampLight = exp(-dot(uv - lamp, uv - lamp) * 1.6) * 0.06 * uPointerReact;
    col += uSilk * lampLight * (1.0 - uDark * 0.6);

    // Floor: the lower part of the studio darkens slightly toward the viewer.
    col *= 1.0 - smoothstep(0.75, 1.0, p.y / uRes.y) * 0.04;

    for (int i = 0; i < MAXB; i++) {
        if (i >= uCount) break;
        if (uShape[i].w > 0.5) continue; // inset bodies sit in a surface; no shadow
        vec4 R = uRect[i];
        vec4 S = uState[i];
        float appear = S.w;
        float exc = S.x;

        // Contact shadow: soft, slightly below and smaller than the body.
        float sd = sdRoundBox(p - R.xy - vec2(0.0, R.w * 0.55), R.zw * vec2(0.9, 0.55), min(uShape[i].x, R.w));
        float shadow = 1.0 - smoothstep(-R.w * 0.6, R.w * 0.9, sd);
        col = mix(col, uShadowColor, shadow * uShadow * appear);

        // Caustic: the body is a lens; it focuses light into a bright band
        // just below it, with dispersed colour at the band's ends.
        vec2 cq = (p - R.xy - vec2(0.0, R.w * 1.15)) / vec2(R.z * 0.95, R.w * 0.38);
        float ce = dot(cq, cq);
        float band = exp(-ce * 2.2);
        float edge = exp(-pow(ce - 0.55, 2.0) * 18.0);
        vec3 liquid = mix(mix(uLiq0, uLiq1, smoothstep(0.0, 0.5, cq.x * 0.5 + 0.5)), uLiq2, smoothstep(0.5, 1.0, cq.x * 0.5 + 0.5));
        vec3 causticColor = mix(uCaustic, liquid, clamp(exc * 1.1, 0.0, 1.0));
        vec3 fringe = spectrum(fract(cq.x * 0.35 + 0.5)) * edge * 0.35;
        col += (causticColor * band * (0.25 + exc * 0.9) + fringe * (0.3 + exc)) * uCaustics * appear;

        // Spill: an excited body glows onto its surroundings, which nearby
        // glass then refracts. This is how neighbours share light.
        float od = sdRoundBox(p - R.xy, R.zw, min(uShape[i].x, R.w));
        float spill = exp(-max(od, 0.0) / (R.w * 0.9)) * step(0.0, od);
        col += liquid * spill * exc * exc * uSpill * 0.35 * appear;
    }

    fragColor = vec4(col, 1.0);
}
`;

/* ---------------------------------------------------------------------- */
/* Image tiles: one instanced batch of rounded squares from an atlas        */
/* ---------------------------------------------------------------------- */

export const TILE_VERTEX = /* glsl */ `
precision highp float;

uniform vec2 uRes;      // viewport, CSS px
uniform float uGrid;    // tiles per atlas row

// x, y (CSS px), half size (px), alpha
layout(location = 0) in vec4 aPos;
// atlas index, highlight (0-1), 0, 0
layout(location = 1) in vec4 aTile;

out vec2 vLocal;
out vec2 vAtlas;
out float vAlpha;
out float vHighlight;

void main() {
    // Two triangles from the vertex id: corners of a unit square.
    int id = gl_VertexID;
    vec2 corner = vec2(
        (id == 1 || id == 2 || id == 4) ? 1.0 : 0.0,
        (id == 2 || id == 4 || id == 5) ? 1.0 : 0.0
    );
    vLocal = corner;
    float index = aTile.x;
    vec2 cell = vec2(mod(index, uGrid), floor(index / uGrid));
    vAtlas = (cell + corner) / uGrid;
    vAlpha = aPos.w;
    vHighlight = aTile.y;

    vec2 p = aPos.xy + (corner * 2.0 - 1.0) * aPos.z;
    gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}
`;

export const TILE_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;

in vec2 vLocal;
in vec2 vAtlas;
in float vAlpha;
in float vHighlight;
out vec4 fragColor;

void main() {
    // Rounded corners with a soft (antialiased) edge.
    vec2 q = abs(vLocal - 0.5) - 0.5 + 0.14;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
    float w = fwidth(d);
    float mask = 1.0 - smoothstep(-w, w, d);
    vec3 c = texture(uAtlas, vAtlas).rgb;
    // Hovered tile: a bright ring and a lift in brightness.
    float ring = smoothstep(-w * 3.0, -w, d) * vHighlight;
    c = mix(c * (1.0 + vHighlight * 0.12), vec3(1.0), ring * 0.9);
    float a = mask * vAlpha;
    fragColor = vec4(c * a, a);
}
`;

/** Composites a canvas layer (premultiplied) over the scene. */
export const LAYER_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uLayer;

in vec2 vUv;
out vec4 fragColor;

void main() {
    fragColor = texture(uLayer, vec2(vUv.x, 1.0 - vUv.y));
}
`;

/* ---------------------------------------------------------------------- */
/* Blur: downsample, then a separable 9-tap Gaussian (linear sampling)      */
/* ---------------------------------------------------------------------- */

export const COPY_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uSource;

in vec2 vUv;
out vec4 fragColor;

void main() {
    fragColor = texture(uSource, vUv);
}
`;

export const GAUSS_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uSource;
uniform vec2 uStep;     // one texel along the blur direction, times the spread

in vec2 vUv;
out vec4 fragColor;

void main() {
    vec4 c = texture(uSource, vUv) * 0.2270270270;
    c += texture(uSource, vUv + uStep * 1.3846153846) * 0.3162162162;
    c += texture(uSource, vUv - uStep * 1.3846153846) * 0.3162162162;
    c += texture(uSource, vUv + uStep * 3.2307692308) * 0.0702702703;
    c += texture(uSource, vUv - uStep * 3.2307692308) * 0.0702702703;
    fragColor = c;
}
`;

/* ---------------------------------------------------------------------- */
/* Glass                                                                    */
/* ---------------------------------------------------------------------- */

export const GLASS_FRAGMENT = /* glsl */ `
${COMMON}
uniform sampler2D uScene;
uniform sampler2D uBlur1;     // half resolution, blurred
uniform sampler2D uBlur2;     // quarter resolution, blurred more
uniform sampler2D uLabels;
uniform sampler2D uBodyData;  // r: skin offset per rim node, g: liquid depth per column
uniform vec2 uLabelSize;      // atlas size, px
uniform float uLabelRow;      // atlas row height, px
uniform vec4 uLabel[MAXB];    // slot (-1 = none), alpha, active (bold) mix, 0
uniform vec4 uPtr[MAXB];      // pointer x, y (CSS px), press glow x, y
uniform vec4 uExtra[MAXB];    // rest half width, rest half height, frost (0-1), 0
uniform vec4 uDent[MAXB];     // x, y (CSS px), depth (px, < 0 = dome), radius (px)
uniform vec4 uRipple[MAXR];   // x, y (CSS px), age (s), amplitude
uniform float uRippleBody[MAXR];
uniform int uRippleCount;

uniform float uIor;
uniform float uRefraction;
uniform float uDispersion;
uniform float uTintAmount;
uniform float uFresnel;
uniform float uRim;
uniform float uSpectral;
uniform vec3 uTint;
uniform vec3 uEnvTop;
uniform vec3 uEnvBottom;
uniform vec3 uKeyColor;
uniform vec3 uKeyDir;
uniform float uKeyIntensity;
uniform float uShininess;
uniform float uPointerLight;
uniform float uPointerHeight;
uniform vec3 uInk;
uniform vec3 uInkActive;
uniform vec3 uLiq0;
uniform vec3 uLiq1;
uniform vec3 uLiq2;
uniform float uAbsorption;
uniform float uLiquidGlow;
uniform float uPressTint;
uniform float uRipSpeed;
uniform float uRipK;
uniform float uRipDecay;
uniform float uRipWidth;
uniform float uDark;

in vec2 vUv;
out vec4 fragColor;

float rimAt(int b, vec2 q) {
    float t = (atan(q.y, q.x) / 6.2831853 + 0.5) * 64.0 - 0.5;
    float i0 = floor(t);
    float f = t - i0;
    int a = int(mod(i0, 64.0));
    int c = int(mod(i0 + 1.0, 64.0));
    return mix(texelFetch(uBodyData, ivec2(a, b), 0).r, texelFetch(uBodyData, ivec2(c, b), 0).r, f);
}

float liquidAt(int b, float x01) {
    float t = clamp(x01, 0.0, 1.0) * 64.0 - 0.5;
    float i0 = clamp(floor(t), 0.0, 63.0);
    float f = clamp(t - i0, 0.0, 1.0);
    int a = int(i0);
    int c = int(min(i0 + 1.0, 63.0));
    return mix(texelFetch(uBodyData, ivec2(a, b), 0).g, texelFetch(uBodyData, ivec2(c, b), 0).g, f);
}

float sdBody(int b, vec2 p) {
    vec4 R = uRect[b];
    vec2 q = p - R.xy;
    float r = min(uShape[b].x, min(R.z, R.w));
    return sdRoundBox(q, R.zw, r) - rimAt(b, q);
}

// Damped travelling ring waves, the closed-form solution for a dropped
// pebble: crests move out at uRipSpeed, spread (1/sqrt r) and decay.
float rippleHeight(int b, vec2 p) {
    float h = 0.0;
    for (int i = 0; i < MAXR; i++) {
        if (i >= uRippleCount) break;
        if (int(uRippleBody[i] + 0.5) != b) continue;
        vec4 R = uRipple[i];
        float r = length(p - R.xy);
        float x = r - uRipSpeed * R.z;
        float env = x > 0.0 ? exp(-pow(x / (uRipWidth * 0.35), 2.0)) : exp(-pow(x / uRipWidth, 2.0));
        h += R.w * exp(-uRipDecay * R.z) * env * cos(uRipK * x) / sqrt(1.0 + r * 0.05);
    }
    return h;
}

vec3 liquidColor(float x01) {
    float t = clamp(x01 + 0.08 * sin(uTime * 0.7 + x01 * 5.0), 0.0, 1.0);
    return mix(mix(uLiq0, uLiq1, smoothstep(0.0, 0.55, t)), uLiq2, smoothstep(0.5, 1.0, t));
}

// What's behind the glass: sharp, or blurred by the body's frost (0-1).
vec3 sceneAt(vec2 p, float frost) {
    vec2 uv = clamp(vec2(p.x / uRes.x, 1.0 - p.y / uRes.y), 0.001, 0.999);
    vec3 a = texture(uScene, uv).rgb;
    if (frost <= 0.001) return a;
    vec3 b = texture(uBlur1, uv).rgb;
    if (frost <= 0.5) return mix(a, b, frost * 2.0);
    return mix(b, texture(uBlur2, uv).rgb, frost * 2.0 - 1.0);
}

// The label lives inside the jelly, so it is laid out in the body's REST
// shape: q is an offset from the centre in rest-shape CSS px.
float labelAt(int b, vec2 q) {
    vec4 L = uLabel[b];
    if (L.x < 0.0 || L.y <= 0.001) return 0.0;
    vec2 local = q * uDpr;
    // Stay inside this label's own row, or neighbouring rows bleed in.
    if (abs(local.y) > uLabelRow * 0.5 - 1.0 || abs(local.x) > uLabelSize.x * 0.5 - 1.0) return 0.0;
    vec2 regular = vec2(uLabelSize.x * 0.5 + local.x, (L.x * 2.0 + 0.5) * uLabelRow + local.y);
    vec2 bold = regular + vec2(0.0, uLabelRow);
    float a0 = texture(uLabels, regular / uLabelSize).a;
    float a1 = texture(uLabels, bold / uLabelSize).a;
    return mix(a0, a1, L.z) * L.y;
}

void main() {
    vec2 p = pixel();
    vec3 col = sceneAt(p, 0.0);

    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        vec4 R = uRect[b];
        vec4 S = uState[b];
        vec4 Sh = uShape[b];
        vec4 X = uExtra[b];

        // Cheap reject outside the body's bounds (+ room for skin bulges).
        vec2 q = p - R.xy;
        if (abs(q.x) > R.z + 40.0 || abs(q.y) > R.w + 40.0) continue;

        float d = sdBody(b, p);
        if (d > 1.5) continue;

        float coverage = clamp(0.5 - d, 0.0, 1.0);
        float appear = S.w;
        float e = max(-d, 0.0);

        // Outward direction of the surface (gradient of the distance field).
        vec2 g = vec2(sdBody(b, p + vec2(1.0, 0.0)) - d, sdBody(b, p + vec2(0.0, 1.0)) - d);
        g = length(g) > 1e-4 ? normalize(g) : vec2(0.0);

        if (Sh.w > 0.5) {
            // INSET: a well pressed into the surface it sits on. No new
            // refraction; it shades what's already there.
            float lip = exp(-e / 5.0);
            float top = clamp(-g.y, 0.0, 1.0);
            vec3 well = col * (1.0 - 0.06 - lip * top * 0.16);
            well += uEnvTop * lip * clamp(g.y, 0.0, 1.0) * 0.35;
            well += uEnvTop * exp(-e / 1.2) * 0.25;
            // Focus: the well's lip lights up in the accent colour.
            well = mix(well, uLiq1, S.y * (exp(-e / 2.0) * 0.9 + 0.06));
            col = mix(col, well, coverage * appear);
            continue;
        }

        // ---- Surface shape -------------------------------------------------
        // Thick jelly with a round bevel: steep at the rim, flat in the middle.
        float B = max(Sh.y, 1.0);
        float T = Sh.z;
        float s = clamp(e / B, 0.0, 1.0);
        float root = sqrt(max(1.0 - (1.0 - s) * (1.0 - s), 1e-3));
        float slope = min(T * (1.0 - s) / (B * root), 6.0);
        vec3 n = vec3(g * slope, 1.0);

        // The finger dent (or, on the rebound, a dome): a smooth bowl in
        // the face. Its slope tilts the surface toward the press point.
        vec4 D = uDent[b];
        vec2 dq = p - D.xy;
        float dR2 = max(D.w * D.w, 1.0);
        float bowl = exp(-dot(dq, dq) / dR2);
        n.xy -= D.z * bowl * 2.0 * dq / dR2 * 2.4;

        // Ripples on the skin.
        float rh = rippleHeight(b, p);
        vec2 rg = vec2(rippleHeight(b, p + vec2(1.0, 0.0)) - rh, rippleHeight(b, p + vec2(0.0, 1.0)) - rh);
        n.xy += rg * 2.2;

        // Liquid inside: depth below its sloshing surface.
        float x01 = (p.x - (R.x - R.z)) / (2.0 * R.z);
        float yb = (R.y + R.w - p.y) / (2.0 * R.w);
        float level = liquidAt(b, x01);
        float depth = clamp(level - yb, 0.0, 1.0);
        float surfaceSlope = (liquidAt(b, x01 + 0.02) - liquidAt(b, x01 - 0.02)) / 0.04;
        float meniscus = exp(-pow((yb - level) * 2.0 * R.w / 2.5, 2.0));
        n.xy += vec2(-surfaceSlope, 1.0) * meniscus * 0.35 * S.x;

        n = normalize(n);

        // ---- Refraction ----------------------------------------------------
        // Snell, small-angle: the view ray bends by (1 - 1/ior) of the tilt.
        float power = uRefraction * (1.0 - 1.0 / uIor) / (1.0 - 1.0 / 1.42) * appear;
        vec2 bend = -n.xy * power;
        float frost = X.z * smoothstep(0.0, 0.6, appear);
        vec3 refracted = vec3(
            sceneAt(p + bend * (1.0 - uDispersion), frost).r,
            sceneAt(p + bend, frost).g,
            sceneAt(p + bend * (1.0 + uDispersion), frost).b
        );
        refracted = mix(refracted, refracted * uTint, uTintAmount);

        // ---- Liquid --------------------------------------------------------
        float exc = S.x;
        vec3 lc = liquidColor(x01);
        float pathLength = depth * (T / 22.0) * 2.0;
        // Beer-Lambert: light passing through liquid loses the colours the
        // liquid absorbs; the excited liquid also scatters its own colour.
        vec3 absorbed = refracted * exp(-uAbsorption * (1.0 - lc) * pathLength * exc);
        refracted = mix(refracted, absorbed, smoothstep(0.0, 0.05, depth));
        // Excited liquid is a lit, coloured medium: it takes over the view
        // through it in proportion to depth, brightest just under the surface.
        float body01 = smoothstep(0.0, 0.16, depth) * exc;
        vec3 liquidLit = lc * (0.7 + 0.5 * uLiquidGlow) + uKeyColor * 0.12;
        refracted = mix(refracted, liquidLit, clamp(body01 * 0.8, 0.0, 1.0));
        refracted += lc * uLiquidGlow * exc * smoothstep(0.0, 0.25, depth) * 0.25;
        refracted += mix(uKeyColor, lc, 0.4) * meniscus * exc * 0.6;
        // A struck body lights up throughout.
        refracted = mix(refracted, refracted * 0.55 + lc * 0.6, uPressTint * exc * exc);

        // ---- Reflection, highlights, rim ------------------------------------
        float cosTheta = clamp(n.z, 0.0, 1.0);
        float fresnel = uFresnel + (1.0 - uFresnel) * pow(1.0 - cosTheta, 5.0);
        vec3 refl = reflect(vec3(0.0, 0.0, -1.0), n);
        vec3 env = mix(uEnvBottom, uEnvTop, clamp(-refl.y * 0.5 + 0.5, 0.0, 1.0));

        vec3 V = vec3(0.0, 0.0, 1.0);
        vec3 H = normalize(uKeyDir + V);
        float spec = pow(max(dot(n, H), 0.0), uShininess) * uKeyIntensity;
        // Highlights also catch the opposite edge, softer (light passing
        // through the body and reflecting off the far wall).
        vec3 H2 = normalize(vec3(-uKeyDir.xy, uKeyDir.z) + V);
        spec += pow(max(dot(n, H2), 0.0), uShininess * 0.6) * uKeyIntensity * 0.2;

        // Hover is light only: the cursor is a small lamp above the jelly.
        // Its highlight slides over the surface and it lights a soft pool
        // in the liquid below it. Nothing moves.
        vec4 P = uPtr[b];
        vec3 Lp = normalize(vec3(P.xy - p, uPointerHeight));
        float pointerSpec = pow(max(dot(n, normalize(Lp + V)), 0.0), uShininess * 1.5) * uPointerLight * S.y;
        float pool = exp(-dot(p - P.xy, p - P.xy) / (R.w * R.w * 2.2)) * S.y;
        float pressGlow = S.z * exp(-dot(p - P.zw, p - P.zw) / (R.w * R.w * 1.6));

        float rimLine = exp(-e / 1.1);
        float lit = 0.55 + 0.45 * dot(g, normalize(-uKeyDir.xy + 1e-5));
        vec3 rim = uKeyColor * rimLine * uRim * (0.5 + lit + S.y * 0.5);
        vec3 fringe = spectrum(fract(atan(g.y, g.x) / 6.2831853 + p.x * 0.0015 + uTime * 0.02))
            * exp(-e / 4.0) * smoothstep(B * 1.2, 0.0, e) * uSpectral * (0.35 + 0.65 * max(exc, S.y));

        vec3 body = refracted * (1.0 - fresnel) + env * fresnel;
        body += uKeyColor * spec + mix(uKeyColor, lc, 0.5) * pointerSpec + rim + fringe;
        body += lc * (pressGlow * 0.35 + pool * 0.16);
        // A deep dent is thinner jelly: a touch darker at its centre.
        body *= 1.0 - 0.06 * bowl * clamp(D.z / 8.0, 0.0, 1.0);

        // ---- Label: inside the jelly, so it deforms with it ---------------
        // Laid out in the rest shape (squash and stretch carry it), then
        // displaced by the same refraction as the backdrop (half strength:
        // it sits halfway into the body), plus the liquid's surface.
        vec2 rest = X.xy / max(R.zw, vec2(1.0));
        vec2 warp = bend * 0.5 + rg * 18.0 + vec2(-surfaceSlope, 1.0) * meniscus * S.x * 2.0;
        float ink = labelAt(b, (q + warp) * rest);
        body = mix(body, mix(uInk, uInkActive, uLabel[b].z), ink);

        col = mix(col, body, coverage * smoothstep(0.0, 0.35, appear));
    }

    fragColor = vec4(col, 1.0);
}
`;
