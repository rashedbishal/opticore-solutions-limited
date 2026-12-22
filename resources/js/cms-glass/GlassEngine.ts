import {
    MODAL_EXIT_HOLD,
    MODAL_EXIT_SECONDS,
} from '@/components/Admin/cmsModalMotion';
import { buildWaveSources } from './waveShaders.js';

/**
 * One shared WebGL layer for the whole CMS: it draws the live wave background and, in the same
 * context, every glass element (buttons, fields, cards, sidebar, top bar) using the demo's lens look.
 * The canvas sits under the page; glass elements have see-through CSS backgrounds (data-gl) so the
 * canvas shows through while their text stays on top.
 */

// What becomes glass. Same families the CSS glass uses, so a failed WebGL start falls back to CSS.
const CONTROLS =
    "button, a[data-icon], a[class*='rounded'][class*='px-'][class*='py-'], [role='button'], input:not([type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='hidden'], [type='color'], [type='submit'], [type='button']), textarea";
const PANELS =
    "[class*='bg-[#0'], [class*='bg-[#1'], [class*='bg-white/'], [class*='bg-black/'], [class*='bg-zinc-8'], [class*='bg-zinc-9']";
// Card-shaped areas that carry no background class of their own: rounded and bordered, or the portal panels.
const GENERIC =
    "[data-gl-sheet], [class*='rounded-xl'][class*='border'], [class*='rounded-2xl'][class*='border'], [class*='rounded-3xl'][class*='border'], [class*='rounded-[2rem]'][class*='border'], [class*='rounded-lg'][class*='border'], .neo-panel, .neo-panel-elevated";
const SKIP =
    "[role='switch'], [role='checkbox'], input[type='checkbox'], input[type='radio'], [role='option'], [data-plain], .gs-option, .gs-pill, .gs-goo-on, [data-gl-skip]";
// Anything inside a modal keeps the CSS glass (it sits above the page and must blur it).
const MODAL =
    "[role='dialog'], [aria-modal='true'], .fixed.inset-0, .gs-pills, .gs-sheet";

const MAX_ELEMENTS = 260;
const WAVE_SCALE = 0.6; // the wave pass is drawn at this fraction of the canvas size
const MARGIN = 34; // room around an element for its shadow

/** How a mark is painted into the map the rims reflect: a colour area, a real line of text, or an icon. */
type MarkLook = {
    c: string;
    a: number;
    /** a line of text, drawn in its own font */
    t?: string;
    f?: string;
    ls?: string;
    /** an icon, as the serialised svg */
    svg?: string;
    /** corner radius of a coloured area */
    r?: number;
    /** the element a line of text, an icon or a coloured area belongs to */
    el?: HTMLElement | SVGElement;
};

/** A mark on a glass piece: its place and size in pixels from the piece's top-left corner, at scale 1. */
type Spot = MarkLook & { dx: number; dy: number; dw: number; dh: number };

/** A mark on the page itself (outside any glass piece), in page coordinates. */
type PageSpot = MarkLook & { x: number; y: number; w: number; h: number };

/** 0..1 opacity of a computed CSS colour (rgb, rgba, or the modern `color(... / a)` forms). */
function alphaOf(c: string): number {
    if (c === '' || c === 'transparent') {
        return 0;
    }

    const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)/);

    if (slash) {
        return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
    }

    const m = c.match(/^rgba\(([^)]+)\)/);

    if (m) {
        const parts = m[1].split(',');

        return parts.length >= 4 ? parseFloat(parts[3]) : 1;
    }

    return 1;
}

/** brightness 0..1 and opacity of a computed CSS colour (rgb, rgba, oklab, color(srgb ...)), or null */
function lumOf(c: string): { l: number; a: number } | null {
    const a = alphaOf(c);
    const rgb = c.match(/^rgba?\(([^)]+)\)/);

    if (rgb) {
        const [r, g, b] = rgb[1].split(/[\s,/]+/).map(parseFloat);

        return { l: (0.299 * r + 0.587 * g + 0.114 * b) / 255, a };
    }

    const ok = c.match(/^oklab\(\s*([\d.]+)(%?)/);

    if (ok) {
        return { l: parseFloat(ok[1]) / (ok[2] ? 100 : 1), a };
    }

    const cs = c.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);

    if (cs) {
        return { l: 0.299 * +cs[1] + 0.587 * +cs[2] + 0.114 * +cs[3], a };
    }

    return null;
}

const imageLum = new WeakMap<Element, number | null>();
const probeCanvas =
    typeof document !== 'undefined' ? document.createElement('canvas') : null;

/** average brightness 0..1 of a loaded picture or video frame (null if it cannot be read) */
function mediaLum(el: HTMLImageElement | HTMLVideoElement): number | null {
    const ready =
        el instanceof HTMLImageElement
            ? el.complete && el.naturalWidth > 0
            : el.readyState >= 2;

    if (!ready) {
        return null;
    }

    if (el instanceof HTMLImageElement && imageLum.has(el)) {
        return imageLum.get(el) ?? null;
    }

    let out: number | null = null;

    try {
        if (probeCanvas) {
            probeCanvas.width = probeCanvas.height = 8;
            const ctx = probeCanvas.getContext('2d', {
                willReadFrequently: true,
            }) as CanvasRenderingContext2D;
            ctx.drawImage(el, 0, 0, 8, 8);
            const d = ctx.getImageData(0, 0, 8, 8).data;
            let sum = 0;

            for (let i = 0; i < d.length; i += 4) {
                sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            }

            out = sum / (64 * 255);
        }
    } catch {
        out = null; // a picture from another site cannot be read
    }

    if (el instanceof HTMLImageElement) {
        imageLum.set(el, out);
    }

    return out;
}

type Item = {
    el: HTMLElement;
    kind: 'ctl' | 'panel';
    radius: number;
    nested: boolean;
    clips: HTMLElement[];
    draggable: boolean;
    /** a whole card that behaves like the demo's modal sheet: press anywhere, drag, jelly release */
    sheet: boolean;
    fading?: boolean;
    /** a modal whose own animation is fading it out */
    leaving?: boolean;
    /** how much of the glass is still shown while the modal is fading out */
    fadeA?: number;
    /** when its way out began, and how much of its size it still has */
    leaveAt?: number;
    leaveK?: number;
    /** the colour (0..1 rgb and strength) a primary or destructive control is tinted with, from --gl-tint */
    tint?: [number, number, number, number];
    /** Light/dark: 1 when the ground under a small control is dark (the glass and its text turn dark), eased */
    flip?: number;
    flipTarget?: number;
    flipDark?: boolean;
    /** how busy (text, icons) the page is under the piece's shadow, smoothed: 0 plain, 1 full of text */
    busy?: number;
    busyTarget?: number;
    /** coloured parts of the piece (icon tiles, text, badges), used to paint what its neighbours reflect */
    spots?: Spot[];
    spotsAt?: number;
    /** where the piece is this frame, for working out what lies under it */
    rect?: {
        l: number;
        t: number;
        w: number;
        h: number;
        sx: number;
        sy: number;
    };
    /** the size of the piece (at scale 1) when its marks were read; a different size means read them again */
    capSize?: { w: number; h: number };
    /** label effects currently applied (motion blur, skew, fingertip fade) */
    fx?: boolean;
    /** the modal's bloom out of the control that opened it, then its contents swim into focus */
    enter?: {
        x: Spring;
        y: Spring;
        w: Spring;
        h: Spring;
        show: Spring;
        since: number;
        kicked: boolean;
    };
    S: Springs;
    st: PointerState;
    base: { cx: number; cy: number; w: number; h: number };
    dom: { tx: number; ty: number; sx: number; sy: number; on: boolean };
};

