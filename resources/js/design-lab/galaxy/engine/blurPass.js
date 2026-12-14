import * as THREE from 'three';

// The field behind an open box: a real gaussian blur at half resolution (two separable passes), not mip levels.
// Everything stays premultiplied (tiles are opaque, the background clear), so the page background shows through.
export function createBlurPass(renderer) {
    const material = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: null },
            uDir: { value: new THREE.Vector2(1, 0) },
            uRadius: { value: 0 },
            uTexel: { value: new THREE.Vector2(1, 1) },
        },
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uDir; uniform float uRadius; uniform vec2 uTexel; varying vec2 vUv;
      void main() {
        // 13 taps along one axis with gaussian weights, spread by uRadius (texels of the half-size target)
        float w[7];
        w[0] = 0.1964; w[1] = 0.1760; w[2] = 0.1255; w[3] = 0.0713; w[4] = 0.0323; w[5] = 0.0117; w[6] = 0.0034;
        vec2 step = uDir * uTexel * uRadius / 6.0;
        vec4 c = texture2D(uMap, vUv) * w[0];
        for (int i = 1; i < 7; i++) { vec2 o = step * float(i); c += (texture2D(uMap, vUv + o) + texture2D(uMap, vUv - o)) * w[i]; }
        gl_FragColor = c;
      }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    const quadScene = new THREE.Scene();
    quadScene.add(quad);
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const size = new THREE.Vector2();
    let rtA = null,
        rtB = null;

    // amount 0..1 (uSoft); below 0.03 (or with reduced motion) the scene is drawn straight
    function render(scene, camera, amount, reduced) {
        if (amount < 0.03 || reduced) {
            renderer.render(scene, camera);
            return;
        }
        renderer.getDrawingBufferSize(size);
        const w = Math.max(2, Math.round(size.x / 2)),
            h = Math.max(2, Math.round(size.y / 2));
        if (!rtA || rtA.width !== w || rtA.height !== h) {
            rtA?.dispose();
            rtB?.dispose();
            const options = {
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                stencilBuffer: false,
            };
            rtA = new THREE.WebGLRenderTarget(w, h, {
                ...options,
                depthBuffer: true,
            });
            rtB = new THREE.WebGLRenderTarget(w, h, {
                ...options,
                depthBuffer: false,
            });
        }
        const u = material.uniforms;
        u.uTexel.value.set(1 / w, 1 / h);
        u.uRadius.value = amount * amount * 3.5; // ~7 screen px at the end of the ease: out of focus, still readable
        renderer.setRenderTarget(rtA);
        renderer.clear();
        renderer.render(scene, camera);
        u.uMap.value = rtA.texture;
        u.uDir.value.set(1, 0);
        renderer.setRenderTarget(rtB);
        renderer.render(quadScene, quadCam);
        u.uMap.value = rtB.texture;
        u.uDir.value.set(0, 1);
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(quadScene, quadCam);
    }

    return {
        render,
        dispose() {
            rtA?.dispose();
            rtB?.dispose();
            material.dispose();
            quad.geometry.dispose();
        },
    };
}
