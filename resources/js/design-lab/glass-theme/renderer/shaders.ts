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
/** Droplet necks drawn at once. */
export const MAX_NECKS = 4;
/** Most components showing their own content inside their glass at once. */
export const MAX_SHEETS = 3;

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
#define MAXN ${MAX_NECKS}
#define MAXS ${MAX_SHEETS}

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
uniform float uOneShadow;     // 1: overlapping shadows don't add up
uniform vec3 uCanvasTop;
uniform vec3 uCanvasBottom;
uniform vec3 uCaustic;
uniform vec3 uShadowColor;
uniform float uCaustics;
uniform float uShadow;
uniform float uShadowSide;    // sideways fall of shadows, -1..1 (away from light)

in vec2 vUv;
out vec4 fragColor;

// The backdrop picture, covering the screen and swaying very slightly
// (about once every 12 s), and bending a little around the cursor.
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
    return texture(uImage, at).rgb;
}

void main() {
    vec2 p = pixel();

    // A plain gradient stands in until the picture has loaded.
    vec3 col = uImageSize.x > 0.0
        ? picture(p)
        : mix(uCanvasTop, uCanvasBottom, smoothstep(0.0, 1.0, p.y / uRes.y));

    float shade = 0.0;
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
        float fallen = shadow * uShadow * appear;
        shade = uOneShadow > 0.5 ? max(shade, fallen) : 1.0 - (1.0 - shade) * (1.0 - fallen);
    }
    col = mix(col, uShadowColor, shade);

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
uniform vec4 uLabel[MAXB];    // slot (-1 = none), alpha, active (bold) mix, unused
uniform vec4 uWarp[MAXB];     // stretch x, y (see sdBody), shape-change glow, merging (0 solid, 1 may join, 2 liquid)
uniform float uMergeK;        // how far liquid glass reaches to join, px (0 = off)
uniform float uGlow;          // strength of a tap's light inside the body
uniform vec4 uTail[MAXB];     // a tail or tip: from x, y, to x, y
uniform vec4 uTailR[MAXB];    // its radius at each end (0 = none), white tap light, plus mark half length
uniform vec4 uNeck[MAXN];     // droplet necks: from x, y, to x, y
uniform vec4 uNeckR[MAXN];    // its side's circle: x along, y out from the axis, radius
uniform vec4 uNeckBox[MAXN];  // the joined pair's centre and half size
uniform vec4 uNeckPair[MAXN];  // the pair's body numbers, how much they are one (0-1), corner flow px
uniform int uNecks;
uniform vec4 uExtra[MAXB];    // rest half width, rest half height, frost (0-1), lifted (0-1)
uniform sampler2D uSheet0;    // components' own content, premultiplied
uniform sampler2D uSheet1;
uniform sampler2D uSheet2;
uniform int uSheets;
uniform vec4 uSheetInfo[MAXS];  // body number, texels per px, pinned (1) or stretched (0), unused
uniform vec2 uSheetSize[MAXS];  // size at rest, px
uniform vec4 uSheetState[MAXS]; // alpha, softness (0-1), float offset x, y (px)
uniform vec4 uFloat[MAXB];    // content: offset from the centre x, y (px), softness, enlargement

uniform float uIor;
uniform float uRefraction;
uniform float uMagnify;       // how much the glass enlarges what is under it
uniform vec2 uRound;          // rounded glass: edge width, float height (shares of the half height; 0 = off)
uniform float uRim;
uniform float uEdge;          // darkness of the thin line where no light catches
uniform vec3 uKeyDir;
uniform vec3 uInk;
uniform vec3 uInkActive;

in vec2 vUv;
out vec4 fragColor;