type Spring = { x: number; v: number };
const sp = (): Spring => ({ x: 0, v: 0 });
const stepSpring = (
    s: Spring,
    target: number,
    k: number,
    c: number,
    dt: number,
) => {
    s.v += ((target - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
};

type Springs = Record<
    | 'pullX'
    | 'pullY'
    | 'squash'
    | 'swell'
    | 'bodyX'
    | 'bodyY'
    | 'slosh'
    | 'gx'
    | 'gy'
    | 'wob'
    | 'grabX'
    | 'grabY'
    | 'longX'
    | 'longY'
    | 'jiggle'
    | 'hover'
    | 'blur'
    | 'mouseX'
    | 'mouseY'
    | 'grow',
    Spring
>;

type PointerState = {
    over: boolean;
    down: boolean;
    id: number | null;
    sx: number;
    sy: number;
    mx: number;
    my: number;
    cancelled: boolean;
    tapUntil: number;
    wobbleFrom: number;
};

const newSprings = (): Springs => ({
    gx: sp(),
    gy: sp(),
    wob: sp(),
    pullX: sp(),
    pullY: sp(),
    squash: sp(),
    swell: sp(),
    bodyX: sp(),
    bodyY: sp(),
    slosh: sp(),
    grabX: sp(),
    grabY: sp(),
    longX: sp(),
    longY: sp(),
    jiggle: sp(),
    hover: sp(),
    blur: sp(),
    mouseX: sp(),
    mouseY: sp(),
    grow: sp(),
});
const newState = (): PointerState => ({
    over: false,
    down: false,
    id: null,
    sx: 0,
    sy: 0,
    mx: 0,
    my: 0,
    cancelled: false,
    tapUntil: 0,
    wobbleFrom: -1e9,
});

const VERT =
    'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

const BLIT = `
precision mediump float;
uniform sampler2D uW; uniform vec2 uSize;
void main(){ gl_FragColor = vec4(texture2D(uW, gl_FragCoord.xy / uSize).rgb, 1.0); }
`;

const GLASS_VERT = `
attribute vec2 a;
uniform vec2 uView, uBox0, uBox1; // box in css px, y down
void main(){
  vec2 px = mix(uBox0, uBox1, a * 0.5 + 0.5);
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}
`;

// What sits next to a glass piece, as its rim sees it: looking outward from the edge it picks up the most
// colourful thing within reach (an icon tile, a badge, coloured text), not the plain glass in between.
// Returns the colour to tint the rim with, and how much.
const REFLECT_GLSL = `
vec4 reflectNear(vec2 s, vec2 n, float depth) {
  // A glossy border is a thin curved mirror: it shows, sharply, what lies just beyond the edge. The deeper a
  // point is inside the rim, the further out its ray reaches (about 2 to 20px), so the nearest text, icons and
  // coloured areas appear in the border in their own colours and shapes, exactly where they are.
  vec2 tg = vec2(-n.y, n.x);
  float reach = 3.0 + depth * 6.0;
  vec4 a = texture2D(uP, (s + n * reach) / uView);
  vec4 b = texture2D(uP, (s + n * reach + tg) / uView);
  vec4 c = texture2D(uP, (s + n * reach - tg) / uView);
  vec4 t = (a * 2.0 + b + c) * 0.25;
  vec3 col = t.a > 0.002 ? t.rgb / t.a : vec3(1.0);
  // glass stays bright: a reflection of dark text is kept a little lit
  col = mix(col, vec3(1.0), 0.12);
  // in the same thin band as the rim; there is no fixed light, so it is the same all around
  float band = exp(-pow((depth - 1.1) / 1.5, 2.0));
  return vec4(col, clamp(t.a * band * 1.7, 0.0, 0.95));
}
`;

// The demo's button glass (lens, rim, gloss, lit border, shadow), for a rounded box.
const GLASS_FRAG = `
precision highp float;
uniform sampler2D uW, uP, uS;
uniform vec2 uView, uCenter, uHalf, uMouse, uPull, uGrab, uBody, uScale;
uniform float uSceneOn, uRad, uDpr, uHover, uPress, uNest, uKind, uOverlay, uSlosh, uDeform, uFade, uFrost, uHiCon;
uniform vec3 uSrc;   // the touch that lights its neighbours: where (screen) and how strongly
uniform vec4 uTint;  // tinted glass: colour and strength (0 = clear glass)
uniform float uShadowK; // the shadow's strength: lighter over plain ground, darker over text
uniform float uFlip;    // 1 when the ground is dark: a small glass control turns dark with it

float box(vec2 p) {
  vec2 q = abs(p) - (uHalf - vec2(uRad));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad;
}

// Droplet outline (from the demo): the side facing the pull draws out into a soft teardrop.
// rest() maps a point back to where it sits on the unstretched control.
vec2 rest(vec2 p) {
  float len = length(uPull);
  vec2 dir = uPull / max(len, 0.001);
  float ext = max(length(uHalf * dir), len * 0.62);
  float t = 1.25 * smoothstep(0.0, 1.7, dot(p, dir) / ext * 0.5 + 0.5);
  vec2 g = p - uGrab;
  g -= dir * dot(g, dir);
  float near = exp(-dot(g, g) / (uHalf.y * uHalf.y * 7.0));
  float tear = smoothstep(0.0, uHalf.y * 0.7, len);
  vec2 q = p - uPull * mix(0.62, t * near, tear) - uBody;
  vec2 across = q - dir * dot(q, dir);
  float k = len / uHalf.y;
  q += across * k * tear * (0.3 * t - 0.06) * dir.x * dir.x;
  return q / uScale;
}
float sdf(vec2 p) {
  if (uDeform < 0.5) return box(p);   // at rest: the plain rounded box, much cheaper
  vec2 q = rest(p);
  float side = clamp(q.x / uHalf.x, -1.0, 1.0);
  q.y /= 1.0 + uSlosh * side;
  return box(q);
}
vec3 waves(vec2 s) {
  vec2 uv = clamp(s / uView, 0.001, 0.999);
  return texture2D(uW, vec2(uv.x, 1.0 - uv.y)).rgb;
}
${REFLECT_GLSL}
vec4 acc = vec4(0.0);
void over(vec3 c, float alpha) {
  alpha = clamp(alpha, 0.0, 1.0);
  acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
}

void main() {
  vec2 s = vec2(gl_FragCoord.x / uDpr, uView.y - gl_FragCoord.y / uDpr);
  vec2 p = s - uCenter;
  float h = min(uHalf.y, 28.0);       // the rim and light keep a steady thickness on big panels
  float d = sdf(p);
  float inside = 1.0 - smoothstep(-0.7, 0.7, d);

  vec3 shade = mix(vec3(0.10, 0.10, 0.12), uTint.rgb * 0.5, uTint.a);   // a tinted control casts a tinted shadow
  float lift = 0.0;   // hovering or holding never grows the shadow, so it cannot fall on the pieces around it
  float sd = max(sdf(p - vec2(0.0, h * (0.30 + 0.16 * lift))), 0.0);
  float spread = h * (0.62 + 0.22 * lift);
  float cd = max(sdf(p - vec2(0.0, h * 0.08)), 0.0);
  float below = smoothstep(-h * 0.5, h * 1.0, p.y);
  float kindScale = (uKind > 0.5 ? 0.55 : 1.0) * 0.45 * uShadowK * (1.0 + 0.8 * uTint.a);   // panels cast a gentler shadow; all are light at rest
  float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                + 0.05 * exp(-cd * cd / (h * h * 0.02))) * below * (1.0 - inside) * kindScale
               * (1.0 - clamp(uPress * 1.6, 0.0, 1.0));   // a held piece casts no shadow at all

  // the waves are light: where one runs near the border it lights up
  float lit = 0.0;
  vec2 e2 = vec2(0.8, 0.0);
  vec2 nn = normalize(vec2(sdf(p + e2.xy) - sdf(p - e2.xy), sdf(p + e2.yx) - sdf(p - e2.yx)) + 1e-5);
  if (d < h * 1.2 && uOverlay < 0.5) {
    vec2 tg = vec2(-nn.y, nn.x);
    vec2 far = s + nn * h * 3.2;
    float base = dot(waves(far) + waves(far + tg * h * 1.6) + waves(far - tg * h * 1.6), vec3(0.111));
    float sum = 0.0, wsum = 0.0;
    for (int k = 0; k < 6; k++) {
      float dist = h * (0.1 + 0.42 * float(k));
      float w = exp(-dist / (h * 0.9));
      for (int j = -1; j <= 1; j++) {
        vec2 q = s + nn * (dist + max(-d, 0.0)) + tg * float(j) * h * 0.55;
        sum += max(dot(waves(q), vec3(0.333)) - base, 0.0) * w;
        wsum += w;
      }
    }
    lit = clamp(sum / wsum * 30.0, 0.0, 1.0);
  }

  float amount = clamp(uPress, 0.0, 1.0);
  vec2 tip = p - uMouse;
  // the light starts under the fingertip and spreads through the whole piece as the touch is held
  float near = 1.0 - smoothstep(17.0, 85.0 + amount * (uHalf.x + uHalf.y) * 1.1, length(tip));
  float nb = uSrc.z * exp(-length(s - uSrc.xy) / 150.0);   // light arriving from a touch on a neighbour
  float spill = (amount * 0.32 * near + nb * 0.16) * exp(-max(d, 0.0) / (h * 0.3)) * (1.0 - inside);
  float halo = lit * 0.3 * exp(-max(d, 0.0) / (h * 0.12)) * (1.0 - inside);
  if (inside <= 0.0) {
    float a0 = shadow + spill + halo;
    gl_FragColor = vec4(shade * shadow + spill + halo, a0) * uFade;
    return;
  }

  vec2 n = nn;
  float depth = max(-d, 0.0);
  float edge = 1.0 - smoothstep(0.0, h * 0.55, depth);
  float bend = edge * edge;
  vec2 c0 = p - uBody;
  vec2 f = p - uMouse;

  // see-through lens: the middle magnifies what is behind, the rim bends it
  float mag = clamp(30.0 / max(uHalf.y, 1.0), 0.0, 1.0);
  vec2 q0 = uDeform < 0.5 ? p : rest(p) * uScale;
  // no bending zone at the rim: the whole piece is magnified evenly
  vec2 view = s - q0 * vec2(0.32, 0.42) * mag;
  vec3 behind = waves(view);
  if (uKind < 0.5 && uOverlay < 0.5) {
    // a light frosted blur, a little stronger toward the rim (the demo's 'frosted' view, fewer taps)
    float fr = h * (0.09 + 0.10 * bend) * (1.0 + 2.4 * uFrost);
    vec3 sum = behind * 2.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float a = fi * 2.39996;
      float rr = fr * sqrt((fi + 0.5) / 6.0);
      sum += waves(view + vec2(cos(a), sin(a)) * rr);
    }
    behind = sum / 8.0;
  }
  if (uSceneOn > 0.5 && uOverlay < 0.5 && uFrost < 0.5) {
    // the lens bends what lies under it (text, icons, colours), sharp, at the same bent coordinates as the waves
    // what lies under glass is soft, as in Apple's clip: the text beneath is seen blurred, never sharp
    vec4 sc = texture2D(uS, view / uView) * 0.28;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854;
      sc += texture2D(uS, (view + vec2(cos(a), sin(a)) * 2.8) / uView) * 0.09;
    }
    behind = behind * (1.0 - sc.a) + sc.rgb;
  }
  if (uOverlay < 0.5) over(behind, mix(1.0, 0.3, uNest));

  if (uOverlay < 0.5) over(vec3(1.0), (0.085 + 0.5 * uFrost + 0.5 * uHiCon) * (1.0 - uFlip));
  if (uOverlay < 0.5) over(vec3(0.04, 0.045, 0.06), 0.34 * uFlip);

  // Tint: coloured glass. Over a bright ground the tone is bright and vivid, over a dark ground deeper, and the
  // ground still shows through, so the control keeps the character of glass instead of a flat fill.
  if (uTint.a > 0.0 && uOverlay < 0.5) {
    float lum = dot(behind, vec3(0.299, 0.587, 0.114));
    vec3 tone = clamp(uTint.rgb * mix(0.6, 1.12, lum) + vec3(0.05) * lum, 0.0, 1.0);
    over(tone, uTint.a * 0.84);
  }

  over(vec3(1.0), lit * (0.9 * exp(-depth / 1.1) + 0.10 * exp(-depth / 3.0)));

  // No fixed light: the border shines only where a wave of light in the background runs past it.
  float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
  over(vec3(0.50, 0.51, 0.54), rim * 0.08);
  over(vec3(1.0), rim * (0.12 + 0.88 * lit));
  if (uOverlay < 0.5) {
    // the glossy border takes on the colours of the nearest things, drawn over the rim itself
    vec4 rf = reflectNear(s, n, depth);
    over(rf.rgb, rf.a);
  }

  float gd = dot(f / vec2(h * 1.1, h * 0.82), f / vec2(h * 1.1, h * 0.82));
  float glow = uHover / ((1.0 + gd * 1.3) * (1.0 + gd * 1.3));
  over(vec3(1.0), 0.32 * glow);
  over(vec3(1.0), amount * (0.04 + 0.7 * near) + nb * 0.2);
  // Increased Contrast: a crisp dark outline on the light piece
  over(vec3(0.07, 0.08, 0.12), uHiCon * exp(-pow((depth - 0.9) / 0.8, 2.0)));

  gl_FragColor = (acc * inside + vec4(shade * shadow + spill + halo, shadow + spill + halo)) * uFade;
}
`;

// The demo modal's own glass (initServiceModal, the "lens" style), ported line for line: used by every
// card, table panel and modal sheet. uSoft is a well blurred copy of the waves, as in the demo.
const SHEET_FRAG = `
precision highp float;
uniform sampler2D uW, uSoft, uP, uS;
uniform vec2 uView, uC, uHalf, uPull, uGrab, uScale, uMouse;
uniform float uSceneOn, uDpr, uRad, uSlosh, uHover, uPress, uSolid, uOverlay, uFade, uFrost, uHiCon;
uniform vec3 uSrc;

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
vec2 uvp(vec2 p) { vec2 t = clamp(p / uView, 0.001, 0.999); return vec2(t.x, 1.0 - t.y); }
${REFLECT_GLSL}
void main() {
  vec2 p = vec2(gl_FragCoord.x / uDpr, uView.y - gl_FragCoord.y / uDpr);
  float d = shape(p);
  float inside = 1.0 - smoothstep(-0.7, 0.7, d);

  float hs = clamp(min(uHalf.x, uHalf.y), 8.0, 60.0);
  // cards keep a light, steady shadow: hovering or holding one never grows it (modals keep theirs)
  float lift = uOverlay > 0.5 ? clamp(uHover * 0.6 + uPress, 0.0, 1.6) : 0.0;
  float sd = max(shape(p - vec2(0.0, hs * (0.30 + 0.16 * lift))), 0.0);
  float spread = hs * (0.62 + 0.22 * lift);
  float cd = max(shape(p - vec2(0.0, hs * 0.08)), 0.0);
  float below = smoothstep(uHalf.y * 0.2, uHalf.y + hs * 0.15, p.y - uC.y);
  float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                + 0.05 * exp(-cd * cd / (hs * hs * 0.02))) * below * (1.0 - inside)
               * mix(1.0, 0.72, smoothstep(30.0, 60.0, hs))
               * mix(0.45 * (1.0 - clamp(uPress * 1.6, 0.0, 1.0)), 1.0, uOverlay);

  float waveLit = 0.0;
  if (d < 40.0 && uOverlay < 0.5) {
    vec2 nn = normalize(vec2(shape(p + vec2(1.0, 0.0)) - shape(p - vec2(1.0, 0.0)),
                             shape(p + vec2(0.0, 1.0)) - shape(p - vec2(0.0, 1.0))) + 1e-5);
    vec2 tg = vec2(-nn.y, nn.x);
    vec2 far = p + nn * 95.0;
    float base = dot(texture2D(uW, uvp(far)).rgb + texture2D(uW, uvp(far + tg * 48.0)).rgb
                   + texture2D(uW, uvp(far - tg * 48.0)).rgb, vec3(0.111));
    float sum = 0.0, wsum = 0.0;
    for (int k = 0; k < 6; k++) {
      float dist = 3.0 + 12.5 * float(k);
      float w = exp(-dist / 26.0);
      for (int j = -1; j <= 1; j++) {
        vec2 q = p + nn * (dist + max(-d, 0.0)) + tg * float(j) * 16.0;
        sum += max(dot(texture2D(uW, uvp(q)).rgb, vec3(0.333)) - base, 0.0) * w;
        wsum += w;
      }
    }
    waveLit = clamp(sum / wsum * 30.0, 0.0, 1.0);
  }
  float halo = waveLit * 0.3 * exp(-max(d, 0.0) / 3.5) * (1.0 - inside);
  vec2 m = p - uC - uMouse;
  float near = 1.0 - smoothstep(26.0, 130.0 + uPress * (uHalf.x + uHalf.y) * 0.55, length(m));
  float nb = uSrc.z * exp(-length(p - uSrc.xy) / 150.0);
  float spill = (uPress * 0.3 * near + nb * 0.14) * exp(-max(d, 0.0) / 18.0) * (1.0 - inside);
  vec4 outside = vec4(vec3(0.10, 0.10, 0.12) * shadow + spill + halo, shadow + spill + halo);
  if (inside <= 0.0) { gl_FragColor = outside * uFade; return; }

  vec2 n = normalize(vec2(shape(p + vec2(1.0, 0.0)) - d, shape(p + vec2(0.0, 1.0)) - d) + 1e-5);
  float depth = max(-d, 0.0);
  float band = clamp(min(uHalf.x, uHalf.y) * 0.55, 14.0, 52.0);
  float edge = 1.0 - smoothstep(0.0, band, depth);
  float curve = edge * edge;
  vec2 q = (p - uC) / uHalf;

  if (uOverlay > 0.5) {
    // A modal's body is a CSS blur of the page (the page is not a texture), so only the demo's edges are
    // drawn here, on top: the rim, the gloss bands, the shade under the rim and the light of a touch.
    vec4 acc = vec4(0.0);
    vec3 ink = vec3(0.0);
    float a = 0.0;
    float shadeA = curve * 0.10 * smoothstep(-0.3, 1.0, n.y);
    float toward0 = dot(n, normalize(vec2(-0.55, -0.83)));
    float spec0 = pow(max(toward0, 0.0), 4.0) + 0.75 * pow(max(-toward0, 0.0), 4.0);
    float rim0 = exp(-pow((depth - 1.1) / 1.3, 2.0));
    float greyA = rim0 * 0.25 * (1.0 - spec0);
    float whiteA = rim0 * (0.55 + 0.45 * spec0)
                 + exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.08 + 0.30 * spec0) * 0.6
                 + 0.12 * exp(-pow((depth - band * 0.24) / (band * 0.18), 2.0)) * smoothstep(0.1, 1.0, n.y)
                 + 0.06 * exp(-pow((depth - 3.5) / 2.5, 2.0)) * smoothstep(0.1, 1.0, -n.y)
                 + uHover * 0.10 * exp(-dot(m, m) / 1600.0)
                 + uPress * (0.02 + 0.40 * near) + nb * 0.08
                 + uHiCon * 0.5 * rim0;
    whiteA = clamp(whiteA, 0.0, 1.0);
    vec3 c = vec3(0.55, 0.56, 0.60) * shadeA + vec3(0.50, 0.51, 0.54) * greyA * (1.0 - whiteA) + vec3(1.0) * whiteA;
    a = clamp(shadeA + greyA + whiteA, 0.0, 1.0);
    vec4 edgeOnly = vec4(c * (1.0 - 0.0), a);
    gl_FragColor = (edgeOnly * inside + outside * (1.0 - inside)) * uFade;
    return;
  }

  float zoom = mix(0.62, 0.86, smoothstep(30.0, 120.0, min(uHalf.x, uHalf.y)));
  // no bending zone at the rim: the whole piece is magnified evenly
  vec2 s = uC + (p - uC) * zoom;
  // the background is seen through the glass as sharply as everything else on the page (a modal keeps its soft copy)
  vec3 col = uOverlay > 0.5 ? texture2D(uSoft, uvp(s)).rgb : texture2D(uW, uvp(s)).rgb;
  col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.15), 0.0, 1.0);
  if (uSceneOn > 0.5 && uOverlay < 0.5 && uFrost < 0.5) {
    // the lens magnifies the middle and bends the rim: what lies under the piece is seen through it, sharp
    vec4 sc = texture2D(uS, s / uView);
    col = col * (1.0 - sc.a) + sc.rgb;
  }
  col = mix(col, vec3(1.0), 0.03 + 0.02 * uSolid + 0.55 * uFrost + 0.5 * uHiCon);
  col = mix(col, vec3(1.0), waveLit * (0.9 * exp(-depth / 1.1) + 0.10 * exp(-depth / 3.0)));

  // No fixed light: the border shines only where a wave of light in the background runs past it, and the shine
  // travels along the border as the wave moves. A faint edge keeps the border defined where no wave is near.
  float shine = waveLit;
  float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
  col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.08);
  col = mix(col, vec3(1.0), rim * (0.12 + 0.88 * shine));

  col = mix(col, vec3(1.0), uHover * 0.22 * exp(-dot(m, m) / 1600.0));
  col = mix(col, vec3(1.0), uPress * (0.04 + 0.7 * near) + nb * 0.14);
  col = mix(col, vec3(0.07, 0.08, 0.12), uHiCon * exp(-pow((depth - 0.9) / 0.8, 2.0)));
  {
    // the glossy border takes on the colours of the nearest things, drawn over the rim itself
    vec4 rf = reflectNear(p, n, depth);
    col = mix(col, rf.rgb, rf.a);
  }

  gl_FragColor = (vec4(clamp(col, 0.0, 1.0), 1.0) * inside + outside * (1.0 - inside)) * uFade;
}
`;

const SOFT_FRAG = `
precision mediump float;
uniform sampler2D uSrc;
uniform vec2 uTexel, uSize;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture2D(uSrc, uv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture2D(uSrc, uv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture2D(uSrc, uv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture2D(uSrc, uv + uTexel * vec2( 1.0,  1.0)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
    const sh = gl.createShader(type) as WebGLShader;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);

    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(sh));
    }

    return sh;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
    const p = gl.createProgram() as WebGLProgram;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);

    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

export default class GlassEngine {
    private gl: WebGLRenderingContext;
    private items: Item[] = [];
    private lookup = new Map<HTMLElement, Item>();
    private raf = 0;
    private last: number | null = null;
    private elapsed = 0;
    private dirty = true;
    private observer!: MutationObserver;
    private scanTimer = 0;
    private pointer = { x: 800, y: 450, s: 0 };
    private target = { x: 800, y: 450, s: 0 };
    private cursor = { x: -9999, y: -9999, down: false };
    private view = { w: 1, h: 1, dpr: 1 };
    private wave!: {
        prog: WebGLProgram;
        buf: WebGLBuffer;
        count: number;
        uRes: WebGLUniformLocation | null;
        uTime: WebGLUniformLocation | null;
        uPointer: WebGLUniformLocation | null;
        locs: [number, number];
        tex: WebGLTexture;
    };
    /** a small picture of the pieces on the page (their colours and parts), which glass rims reflect */
    private raised = new Map<HTMLElement, { z: string; pos: string }>();
    /** the scene a piece's lens bends: what lies under it, without its own contents */
    private lens!: {
        tex: WebGLTexture;
        canvas: HTMLCanvasElement;
        ctx: CanvasRenderingContext2D;
    };
    private pendingHoles = new Map<
        Item,
        { x: number; y: number; w: number; h: number; r: number }[]
    >();
    private holed = new Set<Item>();
    /** the page's own text that lies under a held card: it is cut out there, so only the lens's copy is seen */
    private pageHoles = new Map<
        HTMLElement,
        { x: number; y: number; w: number; h: number; r: number }[]
    >();
    private pageHoled = new Set<HTMLElement>();
    private pageSpots?: PageSpot[];
    private pageSpotsAt = 0;
    /** when the page last changed (content, fonts, size); marks read before this are out of date */
    private marksStaleAt = 0;
    private proxy!: {
        tex: WebGLTexture;
        canvas: HTMLCanvasElement;
        ctx: CanvasRenderingContext2D;
    };
    private blit!: {
        prog: WebGLProgram;
        uW: WebGLUniformLocation | null;
        uSize: WebGLUniformLocation | null;
    };
    private glass!: {
        prog: WebGLProgram;
        u: Record<string, WebGLUniformLocation | null>;
    };
    private sheetGl!: {
        prog: WebGLProgram;
        u: Record<string, WebGLUniformLocation | null>;
    };
    private soft!: {
        prog: WebGLProgram;
        uSrc: WebGLUniformLocation | null;
        uTexel: WebGLUniformLocation | null;
        uSize: WebGLUniformLocation | null;
        texA: WebGLTexture;
        fboA: WebGLFramebuffer;
        texB: WebGLTexture;
        fboB: WebGLFramebuffer;
        wA: number;
        hA: number;
        wB: number;
        hB: number;
    };
    private quad!: WebGLBuffer;
    private fbo!: WebGLFramebuffer;
    private target2!: WebGLTexture;
    private listeners: Array<() => void> = [];
    private lastClip = '';
    private waveW = 1;
    private waveH = 1;
    private lastActivity = 0;
    private anyAwake = false;
    private frame = 0;
    /** the system's accessibility settings, which change how the glass is drawn and how much it moves */
    private a11y = { motion: false, frost: false, contrast: false };
    /** the strongest touch on any piece: its neighbours pick up some of its light */
    private lightSrc = { x: 0, y: 0, z: 0, item: null as Item | null };
    private hit = { x: -1, y: -1, raw: null as Element | null, at: 0 };

    static create(
        canvas: HTMLCanvasElement,
        overlay = false,
        root: HTMLElement = document.body,
    ): GlassEngine | null {
        const gl = canvas.getContext('webgl', {
            antialias: false,
            alpha: overlay,
            premultipliedAlpha: true,
        }) as WebGLRenderingContext | null;

        if (!gl) {
            return null;
        }

        const engine = new GlassEngine(canvas, gl, overlay, root);

        return engine.ok ? engine : null;
    }

    ok = false;

    private constructor(
        private canvas: HTMLCanvasElement,
        gl: WebGLRenderingContext,
        private overlay: boolean,
        private root: HTMLElement,
    ) {
        this.gl = gl;
        const src = buildWaveSources();
        const waveProg = program(gl, src.vertexSrc, src.fragmentSrc);
        const blitProg = program(gl, VERT, BLIT);
        const glassProg = program(gl, GLASS_VERT, GLASS_FRAG);
        const sheetProg = program(gl, GLASS_VERT, SHEET_FRAG);
        const softProg = program(gl, VERT, SOFT_FRAG);

        if (!waveProg || !blitProg || !glassProg || !sheetProg || !softProg) {
            return;
        }

        // wave pass: the artwork strip and its colour field, drawn into a texture
        const buf = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, src.strip, gl.STATIC_DRAW);
        const tex = gl.createTexture() as WebGLTexture;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGB,
            src.MAP_W,
            src.MAP_H,
            0,
            gl.RGB,
            gl.UNSIGNED_BYTE,
            src.colors,
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        this.wave = {
            prog: waveProg,
            buf,
            count: (src.COLUMNS + 1) * 2,
            uRes: gl.getUniformLocation(waveProg, 'uRes'),
            uTime: gl.getUniformLocation(waveProg, 'uTime'),
            uPointer: gl.getUniformLocation(waveProg, 'uPointer'),
            locs: [
                gl.getAttribLocation(waveProg, 'p'),
                gl.getAttribLocation(waveProg, 'curve'),
            ],
            tex,
        };
        this.blit = {
            prog: blitProg,
            uW: gl.getUniformLocation(blitProg, 'uW'),
            uSize: gl.getUniformLocation(blitProg, 'uSize'),
        };
        const u: Record<string, WebGLUniformLocation | null> = {};

        for (const n of [
            'uW',
            'uP',
            'uS',
            'uSceneOn',
            'uView',
            'uBox0',
            'uBox1',
            'uCenter',
            'uHalf',
            'uMouse',
            'uRad',
            'uDpr',
            'uHover',
            'uPress',
            'uNest',
            'uKind',
            'uOverlay',
            'uPull',
            'uGrab',
            'uBody',
            'uScale',
            'uSlosh',
            'uDeform',
            'uFade',
            'uFrost',
            'uHiCon',
            'uSrc',
            'uTint',
            'uShadowK',
            'uFlip',
        ]) {
            u[n] = gl.getUniformLocation(glassProg, n);
        }

        this.glass = { prog: glassProg, u };
        const su: Record<string, WebGLUniformLocation | null> = {};

        for (const n of [
            'uW',
            'uP',
            'uS',
            'uSceneOn',
            'uSoft',
            'uView',
            'uBox0',
            'uBox1',
            'uC',
            'uHalf',
            'uPull',
            'uGrab',
            'uScale',
            'uMouse',
            'uDpr',
            'uRad',
            'uSlosh',
            'uHover',
            'uPress',
            'uSolid',
            'uOverlay',
            'uFade',
            'uFrost',
            'uHiCon',
            'uSrc',
        ]) {
            su[n] = gl.getUniformLocation(sheetProg, n);
        }

        this.sheetGl = { prog: sheetProg, u: su };
        this.soft = {
            prog: softProg,
            uSrc: gl.getUniformLocation(softProg, 'uSrc'),
            uTexel: gl.getUniformLocation(softProg, 'uTexel'),
            uSize: gl.getUniformLocation(softProg, 'uSize'),
            texA: gl.createTexture() as WebGLTexture,
            fboA: gl.createFramebuffer() as WebGLFramebuffer,
            texB: gl.createTexture() as WebGLTexture,
            fboB: gl.createFramebuffer() as WebGLFramebuffer,
            wA: 1,
            hA: 1,
            wB: 1,
            hB: 1,
        };
        this.quad = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
        );

        // offscreen target for the waves
        this.target2 = gl.createTexture() as WebGLTexture;
        this.fbo = gl.createFramebuffer() as WebGLFramebuffer;

        const pcanvas = document.createElement('canvas');
        pcanvas.width = pcanvas.height = 2;
        const ptex = gl.createTexture() as WebGLTexture;
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, ptex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([0, 0, 0, 0]),
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        const lcanvas = document.createElement('canvas');
        lcanvas.width = lcanvas.height = 2;
        const ltex = gl.createTexture() as WebGLTexture;
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, ltex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([0, 0, 0, 0]),
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        this.lens = {
            tex: ltex,
            canvas: lcanvas,
            ctx: lcanvas.getContext('2d') as CanvasRenderingContext2D,
        };
        gl.activeTexture(gl.TEXTURE0);
        this.proxy = {
            tex: ptex,
            canvas: pcanvas,
            ctx: pcanvas.getContext('2d') as CanvasRenderingContext2D,
        };
        this.observer = new MutationObserver((mutations) => {
            // the page changed: what the glass reflects has to be read again
            this.marksStaleAt = performance.now();

            // a modal that has just been added is picked up at once, before it is first painted, so it can
            // start as a small bead and bloom instead of flashing at full size
            if (
                this.overlay &&
                mutations.some((m) =>
                    [...m.addedNodes].some(
                        (n) =>
                            n instanceof HTMLElement &&
                            (n.matches(MODAL) || !!n.querySelector(MODAL)),
                    ),
                )
            ) {
                clearTimeout(this.scanTimer);
                this.scan();

                return;
            }

            this.queueScan();
        });
        this.ok = true;
    }

    start() {
        this.resize();
        this.scan();

        if (!this.overlay) {
            document.documentElement.classList.add('cms-gl');
        }

        this.observer.observe(this.root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'disabled', 'hidden'],
        });

        const on = (
            t: EventTarget,
            type: string,
            fn: (e: never) => void,
            opts?: AddEventListenerOptions,
        ) => {
            t.addEventListener(type, fn as EventListener, opts);
            this.listeners.push(() =>
                t.removeEventListener(type, fn as EventListener, opts),
            );
        };
        on(window, 'resize', () => {
            this.marksStaleAt = performance.now();
            this.resize();
        });

        // Reduce Motion, Reduce Transparency and Increase Contrast follow the system settings, live
        for (const [key, query] of [
            ['motion', '(prefers-reduced-motion: reduce)'],
            ['frost', '(prefers-reduced-transparency: reduce)'],
            ['contrast', '(prefers-contrast: more)'],
        ] as const) {
            const mq = window.matchMedia(query);
            const apply = () => {
                this.a11y[key] = mq.matches;
                this.dirty = true;
            };
            apply();
            mq.addEventListener('change', apply);
            this.listeners.push(() => mq.removeEventListener('change', apply));
        }

        // the page's layout settles after load (grids reflow, images arrive): read what it holds again
        if (typeof ResizeObserver !== 'undefined') {
            const layout = new ResizeObserver(() => {
                this.marksStaleAt = performance.now();
                this.dirty = true;
            });
            layout.observe(document.body);
            this.listeners.push(() => layout.disconnect());
        }

        // text wraps again once the page font has loaded
        if (document.fonts) {
            on(document.fonts as unknown as EventTarget, 'loadingdone', () => {
                this.marksStaleAt = performance.now();
                this.dirty = true;
            });
            void document.fonts.ready.then(() => {
                this.marksStaleAt = performance.now();
                this.dirty = true;
            });
        }

        on(window, 'scroll', () => (this.dirty = true), {
            capture: true,
            passive: true,
        });
        on(
            window,
            'pointermove',
            ((e: PointerEvent) => this.onMove(e)) as never,
            { passive: true },
        );
        on(
            window,
            'pointerdown',
            ((e: PointerEvent) => {
                this.onMove(e);
                this.cursor.down = true;

                if (e.button !== 0) {
                    return;
                }

                const item = this.itemAt(e.target as HTMLElement | null);

                // as in the modal: pressing a control inside the sheet does not drag the sheet, and neither
                // does grabbing its scrollbar
                if (
                    item &&
                    !(item.sheet && this.isControlOrScrollbar(item, e))
                ) {
                    this.press(item, e);
                }
            }) as never,
            { passive: true, capture: true },
        );
        on(
            window,
            'pointerup',
            ((e: PointerEvent) => {
                this.cursor.down = false;
                this.release(e);
            }) as never,
            { passive: true, capture: true },
        );
        on(
            window,
            'pointercancel',
            ((e: PointerEvent) => {
                this.cursor.down = false;
                this.release(e);
            }) as never,
            { passive: true },
        );
        // the last control pressed is where a modal that opens next blooms from
        on(
            window,
            'pointerdown',
            ((e: PointerEvent) => this.rememberTrigger(e)) as never,
            { capture: true, passive: true },
        );
        on(
            window,
            'keydown',
            ((e: KeyboardEvent) => {
                if (e.key !== ' ' && e.key !== 'Enter') {
                    return;
                }

                this.rememberTrigger(e);

                if (e.repeat) {
                    return;
                }

                // Space and Enter press a glass control just as a pointer does (as in the demo)
                const el = (e.target as HTMLElement | null)?.closest?.(
                    '[data-gl="ctl"], [data-gl-ov="ctl"]',
                ) as HTMLElement | null;
                const item = el && this.lookup.get(el);

                if (item?.draggable) {
                    this.pressKey(item);
                }
            }) as never,
            { capture: true },
        );
        on(
            window,
            'keyup',
            ((e: KeyboardEvent) => {
                const a = this.active;

                if (
                    (e.key === ' ' || e.key === 'Enter') &&
                    a?.st.down &&
                    a.st.sx === 0 &&
                    a.st.sy === 0
                ) {
                    a.st.down = false;
                    a.S.squash.v -= 0.5;
                    this.active = null;
                }
            }) as never,
            { capture: true },
        );
        // dragging a card must not also select its text (a plain press and double-click still can)
        on(document, 'selectstart', ((e: Event) => {
            const a = this.active;

            if (
                a?.st.down &&
                a.sheet &&
                Math.hypot(a.st.mx - a.st.sx, a.st.my - a.st.sy) > 2
            ) {
                e.preventDefault();
            }
        }) as never);
        // a drag that ended well outside the control cancels its click, as on iOS
        on(
            window,
            'click',
            ((e: MouseEvent) => {
                const item = this.itemAt(e.target as HTMLElement | null);

                if (item?.st.cancelled && e.detail !== 0) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                }

                if (item) {
                    item.st.cancelled = false;
                }
            }) as never,
            { capture: true },
        );
        on(window, 'dragstart', ((e: DragEvent) => {
            // never the browser's own link/image drag while a glass control or card is being held
            if (
                this.active?.st.down ||
                (e.target as HTMLElement | null)?.closest?.(
                    '[data-gl="ctl"], [data-gl-ov="ctl"], [data-gl-sheet]',
                )
            ) {
                e.preventDefault();
            }
        }) as never);
        on(document.documentElement, 'pointerleave', (() => {
            this.target.s = 0;
            this.cursor.x = this.cursor.y = -9999;
        }) as never);
        on(this.canvas, 'webglcontextlost', ((e: Event) => {
            e.preventDefault();
            cancelAnimationFrame(this.raf);
        }) as never);
        on(this.canvas, 'webglcontextrestored', (() =>
            window.location.reload()) as never);
        this.raf = requestAnimationFrame((t) => this.loop(t));
    }

    destroy() {
        cancelAnimationFrame(this.raf);
        this.pageHoled.forEach((e) => e.style.removeProperty('clip-path'));
        this.pageHoled.clear();
        this.pageHoles.clear();
        clearTimeout(this.scanTimer);
        this.observer?.disconnect();
        this.listeners.forEach((f) => f());
        this.listeners = [];
        this.items.forEach((i) => this.untag(i.el));
        this.items = [];
        this.lookup.clear();

        if (!this.overlay) {
            document.documentElement.classList.remove('cms-gl');
        }
    }

    private active: Item | null = null;

    /**
     * The control or sheet a press belongs to: the nearest glass ancestor that is a control or a card. Small
     * glass parts inside a card (chips, rows, cells) do not take the press, so a table or card is always
     * handled as the one sheet it is.
     */
    private itemAt(target: HTMLElement | null): Item | undefined {
        for (let n = target; n; n = n.parentElement) {
            if (n.hasAttribute('data-gl') || n.hasAttribute('data-gl-ov')) {
                const item = this.lookup.get(n);

                if (item && (item.kind === 'ctl' || item.sheet)) {
                    return item;
                }
            }
        }

        return undefined;
    }
    /** the control that was pressed last: a modal that opens soon after blooms out of it */
    private trigger: {
        cx: number;
        cy: number;
        w: number;
        h: number;
        at: number;
    } | null = null;

    private rememberTrigger(e: Event) {
        const t = (e.target as HTMLElement | null)?.closest?.(
            "button, a, [role='button']",
        ) as HTMLElement | null;

        if (t) {
            const r = t.getBoundingClientRect();
            this.trigger = {
                cx: r.left + r.width / 2,
                cy: r.top + r.height / 2,
                w: r.width,
                h: r.height,
                at: performance.now(),
            };
        }
    }

    private beginEnter(item: Item, r: DOMRect) {
        void r;
        // The modal materialises where it stands: the glass is there first, slightly flattened, and settles round;
        // its contents come through the glass magnified and soft, then shrink and sharpen into place. It never
        // slides or grows out of a control.
        item.enter = {
            x: sp(),
            y: sp(),
            w: { x: 0.97, v: 0 },
            h: { x: 0.9, v: 0 },
            show: { x: 0, v: 0 },
            since: 0,
            kicked: true,
        };
        this.contentOrigin = new WeakMap();
        item.el.style.setProperty('scale', '0.97 0.9');
        item.dom.sx = 0.97;
        item.dom.sy = 0.9;
        item.dom.on = true;
        this.shapeContents(item.el, 0, 1.0);
    }

    /**
     * How the contents of a modal show through its glass. `shown` is 0 (not there) to 1 (clear); `lens` is 0 to 1,
     * how much the glass still magnifies them (they are drawn larger and stretched about the middle of the modal).
     */
    /** how much of the glass of the pieces inside a fading modal is still shown (this frame, and the next) */
    private leaveFade = 1;
    private leaveFadeNext = 1;

    private contentOrigin = new WeakMap<HTMLElement, string>();

    private shapeContents(el: HTMLElement, shown: number, lens: number) {
        const a = Math.min(Math.max(shown, 0), 1);
        const l = Math.min(Math.max(lens, 0), 1);

        for (const child of Array.from(el.children) as HTMLElement[]) {
            if (a >= 0.999 && l <= 0.001) {
                child.style.removeProperty('opacity');
                child.style.removeProperty('filter');
                child.style.removeProperty('transform');
                child.style.removeProperty('transform-origin');
                continue;
            }

            let origin = this.contentOrigin.get(child);

            if (!origin) {
                // read once, before anything is moved: the middle of the modal, in this child's own terms
                const box = el.getBoundingClientRect();
                const r = child.getBoundingClientRect();
                origin = `${(box.left + box.width / 2 - r.left).toFixed(1)}px ${(box.top + box.height / 2 - r.top).toFixed(1)}px`;
                this.contentOrigin.set(child, origin);
            }

            const sx = 1 + 0.5 * l * l;
            const sy = 1 + 0.9 * l * l;
            child.style.setProperty('opacity', a.toFixed(3));
            child.style.setProperty('filter', `blur(${(l * 7).toFixed(2)}px)`);
            child.style.setProperty('transform-origin', origin);
            child.style.setProperty(
                'transform',
                `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
            );
        }
    }

    private pressKey(item: Item) {
        const { st, S } = item;
        st.down = true;
        st.mx = st.my = st.sx = st.sy = 0;
        st.tapUntil = performance.now() + 260;
        st.cancelled = false;
        S.squash.v += 0.5;
        this.active = item;
    }

    private isControlOrScrollbar(item: Item, e: PointerEvent) {
        const target = e.target as HTMLElement;

        // an interactive element INSIDE the card; a card that is itself a link or button still drags
        for (
            let n: HTMLElement | null = target;
            n && n !== item.el;
            n = n.parentElement
        ) {
            if (
                n.matches(
                    "button, a, input, textarea, select, label, summary, [role='button'], [contenteditable='true']",
                )
            ) {
                return true;
            }
        }

        // grabbing a scrollbar of the card must scroll, not drag
        const el = item.el;
        const r = el.getBoundingClientRect();

        return (
            (el.scrollHeight > el.clientHeight + 1 &&
                e.clientX > r.left + el.clientLeft + el.clientWidth) ||
            (el.scrollWidth > el.clientWidth + 1 &&
                e.clientY > r.top + el.clientTop + el.clientHeight)
        );
    }

    private press(item: Item, e: PointerEvent) {
        const { st, S, base } = item;
        st.down = true;
        st.id = e.pointerId;
        st.mx = e.clientX - base.cx;
        st.my = e.clientY - base.cy;
        st.sx = st.mx;
        st.sy = st.my;
        st.tapUntil = performance.now() + 260; // even a quick tap shows the full response
        st.cancelled = false;
        S.squash.v += 0.5;
        S.slosh.v += (st.sx / Math.max(base.w, 1)) * 1.4;
        this.active = item;

        if (item.draggable && e.pointerType !== 'touch') {
            try {
                item.el.setPointerCapture(e.pointerId);
            } catch {
                // the pointer may already be gone
            }
        }
    }

    private release(e: PointerEvent) {
        const item = this.active;

        if (!item || !item.st.down) {
            return;
        }

        const { st, S, base } = item;
        st.mx = e.clientX - base.cx;
        st.my = e.clientY - base.cy;
        st.cancelled =
            Math.abs(st.mx) > base.w / 2 + 20 ||
            Math.abs(st.my) > base.h / 2 + 20;

        if (item.sheet && Math.hypot(st.mx - st.sx, st.my - st.sy) > 12) {
            st.cancelled = true; // a drag only plays with the card; it is not a click
        }

        st.down = false;
        st.id = null;
        const h = base.h;
        const px = (S.pullX.x + S.bodyX.x) / h;
        const py = (S.pullY.x + S.bodyY.x * 2) / h;

        // after a drag the springs swing free from where it was held; a plain tap keeps its small bounce
        if (item.sheet) {
            // the modal: it swings free once it has been pulled more than a few pixels
            if (Math.hypot(S.pullX.x + S.bodyX.x, S.pullY.x + S.bodyY.x) > 6) {
                st.wobbleFrom = performance.now();
            }
        } else if (Math.hypot(px, py) > 0.08) {
            st.wobbleFrom = performance.now();
        } else {
            S.squash.v -= 0.5;
        }

        this.active = null;
    }

    private onMove(e: PointerEvent) {
        this.cursor.x = e.clientX;
        this.cursor.y = e.clientY;
        this.lastActivity = performance.now();

        if (this.active?.st.down) {
            this.active.st.mx = e.clientX - this.active.base.cx;
            this.active.st.my = e.clientY - this.active.base.cy;
        }

        const sc = Math.max(this.view.w / 1600, this.view.h / 900);
        this.target.x = (e.clientX - (this.view.w - 1600 * sc) / 2) / sc;
        this.target.y = (e.clientY - (this.view.h - 900 * sc) / 2) / sc;
        this.target.s = 1;

        if (this.pointer.s < 0.01) {
            this.pointer.x = this.target.x;
            this.pointer.y = this.target.y;
        }
    }

    private resize() {
        const { gl } = this;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(
            window.devicePixelRatio || 1,
            1.25,
            Math.sqrt(600000 / (w * h || 1)),
        );
        this.view = { w, h, dpr };
        const pw = Math.max(1, Math.round(w * dpr));
        const ph = Math.max(1, Math.round(h * dpr));
        this.canvas.width = pw;
        this.canvas.height = ph;
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
        // the waves are soft, so they are drawn at a smaller size and stretched: much cheaper per frame
        this.waveW = Math.max(1, Math.round(pw * WAVE_SCALE));
        this.waveH = Math.max(1, Math.round(ph * WAVE_SCALE));
        gl.bindTexture(gl.TEXTURE_2D, this.target2);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            this.waveW,
            this.waveH,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
        );

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ]) {
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            this.target2,
            0,
        );
        // the blurred copies of the waves the sheet glass looks through (each a quarter of the one before)
        const so = this.soft;
        so.wA = Math.max(2, Math.round(this.waveW / 4));
        so.hA = Math.max(2, Math.round(this.waveH / 4));
        so.wB = Math.max(2, Math.round(so.wA / 4));
        so.hB = Math.max(2, Math.round(so.hA / 4));

        for (const [tex, fbo, tw, th] of [
            [so.texA, so.fboA, so.wA, so.hA],
            [so.texB, so.fboB, so.wB, so.hB],
        ] as const) {
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                tw,
                th,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                null,
            );

            for (const [k, v] of [
                [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
                [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
                [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
            ]) {
                gl.texParameteri(gl.TEXTURE_2D, k, v);
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(
                gl.FRAMEBUFFER,
                gl.COLOR_ATTACHMENT0,
                gl.TEXTURE_2D,
                tex,
                0,
            );
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.dirty = true;
    }

    // ---- which elements are glass ----
    private queueScan() {
        clearTimeout(this.scanTimer);
        // not while a card is being held, and never more often than needed: a scan reads every candidate's style
        this.scanTimer = window.setTimeout(
            () => (this.active ? this.queueScan() : this.scan()),
            this.active ? 300 : 150,
        );
    }

    /**
     * The lines of a text node, each with the box it occupies, so every line can be drawn in its own place.
     * The browser's own line boxes decide how many lines there are; each character is then given to the line
     * it sits on, so the text of a line is always exactly what the page shows on it.
     */
    private textLines(
        t: Text,
        range: Range,
    ): { text: string; rect: DOMRect }[] {
        const str = t.textContent ?? '';
        range.selectNodeContents(t);

        // the browser's line boxes, merged when they sit on the same line
        const lines: {
            top: number;
            bottom: number;
            left: number;
            right: number;
        }[] = [];

        for (const r of Array.from(range.getClientRects())) {
            if (r.width < 0.5 || r.height < 0.5) {
                continue;
            }

            const mid = (r.top + r.bottom) / 2;
            const hit = lines.find(
                (l) =>
                    mid > l.top - r.height * 0.1 &&
                    mid < l.bottom + r.height * 0.1,
            );

            if (hit) {
                hit.top = Math.min(hit.top, r.top);
                hit.bottom = Math.max(hit.bottom, r.bottom);
                hit.left = Math.min(hit.left, r.left);
                hit.right = Math.max(hit.right, r.right);
            } else {
                lines.push({
                    top: r.top,
                    bottom: r.bottom,
                    left: r.left,
                    right: r.right,
                });
            }
        }

        if (lines.length === 0) {
            return [];
        }

        const box = (l: (typeof lines)[number]) =>
            new DOMRect(l.left, l.top, l.right - l.left, l.bottom - l.top);

        if (lines.length === 1) {
            return [{ text: str, rect: box(lines[0]) }];
        }

        // several lines: every visible character belongs to the line whose box holds its centre
        lines.sort((x, y) => x.top - y.top);
        const parts: string[] = lines.map(() => '');
        const limit = Math.min(str.length, 1500);
        let current = 0;

        for (let i = 0; i < limit; i++) {
            if (/\s/.test(str[i])) {
                if (parts[current] !== '') {
                    parts[current] += ' ';
                }

                continue;
            }

            range.setStart(t, i);
            range.setEnd(t, i + 1);
            const cr = range.getBoundingClientRect();

            if (cr.width === 0 && cr.height === 0) {
                continue;
            }

            const mid = (cr.top + cr.bottom) / 2;
            let best = current;
            let bestDist = Infinity;

            lines.forEach((l, k) => {
                const d = Math.abs(mid - (l.top + l.bottom) / 2);

                if (d < bestDist) {
                    bestDist = d;
                    best = k;
                }
            });
            current = best;
            parts[current] += str[i];
        }

        return lines.map((l, k) => ({ text: parts[k], rect: box(l) }));
    }

    /** Whether an element is really on screen (not hidden, not inside a collapsed section). */
    private isShown(el: Element): boolean {
        if (el.closest('details:not([open])') && !el.closest('summary')) {
            return false;
        }

        const e = el as Element & {
            checkVisibility?: (o?: { visibilityProperty?: boolean }) => boolean;
        };

        return e.checkVisibility
            ? e.checkVisibility({ visibilityProperty: true })
            : true;
    }

    /**
     * Everything visible inside a root, as marks: coloured areas (with their corner radius), icons (as the real
     * svg) and every line of text (as the real string in its real font and colour). This is what a glossy border
     * would literally mirror, so nothing is blurred, boosted or approximated by a bar.
     */
    private collectMarks(
        root: Element,
        belongs: (n: Element) => boolean,
        emit: (
            x: number,
            y: number,
            w: number,
            h: number,
            look: MarkLook,
        ) => void,
        skipBig: { w: number; h: number } | null,
    ) {
        const nodes = root.querySelectorAll<HTMLElement>('*');
        const limit = Math.min(nodes.length, 260);
        let svgs = 0;

        for (let i = 0; i < limit; i++) {
            const n = nodes[i];

            if (!belongs(n) || !this.isShown(n)) {
                continue;
            }

            const nr = n.getBoundingClientRect();

            if (nr.width < 2 || nr.height < 2) {
                continue;
            }

            if (
                skipBig &&
                nr.width > skipBig.w * 0.9 &&
                nr.height > skipBig.h * 0.9
            ) {
                continue;
            }

            const cs = getComputedStyle(n);

            if (n.tagName.toLowerCase() === 'svg') {
                if (svgs++ < 14) {
                    const clone = n.cloneNode(true) as SVGElement;
                    clone.setAttribute('width', String(nr.width));
                    clone.setAttribute('height', String(nr.height));
                    let xml = new XMLSerializer()
                        .serializeToString(clone)
                        .replace(/currentColor/g, cs.color);

                    if (!xml.includes('xmlns=')) {
                        xml = xml.replace(
                            '<svg',
                            '<svg xmlns="http://www.w3.org/2000/svg"',
                        );
                    }

                    emit(nr.left, nr.top, nr.width, nr.height, {
                        c: cs.color,
                        a: 1,
                        svg: xml,
                        el: n,
                    });
                }

                continue;
            }

            const ba = alphaOf(cs.backgroundColor);

            if (ba > 0.03) {
                emit(nr.left, nr.top, nr.width, nr.height, {
                    c: cs.backgroundColor,
                    a: ba,
                    el: n,
                    r: Math.min(
                        parseFloat(cs.borderTopLeftRadius) || 0,
                        nr.height / 2,
                    ),
                });
            }
        }

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        let lines = 0;

        while (walker.nextNode() && lines < 240) {
            const t = walker.currentNode as Text;
            const parent = t.parentElement;

            if (
                !parent ||
                !(t.textContent ?? '').trim() ||
                !belongs(parent) ||
                !this.isShown(parent)
            ) {
                continue;
            }

            const cs = getComputedStyle(parent);

            if (cs.visibility === 'hidden' || cs.display === 'none') {
                continue;
            }

            const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const upper = cs.textTransform === 'uppercase';

            for (const line of this.textLines(t, range)) {
                let text = line.text.replace(/\s+/g, ' ').trim();

                if (
                    text === '' ||
                    line.rect.width < 2 ||
                    line.rect.height < 2
                ) {
                    continue;
                }

                if (upper) {
                    text = text.toUpperCase();
                }

                emit(
                    line.rect.left,
                    line.rect.top,
                    line.rect.width,
                    line.rect.height,
                    {
                        c: cs.color,
                        a: 1,
                        t: text,
                        el: parent,
                        f: font,
                        ls:
                            cs.letterSpacing === 'normal'
                                ? undefined
                                : cs.letterSpacing,
                    },
                );
                lines++;
            }
        }
    }

    private captureSpots(item: Item, r: DOMRect): Spot[] {
        const spots: Spot[] = [];
        const sx = item.dom.sx || 1;
        const sy = item.dom.sy || 1;

        this.collectMarks(
            item.el,
            (n) => n.closest('[data-gl]') === item.el,
            (x, y, w, h, look) => {
                spots.push({
                    ...look,
                    dx: (x - r.left) / sx,
                    dy: (y - r.top) / sy,
                    dw: w / sx,
                    dh: h / sy,
                });
            },
            { w: r.width, h: r.height },
        );

        return spots;
    }

    /** Text and coloured areas of the page that sit outside every glass piece, in page coordinates. */
    private capturePage(): PageSpot[] {
        const root = document.querySelector('main') ?? document.body;
        const spots: PageSpot[] = [];
        const sx = window.scrollX;
        const sy = window.scrollY;

        this.collectMarks(
            root,
            (n) => !n.closest('[data-gl]'),
            (x, y, w, h, look) => {
                if (w <= window.innerWidth * 0.9) {
                    spots.push({ ...look, x: x + sx, y: y + sy, w, h });
                }
            },
            null,
        );

        return spots;
    }

    /**
     * Back to front: pieces at rest, then pieces that are only reacting (leaning, settling), and last the one
     * being held. A reacting neighbour must never be painted over the held piece, or its glass would cover the
     * held piece's border and everything the border reflects.
     */
    private paintOrder(): Item[] {
        const held = (i: Item) => i.el.hasAttribute('data-gl-lift');
        const own = (i: Item) => (held(i) ? 2 : i.dom.on ? 1 : 0);
        const rank = new Map<Item, number>();
        const depth = new Map<Item, number>();

        // A piece is painted at least as late as every glass piece it sits inside, and always after them: a card
        // that is reacting (the pointer is somewhere over it) must never be painted over the buttons it holds,
        // which would hide their glass.
        for (const item of this.items) {
            let r = own(item);
            let d = 0;

            for (
                let n = item.el.parentElement;
                n && n !== this.root;
                n = n.parentElement
            ) {
                const up = this.lookup.get(n);

                if (up) {
                    r = Math.max(r, own(up));
                    d++;
                }
            }

            rank.set(item, r);
            depth.set(item, d);
        }

        return this.items
            .map((item, index) => ({ item, index }))
            .sort(
                (a, b) =>
                    (rank.get(a.item) ?? 0) - (rank.get(b.item) ?? 0) ||
                    (depth.get(a.item) ?? 0) - (depth.get(b.item) ?? 0) ||
                    a.index - b.index,
            )
            .map((x) => x.item);
    }

    private svgImages = new Map<string, HTMLImageElement>();

    private svgImage(xml: string): HTMLImageElement {
        let img = this.svgImages.get(xml);

        if (!img) {
            img = new Image();
            img.onload = () => {
                this.dirty = true;
            };
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
            this.svgImages.set(xml, img);
        }

        return img;
    }

    /** Paint one mark into the map the rims reflect. */
    private paintMark(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        m: MarkLook,
        sx = 1,
        sy = 1,
    ) {
        ctx.globalAlpha = m.a;

        if (m.t && m.f) {
            // a piece that is being stretched while it is held scales its text with it
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sx, sy);
            ctx.font = m.f;
            ctx.fillStyle = m.c;
            ctx.textBaseline = 'middle';
            (ctx as unknown as { letterSpacing: string }).letterSpacing =
                m.ls ?? '0px';
            ctx.fillText(m.t, 0, h / sy / 2);
            ctx.restore();

            return;
        }

        if (m.svg) {
            const img = this.svgImage(m.svg);

            if (img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, x, y, w, h);
            }

            return;
        }

        ctx.fillStyle = m.c;

        if (m.r && m.r > 0) {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, m.r);
            ctx.fill();
        } else {
            ctx.fillRect(x, y, w, h);
        }
    }

    /**
     * Keep every piece's marks up to date and note where each piece is this frame. Marks are read again
     * when the page, fonts or a piece's size change, and now and then, never from an empty read.
     */
    private refreshMarks(view: { w: number; h: number }, ordered: Item[]) {
        const now = performance.now();

        // the page itself: text and coloured areas that are not inside any glass piece
        if (
            !this.pageSpots ||
            (this.pageSpotsAt < this.marksStaleAt &&
                now - this.marksStaleAt > 150) ||
            (!this.active && now - this.pageSpotsAt > 4000)
        ) {
            this.pageSpots = this.capturePage();
            this.pageSpotsAt = now;
        }

        for (const item of ordered) {
            item.rect = undefined;

            if (!item.el.isConnected) {
                continue;
            }

            const r = item.el.getBoundingClientRect();

            if (
                r.width < 4 ||
                r.height < 4 ||
                r.bottom < 0 ||
                r.top > view.h ||
                r.right < 0 ||
                r.left > view.w ||
                (r.width > view.w * 0.92 && r.height > view.h * 0.7)
            ) {
                continue;
            }

            const age = now - (item.spotsAt ?? 0);
            const isx = item.dom.sx || 1;
            const isy = item.dom.sy || 1;
            const resized =
                !!item.capSize &&
                (Math.abs(r.width / isx - item.capSize.w) > 1.5 ||
                    Math.abs(r.height / isy - item.capSize.h) > 1.5);

            if (
                !item.spots ||
                resized ||
                ((item.spotsAt ?? 0) < this.marksStaleAt &&
                    now - this.marksStaleAt > 150) ||
                (item.spots.length === 0 && age > 300) ||
                (!this.active && age > 4000)
            ) {
                const captured = this.captureSpots(item, r);

                // an empty read (an element caught between two states) never replaces a good one
                if (captured.length > 0 || !item.spots) {
                    item.spots = captured;
                }

                item.spotsAt = now;
                item.capSize = { w: r.width / isx, h: r.height / isy };
            }

            item.rect = {
                l: r.left,
                t: r.top,
                w: r.width,
                h: r.height,
                sx: isx,
                sy: isy,
            };
        }
    }

    /**
     * Paint the page into a canvas: the page's own text, then every piece's marks back to front. `upTo` keeps
     * only the pieces painted before that index (the ones beneath), and `skip` leaves some pieces out.
     */
    private paintScene(
        ctx: CanvasRenderingContext2D,
        view: { w: number; h: number },
        ordered: Item[],
        upTo: number,
        skip: Set<Item> | null,
    ) {
        for (const sp of this.pageSpots ?? []) {
            const x = sp.x - window.scrollX;
            const y = sp.y - window.scrollY;

            if (y + sp.h < -20 || y > view.h + 20) {
                continue;
            }

            this.paintMark(ctx, x, y, sp.w, sp.h, sp);
        }

        for (let k = 0; k < upTo; k++) {
            const item = ordered[k];

            if (!item.rect || !item.spots || skip?.has(item)) {
                continue;
            }

            const rc = item.rect;

            for (const sp of item.spots) {
                this.paintMark(
                    ctx,
                    rc.l + sp.dx * rc.sx,
                    rc.t + sp.dy * rc.sy,
                    sp.dw * rc.sx,
                    sp.dh * rc.sy,
                    sp,
                    rc.sx,
                    rc.sy,
                );
            }
        }

        ctx.globalAlpha = 1;
    }

    /** The picture the glossy borders mirror: the whole page, at half size. */
    private buildProxy(view: { w: number; h: number }, ordered: Item[]) {
        const gl = this.gl;
        const px = this.proxy;
        const scale = 0.5;
        const w = Math.max(2, Math.ceil(view.w * scale));
        const h = Math.max(2, Math.ceil(view.h * scale));

        if (px.canvas.width !== w || px.canvas.height !== h) {
            px.canvas.width = w;
            px.canvas.height = h;
        }

        this.refreshMarks(view, ordered);
        const ctx = px.ctx;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, view.w, view.h);
        this.paintScene(ctx, view, ordered, ordered.length, null);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, px.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            px.canvas,
        );
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.activeTexture(gl.TEXTURE0);
    }

    /**
     * What lies under a piece: the pieces painted before it whose marks reach into its box, and whether any of
     * the page's own marks do.
     */
    /**
     * How bright the ground under a control is, 0 (black) to 1 (white): what is painted at three points across it,
     * looking through glass (see-through) down to the first solid colour, picture or video. Null when it is only
     * the page's light background.
     */
    private groundLum(piece: Item, r: DOMRect): number | null {
        const total: number[] = [];

        for (const fx of [0.2, 0.5, 0.8]) {
            const x = r.left + r.width * fx;
            const y = r.top + r.height / 2;

            if (x < 0 || y < 0 || x > this.view.w || y > this.view.h) {
                continue;
            }

            for (const el of document.elementsFromPoint(x, y)) {
                if (el === piece.el || piece.el.contains(el)) {
                    continue;
                }

                if (
                    el instanceof HTMLImageElement ||
                    el instanceof HTMLVideoElement
                ) {
                    const l = mediaLum(el);

                    if (l !== null) {
                        total.push(l);
                    }

                    break;
                }

                const lum = lumOf(getComputedStyle(el).backgroundColor);

                if (lum && lum.a >= 0.6) {
                    total.push(lum.l);

                    break;
                }
            }
        }

        return total.length
            ? total.reduce((a, b) => a + b, 0) / total.length
            : null;
    }

    /**
     * How much text and icon lies in the zone a piece's shadow falls on (its own width, down to a little below it):
     * 0 over plain ground, 1 over a block of text. Marks of the page and of the pieces below it both count.
     */
    private busyUnder(piece: Item, r: DOMRect, ordered: Item[], index: number) {
        const x0 = r.left - 6;
        const x1 = r.right + 6;
        const y0 = r.top;
        const y1 = r.bottom + Math.min(r.height, 28) * 0.9;
        const zone = Math.max((x1 - x0) * (y1 - y0), 1);
        let area = 0;
        const add = (ax: number, ay: number, aw: number, ah: number) => {
            const w = Math.min(ax + aw, x1) - Math.max(ax, x0);
            const h = Math.min(ay + ah, y1) - Math.max(ay, y0);

            if (w > 0 && h > 0) {
                area += w * h;
            }
        };

        for (const sp of this.pageSpots ?? []) {
            if (sp.t || sp.svg) {
                add(sp.x - window.scrollX, sp.y - window.scrollY, sp.w, sp.h);
            }
        }

        for (let k = 0; k < index; k++) {
            const lower = ordered[k];

            if (
                lower === piece ||
                !lower.rect ||
                !lower.spots ||
                piece.el.contains(lower.el)
            ) {
                continue;
            }

            const lr = lower.rect;

            for (const sp of lower.spots) {
                if (sp.t || sp.svg) {
                    add(
                        lr.l + sp.dx * lr.sx,
                        lr.t + sp.dy * lr.sy,
                        sp.dw * lr.sx,
                        sp.dh * lr.sy,
                    );
                }
            }
        }

        return Math.min(area / (zone * 0.2), 1);
    }

    private underPiece(
        piece: Item,
        r: DOMRect,
        ordered: Item[],
        index: number,
    ) {
        const x0 = r.left - 2;
        const x1 = r.right + 2;
        const y0 = r.top - 2;
        const y1 = r.bottom + 2;
        const hit = (ax: number, ay: number, aw: number, ah: number) =>
            ax < x1 && ax + aw > x0 && ay < y1 && ay + ah > y0;
        const items: Item[] = [];
        let page = false;

        for (let k = 0; k < index; k++) {
            const lower = ordered[k];

            if (
                lower === piece ||
                !lower.rect ||
                !lower.spots ||
                piece.el.contains(lower.el) ||
                // a card the piece sits inside is not "under" it: cutting a hole in the card would cut the piece's
                // own contents out too (the icon of a button in a hovered table row)
                lower.el.contains(piece.el)
            ) {
                continue;
            }

            const lr = lower.rect;

            if (!hit(lr.l, lr.t, lr.w, lr.h)) {
                continue;
            }

            for (const sp of lower.spots) {
                if (
                    hit(
                        lr.l + sp.dx * lr.sx,
                        lr.t + sp.dy * lr.sy,
                        sp.dw * lr.sx,
                        sp.dh * lr.sy,
                    )
                ) {
                    items.push(lower);

                    break;
                }
            }
        }

        for (const sp of this.pageSpots ?? []) {
            if (hit(sp.x - window.scrollX, sp.y - window.scrollY, sp.w, sp.h)) {
                page = true;

                break;
            }
        }

        return { items, page };
    }

    /**
     * The scene the lens of one piece bends: everything under it, drawn sharp, without the piece's own
     * contents (those are on top of it already and would show twice).
     */
    private buildLens(
        view: { w: number; h: number },
        ordered: Item[],
        index: number,
        piece: Item,
    ) {
        const gl = this.gl;
        const ln = this.lens;
        const scale = Math.min(1, 2048 / view.w);
        const w = Math.max(2, Math.ceil(view.w * scale));
        const h = Math.max(2, Math.ceil(view.h * scale));

        if (ln.canvas.width !== w || ln.canvas.height !== h) {
            ln.canvas.width = w;
            ln.canvas.height = h;
        }

        const skip = new Set(ordered.filter((i) => piece.el.contains(i.el)));
        const ctx = ln.ctx;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, view.w, view.h);
        this.paintScene(ctx, view, ordered, index, skip);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, ln.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            ln.canvas,
        );
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.activeTexture(gl.TEXTURE0);
    }

    /**
     * Under a piece the page's own text would show through next to the lens's bent copy of it. So the lower
     * piece is cut open where the piece above sits; the lens draws that part instead.
     */
    /** Finds the page text under a held piece and queues a hole in each such element. */
    private holePageText(piece: Item, r: DOMRect) {
        const radius = piece.radius * (piece.dom.sx || 1);

        for (const sp of this.pageSpots ?? []) {
            if (
                !(sp.t || sp.svg || sp.r !== undefined) ||
                !sp.el ||
                !sp.el.isConnected ||
                sp.el.contains(piece.el)
            ) {
                continue;
            }

            const x = sp.x - window.scrollX;
            const y = sp.y - window.scrollY;

            if (
                x < r.right &&
                x + sp.w > r.left &&
                y < r.bottom &&
                y + sp.h > r.top &&
                !piece.el.contains(sp.el)
            ) {
                this.pageHoles.set(sp.el as HTMLElement, [
                    {
                        x: r.left,
                        y: r.top,
                        w: r.width,
                        h: r.height,
                        r: radius,
                    },
                ]);
            }
        }
    }

    private applyHoles() {
        const next = new Set<Item>();

        for (const [lower, holes] of this.pendingHoles) {
            const rc = lower.rect;

            if (!rc) {
                continue;
            }

            const W = rc.w / rc.sx;
            const H = rc.h / rc.sy;
            let d = `M0 0H${W.toFixed(1)}V${H.toFixed(1)}H0Z`;

            for (const hole of holes) {
                const x = (hole.x - rc.l) / rc.sx;
                const y = (hole.y - rc.t) / rc.sy;
                const w = hole.w / rc.sx;
                const h = hole.h / rc.sy;
                const k = Math.max(0, Math.min(hole.r / rc.sx, w / 2, h / 2));
                d += `M${(x + k).toFixed(1)} ${y.toFixed(1)}H${(x + w - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + w).toFixed(1)} ${(y + k).toFixed(1)}V${(y + h - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + w - k).toFixed(1)} ${(y + h).toFixed(1)}H${(x + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${(y + h - k).toFixed(1)}V${(y + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + k).toFixed(1)} ${y.toFixed(1)}Z`;
            }

            lower.el.style.setProperty('clip-path', `path(evenodd, "${d}")`);
            lower.el.setAttribute('data-gl-hole', '');
            next.add(lower);
        }

        for (const lower of this.holed) {
            if (!next.has(lower)) {
                lower.el.style.removeProperty('clip-path');
                lower.el.removeAttribute('data-gl-hole');
            }
        }

        this.holed = next;
        this.pendingHoles.clear();

        // the page's own text under a held card
        const nextText = new Set<HTMLElement>();

        for (const [e, holes] of this.pageHoles) {
            const er = e.getBoundingClientRect();
            let d = 'M-4000 -4000H4000V4000H-4000Z';

            for (const hole of holes) {
                const x = hole.x - er.left;
                const y = hole.y - er.top;
                const k = Math.max(0, Math.min(hole.r, hole.w / 2, hole.h / 2));
                d += `M${(x + k).toFixed(1)} ${y.toFixed(1)}H${(x + hole.w - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + hole.w).toFixed(1)} ${(y + k).toFixed(1)}V${(y + hole.h - k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + hole.w - k).toFixed(1)} ${(y + hole.h).toFixed(1)}H${(x + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${(y + hole.h - k).toFixed(1)}V${(y + k).toFixed(1)}A${k.toFixed(1)} ${k.toFixed(1)} 0 0 1 ${(x + k).toFixed(1)} ${y.toFixed(1)}Z`;
            }

            e.style.setProperty('clip-path', `path(evenodd, "${d}")`);
            nextText.add(e);
        }

        for (const e of this.pageHoled) {
            if (!nextText.has(e)) {
                e.style.removeProperty('clip-path');
            }
        }

        this.pageHoled = nextText;
        this.pageHoles.clear();
    }

    /**
     * A card or control that is held and moved over another one. The glass is drawn on the canvas under the
     * page, so whatever the lower card holds (its text and fields) would stay sharp on top of it. While lifted
     * the element frosts what is behind it, as Apple's glass does: the lower content blurs and softens, and
     * the element sits above its neighbours even when it has no position of its own.
     */
    /**
     * A raised z-index only counts inside its own stacking context. A card in a grid is often wrapped (a
     * transform, an animation wrapper), and every wrapper is painted in page order, so the cards in later
     * wrappers would paint over a card that is being held. While it is held, its wrappers are raised with it.
     */
    private raiseWrappers(el: HTMLElement) {
        const stop = el.closest('main') ?? document.body;
        let node = el.parentElement;

        while (node && node !== stop && node !== document.body) {
            const prev = {
                z: node.style.getPropertyValue('z-index'),
                pos: node.style.getPropertyValue('position'),
            };
            this.raised.set(node, prev);

            if (getComputedStyle(node).position === 'static') {
                node.style.setProperty('position', 'relative');
            }

            node.style.setProperty('z-index', '45');
            node = node.parentElement;
        }
    }

    private lowerWrappers() {
        for (const [node, prev] of this.raised) {
            if (prev.z) {
                node.style.setProperty('z-index', prev.z);
            } else {
                node.style.removeProperty('z-index');
            }

            if (prev.pos) {
                node.style.setProperty('position', prev.pos);
            } else {
                node.style.removeProperty('position');
            }
        }

        this.raised.clear();
    }

    private frost(el: HTMLElement, lift: number) {
        if (this.overlay) {
            return;
        }

        const on = el.hasAttribute('data-gl-lift');

        if (!on && lift > 10) {
            el.setAttribute('data-gl-lift', '');
            this.raiseWrappers(el);

            // z-index only counts on a positioned element
            if (getComputedStyle(el).position === 'static') {
                el.style.setProperty('position', 'relative');
                el.setAttribute('data-gl-lift-pos', '');
            }

            el.style.setProperty('transition', 'background-color .25s ease');
            el.style.setProperty(
                'box-shadow',
                'inset 0 0 0 1px rgba(255,255,255,0.35)',
                'important',
            );
            el.style.setProperty(
                'background',
                'linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.04))',
                'important',
            );
        } else if (on && lift < 3) {
            el.removeAttribute('data-gl-lift');
            this.lowerWrappers();

            if (el.hasAttribute('data-gl-lift-pos')) {
                el.style.removeProperty('position');
                el.removeAttribute('data-gl-lift-pos');
            }

            el.style.removeProperty('transition');
            el.style.setProperty('backdrop-filter', 'none', 'important');
            el.style.setProperty(
                '-webkit-backdrop-filter',
                'none',
                'important',
            );
            el.style.setProperty('background', 'transparent', 'important');
            el.style.setProperty('box-shadow', 'none', 'important');
        }
    }

    private tag(el: HTMLElement, kind: 'ctl' | 'panel') {
        if (this.overlay) {
            // modals keep their CSS glass body; only the edges are drawn on top, and the control can still be dragged
            el.setAttribute('data-gl-ov', kind);

            return;
        }

        el.setAttribute('data-gl', kind);
        // the canvas shows through; inline !important beats every stylesheet rule
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    }

    private untag(el: HTMLElement) {
        if (this.overlay) {
            el.removeAttribute('data-gl-ov');
            el.style.removeProperty('translate');
            el.style.removeProperty('scale');

            return;
        }

        el.removeAttribute('data-gl');
        el.removeAttribute('data-gl-dark');
        el.removeAttribute('data-gl-lift');

        // everything the layer did to the piece while it was alive: a piece can leave in the middle of a press (a
        // dropdown's field steps aside as its panel opens), and must not keep the press's size, blur or fade
        for (const prop of [
            'background',
            'box-shadow',
            'backdrop-filter',
            '-webkit-backdrop-filter',
            'translate',
            'scale',
            'transform',
            'filter',
            'mask-image',
            '-webkit-mask-image',
            'z-index',
            'will-change',
        ]) {
            el.style.removeProperty(prop);
        }

        if (this.active?.el === el) {
            this.active = null;
        }
    }

    private scan() {
        const found = new Set<HTMLElement>();
        const list: Item[] = [];
        const nodes = this.root.querySelectorAll<HTMLElement>(
            this.overlay
                ? `${CONTROLS}, ${PANELS}, ${GENERIC}, a[href], [role='dialog'], [aria-modal='true']`
                : `${CONTROLS}, ${PANELS}, ${GENERIC}, a[href]`,
        );

        // With two dialogs open (a lock screen or a confirmation over a form), only the top one is drawn on the
        // overlay canvas, which sits above every dialog's backdrop: the one underneath keeps its CSS glass so the top
        // dialog's backdrop dims and blurs it like the rest of the page.
        let topDialog: Element | null = null;

        if (this.overlay) {
            const all = document.querySelectorAll("[role='dialog']");
            topDialog = all.length > 1 ? all[all.length - 1] : null;
        }

        for (const el of nodes) {
            if (
                topDialog &&
                el !== topDialog &&
                !topDialog.contains(el) &&
                (el.closest("[role='dialog']") || el.matches("[role='dialog']"))
            ) {
                continue;
            }

            if (list.length >= MAX_ELEMENTS) {
                break;
            }

            // a sticky bar blurs the content that scrolls under it, which would also blur glass drawn
            // beneath it, so the bar and what is inside it keep the CSS glass
            if (
                el.hasAttribute('data-gl-keep') ||
                el.parentElement?.closest('[data-gl-keep]')
            ) {
                continue;
            }

            if (getComputedStyle(el).position === 'sticky') {
                el.setAttribute('data-gl-keep', '');
                continue;
            }

            // the parts of a table (rows, cells) are not glass of their own: the table's panel is the sheet
            if (
                /^(TR|TD|TH|THEAD|TBODY|TFOOT|TABLE|CAPTION)$/.test(el.tagName)
            ) {
                continue;
            }

            const inModal = !!el.closest(MODAL);

            if (
                el.matches(SKIP) ||
                inModal !== this.overlay ||
                el.closest('.cms-wave-bg') ||
                el.closest('svg') ||
                (this.overlay &&
                    (el.matches('.fixed.inset-0') ||
                        el.closest('.gs-pills, .gs-sheet')))
            ) {
                continue;
            }

            const r = el.getBoundingClientRect();

            if (r.width < 6 || r.height < 6) {
                continue;
            }

            // a generic bordered shape only counts as a card when it is card-sized (not a chip or badge)
            if (
                el.matches(GENERIC) &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches("[role='dialog'], [aria-modal='true']") &&
                (r.width < 140 || r.height < 64)
            ) {
                continue;
            }

            const cs = getComputedStyle(el);

            // a plain link is only a control when it stands on its own (not a word inside a sentence)
            if (
                el.tagName === 'A' &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                (cs.display === 'inline' || r.width < 24 || r.height < 20)
            ) {
                continue;
            }

            // a link that is only text (no padding, no rounded shape of its own, such as "Open" in a table row) is
            // not a glass control: it would only leave a square of glass behind the words
            if (
                el.tagName === 'A' &&
                !el.matches(CONTROLS) &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                !el.hasAttribute('data-gl-sheet') &&
                (parseFloat(cs.paddingLeft) || 0) < 2 &&
                (parseFloat(cs.paddingTop) || 0) < 2 &&
                (parseFloat(cs.borderTopLeftRadius) || 0) < 2
            ) {
                continue;
            }

            if (cs.display === 'none' || cs.visibility === 'hidden') {
                continue;
            }

            // (a backdrop that covers the whole screen is not a glass pane)
            if (
                this.overlay &&
                r.width > this.view.w * 0.95 &&
                r.height > this.view.h * 0.95
            ) {
                continue;
            }

            // any link that stands on its own (not a word inside a sentence) is a control like a button
            const linkControl =
                el.tagName === 'A' &&
                !el.matches(PANELS) &&
                !el.matches(GENERIC) &&
                cs.display !== 'inline' &&
                r.height < 64;
            const kind: 'ctl' | 'panel' =
                el.matches(CONTROLS) || linkControl ? 'ctl' : 'panel';
            const clips: HTMLElement[] = [];

            for (
                let p = el.parentElement;
                p && p !== this.root && p !== document.body;
                p = p.parentElement
            ) {
                const o = getComputedStyle(p);

                if (
                    /(auto|scroll|hidden|clip)/.test(
                        o.overflow + o.overflowX + o.overflowY,
                    )
                ) {
                    clips.push(p);
                }
            }

            const radius = parseFloat(cs.borderTopLeftRadius) || 0;
            const prev = this.lookup.get(el);
            const item: Item = prev ?? {
                el,
                kind,
                radius,
                nested: false,
                clips,
                // buttons and links can be pressed and dragged like the demo's droplet; fields and panels only light up
                sheet: el.hasAttribute('data-gl-sheet'),
                draggable:
                    el.hasAttribute('data-gl-sheet') ||
                    (kind === 'ctl' &&
                        el.matches("button, a, [role='button']")),
                S: newSprings(),
                st: newState(),
                base: { cx: 0, cy: 0, w: 1, h: 1 },
                dom: { tx: 0, ty: 0, sx: 1, sy: 1, on: false },
            };
            item.kind = kind;
            item.radius = radius;
            const tv = cs.getPropertyValue('--gl-tint').trim().split(/\s+/);
            item.tint =
                tv.length === 3 && tv.every((n) => n !== '' && !isNaN(+n))
                    ? [+tv[0] / 255, +tv[1] / 255, +tv[2] / 255, 0.92]
                    : undefined;
            item.clips = clips;
            // Cards, table panels and modals behave like the demo's modal sheet. Page-level wrappers, bars that
            // stay in place (sidebar, top bar) and small chips do not.
            const explicit = el.hasAttribute('data-gl-sheet');
            const bigEnough = r.width >= 140 && r.height >= 64;
            const wholePage =
                r.width > this.view.w * 0.92 && r.height > this.view.h * 0.7;
            const pinned = cs.position === 'fixed' || cs.position === 'sticky';
            const modalPane = this.overlay
                ? el.matches("[role='dialog'], [aria-modal='true']") ||
                  (kind === 'panel' && r.width >= 260 && r.height >= 120)
                : false;
            item.sheet =
                explicit ||
                (kind === 'panel' &&
                    (this.overlay
                        ? modalPane
                        : bigEnough && !wholePage && !pinned));
            item.draggable =
                item.sheet ||
                (kind === 'ctl' && el.matches("button, a, [role='button']"));
            list.push(item);
            found.add(el);

            if (
                this.overlay &&
                !prev &&
                item.sheet &&
                !el.parentElement?.closest('[data-gl-ov]')
            ) {
                this.beginEnter(item, r);
            }

            if (!prev) {
                this.lookup.set(el, item);
                this.tag(el, kind);
            }
        }

        for (const item of this.items) {
            if (!found.has(item.el)) {
                this.untag(item.el);
                this.lookup.delete(item.el);
            }
        }

        // nested glass (a button inside a card) lets the card show through
        for (const item of list) {
            item.nested = !!item.el.parentElement?.closest('[data-gl]');
        }

        this.items = list;
        // which parts of the page are glass pieces has just been settled: what they and the page hold is read again
        this.marksStaleAt = performance.now();
        this.dirty = true;
    }

    // ---- frame ----
    private loop(now: number) {
        const dt =
            this.last !== null ? Math.min((now - this.last) / 1000, 0.05) : 0;
        this.last = now;
        this.elapsed += dt * (this.a11y.motion ? 0.35 : 1.8);
        const follow = 1 - Math.exp(-dt * 3.5);
        this.pointer.x += (this.target.x - this.pointer.x) * follow;
        this.pointer.y += (this.target.y - this.pointer.y) * follow;
        this.pointer.s +=
            (this.target.s - this.pointer.s) * (1 - Math.exp(-dt * 2));

        // idle (nothing touched, nothing moving): the waves are drawn at half the rate, which is
        // plenty for a slow drift and saves half the work
        this.frame++;
        const busy = this.anyAwake || now - this.lastActivity < 800;

        if (!document.hidden && (busy || this.frame % 2 === 0)) {
            this.draw(dt);
        }

        this.raf = requestAnimationFrame((t) => this.loop(t));
    }

    private draw(dt: number) {
        const { gl, view } = this;

        // scoped to part of a page (the client portal): the canvas only shows over that part,
        // so the website's own header and footer are left exactly as they were
        if (this.root !== document.body) {
            const rr = this.root.getBoundingClientRect();
            const clip = `inset(${Math.max(rr.top, 0)}px ${Math.max(view.w - rr.right, 0)}px ${Math.max(view.h - rr.bottom, 0)}px ${Math.max(rr.left, 0)}px)`;

            if (clip !== this.lastClip) {
                (this.canvas.parentElement ?? this.canvas).style.clipPath =
                    clip;
                this.lastClip = clip;
            }
        }

        const pw = this.canvas.width;
        const ph = this.canvas.height;

        if (this.overlay) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
            gl.disable(gl.SCISSOR_TEST);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);

            if (this.items.length === 0) {
                return;
            }
        }

        if (!this.overlay) {
            // 1. waves into the offscreen texture
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
            gl.viewport(0, 0, this.waveW, this.waveH);
            gl.disable(gl.BLEND);
            gl.disable(gl.SCISSOR_TEST);
            gl.useProgram(this.wave.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.wave.buf);
            gl.enableVertexAttribArray(this.wave.locs[0]);
            gl.vertexAttribPointer(
                this.wave.locs[0],
                2,
                gl.FLOAT,
                false,
                24,
                0,
            );
            gl.enableVertexAttribArray(this.wave.locs[1]);
            gl.vertexAttribPointer(
                this.wave.locs[1],
                4,
                gl.FLOAT,
                false,
                24,
                8,
            );
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.wave.tex);
            gl.uniform1i(gl.getUniformLocation(this.wave.prog, 'uColors'), 0);
            gl.uniform2f(this.wave.uRes, this.waveW, this.waveH);
            gl.uniform1f(this.wave.uTime, this.elapsed);
            gl.uniform3f(
                this.wave.uPointer,
                this.pointer.x,
                this.pointer.y,
                this.pointer.s,
            );
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.wave.count);
            gl.disableVertexAttribArray(this.wave.locs[1]);

            // 2. the waves to the screen
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
            gl.useProgram(this.blit.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const aBlit = gl.getAttribLocation(this.blit.prog, 'a');
            gl.enableVertexAttribArray(aBlit);
            gl.vertexAttribPointer(aBlit, 2, gl.FLOAT, false, 0, 0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.uniform1i(this.blit.uW, 0);
            gl.uniform2f(this.blit.uSize, pw, ph);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.disableVertexAttribArray(aBlit);
        }

        // the blurred waves the sheet glass looks through (only when a sheet is on the page)
        if (!this.overlay && this.items.some((i) => i.sheet)) {
            const so = this.soft;
            gl.disable(gl.SCISSOR_TEST);
            gl.disable(gl.BLEND);
            gl.useProgram(so.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const asoft = gl.getAttribLocation(so.prog, 'a');
            gl.enableVertexAttribArray(asoft);
            gl.vertexAttribPointer(asoft, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(so.uSrc, 0);

            for (const [from, fbo, tw, th, sw, sh] of [
                [this.target2, so.fboA, so.wA, so.hA, this.waveW, this.waveH],
                [so.texA, so.fboB, so.wB, so.hB, so.wA, so.hA],
            ] as const) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
                gl.viewport(0, 0, tw, th);
                gl.bindTexture(gl.TEXTURE_2D, from);
                gl.uniform2f(so.uTexel, 1 / sw, 1 / sh);
                gl.uniform2f(so.uSize, tw, th);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }

            gl.disableVertexAttribArray(asoft);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, pw, ph);
        }

        // whatever is being held or is still swinging is drawn last, so it stays on top of its neighbours
        const ordered = this.paintOrder();

        if (!this.overlay) {
            this.buildProxy(view, ordered);
        }

        // 3. glass elements, parents before children
        const g = this.glass;
        gl.useProgram(g.prog);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.SCISSOR_TEST);
        const aq = gl.getAttribLocation(g.prog, 'a');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(aq);
        gl.vertexAttribPointer(aq, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, this.target2);
        gl.uniform1i(g.u.uW, 0);
        gl.uniform1i(g.u.uP, 2);
        gl.uniform1i(g.u.uS, 3);
        gl.uniform1f(g.u.uOverlay, this.overlay ? 1 : 0);
        gl.uniform2f(g.u.uView, view.w, view.h);
        gl.uniform1f(g.u.uDpr, view.dpr);

        // two glass programs: the button's lens, and the demo modal's lens for cards, tables and sheets
        let usingSheet = false;
        const sg = this.sheetGl;
        const bindGlass = () => {
            if (!usingSheet) {
                return;
            }

            usingSheet = false;
            gl.useProgram(g.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            gl.enableVertexAttribArray(aq);
            gl.vertexAttribPointer(aq, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.uniform1i(g.u.uW, 0);
            gl.uniform1i(g.u.uP, 2);
            gl.uniform1i(g.u.uS, 3);
            gl.uniform1f(g.u.uOverlay, this.overlay ? 1 : 0);
            gl.uniform2f(g.u.uView, view.w, view.h);
            gl.uniform1f(g.u.uDpr, view.dpr);
        };
        const bindSheet = () => {
            if (usingSheet) {
                return;
            }

            usingSheet = true;
            gl.useProgram(sg.prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
            const asheet = gl.getAttribLocation(sg.prog, 'a');
            gl.enableVertexAttribArray(asheet);
            gl.vertexAttribPointer(asheet, 2, gl.FLOAT, false, 0, 0);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.target2);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.soft.texB);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(sg.u.uW, 0);
            gl.uniform1i(sg.u.uSoft, 1);
            gl.uniform1i(sg.u.uP, 2);
            gl.uniform1i(sg.u.uS, 3);
            gl.uniform2f(sg.u.uView, view.w, view.h);
            gl.uniform1f(sg.u.uDpr, view.dpr);
        };

        // hit testing is not free: only redo it when the pointer moved, or now and then for scrolling pages
        const nowHit = performance.now();

        if (
            this.cursor.x !== this.hit.x ||
            this.cursor.y !== this.hit.y ||
            nowHit - this.hit.at > 250
        ) {
            this.hit = {
                x: this.cursor.x,
                y: this.cursor.y,
                raw: document.elementFromPoint(this.cursor.x, this.cursor.y),
                at: nowHit,
            };
        }

        const rawEl = this.hit.raw;
        let sawAwake = false;
        this.leaveFade = this.leaveFadeNext;
        this.leaveFadeNext = 1;
        const hoverEl = rawEl?.closest(
            '[data-gl], [data-gl-ov]',
        ) as HTMLElement | null;
        const now = performance.now();

        let lensBudget = 6;

        // the strongest touch on any piece lights the pieces near it
        {
            let best: Item | null = null;
            let amt = 0.02;

            for (const it of ordered) {
                const a = Math.min(Math.max(it.S.blur.x, 0), 1);

                if (a > amt) {
                    amt = a;
                    best = it;
                }
            }

            this.lightSrc = best
                ? {
                      x: best.base.cx + best.S.mouseX.x,
                      y: best.base.cy + best.S.mouseY.x,
                      z: amt,
                      item: best,
                  }
                : { x: 0, y: 0, z: 0, item: null };
        }

        for (const [oi, item] of ordered.entries()) {
            const el = item.el;

            if (!el.isConnected) {
                continue;
            }

            const r = el.getBoundingClientRect();

            if (
                r.width < 4 ||
                r.height < 4 ||
                r.bottom < -400 ||
                r.top > view.h + 400 ||
                r.right < -400 ||
                r.left > view.w + 400
            ) {
                continue;
            }

            const { S, st, dom } = item;
            // where the control sits when nothing is pulling it (the page may have moved it by translate/scale)
            const w = r.width / dom.sx;
            const h = r.height / dom.sy;
            const cx = r.left + r.width / 2 - dom.tx;
            const cy = r.top + r.height / 2 - dom.ty;
            item.base = { cx, cy, w, h };

            const over =
                hoverEl === el ||
                (!!hoverEl && el.contains(hoverEl) && item.kind === 'ctl') ||
                (item.sheet && !!rawEl && el.contains(rawEl));

            if (over && !st.over && !item.st.down) {
                // the pointer arrives: a little squash and slosh
                S.squash.v += item.draggable && !item.sheet ? 1.25 : 0;
                S.slosh.v +=
                    item.draggable && !item.sheet
                        ? Math.sign(this.cursor.x - cx) * 0.8
                        : 0;
            } else if (
                !over &&
                st.over &&
                !st.down &&
                now - st.wobbleFrom > 1200
            ) {
                S.squash.v -= item.draggable && !item.sheet ? 0.5 : 0;
            }

            st.over = over;

            if (st.down || over) {
                st.mx = this.cursor.x - cx;
                st.my = this.cursor.y - cy;
            } else {
                // not touched: the light settles back to the centre, so an idle control can fall asleep
                st.mx = 0;
                st.my = 0;
            }

            // a card being dragged must not leave its text highlighted
            if (
                item.sheet &&
                st.down &&
                Math.hypot(st.mx - st.sx, st.my - st.sy) > 3
            ) {
                window.getSelection()?.removeAllRanges();
            }

            // a button shows a press for at least a quarter second even on a quick tap; the modal sheet only
            // while the pointer is actually down
            const pressed = st.down || (!item.sheet && now < st.tapUntil);
            const drag = item.draggable;

            // Drag: the glass follows the finger like a rubber band, keeping its shape with a hint of
            // liquid stretch; on release it springs home (the demo's own numbers).
            const FOLLOW_X = 2.0;
            const FOLLOW_Y = 1.4;
            const band = (d: number, limit: number) =>
                Math.sign(d) *
                limit *
                (1 - 1 / ((Math.abs(d) * 0.55) / limit + 1));
            let tx = 0;
            let ty = 0;
            let bx = 0;
            let by = 0;
            let stretchX = 0;
            let stretchY = 0;

            const sheet = item.sheet;

            if (sheet && st.down) {
                // the modal sheet: the whole card follows the finger, held back like a rubber band
                const dx = st.mx - st.sx;
                const dy = st.my - st.sy;
                const dist = Math.hypot(dx, dy) || 1;
                const give = dist / (dist + 190);
                bx = band(dx, 90);
                by = band(dy, 62);
                tx = (dx / dist) * give * 20;
                ty = (dy / dist) * give * 24;
                stretchX = (Math.abs(dx) / dist) * give * 0.35;
                stretchY = (Math.abs(dy) / dist) * give * 0.35;
            } else if (sheet && st.over) {
                tx = st.mx * 0.012;
                ty = st.my * 0.016;
            } else if (drag && st.down) {
                const dx = st.mx - st.sx;
                const dy = st.my - st.sy;
                const dist = Math.hypot(dx, dy) || 1;
                const give = dist / (dist + h * 1.35);
                bx = band(dx, h * FOLLOW_X);
                by = band(dy, h * FOLLOW_Y);
                tx = (dx / dist) * give * h * 0.22;
                ty = (dy / dist) * give * h * 0.35;
                stretchX = (Math.abs(dx) / dist) * give * 0.6;
                stretchY = (Math.abs(dy) / dist) * give * 0.6;
            } else if (drag && st.over && !sheet) {
                tx = st.mx * 0.03;
                ty = st.my * 0.13;
            }

            const since = (now - st.wobbleFrom) / 1000;
            const free = !st.down && since < (sheet ? 2.2 : 3);
            const settle = sheet
                ? Math.min(Math.max(since - 1.2, 0), 1)
                : Math.min(Math.max((since - 1.7) / 1.3, 0), 1);
            const ease = settle * settle * (3 - 2 * settle);
            const lo = sheet ? 5.4 : 8.6;
            const damp = (held: number) =>
                free ? lo + (held - lo) * ease : held;
            const tune = (k: number) => (free ? 170 + (k - 170) * ease : k);

            const awake =
                !!item.enter ||
                !!item.leaving ||
                st.over ||
                st.down ||
                now < st.tapUntil ||
                Object.values(S).some(
                    (x) => Math.abs(x.x) > 0.002 || Math.abs(x.v) > 0.01,
                );

            if (awake) {
                sawAwake = true;

                for (let left = dt; left > 0; left -= 1 / 240) {
                    const t = Math.min(left, 1 / 240);

                    const E = item.enter;

                    if (E) {
                        // the demo's bloom: the sheet grows out of the control that opened it
                        stepSpring(E.x, 0, 240, 23, t);
                        stepSpring(E.y, 0, 240, 23, t);
                        stepSpring(E.w, 1, 260, 25, t);
                        stepSpring(E.h, 1, 230, 21, t);
                        stepSpring(E.show, 1, 120, 22, t);
                        E.since += t;

                        if (!E.kicked && E.since > 0.17) {
                            // it lands: one push, then it rings down on its own
                            E.kicked = true;
                            S.pullY.v += 190;
                            S.wob.v += 1.15;
                        }
                    }

                    if (sheet) {
                        // the demo modal's springs, number for number
                        stepSpring(S.pullX, tx, tune(190), damp(22), t);
                        stepSpring(S.pullY, ty, tune(190), damp(22), t);
                        stepSpring(
                            S.bodyX,
                            bx,
                            st.down ? 260 : 300,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.bodyY,
                            by,
                            st.down ? 260 : 300,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(S.longX, stretchX, tune(210), damp(18), t);
                        stepSpring(S.longY, stretchY, tune(210), damp(18), t);
                        stepSpring(S.wob, 0, 175, 4.8, t);
                        stepSpring(
                            S.jiggle,
                            free ? 1.4 * (1 - ease) : 0,
                            260,
                            32,
                            t,
                        );
                        stepSpring(
                            S.swell,
                            pressed ? 0.07 : 0,
                            330,
                            pressed ? 24 : 21,
                            t,
                        );
                        // where the glass is held: the press point while down, the pointer otherwise
                        stepSpring(S.gx, st.down ? st.sx : st.mx, 130, 20, t);
                        stepSpring(S.gy, st.down ? st.sy : st.my, 130, 20, t);
                    } else if (drag) {
                        stepSpring(
                            S.pullX,
                            tx,
                            tune(st.down ? 105 : 190),
                            damp(st.down ? 10 : 12),
                            t,
                        );
                        stepSpring(
                            S.pullY,
                            ty,
                            tune(st.down ? 105 : 190),
                            damp(st.down ? 10 : 12),
                            t,
                        );
                        stepSpring(
                            S.bodyX,
                            bx,
                            st.down ? 260 : 300,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.bodyY,
                            by,
                            st.down ? 260 : 300,
                            st.down ? 26 : 15,
                            t,
                        );
                        stepSpring(
                            S.grabX,
                            st.down ? st.sx + (st.mx - st.sx) * 0.42 : st.mx,
                            st.down ? 85 : 130,
                            st.down ? 12 : 20,
                            t,
                        );
                        stepSpring(
                            S.grabY,
                            st.down ? st.sy + (st.my - st.sy) * 0.42 : st.my,
                            st.down ? 85 : 130,
                            st.down ? 12 : 20,
                            t,
                        );
                        stepSpring(S.squash, 0, 190, 12, t);
                        stepSpring(S.slosh, 0, 105, 8.5, t);
                        stepSpring(
                            S.swell,
                            pressed || st.over ? 0.07 : 0,
                            320,
                            17,
                            t,
                        );
                        stepSpring(
                            S.grow,
                            pressed ? 0.17 : 0,
                            330,
                            pressed ? 24 : 21,
                            t,
                        );
                        stepSpring(
                            S.longX,
                            stretchX,
                            tune(st.down ? 115 : 210),
                            damp(st.down ? 8 : 18),
                            t,
                        );
                        stepSpring(
                            S.longY,
                            stretchY,
                            tune(st.down ? 115 : 210),
                            damp(st.down ? 8 : 18),
                            t,
                        );
                        stepSpring(
                            S.jiggle,
                            free ? 0.65 * (1 - ease) : 0,
                            260,
                            32,
                            t,
                        );
                    }

                    stepSpring(S.hover, st.over || st.down ? 1 : 0, 120, 22, t);
                    stepSpring(
                        S.blur,
                        pressed ? 1 : 0,
                        pressed ? 300 : 75,
                        pressed ? 33 : 17.5,
                        t,
                    );
                    stepSpring(S.mouseX, st.mx, 240, 31, t);
                    stepSpring(S.mouseY, st.my, 240, 31, t);
                }
            }

            // Reduce Motion: no elastic movement; the light (hover, press glow) still answers
            if (this.a11y.motion) {
                for (const k of [
                    'pullX',
                    'pullY',
                    'bodyX',
                    'bodyY',
                    'squash',
                    'slosh',
                    'swell',
                    'grow',
                    'longX',
                    'longY',
                    'jiggle',
                    'wob',
                ] as const) {
                    S[k].x = 0;
                    S[k].v = 0;
                }
            }

            // squash and stretch, roughly keeping the droplet's area constant
            const wide = 1 + S.jiggle.x;
            const tall = (S.longY.x - S.longX.x) * S.jiggle.x;
            const scaleX = sheet
                ? (1 + S.swell.x) *
                  (1 + (S.longX.x * 0.07 - S.longY.x * 0.045) * wide) *
                  (1 - tall * 0.03) *
                  (1 + S.wob.x)
                : // a button keeps its shape while it is touched or dragged: it only grows, evenly, as a whole
                  (1 + S.swell.x * 0.8) * (1 + S.grow.x);
            const scaleY = sheet
                ? (1 + S.swell.x) *
                  (1 + (S.longY.x * 0.06 - S.longX.x * 0.045) * wide) *
                  (1 + tall * 0.04) *
                  (1 - S.wob.x * 0.9)
                : (1 + S.swell.x * 0.8) * (1 + S.grow.x);

            // the control's own contents float inside the glass, a little behind its surface
            if (drag) {
                const en = item.enter;
                const nx =
                    S.pullX.x * 0.3 +
                    S.bodyX.x +
                    (sheet
                        ? S.mouseX.x * 0.006 * S.hover.x
                        : S.mouseX.x * 0.012 * S.hover.x) +
                    (en ? en.x.x : 0);
                const ny =
                    S.pullY.x * 0.3 +
                    S.bodyY.x +
                    (sheet
                        ? S.mouseY.x * 0.008 * S.hover.x
                        : S.mouseY.x * 0.04 * S.hover.x) +
                    (en ? en.y.x : 0);
                // a sheet's contents are not scaled, only moved with it (except while it blooms)
                // In the demo's modal the contents grow and stretch together with the sheet (the field is wider while the
                // sheet is held), so a sheet's contents take its whole scale; a button's label takes 70% of it.
                const nsx =
                    (sheet ? scaleX : 1 + (scaleX - 1) * 0.7) *
                    (en ? en.w.x : 1) *
                    (item.leaveK ?? 1);
                const nsy =
                    (sheet ? scaleY : 1 + (scaleY - 1) * 0.7) *
                    (en ? en.h.x : 1) *
                    (item.leaveK ?? 1);
                const moving = awake || dom.on;

                if (moving) {
                    const rest =
                        !awake &&
                        Math.abs(nx) < 0.05 &&
                        Math.abs(ny) < 0.05 &&
                        Math.abs(nsx - 1) < 0.001 &&
                        Math.abs(nsy - 1) < 0.001;

                    if (rest) {
                        el.style.removeProperty('translate');
                        el.style.removeProperty('scale');
                        dom.tx = dom.ty = 0;
                        dom.sx = dom.sy = 1;
                        dom.on = false;
                        el.style.removeProperty('z-index');
                        el.style.removeProperty('will-change');
                        this.frost(el, 0);
                    } else {
                        el.style.setProperty(
                            'translate',
                            `${nx.toFixed(2)}px ${ny.toFixed(2)}px`,
                        );
                        el.style.setProperty(
                            'scale',
                            `${nsx.toFixed(4)} ${nsy.toFixed(4)}`,
                        );
                        dom.tx = nx;
                        dom.ty = ny;
                        dom.sx = nsx;
                        dom.sy = nsy;
                        dom.on = true;
                        // a piece that is only reacting sits at 40; the one being held sits above all of them
                        el.style.setProperty(
                            'z-index',
                            el.hasAttribute('data-gl-lift') ? '45' : '40',
                        );
                        el.style.setProperty('will-change', 'translate, scale');
                        this.frost(
                            el,
                            Math.hypot(
                                S.pullX.x,
                                S.pullY.x,
                                S.bodyX.x,
                                S.bodyY.x,
                            ),
                        );
                    }
                }
            }

            // a modal materialising: its contents come through the glass, then it is left alone
            const entering = item.enter;

            if (entering) {
                const c = Math.min(
                    Math.max((entering.since - 0.06) / 0.42, 0),
                    1,
                );
                const ease = c * c * (3 - 2 * c);
                this.shapeContents(
                    el,
                    Math.min(ease * 1.6, 1),
                    (1 - ease) * (1 - ease),
                );

                if (
                    c >= 1 &&
                    Math.abs(entering.w.x - 1) < 0.002 &&
                    Math.abs(entering.h.x - 1) < 0.002
                ) {
                    item.enter = undefined;
                    this.shapeContents(el, 1, 0);
                }
            } else if (this.overlay && sheet) {
                // A modal on its way out plays its way in backwards: first the contents go back through the glass
                // (they grow soft and magnified, then clear), leaving the empty glass, which then flattens and fades.
                // Its own animation holds the modal at 0.99 for that long, then fades it; that is the signal.
                const op = parseFloat(getComputedStyle(el).opacity);

                if (op < 0.995) {
                    const now2 = performance.now();

                    if (!item.leaving) {
                        item.leaving = true;
                        item.leaveAt = now2;
                        this.contentOrigin = new WeakMap();
                    }

                    const r = Math.min(
                        (now2 - (item.leaveAt ?? now2)) /
                            (MODAL_EXIT_SECONDS * 1000),
                        1,
                    );
                    const c = 1 - Math.min(r / MODAL_EXIT_HOLD, 1);
                    const ease = c * c * (3 - 2 * c);
                    this.shapeContents(
                        el,
                        Math.min(ease * 1.6, 1),
                        (1 - ease) * (1 - ease),
                    );
                    // the glass follows the modal's own fade exactly, so the two can never disagree at the end
                    item.fadeA = Math.min(Math.max(op / 0.99, 0), 1);
                    item.leaveK = 1 - (1 - item.fadeA) * 0.1;
                    // the glass of the pieces inside (fields, buttons) fades with their own contents, so no outline is
                    // left standing after the text in it has gone
                    this.leaveFadeNext = Math.min(
                        this.leaveFadeNext,
                        Math.min(ease * 1.6, 1) * ease,
                    );
                } else if (item.leaving) {
                    item.leaving = false;
                    item.leaveK = 1;
                    this.shapeContents(el, 1, 0);
                }
            }

            // The button's label, as in the demo: it blurs a little while it moves fast, leans with the
            // droplet, and the part under the fingertip sinks into the light.
            if (drag && !sheet && !entering) {
                if (awake || dom.on) {
                    // the label does not lean or smear while the button moves: the button is rigid
                    const speed = 0;
                    const skew = 0;

                    // a lifted piece frosts what is under it; a mask or filter on it would cut holes in that frost
                    const lifted = el.hasAttribute('data-gl-lift');

                    // pressed, the label sinks into the light: it blurs and fades (Apple's touch)
                    const sink =
                        Math.min(Math.max(S.blur.x, 0), 1) *
                        (this.a11y.motion ? 0 : 2.4);
                    const soft = Math.max(speed, sink);

                    if (soft > 0.08 && !lifted) {
                        el.style.setProperty(
                            'filter',
                            `blur(${soft.toFixed(2)}px)`,
                        );
                    } else {
                        el.style.removeProperty('filter');
                    }

                    if (Math.abs(skew) > 0.05) {
                        el.style.setProperty(
                            'transform',
                            `skewX(${skew.toFixed(2)}deg)`,
                            'important',
                        );
                    } else {
                        el.style.removeProperty('transform');
                    }

                    const press = Math.min(Math.max(S.blur.x, 0), 1);

                    if (press > 0.01 && !lifted) {
                        const fx = S.mouseX.x - dom.tx + w / 2;
                        const fy = S.mouseY.x - dom.ty + h / 2;
                        const fade = `radial-gradient(circle ${Math.max(85, w * 0.9).toFixed(0)}px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${(1 - press * 0.55).toFixed(3)}) 25%, #000)`;
                        el.style.setProperty('mask-image', fade);
                        el.style.setProperty('-webkit-mask-image', fade);
                    } else {
                        el.style.removeProperty('mask-image');
                        el.style.removeProperty('-webkit-mask-image');
                    }

                    item.fx = true;
                } else if (item.fx) {
                    for (const prop of [
                        'filter',
                        'transform',
                        'mask-image',
                        '-webkit-mask-image',
                    ]) {
                        el.style.removeProperty(prop);
                    }

                    item.fx = false;
                }
            }

            // touched: a sheet's contents fade into the light near the fingertip only (as in the modal).
            // A modal pane carries its blurred body itself, so only its contents are faded, never the pane.
            if (sheet) {
                const press = Math.min(Math.max(S.blur.x, 0), 1);
                const targets: HTMLElement[] = this.overlay
                    ? (Array.from(el.children) as HTMLElement[])
                    : [el];

                if (press > 0.01 && !el.hasAttribute('data-gl-lift')) {
                    const alpha = (1 - press * 0.85).toFixed(3);

                    for (const t of targets) {
                        let fx: number;
                        let fy: number;

                        if (this.overlay) {
                            const tr = t.getBoundingClientRect();
                            fx = this.cursor.x - tr.left;
                            fy = this.cursor.y - tr.top;
                        } else {
                            fx = S.mouseX.x - dom.tx + w / 2;
                            fy = S.mouseY.x - dom.ty + h / 2;
                        }

                        const fade = `radial-gradient(circle 130px at ${fx.toFixed(1)}px ${fy.toFixed(1)}px, rgba(0,0,0,${alpha}) 20%, #000)`;
                        t.style.setProperty('mask-image', fade);
                        t.style.setProperty('-webkit-mask-image', fade);
                    }

                    item.fading = true;
                } else if (item.fading) {
                    for (const t of targets) {
                        t.style.removeProperty('mask-image');
                        t.style.removeProperty('-webkit-mask-image');
                    }

                    item.fading = false;
                }
            }

            // The glass is drawn around the control as it will be shown (its own translate and scale), so the
            // text can never leave it; only the droplet stretch toward the pointer is added by the shader.
            const dcx = cx + dom.tx;
            const dcy = cy + dom.ty;
            const stretching = sheet && drag && (awake || dom.on);
            // room for the stretch: a card only moves a little (it is the same body, not a thin droplet), so it
            // needs far less than a button does; a huge card must not make a full-screen quad
            const padX = sheet ? (stretching ? 170 : 150) : MARGIN + w * 0.14;
            const padY = sheet ? (stretching ? 190 : 170) : MARGIN + h * 0.4;

            // clip to scrolling parents
            let cl = Math.max(dcx - w / 2 - padX, 0);
            let ct = Math.max(dcy - h / 2 - padY, 0);
            let cr = Math.min(dcx + w / 2 + padX, view.w);
            let cb = Math.min(dcy + h / 2 + padY, view.h);

            for (const c of item.clips) {
                const cr2 = c.getBoundingClientRect();
                cl = Math.max(cl, cr2.left);
                ct = Math.max(ct, cr2.top);
                cr = Math.min(cr, cr2.right);
                cb = Math.min(cb, cr2.bottom);
            }

            if (cr <= cl || cb <= ct) {
                continue;
            }

            gl.scissor(
                Math.floor(cl * view.dpr),
                Math.floor((view.h - cb) * view.dpr),
                Math.ceil((cr - cl) * view.dpr),
                Math.ceil((cb - ct) * view.dpr),
            );
            // a button is drawn at the size it has been grown to (its glass is the plain rounded box, never a droplet)
            const grown = !sheet && drag ? scaleX : 1;
            const half = [(w / 2) * grown, (h / 2) * grown];
            const rad = Math.min((item.radius || 0) * grown, half[0], half[1]);

            // what lies under this piece is drawn sharp and bent by its lens (a few pieces at most per frame)
            let lens = false;

            if (!this.overlay && lensBudget > 0) {
                const under = this.underPiece(item, r, ordered, oi);

                if (under.items.length > 0 || under.page) {
                    lens = true;
                    lensBudget--;
                    this.buildLens(view, ordered, oi, item);

                    // a card that is held and moved over the page's text: that text (real page text, drawn above the
                    // canvas) would stay sharp through the card next to the lens's soft copy of it
                    if (
                        item.kind === 'panel' &&
                        el.hasAttribute('data-gl-lift')
                    ) {
                        this.holePageText(item, r);
                    }

                    for (const lower of under.items) {
                        const list = this.pendingHoles.get(lower) ?? [];
                        list.push({
                            x: r.left,
                            y: r.top,
                            w: r.width,
                            h: r.height,
                            r: item.radius * (item.dom.sx || 1),
                        });
                        this.pendingHoles.set(lower, list);
                    }
                }
            }

            if (sheet) {
                // the demo modal's glass: it sits at the sheet's body position and is scaled by the sheet's own scale
                bindSheet();
                gl.uniform1f(sg.u.uSceneOn, lens ? 1 : 0);
                // A dialog's body is drawn by the browser and moves by its own translate and scale, so its rim is
                // drawn at exactly that place and size (no stretch, no skew): it can never come away from the card.
                const own = this.overlay;
                const ccx = own ? cx + dom.tx : cx + S.bodyX.x;
                const ccy = own ? cy + dom.ty : cy + S.bodyY.x;
                const rimScaleX = own ? dom.sx || 1 : scaleX;
                const rimScaleY = own ? dom.sy || 1 : scaleY;
                const reachX = half[0] * rimScaleX + padX;
                const reachY = half[1] * rimScaleY + padY;
                gl.uniform2f(sg.u.uBox0, ccx - reachX, ccy - reachY);
                gl.uniform2f(sg.u.uBox1, ccx + reachX, ccy + reachY);
                gl.uniform2f(sg.u.uC, ccx, ccy);
                gl.uniform2f(sg.u.uHalf, half[0], half[1]);
                gl.uniform1f(sg.u.uRad, rad);
                gl.uniform2f(
                    sg.u.uPull,
                    own ? 0 : S.pullX.x,
                    own ? 0 : S.pullY.x,
                );
                gl.uniform2f(sg.u.uGrab, S.gx.x, S.gy.x);
                gl.uniform2f(sg.u.uScale, rimScaleX, rimScaleY);
                gl.uniform1f(
                    sg.u.uSlosh,
                    own
                        ? 0
                        : Math.min(
                              Math.max(
                                  S.pullX.v / 2600 + S.wob.v * 0.035,
                                  -0.06,
                              ),
                              0.06,
                          ),
                );
                gl.uniform2f(
                    sg.u.uMouse,
                    S.mouseX.x - S.bodyX.x,
                    S.mouseY.x - S.bodyY.x,
                );
                gl.uniform1f(sg.u.uHover, Math.min(Math.max(S.hover.x, 0), 1));
                gl.uniform1f(sg.u.uPress, Math.min(Math.max(S.blur.x, 0), 1));
                gl.uniform1f(sg.u.uSolid, 1);
                gl.uniform1f(sg.u.uFrost, this.a11y.frost ? 1 : 0);
                gl.uniform1f(sg.u.uHiCon, this.a11y.contrast ? 1 : 0);
                const ls = this.lightSrc;
                gl.uniform3f(
                    sg.u.uSrc,
                    ls.x,
                    ls.y,
                    ls.item === item ? 0 : ls.z,
                );
                gl.uniform1f(sg.u.uOverlay, this.overlay ? 1 : 0);
                gl.uniform1f(sg.u.uFade, item.leaving ? (item.fadeA ?? 1) : 1);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

                continue;
            }

            bindGlass();
            gl.uniform1f(g.u.uSceneOn, lens ? 1 : 0);
            gl.uniform2f(g.u.uBox0, dcx - half[0] - padX, dcy - half[1] - padY);
            gl.uniform2f(g.u.uBox1, dcx + half[0] + padX, dcy + half[1] + padY);
            gl.uniform2f(g.u.uCenter, dcx, dcy);
            gl.uniform2f(g.u.uHalf, half[0], half[1]);
            gl.uniform2f(g.u.uMouse, S.mouseX.x - dom.tx, S.mouseY.x - dom.ty);
            gl.uniform1f(g.u.uRad, rad);
            gl.uniform1f(g.u.uHover, Math.max(S.hover.x, 0));
            gl.uniform1f(g.u.uPress, Math.min(Math.max(S.blur.x, 0), 1));
            gl.uniform1f(g.u.uNest, item.nested ? 1 : 0);
            gl.uniform1f(g.u.uKind, item.kind === 'panel' ? 1 : 0);
            gl.uniform2f(g.u.uPull, 0, 0);
            gl.uniform2f(g.u.uGrab, S.grabX.x - dom.tx, S.grabY.x - dom.ty);
            // the control itself carries the movement; the shader's own small-pull shift is cancelled so the
            // glass stays centred on the text and only stretches toward the pointer
            gl.uniform2f(g.u.uBody, 0, 0);
            gl.uniform2f(g.u.uScale, 1, 1);
            gl.uniform1f(g.u.uSlosh, 0);
            gl.uniform1f(g.u.uDeform, 0);
            gl.uniform1f(g.u.uFade, this.leaveFade);
            gl.uniform1f(g.u.uFrost, this.a11y.frost ? 1 : 0);

            // the shadow answers what is under it: stronger over text and icons, lighter over plain ground
            if (this.frame % 6 === oi % 6 || item.busyTarget === undefined) {
                item.busyTarget = this.busyUnder(item, r, ordered, oi);
            }

            const busyNow = (item.busy ?? item.busyTarget) as number;
            const busyNext =
                busyNow +
                ((item.busyTarget as number) - busyNow) * Math.min(dt * 6, 1);
            item.busy = busyNext;

            if (Math.abs((item.busyTarget as number) - busyNext) > 0.01) {
                sawAwake = true;
            }

            gl.uniform1f(g.u.uShadowK, 0.85 + 0.9 * busyNext);

            // light/dark: a small control over a dark ground turns dark (with light text); big panels do not flip
            if (item.kind === 'ctl' && h < 64 && !this.overlay) {
                if (
                    this.frame % 12 === oi % 12 ||
                    item.flipTarget === undefined
                ) {
                    const gl0 = this.groundLum(item, r);
                    const was = item.flipTarget ?? 0;
                    item.flipTarget =
                        gl0 === null
                            ? 0
                            : gl0 < 0.36
                              ? 1
                              : gl0 > 0.48
                                ? 0
                                : was;
                }
            } else {
                item.flipTarget = 0;
            }

            const flipNow = item.flip ?? 0;
            const flipNext =
                flipNow +
                ((item.flipTarget as number) - flipNow) * Math.min(dt * 7, 1);
            item.flip = flipNext;

            if (Math.abs((item.flipTarget as number) - flipNext) > 0.01) {
                sawAwake = true;
            }

            const nowDark = flipNext > 0.5;

            if (nowDark !== !!item.flipDark) {
                item.flipDark = nowDark;
                el.toggleAttribute('data-gl-dark', nowDark);
                // the page's picture or panel under it is solid (the canvas cannot show through), so over a dark
                // ground the control carries its own dark frosted glass; back on light ground it is clear again
                const skin = (name: string, value: string) =>
                    el.style.setProperty(name, value, 'important');
                skin(
                    'background',
                    nowDark
                        ? 'linear-gradient(180deg, rgba(46,50,64,0.5), rgba(22,24,34,0.42))'
                        : 'transparent',
                );
                skin(
                    'box-shadow',
                    nowDark
                        ? 'inset 0 1px 1px rgba(255,255,255,0.32), 0 0 0 0.5px rgba(255,255,255,0.22)'
                        : 'none',
                );
                skin(
                    'backdrop-filter',
                    nowDark ? 'blur(14px) saturate(1.4)' : 'none',
                );
                skin(
                    '-webkit-backdrop-filter',
                    nowDark ? 'blur(14px) saturate(1.4)' : 'none',
                );
            }

            gl.uniform1f(g.u.uFlip, flipNext);
            const tn = item.tint;
            gl.uniform4f(
                g.u.uTint,
                tn ? tn[0] : 0,
                tn ? tn[1] : 0,
                tn ? tn[2] : 0,
                tn ? tn[3] : 0,
            );
            gl.uniform1f(g.u.uHiCon, this.a11y.contrast ? 1 : 0);
            gl.uniform3f(
                g.u.uSrc,
                this.lightSrc.x,
                this.lightSrc.y,
                this.lightSrc.item === item ? 0 : this.lightSrc.z,
            );
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        gl.disableVertexAttribArray(aq);
        gl.disable(gl.SCISSOR_TEST);
        gl.activeTexture(gl.TEXTURE0);
        this.applyHoles();
        this.anyAwake = sawAwake;
        this.dirty = false;
    }
}
