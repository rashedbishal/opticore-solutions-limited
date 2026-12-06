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

export const MAX_BODIES = 12;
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
uniform float uDrift;
uniform float uPointerReact;
uniform float uSilkContrast;
uniform float uCaustics;
uniform float uShadow;
uniform float uSpill;
uniform float uDark;

in vec2 vUv;
out vec4 fragColor;

// Slow, random-feeling gusts: 0 (still air) to 1 (a strong gust). Incommensurate
// sines never repeat in any time a visitor will notice.
float gust(float t) {
    float g = 0.5 * sin(t * 0.37) + 0.3 * sin(t * 0.91 + 1.3) + 0.2 * sin(t * 1.73 + 4.1);
    return smoothstep(-0.25, 0.85, g);
}

// A hanging curtain with wind passing through it. Returns the lit cloth.
//   q: aspect-correct position (height = 1, y down), t: wind time,
//   breeze: pointer position in the same space, strength: how much it pushes.
vec3 curtain(vec3 base, vec2 q, float t, vec2 breeze, float strength) {
    // The hem swings more than the rail the curtain hangs from.
    float hang = smoothstep(0.0, 1.0, q.y);
    float g1 = gust(t);
    float g2 = gust(t * 1.6 + 3.0);

    // Billows: waves of cloth travelling through it, stronger in a gust.
    float billow = 0.5 * sin(q.x * 1.7 - t * 1.25 + q.y * 2.5)
        + 0.5 * sin(q.x * 0.8 - t * 0.7 - q.y * 1.2 + 2.0);
    float flutter = sin(q.y * 4.0 - t * 2.3 + q.x * 2.0);
    float sway = hang * ((0.05 + 0.16 * g1) * billow + 0.05 * g2 * flutter);

    // The cursor is a gentle breeze: it pushes the cloth sideways, away
    // from where it passes.
    vec2 pd = q - breeze;
    sway += strength * 0.5 * pd.x * exp(-dot(pd, pd) * 5.0);

    // Pleats run down the cloth. They are gathered at the rail and open
    // out toward the hem, and the wind shifts them sideways.
    float x = q.x + sway;
    float spacing = 0.62 + 0.26 * hang + 0.1 * sin(q.x * 0.9 + 1.0);
    float ph = x / spacing * 6.2831853;
    float cloth = cos(ph) + 0.3 * cos(2.0 * ph + 1.0 + billow * 0.9);
    float slope = -(sin(ph) + 0.6 * sin(2.0 * ph + 1.0 + billow * 0.9));

    // Light comes from the upper left: slopes facing it brighten.
    float lit = clamp(0.5 - 0.5 * slope * 0.55, 0.0, 1.0);
    float crest = pow(clamp(0.5 + 0.5 * cloth * 0.75, 0.0, 1.0), 5.0);
    float valley = pow(clamp(0.5 - 0.5 * cloth * 0.75, 0.0, 1.0), 2.5);

    // A thin sheen along each ridge, like light running on silk.
    float ridge = abs(fract(ph / 6.2831853 + 0.5) - 0.5) * 2.0;
    float sheen = exp(-pow(ridge / 0.035, 2.0)) * smoothstep(0.0, 0.6, cloth) * (0.35 + 0.65 * g1);

    vec3 col = base;
    col = mix(col, uSilkShade, valley * 0.22 * uSilkContrast);
    col = mix(col, uSilk, (crest * 0.4 + (lit - 0.5) * 0.22) * uSilkContrast);
    col = mix(col, uSilk, sheen * 0.5 * uSilkContrast);
    // Gusts brighten the cloth a touch as it billows toward the light.
    col += uSilk * g1 * hang * 0.025 * (1.0 - uDark * 0.6);
    return col;
}

