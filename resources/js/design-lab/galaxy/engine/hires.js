import * as THREE from 'three';
import { createHiMaterial } from './tileMaterial.js';

// High-resolution swaps for pieces close to the camera (P9). A piece at least HI_PX tall on screen gets a sharp copy
// (public/hi/*.webp, 1024x768) drawn over its tile; at most HI_MAX at a time, the largest first. Sharp images go to
// the GPU one per frame at most, so a burst of arrivals never causes a hitch; textures are cached (LRU, 60).
export const HI_PX = 170;
const HI_MAX = 22;
const CACHE = 60;

export function createHires({
    scene,
    camera,
    field,
    D,
    baseUrl,
    loadTexture,
    renderer,
}) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const active = new Map(); // tile -> { mesh, image, born }
    const cache = new Map(); // url -> Promise<Texture | null>
    const uploads = [];
    const tmp = new THREE.Vector3();
    let frame = 0;

    function texture(url) {
        if (!cache.has(url)) {
            cache.set(
                url,
                loadTexture(url).catch(() => null),
            );
            if (cache.size > CACHE) {
                const [key, old] = cache.entries().next().value;
                cache.delete(key);
                old.then((t) => t?.dispose());
            }
        }
        return cache.get(url);
    }

    function drop(i) {
        const h = active.get(i);
        if (!h) return;
        scene.remove(h.mesh);
        h.mesh.material.dispose();
        active.delete(i);
    }

    const onScreen = (i) => {
        tmp.copy(field.world[i].pos).project(camera);
        return Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 && tmp.z < 1;
    };

    function update(now, { focal, grow, laneOn }) {
        for (const [i, h] of active) {
            if (h.born)
                h.mesh.material.uniforms.uIn.value = Math.min(
                    1,
                    (now - h.born) / 350,
                );
            if (i >= field.N && i < field.T) h.mesh.visible = laneOn; // lane pieces stay hidden at the portrait (sharp copies too)
        }
        const upload = uploads.shift();
        if (upload) upload();
        frame += 1;
        if (frame % 6) return;
        const candidates = [];
        for (let i = 0; i < field.T; i += 1) {
            const w = field.world[i],
                z = w.pos.z - camera.position.z;
            if (z > -w.h * 1.1) continue;
            const px = (w.h / -z) * focal;
            if (
                px < HI_PX ||
                (w.hideFly && grow > 0.3) ||
                (i >= field.N && !laneOn) ||
                field.tileImg[i] < 0 ||
                !onScreen(i)
            )
                continue;
            candidates.push([px, i]);
        }
        candidates.sort((a, b) => b[0] - a[0]);
        const want = new Set(candidates.slice(0, HI_MAX).map((c) => c[1]));
        for (const [i] of active) if (!want.has(i)) drop(i);
        for (const i of want) {
            if (active.has(i)) continue;
            const j = field.tileImg[i],
                image = D.images[j],
                w = field.world[i];
            const material = createHiMaterial(field.material.uniforms, [
                image[5] / 255,
                image[6] / 255,
                image[7] / 255,
            ]);
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.copy(w.pos);
            mesh.scale.set((w.h * D.cell[0]) / D.cell[1], w.h, 1);
            const h = { mesh, image: j, born: 0 };
            active.set(i, h);
            texture(`${baseUrl}${image[4]}?v=${D.version}`).then((t) => {
                if (!t) return;
                uploads.push(() => {
                    if (active.get(i) !== h) return; // dropped meanwhile
                    if (!t.userData.uploaded) {
                        renderer.initTexture(t);
                        t.userData.uploaded = true;
                    }
                    material.uniforms.uMap.value = t;
                    h.born = performance.now();
                    scene.add(mesh);
                });
            });
        }
    }

    return {
        update,
        drop,
        get count() {
            return active.size;
        },
        dispose() {
            for (const [i] of active) drop(i);
            geometry.dispose();
            cache.forEach((p) => p.then((t) => t?.dispose()));
        },
    };
}
