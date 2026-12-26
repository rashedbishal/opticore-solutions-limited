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
void main(){
  vec2 px = mix(uBox0, uBox1, a * 0.5 + 0.5);
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}
`;

// What sits next to a glass piece, as its rim sees it: looking outward from the edge it picks up the most
// colourful thing within reach (an icon tile, a badge, coloured text), not the plain glass in between.
// Returns the colour to tint the rim with, and how much.
export const REFLECT_GLSL = `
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
export const GLASS_FRAG = `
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
export const SHEET_FRAG = `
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