void main() {
    vec2 p = pixel();
    vec2 uv = vec2(p.x / uRes.y, p.y / uRes.y); // aspect-correct, height = 1
    float t = uTime * uDrift * 14.0;

    vec3 col = mix(uCanvasTop, uCanvasBottom, smoothstep(0.0, 1.0, p.y / uRes.y));

    // The curtain: wind gusts move it, and the cursor is a gentle breeze.
    vec2 breeze = vec2(uPointer.x * uRes.x / uRes.y, uPointer.y);
    col = curtain(col, uv, t, breeze, uPointerReact);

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
        // Colourless glass focuses plain light; colour only comes from
        // what is around it (and the dispersion at the band's ends).
        vec3 causticColor = uCaustic;
        vec3 fringe = spectrum(fract(cq.x * 0.35 + 0.5)) * edge * 0.35;
        col += (causticColor * band * (0.25 + exc * 0.9) + fringe * (0.3 + exc)) * uCaustics * appear;

        // Spill: an excited body glows onto its surroundings, which nearby
        // glass then refracts. This is how neighbours share light.
        float od = sdRoundBox(p - R.xy, R.zw, min(uShape[i].x, R.w));
        float spill = exp(-max(od, 0.0) / (R.w * 0.9)) * step(0.0, od);
        col += uCaustic * spill * exc * exc * uSpill * 0.3 * appear;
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
// atlas index, highlight (0-1), hologram (0-1), tint mix (0-1)
layout(location = 1) in vec4 aTile;
// tint colour (rgb), shimmer phase
layout(location = 2) in vec4 aTint;

out vec2 vLocal;
out vec2 vAtlas;
out float vAlpha;
out float vHighlight;
out float vHolo;
out float vTintMix;
out vec4 vTint;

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
    vHolo = aTile.z;
    vTintMix = aTile.w;
    vTint = aTint;

    vec2 p = aPos.xy + (corner * 2.0 - 1.0) * aPos.z;
    gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}
