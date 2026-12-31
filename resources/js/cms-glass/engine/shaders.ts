// Part of the CMS glass engine (GlassEngine.ts); moved here unchanged on 2026-12-26.

export const VERT =
    'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

export const BLIT = `
precision mediump float;
uniform sampler2D uW; uniform vec2 uSize;
void main(){ gl_FragColor = vec4(texture2D(uW, gl_FragCoord.xy / uSize).rgb, 1.0); }
`;

export const GLASS_VERT = `
attribute vec2 a;
uniform vec2 uView, uBox0, uBox1; // box in css px, y down
uniform vec2 uSpan;               // the canvas: its height in css px, and how far it reaches above the screen
void main(){
  vec2 px = mix(uBox0, uBox1, a * 0.5 + 0.5);
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - (px.y + uSpan.y) / uSpan.x * 2.0, 0.0, 1.0);
}
`;

// The picture of what lies under one piece covers only the area around it: its left, top, width and height.
// The glass bends only what is really beneath it. A label above a field or a colour beside it is not under the glass,
// so it never shows in the rim: like the home page's button, the rim is lit by the moving waves and by nothing else.
export const UNDER_GLSL = `
vec2 underAt(vec2 p) { return (p - uSMap.xy) / uSMap.zw; }
float beneath(float d) { return 1.0 - smoothstep(-2.5, -0.5, d); }
`;

// the way out of the glass; on the lines where two edges are equally near there is none, and dividing by nothing
// there drew a bright hairline across large cards
export const OUTWARD_GLSL = `
vec2 outward(vec2 g) { float l = length(g); return l > 0.01 ? g / l : vec2(0.0, -1.0); }
`;

