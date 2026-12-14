// Portrait framing. The portrait (PORTRAIT_H world units tall at depth D0) is fitted into the free part of the
// window: from under the top row to a little past the bottom (the big name sits over the bust), slightly above
// the middle. The projection centre is moved there with setViewOffset, so the halftone still lines up exactly
// from the camera. The frame glides between layouts (e.g. when the box opens beside it, P5).
const PORTRAIT_H = 100;
const WIDE = 860; // px; narrower windows use the phone framing

export function createStage(camera, D) {
    const frame = { cx: 0, cy: 0, w: 0, h: 0, ready: false };
    let focal = 1;

    // layout: { W, H, top: px under the top row (0 if none yet), box: DOMRect of an open box or null }
    function update(layout, dt = 1) {
        const { W, H, box } = layout;
        const wide = W > WIDE;
        const top = Math.max((layout.top || 0) + 10, H * 0.085);
        let x0 = 0,
            x1 = W,
            y0 = top,
            y1 = Math.max(top + 200, H * 1.07);
        if (box) {
            if (wide) x0 = box.right;
            else y1 = Math.max(top + 160, H - box.height - 30);
        }
        const target = {
            cx: (x0 + x1) / 2,
            cy: (y0 + y1) / 2 - (box ? 0 : H * 0.08),
            w: x1 - x0,
            h: y1 - y0,
        };
        if (!wide && !box)
            Object.assign(target, { h: H * 0.7, cy: H * 0.475, cx: W * 0.47 }); // phones: bigger, lower, nudged left

        const k = frame.ready ? 1 - Math.exp(-dt * 5) : 1;
        for (const key of ['cx', 'cy', 'w', 'h'])
            frame[key] += (target[key] - frame[key]) * k;
        frame.ready = true;

        const fitH =
            2 *
            Math.atan((PORTRAIT_H / 1.03 / 2 / D.D0) * (H / frame.h)) *
            (180 / Math.PI);
        const fitW =
            2 *
            Math.atan(
                ((PORTRAIT_H * D.aspect) / 0.96 / 2 / D.D0 / camera.aspect) *
                    (W / frame.w),
            ) *
            (180 / Math.PI);
        camera.fov = wide || box ? Math.max(fitH, fitW) : fitH;
        camera.setViewOffset(W, H, W / 2 - frame.cx, H / 2 - frame.cy, W, H);
        camera.updateProjectionMatrix();
        focal = H / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }

    return {
        update,
        get focal() {
            return focal;
        },
        reset() {
            frame.ready = false;
        },
    };
}
