import * as THREE from 'three';

// Picking: which tile is under the pointer. A tile can be clicked once it is at least MIN_CLICK_PX tall on screen.
// Tiles dissolving right in front of the camera are looked through. Lane pieces can't be picked at the portrait;
// portrait-only tiles can't be picked once you fly.
export const MIN_CLICK_PX = 34;

export function createPicking({ camera, field }) {
    const ray = new THREE.Raycaster(),
        ndc = new THREE.Vector2(),
        tmp = new THREE.Vector3();

    function pxHeight(i, focal) {
        const w = field.world[i];
        tmp.copy(w.pos).applyMatrix4(camera.matrixWorldInverse);
        const d = -tmp.z;
        if (d <= w.h * 1.7) return 0; // behind, or already mostly dissolved (it fades between 1.1 and 2.6 heights)
        return (w.h / d) * focal;
    }

    // pointer in CSS px relative to the canvas; returns a tile index or -1
    function pick(x, y, W, H, focal, flying) {
        ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        for (const hit of ray.intersectObject(field.mesh, false)) {
            const i = hit.instanceId;
            if (
                i >= field.T ||
                (flying ? field.world[i].hideFly : i >= field.N)
            )
                continue;
            const px = pxHeight(i, focal);
            if (px === 0) continue;
            return px >= MIN_CLICK_PX ? i : -1;
        }
        return -1;
    }

    return { pick };
}