// The demo's button glass (lens, rim, gloss, lit border, shadow), for a rounded box.
export const GLASS_FRAG = `
precision highp float;
uniform sampler2D uW, uS;
uniform vec2 uSpan;
uniform vec4 uSMap;
uniform vec2 uView, uCenter, uHalf, uMouse, uPull, uGrab, uBody, uScale;
uniform float uSceneOn, uRad, uDpr, uHover, uPress, uNest, uKind, uOverlay, uSlosh, uDeform, uFade, uFrost, uHiCon, uMilk, uHaze, uOutline;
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
${OUTWARD_GLSL}
${UNDER_GLSL}
vec4 acc = vec4(0.0);
void over(vec3 c, float alpha) {
  alpha = clamp(alpha, 0.0, 1.0);
  acc = vec4(c * alpha, alpha) + acc * (1.0 - alpha);
}

void main() {
  vec2 s = vec2(gl_FragCoord.x / uDpr, uSpan.x - gl_FragCoord.y / uDpr - uSpan.y);
  vec2 p = s - uCenter;
  float h = min(uHalf.y, 28.0);       // the rim and light keep a steady thickness on big panels
  float d = sdf(p);
  float inside = 1.0 - smoothstep(-0.7, 0.7, d);

  vec3 shade = mix(vec3(0.10, 0.10, 0.12), uTint.rgb * 0.5, uTint.a);   // a tinted control casts a tinted shadow
  float lift = clamp(uHover * 0.3 + uPress * 0.7, 0.0, 1.0);   // the glass lifts: its shadow drops further and spreads
  float sd = max(sdf(p - vec2(0.0, h * (0.30 + 0.16 * lift))), 0.0);
  float spread = h * (0.62 + 0.22 * lift);
  float cd = max(sdf(p - vec2(0.0, h * 0.08)), 0.0);
  // (the shadow falls below the BOTTOM of the piece: measured from the middle, a tall piece such as a resized text area
  // would get grey bands down both of its sides; for a piece as short as a field this is exactly as before)
  float tall = max(uHalf.y - h, 0.0);
  float below = smoothstep(-h * 0.5 + tall, h * 1.0 + tall, p.y - uBody.y);
  float kindScale = (uKind > 0.5 ? 0.55 : 1.0) * 0.45 * uShadowK * (1.0 + 0.8 * uTint.a) * (1.0 + 1.1 * uOutline) * (uKind > 0.5 ? 1.0 + 0.9 * clamp(uHaze, 0.0, 1.0) : 1.0);   // (a field on a card lifts off it)   // panels cast a gentler shadow; all are light at rest
  float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                + 0.05 * exp(-cd * cd / (h * h * 0.02))) * below * (1.0 - inside) * kindScale;

  // the waves are light: where one runs near the border it lights up
  float lit = 0.0;
  vec2 e2 = vec2(0.8, 0.0);
  vec2 nn = outward(vec2(sdf(p + e2.xy) - sdf(p - e2.xy), sdf(p + e2.yx) - sdf(p - e2.yx)));
  if (abs(d) < h * 1.2 && uOverlay < 0.5) {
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
  float near = 1.0 - smoothstep(0.2, 1.0, length(tip) / clamp(uHalf.y * 3.0, 46.0, 85.0));   // a soft disc of light at the fingertip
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
  // the middle magnifies, and the thick rim pulls the surroundings in and squeezes them along the border
  vec2 view = s - q0 * vec2(0.32, 0.42) * mag + n * bend * h * 0.85;
  vec3 behind = waves(view);
  if (uKind < 0.5 && uOverlay < 0.5) {
    // a light frosted blur, a little stronger toward the rim (the demo's 'frosted' view, fewer taps)
    float fr = h * (0.09 + 0.10 * bend) * (1.0 + 2.4 * uFrost + 3.0 * uHaze);
    vec3 sum = behind * 2.0;
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float a = fi * 2.39996;
      float rr = fr * sqrt((fi + 0.5) / 10.0);
      sum += waves(view + vec2(cos(a), sin(a)) * rr);
    }
    behind = sum / 12.0;
  }
  // a hazy card: the waves behind it are not seen at all, only an even soft light (a panel is not blurred above)
  if (uOverlay < 0.5) behind = mix(behind, vec3(0.78, 0.795, 0.865), clamp(uHaze * 0.5, 0.0, 1.0));
  if (uSceneOn > 0.5 && uOverlay < 0.5 && uFrost < 0.5) {
    // the lens bends what lies under it (text, icons, colours), sharp, at the same bent coordinates as the waves
    // what lies under glass is soft, as in Apple's clip: the text beneath is seen blurred, never sharp
    vec4 sc = texture2D(uS, underAt(view)) * 0.28;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854;
      sc += texture2D(uS, underAt(view + vec2(cos(a), sin(a)) * 2.8)) * 0.09;
    }
    sc *= beneath(sdf(view - uCenter));
    behind = behind * (1.0 - sc.a) + sc.rgb;
  }
  if (uOverlay < 0.5) over(behind, uKind > 0.5 ? mix(1.0, 0.3, uNest) : mix(1.0, 0.85, uNest));

  if (uOverlay < 0.5) over(vec3(1.0), (0.06 + 0.05 * clamp(0.5 - c0.y / (h * 2.0), 0.0, 1.0) + 0.5 * uFrost + 0.5 * uHiCon) * (1.0 - uFlip));
  if (uOverlay < 0.5) over(vec3(0.04, 0.045, 0.06), 0.34 * uFlip);
  // a table card is milky: a white fill over the blurred ground, so the page behind it hardly shows
  if (uOverlay < 0.5) over(vec3(1.0), min(max(uMilk, 0.0) * 0.74, 0.96) * (1.0 - uFlip));
  // (a negative milk is a cool grey instead: a field or button on a milky card, to be seen on it)
  if (uOverlay < 0.5) over(vec3(0.56, 0.61, 0.78), clamp(-uMilk, 0.0, 1.0) * 0.32 * (1.0 - uFlip));

  // Tint: coloured glass. Over a bright ground the tone is bright and vivid, over a dark ground deeper, and the
  // ground still shows through, so the control keeps the character of glass instead of a flat fill.
  if (uTint.a > 0.0 && uOverlay < 0.5) {
    float lum = dot(behind, vec3(0.299, 0.587, 0.114));
    vec3 tone = clamp(uTint.rgb * mix(0.6, 1.12, lum) + vec3(0.05) * lum, 0.0, 1.0);
    over(tone, uTint.a * 0.84);
  }

  // the border lit by the waves nearby: a bright line with a soft glow inside it
  over(vec3(1.0), lit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / (h * 0.25)) * (1.0 - clamp(uHaze * 0.5, 0.0, 1.0))));

  // thickness: the glass gathers a faint neutral shade just inside the rim, mostly below
  over(vec3(0.55, 0.56, 0.60), bend * 0.10 * smoothstep(-0.3, 1.0, n.y));

  // fine rim: a bright white line, strongest where it faces the light (top left, leaning toward the pointer) and
  // on the opposite edge, a soft grey elsewhere
  vec2 L = normalize(vec2(-0.55, -0.83) + clamp(uMouse / uHalf, -1.0, 1.0) * vec2(0.55, 0.35) * uHover);
  float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
  float facing = dot(n, L);
  float spec = pow(max(facing, 0.0), 4.0) + 0.75 * pow(max(-facing, 0.0), 4.0);
  over(vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
  over(vec3(1.0), rim * (0.55 + 0.45 * spec));
  over(vec3(1.0), exp(-pow((depth - h * 0.12) / (h * 0.09), 2.0)) * (0.08 + 0.30 * spec));
  // gloss: a soft bright band just inside the lower edge, a faint one along the top
  over(vec3(1.0), 0.24 * exp(-pow((depth - h * 0.16) / (h * 0.11), 2.0)) * smoothstep(0.1, 1.0, n.y));
  over(vec3(1.0), 0.12 * exp(-pow((depth - h * 0.07) / (h * 0.05), 2.0)) * smoothstep(0.1, 1.0, -n.y));

  float gd = dot(f / vec2(h * 1.1, h * 0.82), f / vec2(h * 1.1, h * 0.82));
  float glow = uHover / ((1.0 + gd * 1.3) * (1.0 + gd * 1.3));
  over(vec3(1.0), 0.32 * glow);
  over(vec3(1.0), amount * (0.03 + 0.6 * near) + nb * 0.16);
  // Increased Contrast: a crisp dark outline on the light piece
  over(vec3(0.07, 0.08, 0.12), uHiCon * exp(-pow((depth - 0.9) / 0.8, 2.0)));

  gl_FragColor = (acc * inside + vec4(shade * shadow + spill + halo, shadow + spill + halo)) * uFade;
}
`;

