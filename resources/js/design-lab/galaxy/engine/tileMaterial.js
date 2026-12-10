import * as THREE from 'three';

// The tile shader. One instanced 4:3 plane per tile, sampling its picture from an atlas sheet.
// uFog/uFogV/uBlur go 0 -> 1 as you fly away from the portrait (P3); uSoft rises while a box is open (P5).
// The hi-res variant (P9) draws one close piece from its own sharp image, over its tile, with the same look.
export const MAX_SHEETS = 8;

const vertexShader = /* glsl */ `
  attribute vec2 aSlot;     // column, row of the tile inside its sheet
  attribute float aSheet;   // which atlas sheet
  attribute vec3 aMean;     // the image's mean colour (shown until its sheet arrives)
  attribute float aDim;     // halo pieces are fainter at the portrait
  attribute float aFill;    // 1: portrait-only filler
  attribute float aHero;    // 1: lane piece
  uniform float uCols;
  uniform float uFogV;
  uniform float uRows[${MAX_SHEETS}];
  uniform vec2 uTilePx;
  uniform float uBlur;
  uniform float uSoft;
  uniform float uHover;     // instance under the pointer (-1: none)
  varying vec2 vUv; varying vec2 vLocal; varying vec3 vMean;
  varying float vFade; varying float vDepth; varying float vBias; varying float vSheet; varying float vDim; varying float vFill;
  varying float vHover;

  void main() {
    vHover = abs(float(gl_InstanceID) - uHover) < 0.5 ? 1.0 : 0.0;
    vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
    float h = length(instanceMatrix[1].xyz);
    float d = -mv.z;
    vDepth = d;
    vLocal = uv;
    vFade = smoothstep(h * 1.1, h * 2.6, d);   // dissolve just before a tile would fill the view
    // depth of field: far tiles sample smaller mip levels (soft), near ones sharpen
    vBias = uBlur * pow(smoothstep(45.0, 1150.0, d), 0.75) * 5.0 + uSoft * 0.6;
    vec2 pad = 0.5 * exp2(vBias) / uTilePx + 0.002;   // keep blurred samples inside the tile
    vec2 inset = mix(pad, 1.0 - pad, uv);
    float rows = 1.0;
    for (int i = 0; i < ${MAX_SHEETS}; i++) if (float(i) == aSheet) rows = uRows[i];
    vUv = vec2((aSlot.x + inset.x) / uCols, 1.0 - (aSlot.y + 1.0 - inset.y) / rows);
    vFade *= aHero > 0.5 ? smoothstep(0.25, 0.9, uFogV) : 1.0;   // lane pieces appear once you leave the portrait
    vMean = aMean; vSheet = aSheet; vDim = aDim; vFill = aFill;
    gl_Position = projectionMatrix * mv;
  }`;

// hi-res piece: a plain mesh (scaled 4:3 plane), its own image in uMap, fading in with uIn
const hiVertexShader = /* glsl */ `
  uniform vec3 uMean;
  uniform float uSoft;
  varying vec2 vUv; varying vec2 vLocal; varying vec3 vMean;
  varying float vFade; varying float vDepth; varying float vBias; varying float vSheet; varying float vDim; varying float vFill;
  varying float vHover;

  void main() {
    vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
    float h = length(modelMatrix[1].xyz);
    float d = -mv.z;
    vFade = smoothstep(h * 1.1, h * 2.6, d);
    vDepth = d; vLocal = uv; vUv = uv; vMean = uMean;
    vHover = 0.0; vSheet = -1.0; vBias = uSoft * 0.6; vDim = 1.0; vFill = 0.0;
    gl_Position = projectionMatrix * mv;
  }`;

const sheetSamplers = Array.from(
    { length: MAX_SHEETS },
    (_, i) => `uniform sampler2D uSheet${i};`,
).join('\n');
const sampleSheet = Array.from(
    { length: MAX_SHEETS },
    (_, i) =>
        `${i ? 'else ' : ''}if (vSheet < ${i}.5) { c = texture2D(uSheet${i}, vUv, vBias).rgb; ready = uReady[${i}]; }`,
).join('\n');