`;

export const TILE_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;
uniform float uGrid;
uniform float uTime;

in vec2 vLocal;
in vec2 vAtlas;
in float vAlpha;
in float vHighlight;
in float vHolo;
in float vTintMix;
in vec4 vTint;
out vec4 fragColor;

void main() {
    // Rounded corners with a soft (antialiased) edge.
    vec2 q = abs(vLocal - 0.5) - 0.5 + 0.14;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
    float w = fwidth(d);
    float mask = 1.0 - smoothstep(-w, w, d);

    // Hologram: the nearer a card is, the more it splits its colours.
    float split = vHolo * 0.35 / uGrid * 0.1;
    vec3 c = vec3(
        texture(uAtlas, vAtlas + vec2(split, 0.0)).r,
        texture(uAtlas, vAtlas).g,
        texture(uAtlas, vAtlas - vec2(split, 0.0)).b
    );

    // Logo tiles are tinted toward the logo's colour at their spot, keeping
    // their own light and dark, so the logo reads as one figure.
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vTint.rgb * (0.55 + 0.75 * lum), vTintMix);

    // Hovered tile: a bright ring and a lift in brightness.
    float ring = smoothstep(-w * 3.0, -w, d) * vHighlight;
    c = mix(c * (1.0 + vHighlight * 0.12), vec3(1.0), ring * 0.9);

    // Hologram body: solid from afar; close up it is thin light with a
    // glowing edge and slow scan lines, and you can see through it.
    float edge = exp(d / 0.035);
    float scan = 0.5 + 0.5 * sin(vLocal.y * 90.0 - uTime * 3.0 + vTint.w * 6.283);
    vec3 glowColor = mix(vec3(0.35, 0.85, 1.0), vec3(0.75, 0.5, 1.0), vLocal.y);
    float holo = vHolo * vHolo * (3.0 - 2.0 * vHolo);
    float body = mix(1.0, 0.16 + 0.2 * scan, holo);
    float a = mask * vAlpha * clamp(body + edge * holo * 0.9, 0.0, 1.0);
    vec3 lit = c * mix(1.0, 0.8 + 0.4 * scan, holo) + glowColor * edge * holo * 0.9;
    fragColor = vec4(lit * a, a);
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
uniform sampler2D uBodyData;  // r: skin offset per rim node
uniform vec2 uLabelSize;      // atlas size, px
uniform float uLabelRow;      // atlas row height, px
uniform vec4 uLabel[MAXB];    // slot (-1 = none), alpha, active (bold) mix, 0
uniform vec4 uPtr[MAXB];      // pointer x, y (CSS px), 0, 0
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
uniform float uReflect;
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
            // Focus: the well's lip catches the light.
            well = mix(well, uKeyColor, S.y * (exp(-e / 2.0) * 0.8 + 0.05));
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

        // ---- Reflection, highlights, rim ------------------------------------
        float exc = S.x;
        float cosTheta = clamp(n.z, 0.0, 1.0);
        float fresnel = uFresnel + (1.0 - uFresnel) * pow(1.0 - cosTheta, 5.0);
        vec3 refl = reflect(vec3(0.0, 0.0, -1.0), n);
        vec3 env = mix(uEnvBottom, uEnvTop, clamp(-refl.y * 0.5 + 0.5, 0.0, 1.0));

        // The glass has no colour of its own, but it mirrors what is around
        // it. Light that has crossed the refraction point is turned back at
        // the far wall, so near the rim the body shows the scene just
        // OUTSIDE it, reversed (mirrored across the edge), strongest where
        // the surface turns away (grazing angles).
        float rimBand = 1.0 - smoothstep(0.0, B * 1.1, e);
        vec2 mirrorAt = p + g * (2.0 * e + 3.0);
        vec3 mirrored = sceneAt(mirrorAt, frost * 0.6);
        float mirrorAmount = rimBand * (0.3 + 0.7 * fresnel + 0.35 * (1.0 - cosTheta)) * uReflect * appear;

        vec3 V = vec3(0.0, 0.0, 1.0);
        vec3 H = normalize(uKeyDir + V);
        float spec = pow(max(dot(n, H), 0.0), uShininess) * uKeyIntensity;
        // Highlights also catch the opposite edge, softer (light passing
        // through the body and reflecting off the far wall).
        vec3 H2 = normalize(vec3(-uKeyDir.xy, uKeyDir.z) + V);
        spec += pow(max(dot(n, H2), 0.0), uShininess * 0.6) * uKeyIntensity * 0.2;

        // The cursor is a light source: as it comes near, its light is
        // reflected on the glass. No lamp, no pool: just glints on the
        // surface and rim that face it, growing as it approaches.
        vec4 P = uPtr[b];
        float pd = sdRoundBox(P.xy - R.xy, R.zw, min(Sh.x, min(R.z, R.w)));
        float near = P.x < -9000.0 ? 0.0 : exp(-max(pd, 0.0) / (R.w * 1.6 + 36.0));
        vec3 Lp = normalize(vec3(P.xy - p, uPointerHeight));
        float pointerSpec = pow(max(dot(n, normalize(Lp + V)), 0.0), uShininess * 1.5) * uPointerLight * near;
        float facing = max(dot(g, normalize(P.xy - p + 1e-4)), 0.0);

        float rimLine = exp(-e / 1.1);
        float lit = 0.55 + 0.45 * dot(g, normalize(-uKeyDir.xy + 1e-5));
        vec3 rim = uKeyColor * rimLine * uRim * (0.45 + lit + near * facing * 0.5 + S.y * 0.1);
        vec3 fringe = spectrum(fract(atan(g.y, g.x) / 6.2831853 + p.x * 0.0015 + uTime * 0.02))
            * exp(-e / 4.0) * smoothstep(B * 1.2, 0.0, e) * uSpectral * (0.3 + 0.7 * max(exc, near));

        vec3 body = refracted * (1.0 - fresnel) + env * fresnel;
        body = mix(body, mirrored, clamp(mirrorAmount * 0.55, 0.0, 0.6));
        body += uKeyColor * (spec + pointerSpec) + rim + fringe;
        // A deep dent is thinner jelly: a touch darker at its centre.
        body *= 1.0 - 0.06 * bowl * clamp(D.z / 8.0, 0.0, 1.0);

        // ---- Label: inside the jelly, so it deforms with it ---------------
        // Laid out in the rest shape (squash and stretch carry it), then
        // displaced by the same refraction as the backdrop (half strength:
        // it sits halfway into the body).
        vec2 rest = X.xy / max(R.zw, vec2(1.0));
        vec2 warp = bend * 0.5 + rg * 18.0;
        float ink = labelAt(b, (q + warp) * rest);
        body = mix(body, mix(uInk, uInkActive, uLabel[b].z), ink);

        col = mix(col, body, coverage * smoothstep(0.0, 0.35, appear));
    }

    fragColor = vec4(col, 1.0);
}
`;