// The demo modal's own glass (initServiceModal, the "lens" style), ported line for line: used by every
// card, table panel and modal sheet. uSoft is a well blurred copy of the waves, as in the demo.
export const SHEET_FRAG = `
precision highp float;
uniform sampler2D uW, uSoft, uS;
uniform vec2 uSpan;
uniform vec4 uSMap;
uniform vec2 uView, uC, uHalf, uPull, uGrab, uScale, uMouse;
uniform float uSceneOn, uDpr, uRad, uSlosh, uHover, uPress, uSolid, uOverlay, uFade, uFrost, uHiCon, uMilk, uHaze;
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
${OUTWARD_GLSL}
${UNDER_GLSL}
void main() {
  vec2 p = vec2(gl_FragCoord.x / uDpr, uSpan.x - gl_FragCoord.y / uDpr - uSpan.y);
  float d = shape(p);
  float inside = 1.0 - smoothstep(-0.7, 0.7, d);

  float hs = clamp(min(uHalf.x, uHalf.y), 8.0, 60.0);
  // the shadow drops and spreads as the sheet lifts (a card at rest under the pointer lifts only when it is pressed)
  float lift = clamp(uHover * 0.6 * uOverlay + uPress, 0.0, 1.6);
  float sd = max(shape(p - vec2(0.0, hs * (0.30 + 0.16 * lift))), 0.0);
  float spread = hs * (0.62 + 0.22 * lift);
  float cd = max(shape(p - vec2(0.0, hs * 0.08)), 0.0);
  float below = smoothstep(uHalf.y * 0.2, uHalf.y + hs * 0.15, p.y - uC.y);
  float shadow = ((0.11 + 0.04 * lift) * exp(-sd * sd / (spread * spread))
                + 0.05 * exp(-cd * cd / (hs * hs * 0.02))) * below * (1.0 - inside)
               * mix(1.0, 0.72, smoothstep(30.0, 60.0, hs))
               * mix(0.45, 1.0, uOverlay) * (1.0 + 0.9 * clamp(uHaze, 0.0, 1.0));

  float waveLit = 0.0;
  if (abs(d) < 40.0 && uOverlay < 0.5) {
    vec2 nn = outward(vec2(shape(p + vec2(1.0, 0.0)) - shape(p - vec2(1.0, 0.0)),
                             shape(p + vec2(0.0, 1.0)) - shape(p - vec2(0.0, 1.0))));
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
  float near = 1.0 - smoothstep(22.0, 110.0, length(m));
  float nb = uSrc.z * exp(-length(p - uSrc.xy) / 150.0);
  float spill = (uPress * 0.3 * near + nb * 0.14) * exp(-max(d, 0.0) / 18.0) * (1.0 - inside);
  vec4 outside = vec4(vec3(0.10, 0.10, 0.12) * shadow + spill + halo, shadow + spill + halo);
  if (inside <= 0.0) { gl_FragColor = outside * uFade; return; }

  vec2 n = outward(vec2(shape(p + vec2(1.0, 0.0)) - d, shape(p + vec2(0.0, 1.0)) - d));
  float depth = max(-d, 0.0);
  // a card's rim is narrow, so it never reaches the text beside it; a dialog's is as thick as the sheet
  float band = clamp(min(uHalf.x, uHalf.y) * 0.55, 10.0, mix(22.0, 52.0, uOverlay));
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
  // magnified in the middle, and the rim pulls the surroundings in, as in the demo's modal
  // (a card taller than the screen magnifies around the part that is on the screen: around its own middle the view
  // would fall off the screen, where there is nothing to see but stripes)
  vec2 mid = clamp(uC, vec2(0.0), uView);
  vec2 s = mid + (p - mid) * zoom + n * curve * band * 0.9;
  // the background is seen through the glass as sharply as everything else on the page (a modal keeps its soft copy)
  // (a hazy card sees the well blurred copy too, as a modal does, and then only an even soft tone: no wave shows)
  vec3 col = (uOverlay > 0.5 || uHaze > 0.0) ? texture2D(uSoft, uvp(s)).rgb : texture2D(uW, uvp(s)).rgb;
  col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.15), 0.0, 1.0);
  // the tone of a modal's pane: frosted grey-lavender glass (the white fill below lightens it)
  col = mix(col, vec3(0.78, 0.795, 0.865), clamp(uHaze * 0.45, 0.0, 0.92));
  col = mix(col, vec3(1.0), min(uMilk * 0.74, 0.96));
  if (uSceneOn > 0.5 && uOverlay < 0.5 && uFrost < 0.5) {
    // the lens magnifies the middle and bends the rim: what lies under the piece is seen through it, sharp
    vec4 sc = texture2D(uS, underAt(s)) * beneath(shape(s));
    col = col * (1.0 - sc.a) + sc.rgb;
  }
  col = mix(col, vec3(1.0), 0.03 + 0.02 * uSolid + 0.55 * uFrost + 0.5 * uHiCon);
  col = mix(col, vec3(1.0), waveLit * (0.9 * exp(-depth / 1.6) + 0.35 * exp(-depth / 13.0) * (1.0 - clamp(uHaze * 0.5, 0.0, 1.0))));

  // thickness: a faint neutral shade just inside the rim, mostly below
  col = mix(col, vec3(0.55, 0.56, 0.60), curve * 0.10 * smoothstep(-0.3, 1.0, n.y));

  // fine rim: a bright white line, strongest top left and bottom right, soft grey elsewhere
  float toward = dot(n, normalize(vec2(-0.55, -0.83) + clamp(uMouse / uHalf, -1.0, 1.0) * vec2(0.55, 0.35) * uHover));
  float spec = pow(max(toward, 0.0), 4.0) + 0.75 * pow(max(-toward, 0.0), 4.0);
  float rim = exp(-pow((depth - 1.1) / 1.3, 2.0));
  col = mix(col, vec3(0.50, 0.51, 0.54), rim * 0.25 * (1.0 - spec));
  col = mix(col, vec3(1.0), rim * (0.42 + 0.45 * spec));
  col = mix(col, vec3(1.0), exp(-pow((depth - 4.0) / 3.0, 2.0)) * (0.05 + 0.20 * spec));
  // gloss: a soft bright band just inside the lower edge, a faint one along the top
  col = mix(col, vec3(1.0), 0.16 * exp(-pow((depth - band * 0.24) / (band * 0.18), 2.0)) * smoothstep(0.1, 1.0, n.y));
  col = mix(col, vec3(1.0), 0.12 * exp(-pow((depth - 3.5) / 2.5, 2.0)) * smoothstep(0.1, 1.0, -n.y));

  col = mix(col, vec3(1.0), uHover * 0.22 * exp(-dot(m, m) / 1600.0));
  col = mix(col, vec3(1.0), uPress * (0.02 + 0.5 * near) + nb * 0.12);
  col = mix(col, vec3(0.07, 0.08, 0.12), uHiCon * exp(-pow((depth - 0.9) / 0.8, 2.0)));

  gl_FragColor = (vec4(clamp(col, 0.0, 1.0), 1.0) * inside + outside * (1.0 - inside)) * uFade;
}
`;

export const SOFT_FRAG = `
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
