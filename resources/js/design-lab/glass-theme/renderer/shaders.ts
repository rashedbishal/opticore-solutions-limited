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

uniform vec2 uRes;      // viewport, CSS px
uniform float uDpr;     // drawing-buffer px per CSS px
uniform float uTime;
uniform int uCount;
uniform vec4 uRect[MAXB];   // centre x, centre y, half width, half height
uniform vec4 uShape[MAXB];  // corner radius, bevel, thickness, variant (0 raised, 1 inset)
uniform vec4 uState[MAXB];  // label softness, hover/focus, tap glow, appear

float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 pixel() {
    return vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
}

`;

export const BACKDROP_FRAGMENT = /* glsl */ `
${COMMON}
uniform sampler2D uImage;     // the backdrop picture, mipmapped
uniform vec2 uImageSize;      // its size, px; (0, 0) until it has loaded
uniform float uSway;          // how far it sways, px
uniform vec3 uBreeze;         // cursor x, y (CSS px), push at its strongest (px)
uniform vec3 uCanvasTop;
uniform vec3 uCanvasBottom;
uniform vec3 uCaustic;
uniform vec3 uShadowColor;
uniform float uCaustics;
uniform float uShadow;
uniform float uSpill;
uniform float uShadowSide;    // sideways fall of shadows, -1..1 (away from light)
uniform float uDark;

in vec2 vUv;
out vec4 fragColor;

// The backdrop picture, covering the screen and swaying very slightly
// (about once every 12 s), and bending a little around the cursor. Dark mode recolours it: deep navy to charcoal,
// with its curves of light kept as the lighter lines.
vec3 picture(vec2 p) {
    float scale = max(uRes.x / uImageSize.x, uRes.y / uImageSize.y) * 1.02;
    vec2 sway = uSway * vec2(
        sin(uTime * 0.52 + p.y / uRes.y * 3.0),
        0.7 * sin(uTime * 0.41 + p.x / uRes.x * 4.0)
    );
    // Folds near the cursor are pushed away from it, mostly sideways. The
    // push is nothing under the cursor, strongest a short way out, then fades.
    vec2 from = (p - uBreeze.xy) / (uRes.y * 0.22);
    vec2 push = uBreeze.z * from * exp(0.5 - 0.5 * dot(from, from)) * vec2(1.0, 0.4);
    vec2 at = (p + sway - push - uRes * 0.5) / (uImageSize * scale) + 0.5;
    vec3 c = texture(uImage, at).rgb;
    if (uDark < 0.5) return c;

    // Read slightly blurred copies: darkening magnifies the picture's JPEG
    // blocks. The little noise at the end hides banding in the dark tones.
    vec3 luma = vec3(0.299, 0.587, 0.114);
    float lum = dot(textureLod(uImage, at, 3.0).rgb, luma);
    // What stands out from its blurred surroundings is a curve of light.
    float curve = max(
        dot(textureLod(uImage, at, 1.0).rgb - textureLod(uImage, at, 5.0).rgb, luma) - 0.008,
        0.0
    );
    vec3 night = mix(vec3(0.028, 0.034, 0.055), vec3(0.105, 0.135, 0.22),
        smoothstep(0.80, 0.98, lum));
    float grain = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    return night + vec3(0.60, 0.66, 0.85) * min(curve * 8.0, 0.5) + grain / 255.0;
}