// Polynomial smooth union: surfaces closer than k / 2 grow a neck.
float join(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

// A dragged body is stretched by [[1 + x, y], [y, 1 - x]]; measure in the
// unstretched shape.
float sdBody(int b, vec2 p) {
    vec4 R = uRect[b];
    vec2 w = uWarp[b].xy;
    vec2 q = p - R.xy;
    q = vec2((1.0 - w.x) * q.x - w.y * q.y, (1.0 + w.x) * q.y - w.y * q.x) / (1.0 - dot(w, w));
    float r = min(uShape[b].x, min(R.z, R.w));
    float d = sdRoundBox(q, R.zw, r) * (1.0 - length(w));
    // A droplet's tail, or the tip left where a neck snapped.
    vec2 radii = uTailR[b].xy;
    if (radii.x > 0.0) {
        vec2 a = uTail[b].xy;
        vec2 ab = uTail[b].zw - a;
        float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
        d = join(d, length(p - a - ab * t) - mix(radii.x, radii.y, t), 18.0);
    }
    return d;
}

// A neck: the space between two shapes, bounded by a circle on each side that
// touches both. Exact, and only between the lines from that circle's centre
// to the neck's ends; elsewhere the shapes themselves are the surface.
float sdNeck(int n, vec2 p) {
    vec2 a = uNeck[n].xy;
    vec2 ab = uNeck[n].zw - a;
    float span = length(ab);
    // No curve, or no length: draw nothing. Without this a neck of zero
    // length lies at distance 0 from every pixel and covers the screen.
    if (uNeckR[n].z <= 0.0 || span < 0.5) return 1e5;
    vec2 axis = ab / span;
    vec2 o = p - a;
    vec2 q = vec2(dot(o, axis), abs(dot(o, vec2(-axis.y, axis.x))));
    vec3 side = uNeckR[n].xyz;
    float up = q.y / max(side.y, 1e-4);
    if (up >= 1.0 || q.x < side.x * up || q.x > span + (side.x - span) * up) return 1e5;
    return side.z - length(q - side.xy);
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

// All light on the glass comes from the scene. Clearly coloured things count
// for more than a plain surface, so a coloured object isn't washed out.
void gather(inout vec3 sum, inout float total, vec2 at, float weight) {
    vec3 c = sceneAt(at, 1.0);
    float spread = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float w = weight * (0.15 + spread * spread * 6.0);
    sum += c * w;
    total += w;
}

// The same colour, brighter: its strongest channel moves toward full by
// "by". Hue is kept; no white is mixed in.
vec3 brighten(vec3 c, float by) {
    float peak = max(c.r, max(c.g, c.b));
    return c * mix(peak, 1.0, by) / max(peak, 0.02);
}

// What lights the edge here: things outward along g, up to 150 px away and
// fading with distance, and light from underneath carried to this rim.
vec3 edgeLight(vec2 p, vec2 g, float e, vec4 lens) {
    vec2 out0 = p + g * e;
    vec3 sum = vec3(0.0);
    float total = 1e-4;
    gather(sum, total, out0 + g * 10.0, 1.0);
    gather(sum, total, out0 + g * 40.0, 0.85);
    gather(sum, total, out0 + g * 80.0, 0.65);
    gather(sum, total, out0 + g * 115.0, 0.45);
    gather(sum, total, out0 + g * 150.0, 0.25);
    float across = min(lens.z, lens.w);
    gather(sum, total, out0 - g * across * 0.9, 0.7);
    gather(sum, total, out0 - g * across * 1.6, 0.9);
    return sum / total;
}

// The light a glow is made of: what is under and around the body.
vec3 glowLight(vec4 R) {
    vec3 sum = vec3(0.0);
    float total = 1e-4;
    gather(sum, total, R.xy, 1.0);
    gather(sum, total, R.xy + vec2(R.z * 1.3, 0.0), 0.6);
    gather(sum, total, R.xy - vec2(R.z * 1.3, 0.0), 0.6);
    gather(sum, total, R.xy + vec2(0.0, R.w * 1.6), 0.6);
    gather(sum, total, R.xy - vec2(0.0, R.w * 1.6), 0.6);
    return sum / total;
}

// The label lives inside the jelly, so it is laid out in the body's REST
// shape: q is an offset from the centre in rest-shape CSS px.
float labelAt(int b, vec2 q, float soft) {
    float arm = uTailR[b].w;
    if (arm > 0.0) {
        // A plus sign, drawn rather than typed so it can be large.
        vec2 a = abs(q);
        float across = length(a - vec2(clamp(a.x, 0.0, arm), 0.0)) - 1.7;
        float up = length(a - vec2(0.0, clamp(a.y, 0.0, arm))) - 1.7;
        float edge = max(soft, 0.5 / uDpr);
        float x = 1.0 - smoothstep(-edge, edge, across);
        float y = 1.0 - smoothstep(-edge, edge, up);
        return x + y - x * y;
    }
    vec4 L = uLabel[b];
    if (L.x < 0.0 || L.y <= 0.001) return 0.0;
    vec2 local = q * uDpr;
    // Stay inside this label's own row, or neighbouring rows bleed in.
    if (abs(local.y) > uLabelRow * 0.5 - 1.0 || abs(local.x) > uLabelSize.x * 0.5 - 1.0) return 0.0;
    vec2 regular = vec2(uLabelSize.x * 0.5 + local.x, (L.x * 2.0 + 0.5) * uLabelRow + local.y);
    vec2 bold = regular + vec2(0.0, uLabelRow);
    float level = max(0.0, log2(max(soft * uDpr * 0.45, 1.0)));
    float a0 = textureLod(uLabels, regular / uLabelSize, level).a;
    float a1 = textureLod(uLabels, bold / uLabelSize, level).a;
    return mix(a0, a1, L.z) * L.y;
}

// A texel of sheet s; nothing outside it.
vec4 sheetTexel(int s, vec2 uv, float level) {
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0);
    if (s == 0) return textureLod(uSheet0, uv, level);
    if (s == 1) return textureLod(uSheet1, uv, level);
    return textureLod(uSheet2, uv, level);
}

// How much of body b's label covers p. It scales and stretches with the
// body, and turns soft while a tap holds the thicker lens up.
float inkOf(int b, vec2 p) {
    if (uLabel[b].x < 0.0 && uTailR[b].w <= 0.0) return 0.0;
    vec4 R = uRect[b];
    vec2 w = uWarp[b].xy;
    vec2 q = p - R.xy - uFloat[b].xy;
    vec2 rest = uExtra[b].xy / max(R.zw, vec2(1.0));
    vec2 spot = vec2((1.0 - w.x) * q.x - w.y * q.y, (1.0 + w.x) * q.y - w.y * q.x) / (1.0 - dot(w, w)) * rest
        / (1.0 + uFloat[b].w);
    float soft = max(uState[b].x, uFloat[b].z);
    if (soft <= 0.01) return labelAt(b, spot, 0.0);
    float reach = (2.6 + 2.0 * uTailR[b].z) * soft;
    if (uTailR[b].w > 0.0) return labelAt(b, spot, reach);
    // A bell-shaped blur from samples spread evenly over a disc, close
    // enough together that no copy of a letter can be seen.
    float sum = 0.0;
    float total = 0.0;
    for (int k = 0; k < 64; k++) {
        float f = sqrt((float(k) + 0.5) / 64.0);
        float a = float(k) * 2.39996323;
        float weight = exp(-2.5 * f * f);
        sum += labelAt(b, spot + vec2(cos(a), sin(a)) * reach * f, reach) * weight;
        total += weight;
    }
    return sum / total;
}

// One body's glass over col, at distance d with outward direction g. Sh and
// S are its shape and state, lens its centre and half size (all blended when
// bodies are joined).
void paint(inout vec3 col, vec2 p, int b, float d, vec2 g, vec4 Sh, vec4 S, vec4 lens, vec2 soft, bool merged) {
    vec4 X = uExtra[b];
    X.zw = soft; // frost and lift
    float coverage = clamp(0.5 - d, 0.0, 1.0);
    float appear = S.w;
    float e = max(-d, 0.0);

    if (Sh.w > 0.5) {
        // INSET: a well pressed into the surface it sits on. It shades what
        // is already there; its lower lip catches that surface's own light.
        float lip = exp(-e / 5.0);
        float top = clamp(-g.y, 0.0, 1.0);
        vec3 well = col * (1.0 - 0.06 - lip * top * 0.16);
        vec3 shine = brighten(col, 0.5);
        well = mix(well, shine, lip * clamp(g.y, 0.0, 1.0) * 0.35 + exp(-e / 1.2) * 0.3);
        // Focus is marked in the ink colour (a control state, not light).
        well = mix(well, uInkActive, S.y * exp(-e / 1.5) * 0.75);
        col = mix(col, well, coverage * appear);
        return;
    }

    // ---- Lens ------------------------------------------------------------
    // The body always magnifies what is under it (large bodies less, so the
    // image never shifts far), and toward the rim bends it smoothly, out
    // of what lies beyond. Lifted (held, dragged, changing) it bends harder
    // and turns soft.
    float frost = X.z * smoothstep(0.0, 0.6, appear);
    float lift = X.w;
    float strength = uRefraction / 26.0 * (1.0 - 1.0 / uIor) / (1.0 - 1.0 / 1.42);
    float across = max(min(lens.z, lens.w), 1.0);
    // The same in both directions, so nothing looks stretched.
    float shrink = min(1.0 - 1.0 / uMagnify, 42.0 / max(max(lens.z, lens.w), 1.0)) * appear;
    vec2 rel = p - lens.xy;
    // Each direction on its own, so straight lines through the middle stay
    // straight; the enlargement eases away toward each end.
    vec2 ends = abs(rel) / max(lens.zw, vec2(1.0));
    vec2 held = rel * (1.0 - smoothstep(vec2(0.55), vec2(1.1), ends));
    // The rim zone: never deeper than the corner radius, or it would crease.
    float zone = clamp(0.3 * across, 4.0, max(min(Sh.x, 40.0), 4.0));
    float t = clamp(1.0 - e / zone, 0.0, 1.0);
    float bend = pow(t, 2.2) * zone * (0.9 + 0.5 * lift) * strength * appear;
    vec2 at = p - held * shrink + g * bend;
    vec3 body;
    vec2 inside = p; // where the glass's own content is seen from
    float rimBend = 0.0;
    if (uRound.x > 0.0) {
        // Rounded glass floating over the page, bent by Snell's law. The
        // edge has a smooth (squircle) profile, flat on top: its slope is the
        // angle light meets it at, and the ray, turned by the difference
        // between that and the refracted angle, lands further toward the
        // middle. So colour under the middle is seen wrapping round the rim.
        float deepest = min(across, 48.0);
        float width = max(uRound.x * deepest, 4.0);
        vec3 sum = vec3(0.0);
        vec2 mid = vec2(0.0);
        float bent = 0.0;
        // Four readings across the pixel: strong bends stay smooth.
        for (int k = 0; k < 4; k++) {
            float ee = max(e + (float(k) - 1.5) * 0.25 / uDpr, 0.0);
            float u = 1.0 - clamp(ee / width, 0.0, 1.0);
            float inside = max(1.0 - u * u * u * u, 1e-4);
            float tilt = atan(u * u * u / pow(inside, 0.75));
            float turned = tilt - asin(sin(tilt) / uIor);
            float height = width * pow(inside, 0.25);
            float shift = (height * 0.35 + uRound.y * deepest) * tan(turned)
                * appear * (1.0 + 0.15 * lift);
            vec2 seen = p - g * (ee - e) - held * shrink - g * shift;
            sum += sceneAt(seen, frost);
            mid += seen;
            bent += shift * 0.25;
        }
        body = sum * 0.25;
        at = mid * 0.25;
        // The content lies in the liquid, above the page: the rim bends it
        // too, only gently, so a word is never seen twice.
        inside = p - g * bent * 0.2;
        rimBend = bent;
    } else {
        body = sceneAt(at, frost);
    }
    if (lift > 0.01) {
        // Evenly soft, the same way as a label (mixing in a blurred copy
        // would read as a double image).
        float soft = 3.0 * lift;
        float total = 1.0;
        for (int k = 0; k < 32; k++) {
            float f = sqrt((float(k) + 0.5) / 32.0);
            float a = float(k) * 2.39996323;
            float weight = exp(-2.5 * f * f);
            body += sceneAt(at + vec2(cos(a), sin(a)) * soft * f, frost) * weight;
            total += weight;
        }
        body /= total;
    }

    // ---- Edge ------------------------------------------------------------
    // A thin line lit by the surroundings: brighter on the arcs that face
    // the key light and opposite it, a deeper shade of the same colour in
    // between, so the outline reads even over one flat colour.
    float facing = dot(g, normalize(uKeyDir.xy + 1e-5));
    float arc = pow(max(facing, 0.0), 3.0) + 0.7 * pow(max(-facing, 0.0), 4.0);
    if (e < 9.0) {
        float lit = clamp(arc * 1.4 + 0.5 * S.y, 0.0, 1.0);
        body *= 1.0 - exp(-e / 2.4) * (1.0 - lit) * uEdge * appear;
        vec3 light = edgeLight(p, g, e, lens);
        vec3 tone = brighten(light, 0.25 + 0.3 * lit) * mix(0.82, 1.0, lit);
        float line = exp(-e / 1.8) * uRim * (0.75 + 1.3 * arc + 0.8 * S.y);
        body = mix(body, tone, clamp(line, 0.0, 1.0) * appear);
    }

    // The tap's light in the lower half, and a fainter one filling the shape
    // while it changes: in the colour around the body, except a droplet's
    // tap, which is white.
    float change = uWarp[b].z;
    float white = uTailR[b].z;
    if (S.z > 0.001 || change > 0.001) {
        float low = smoothstep(-0.3 - 0.3 * white, 0.9 - 0.2 * white, (p.y - lens.y) / max(lens.w, 1.0));
        vec3 around = brighten(glowLight(lens), 0.6);
        float tap = S.z * mix(uGlow, 1.0, white) * low;
        body = mix(body, mix(around, vec3(1.0), white), clamp(tap, 0.0, 1.0));
        body = mix(body, around, clamp(change * uGlow * (0.2 + 0.3 * low), 0.0, 1.0));
    }

    // ---- Label: inside the glass ---------------------------------------
    // Joined glass shows every label in it whole, whichever body is nearest.
    float ink = inkOf(b, inside);
    if (merged) {
        for (int c = 0; c < MAXB; c++) {
            if (c >= uCount) break;
            if (c != b && uWarp[c].w > 0.5) ink = max(ink, inkOf(c, inside));
        }
    }
    vec3 inkColor = mix(uInk, uInkActive, uLabel[b].z);
    body = mix(body, inkColor, ink);

    // ---- Sheet: a component's own content, part of its glass -------------
    // A menu's is stretched to whatever shape the glass has now, so it
    // squeezes into a drop and spreads out again. A panel's is pinned to its
    // top left at its own size. Changing, both bend at the rim and turn soft.
    for (int s = 0; s < MAXS; s++) {
        if (s >= uSheets) break;
        if (int(uSheetInfo[s].x) != b || uSheetState[s].x <= 0.001) continue;
        vec4 R = uRect[b];
        float changing = uSheetState[s].y;
        vec2 size = uSheetSize[s];
        vec2 q = p - g * rimBend * 0.8 * changing - R.xy;
        vec2 uv;
        if (uSheetInfo[s].z > 0.5) {
            vec2 rest = uExtra[b].xy;
            q -= uSheetState[s].zw;
            vec2 w = uWarp[b].xy;
            vec2 spot = vec2((1.0 - w.x) * q.x - w.y * q.y, (1.0 + w.x) * q.y - w.y * q.x)
                / (1.0 - dot(w, w)) * rest / max(R.zw, vec2(1.0));
            // On whole pixels at rest, so small text stays sharp.
            vec2 origin = (R.xy + uSheetState[s].zw - rest) * uDpr;
            uv = (spot + rest + (origin - floor(origin + 0.5)) / uDpr) / size;
        } else {
            float r = min(Sh.x, min(R.z, R.w));
            float over = max(abs(q.y) - (R.w - r), 0.0);
            float rowHalf = R.z - r + sqrt(max(r * r - over * over, 0.0));
            vec2 half2 = vec2(mix(R.z, max(rowHalf, R.z * 0.35), changing), R.w);
            uv = q / half2 * 0.5 + 0.5;
        }
        vec4 content = vec4(0.0);
        if (changing <= 0.01) {
            content = sheetTexel(s, uv, 0.0);
        } else {
            float reach = 11.0 * changing;
            float level = max(0.0, log2(max(reach * uSheetInfo[s].y * 0.35, 1.0)));
            float total = 0.0;
            for (int k = 0; k < 32; k++) {
                float f = sqrt((float(k) + 0.5) / 32.0);
                float a = float(k) * 2.39996323;
                float weight = exp(-2.5 * f * f);
                vec2 off = vec2(cos(a), sin(a)) * reach * f / size;
                content += sheetTexel(s, uv + off, level) * weight;
                total += weight;
            }
            content /= total;
        }
        body = body * (1.0 - content.a * uSheetState[s].x) + content.rgb * uSheetState[s].x;
    }

    col = mix(col, body, coverage * smoothstep(0.0, 0.35, appear));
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
    for (int n = 0; n < MAXN; n++) {
        if (n >= uNecks) break;
        field = min(field, sdNeck(n, p));
        // Where the pair's outlines cross, round the corner off.
        float flow = uNeckPair[n].w;
        if (flow > 0.5) {
            field = min(field, join(sdBody(int(uNeckPair[n].x), p), sdBody(int(uNeckPair[n].y), p), flow));
        }
    }
    return field;
}

void main() {
    vec2 p = pixel();
    vec3 col = sceneAt(p, 0.0);
    bool merging = uMergeK > 0.0;

    // A tap's light spills onto the surface just below, under all glass.
    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        float tap = uState[b].z;
        if (tap <= 0.001 || uShape[b].w > 0.5) continue;
        vec4 R = uRect[b];
        float white = uTailR[b].z;
        vec2 reach = vec2(R.z, R.w) * mix(vec2(0.75, 0.65), vec2(1.1, 1.05), white);
        vec2 o = (p - R.xy - vec2(0.0, R.w * 1.1)) / reach;
        float amount = tap * mix(uGlow, 1.0, white) * exp(-dot(o, o)) * uState[b].w;
        if (amount > 0.003) col = mix(col, mix(brighten(glowLight(R), 0.6), vec3(1.0), white), clamp(amount, 0.0, 1.0));
    }

    for (int b = 0; b < MAXB; b++) {
        if (b >= uCount) break;
        if (merging && uWarp[b].w > 0.5) continue; // drawn joined, below
        vec4 R = uRect[b];

        // Cheap reject outside the body's bounds (+ room for stretch).
        vec2 q = p - R.xy;
        float room = 4.0 + length(uWarp[b].xy) * max(R.z, R.w);
        bool tailed = uTailR[b].x > 0.0;
        if (!tailed && (abs(q.x) > R.z + room || abs(q.y) > R.w + room)) continue;

        float d = sdBody(b, p);
        if (d > 1.5) continue;

        // Outward direction of the surface (gradient of the distance field).
        vec2 g = vec2(sdBody(b, p + vec2(1.0, 0.0)) - d, sdBody(b, p + vec2(0.0, 1.0)) - d);
        g = length(g) > 1e-4 ? normalize(g) : vec2(0.0);
        paint(col, p, b, d, g, uShape[b], uState[b], R, uExtra[b].zw, false);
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
            vec4 lens = vec4(0.0);
            float total = 0.0;
            float lensTotal = 0.0;
            vec2 soft = vec2(0.0);
            float nearest = sdBody(owner, p);
            for (int b = 0; b < MAXB; b++) {
                if (b >= uCount) break;
                if (uWarp[b].w < 0.5) continue;
                float weight = exp(-(sdBody(b, p) - nearest) / 6.0);
                Sh += uShape[b] * weight;
                total += weight;
                // Everything else blends over a wider stretch, so no line
                // shows between the two.
                float wide = exp(-(sdBody(b, p) - nearest) / 24.0);
                lens += uRect[b] * wide;
                S += uState[b] * wide;
                soft += uExtra[b].zw * wide;
                lensTotal += wide;
            }
            S /= lensTotal;
            soft /= lensTotal;
            lens /= lensTotal;
            // A pair held by a neck becomes one piece: one lens, one state.
            for (int n = 0; n < MAXN; n++) {
                if (n >= uNecks) break;
                int i = int(uNeckPair[n].x);
                int j = int(uNeckPair[n].y);
                if (owner != i && owner != j) continue;
                float one = uNeckPair[n].z;
                lens = mix(lens, uNeckBox[n], one);
                S = mix(S, (uState[i] + uState[j]) * 0.5, one);
                soft = mix(soft, (uExtra[i].zw + uExtra[j].zw) * 0.5, one);
            }
            paint(col, p, owner, d, g, Sh / total, S, lens, soft, true);
        }
    }

    fragColor = vec4(col, 1.0);
}
`;