const frag = (hi) => /* glsl */ `
  ${
      hi
          ? 'uniform sampler2D uMap;'
          : `${sheetSamplers}
  uniform float uReady[${MAX_SHEETS}];   // time (s) each sheet arrived; 1e6 = not yet`
  }
  uniform float uTime;
  uniform float uFog;
  uniform float uIn;
  uniform float uSoft;
  uniform vec3 uBg;
  varying vec2 vUv; varying vec2 vLocal; varying vec3 vMean;
  varying float vFade; varying float vDepth; varying float vBias; varying float vSheet; varying float vDim; varying float vFill;
  varying float vHover;

  float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  void main() {
    float a = vFade * uIn * (1.0 - vFill * smoothstep(0.0, 0.6, uFog));
    if (a < 0.999 && noise(gl_FragCoord.xy) > a) discard;   // order-free dissolve

    // rounded corners: radius 6% of the tile height
    vec2 q = abs((vLocal - 0.5) * vec2(4.0 / 3.0, 1.0)) - vec2(2.0 / 3.0, 0.5) + 0.06;
    if (length(max(q, 0.0)) > 0.06) discard;

    vec3 c = vec3(0.0);
    ${
        hi
            ? 'c = texture2D(uMap, vUv, vBias).rgb;'
            : `float ready = 1e6;
    ${sampleSheet}
    // progressive load: mean colour until the sheet arrives, then each tile develops on its own beat
    float beat = fract(sin(dot(floor(vUv * 64.0) + vSheet * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
    c = mix(vMean, c, smoothstep(0.0, 1.0, clamp((uTime - ready - beat * 0.9) / 0.6, 0.0, 1.0)));`
    }

    c = mix(uBg, c, mix(vDim, 1.0, uFog));                       // fainter halo at the portrait
    float edge = min(min(vLocal.x, 1.0 - vLocal.x), min(vLocal.y, 1.0 - vLocal.y));
    if (vHover > 0.5) { c = mix(c, vec3(1.0), 0.06); if (edge < 0.014) c = vec3(1.0); }   // hovered: a touch brighter, white edge
    c = mix(c, uBg, smoothstep(520.0, 1300.0, vDepth) * uFog);   // far tiles sink into the background once flying
    c = mix(c, uBg, uSoft * 0.35);
    gl_FragColor = vec4(c, 1.0);
  }`;

export function createTileMaterial({ cols, tilePx, bg }) {
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;
    const uniforms = {
        uCols: { value: cols },
        uRows: { value: new Array(MAX_SHEETS).fill(1) },
        uTilePx: { value: new THREE.Vector2(tilePx[0], tilePx[1]) },
        uReady: { value: new Array(MAX_SHEETS).fill(1e6) },
        uTime: { value: 0 },
        uFog: { value: 0 },
        uFogV: { value: 0 },
        uBlur: { value: 0 },
        uSoft: { value: 0 },
        uIn: { value: 1 },
        uHover: { value: -1 },
        uBg: { value: new THREE.Vector3(...bg) },
    };
    for (let i = 0; i < MAX_SHEETS; i += 1)
        uniforms[`uSheet${i}`] = { value: blank };
    return new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader: frag(false),
        uniforms,
    });
}

// a sharp copy of one piece: shares the field's uniforms (fog, softness, background...), adds its own image and fade
export function createHiMaterial(fieldUniforms, mean) {
    return new THREE.ShaderMaterial({
        vertexShader: hiVertexShader,
        fragmentShader: frag(true),
        polygonOffset: true, // drawn over its own tile at the same depth
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
        uniforms: {
            ...fieldUniforms,
            uMap: { value: null },
            uMean: { value: new THREE.Vector3(...mean) },
            uIn: { value: 0 },
        },
    });
}