void main() {
    vec2 p = pixel();

    // A plain gradient stands in until the picture has loaded.
    vec3 col = uImageSize.x > 0.0
        ? picture(p)
        : mix(uCanvasTop, uCanvasBottom, smoothstep(0.0, 1.0, p.y / uRes.y));

    for (int i = 0; i < MAXB; i++) {
        if (i >= uCount) break;
        if (uShape[i].w > 0.5) continue; // inset bodies sit in a surface; no shadow
        vec4 R = uRect[i];
        vec4 S = uState[i];
        float appear = S.w;

        // Shadow: soft, below the body and pushed away from the light, so
        // the glass reads as floating above the surface.
        float reach = min(R.w, 90.0);
        vec2 fall = vec2(uShadowSide * reach * 0.7, reach * 0.65);
        float sd = sdRoundBox(p - R.xy - fall, R.zw * vec2(0.92, 0.7), min(uShape[i].x, R.w * 0.7));
        float shadow = 1.0 - smoothstep(-reach * 0.8, reach * 1.2, sd);
        col = mix(col, uShadowColor, shadow * uShadow * appear);

        // A tap's light spills onto the surface just below.
        if (S.z > 0.001) {
            vec2 o = (p - R.xy - vec2(0.0, R.w * 1.1)) / vec2(R.z * 0.75, R.w * 0.65);
            col = mix(col, vec3(1.0), clamp(S.z * uSpill * exp(-dot(o, o)) * appear, 0.0, 1.0));
        }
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
uniform vec2 uLabelSize;      // atlas size, px
uniform float uLabelRow;      // atlas row height, px
uniform vec4 uLabel[MAXB];    // slot (-1 = none), alpha, active (bold) mix, dark ink mix
uniform vec4 uWarp[MAXB];     // stretch x, y (see sdBody), shape-change glow, merging (0 solid, 1 may join, 2 liquid)
uniform float uMergeK;        // how far liquid glass reaches to join, px (0 = off)
uniform float uGlow;          // strength of a tap's light inside the body
uniform vec4 uExtra[MAXB];    // rest half width, rest half height, frost (0-1), 0

uniform float uIor;
uniform float uRefraction;
uniform float uDispersion;
uniform float uTintAmount;
uniform float uFresnel;
uniform float uRim;
uniform float uReflect;
uniform float uEdge;          // darkness of the thin line where no light catches
uniform float uPickup;        // strength of colour taken from beneath and nearby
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
uniform vec3 uInkDark;
uniform float uDark;

in vec2 vUv;
out vec4 fragColor;

// A dragged body is stretched by [[1 + x, y], [y, 1 - x]]; measure in the
// unstretched shape.
float sdBody(int b, vec2 p) {
    vec4 R = uRect[b];
    vec2 w = uWarp[b].xy;
    vec2 q = p - R.xy;
    q = vec2((1.0 - w.x) * q.x - w.y * q.y, (1.0 + w.x) * q.y - w.y * q.x) / (1.0 - dot(w, w));
    float r = min(uShape[b].x, min(R.z, R.w));
    return sdRoundBox(q, R.zw, r) * (1.0 - length(w));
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

// The colour of a sample without its brightness, and only if it is clearly
// coloured: the faint cast of a plain backdrop must not tint the glass.
vec3 vivid(vec3 c) {
    float spread = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    return (c - dot(c, vec3(0.299, 0.587, 0.114))) * smoothstep(0.12, 0.4, spread);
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

// One body's glass over col, at distance d with outward direction g. Sh and
// S are its shape and state (blended when bodies are joined).
void paint(inout vec3 col, vec2 p, int b, float d, vec2 g, vec4 Sh, vec4 S) {
    vec4 R = uRect[b];
    vec4 X = uExtra[b];
    vec2 q = p - R.xy;
    vec2 w = uWarp[b].xy;
    float coverage = clamp(0.5 - d, 0.0, 1.0);
    float appear = S.w;
    float e = max(-d, 0.0);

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
        return;
    }

    // ---- Surface shape -------------------------------------------------
    // Thick jelly with a round bevel: steep at the rim, flat in the middle.
    float B = max(Sh.y, 1.0);
    float T = Sh.z;
    float s = clamp(e / B, 0.0, 1.0);
    float root = sqrt(max(1.0 - (1.0 - s) * (1.0 - s), 1e-3));
    float slope = min(T * (1.0 - s) / (B * root), 6.0);
    vec3 n = vec3(g * slope, 1.0);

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

    // Frosted panels take the colour of what is behind them, and are
    // washed toward the page's tone so their text stays readable.
    float frosted = smoothstep(0.5, 0.85, frost);
    if (frosted > 0.0) {
        refracted += vivid(sceneAt(p, 1.0)) * 0.7 * frosted * uPickup;
        refracted = mix(refracted, vec3(uDark < 0.5 ? 1.0 : 0.06), 0.16 * frosted);
    }

    // ---- Reflection, highlights, rim ------------------------------------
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

    // The edge is uneven: a bright arc faces the light, a weaker one
    // sits opposite (light leaving through the far side), and a thin
    // darker line runs where neither catches.
    float facing = dot(g, normalize(uKeyDir.xy + 1e-5));
    float arc = pow(max(facing, 0.0), 3.0) + 0.7 * pow(max(-facing, 0.0), 4.0);
    float rimLine = exp(-e / 1.3);
    // Hover and focus brighten the edge.
    float glint = clamp(rimLine * arc * uRim * (1.8 + 1.4 * S.y), 0.0, 1.0);
    float darkLine = exp(-e / 2.2) * (1.0 - clamp(arc * 1.4, 0.0, 1.0)) * uEdge;

    vec3 body = refracted * (1.0 - fresnel) + env * fresnel;
    body = mix(body, mirrored, clamp(mirrorAmount * 0.55, 0.0, 0.6));

    // Colour pick-up. Only vivid colour is taken (not brightness), so
    // plain surroundings add nothing. The rim takes the colour beneath
    // it; bright artwork alongside tints the near edge softly.
    body += vivid(sceneAt(p - g * B * 0.6, 0.0)) * rimBand * 0.9 * uPickup * appear;
    body += vivid(sceneAt(p + g * (e + 36.0), 1.0))
        * exp(-e / (B * 1.2)) * 0.8 * uPickup * appear;

    body *= 1.0 - darkLine;
    body += uKeyColor * spec;
    body = mix(body, uKeyColor, glint);

    // The tap's light, in the lower half.
    float low = smoothstep(-0.3, 0.9, q.y / max(R.w, 1.0));
    body = mix(body, vec3(1.0), clamp(S.z * uGlow * low, 0.0, 1.0));
    // A fainter light fills the shape while it changes.
    body = mix(body, vec3(1.0), clamp(uWarp[b].z * uGlow * (0.2 + 0.3 * low), 0.0, 1.0));

    // ---- Label: inside the glass ---------------------------------------
    // It scales and stretches with the body, and turns soft while a tap
    // holds the thicker lens up.
    vec2 rest = X.xy / max(R.zw, vec2(1.0));
    vec2 unstretched = vec2((1.0 - w.x) * q.x - w.y * q.y, (1.0 + w.x) * q.y - w.y * q.x) / (1.0 - dot(w, w));
    vec2 at = unstretched * rest;
    float ink = labelAt(b, at);
    if (S.x > 0.01) {
        float reach = 2.2 * S.x;
        // Two rings of samples, so the letters soften instead of doubling.
        for (int k = 0; k < 16; k++) {
            float a = float(k) * 0.7853981634 + (k < 8 ? 0.0 : 0.3926990817);
            ink += labelAt(b, at + vec2(cos(a), sin(a)) * reach * (k < 8 ? 1.0 : 0.5));
        }
        ink /= 17.0;
    }
    vec3 inkColor = mix(mix(uInk, uInkActive, uLabel[b].z), uInkDark, uLabel[b].w);
    body = mix(body, inkColor, ink);

    col = mix(col, body, coverage * smoothstep(0.0, 0.35, appear));
}

// Polynomial smooth union: surfaces closer than k / 2 grow a neck.
float join(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

// The one surface of the joined glass. Liquid bodies (being dragged, or
// splitting) join each other and whatever may join; bodies at rest never
// join among themselves. owner is the nearest body.
float joined(vec2 p, out int owner) {
    float liquid = 1e5;
    float nearest = 1e5;
    owner = -1;
    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        if (uWarp[b].w < 0.5) continue;
        float d = sdBody(b, p);
        if (d < nearest) {
            nearest = d;
            owner = b;
        }
        if (uWarp[b].w > 1.5) liquid = join(liquid, d, uMergeK);
    }
    float field = liquid;
    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        if (uWarp[b].w < 0.5 || uWarp[b].w > 1.5) continue;
        field = min(field, join(liquid, sdBody(b, p), uMergeK));
    }
    return field;
}

void main() {
    vec2 p = pixel();
    vec3 col = sceneAt(p, 0.0);
    bool merging = uMergeK > 0.0;

    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        if (merging && uWarp[b].w > 0.5) continue; // drawn joined, below
        vec4 R = uRect[b];

        // Cheap reject outside the body's bounds (+ room for stretch).
        vec2 q = p - R.xy;
        float room = 4.0 + length(uWarp[b].xy) * max(R.z, R.w);
        if (abs(q.x) > R.z + room || abs(q.y) > R.w + room) continue;

        float d = sdBody(b, p);
        if (d > 1.5) continue;

        // Outward direction of the surface (gradient of the distance field).
        vec2 g = vec2(sdBody(b, p + vec2(1.0, 0.0)) - d, sdBody(b, p + vec2(0.0, 1.0)) - d);
        g = length(g) > 1e-4 ? normalize(g) : vec2(0.0);
        paint(col, p, b, d, g, uShape[b], uState[b]);
    }

    if (merging) {
        int owner;
        int other;
        float d = joined(p, owner);
        if (owner >= 0 && d <= 1.5) {
            vec2 g = vec2(joined(p + vec2(1.0, 0.0), other) - d, joined(p + vec2(0.0, 1.0), other) - d);
            g = length(g) > 1e-4 ? normalize(g) : vec2(0.0);
            // Blend shape and state by closeness, so no seam shows.
            vec4 Sh = vec4(0.0);
            vec4 S = vec4(0.0);
            float total = 0.0;
            float nearest = sdBody(owner, p);
            for (int b = 0; b < MAXB; b++) {
                if (b >= uCount) break;
                if (uWarp[b].w < 0.5) continue;
                float weight = exp(-(sdBody(b, p) - nearest) / 6.0);
                Sh += uShape[b] * weight;
                S += uState[b] * weight;
                total += weight;
            }
            paint(col, p, owner, d, g, Sh / total, S / total);
        }
    }

    fragColor = vec4(col, 1.0);
}
`;
