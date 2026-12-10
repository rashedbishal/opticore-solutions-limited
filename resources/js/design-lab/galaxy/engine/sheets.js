import * as THREE from 'three';

// Image sheets without a single dropped frame (P9).
// A worker downloads a sheet (with byte progress), decodes it, builds every mip level and cuts each level into ~1 MB
// strips. The strips are then uploaded one at a time into an immutable WebGL2 texture (texStorage2D), smallest
// levels first: once everything but the full-size level is in, the sheet is shown (sampling from level 1, which is
// all the portrait and the far field need); the full-size level follows and the texture then switches to it.
// The texture reaches three.js as a THREE.ExternalTexture (the public way to hand it a raw WebGL texture).
// Where that isn't possible (Safari, no Worker/OffscreenCanvas, WebGL1) the caller decodes on the main thread instead.
const STRIP_BYTES = 1 << 20;

const WORKER = `self.onmessage = async (e) => {
  const { id, url, strip } = e.data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const total = +res.headers.get("Content-Length") || 0, reader = res.body && res.body.getReader(), parts = [];
    let got = 0;
    if (reader) for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (total) self.postMessage({ id, p: [got, total] }); }
    const blob = reader ? new Blob(parts) : await res.blob();
    const bmp = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const W = bmp.width, H = bmp.height, n = Math.floor(Math.log2(Math.max(W, H))), levels = [], transfer = [];
    let level = bmp;
    for (let l = 0; l <= n; l++) {
      if (l) level = await createImageBitmap(level, { resizeWidth: Math.max(1, W >> l), resizeHeight: Math.max(1, H >> l), resizeQuality: "medium" });
      const w = level.width, h = level.height, rows = Math.max(1, Math.floor(strip / (w * 4))), strips = [];
      for (let y = 0; y < h; y += rows) { const s = await createImageBitmap(level, 0, y, w, Math.min(rows, h - y)); strips.push([y, s]); transfer.push(s); }
      levels.push(strips);
    }
    self.postMessage({ id, W, H, levels }, transfer);
  } catch (err) { self.postMessage({ id, err: String(err) }); }
};`;

export function createSheetStreamer(renderer, { safari }) {
    const usable =
        !safari &&
        typeof Worker !== 'undefined' &&
        typeof OffscreenCanvas !== 'undefined' &&
        renderer.capabilities.isWebGL2;
    let worker = null,
        nextId = 0;
    const pending = new Map();
    const jobsA = [],
        jobsB = []; // A: the small levels (the sheet shows when done), B: the full-size level
    const textures = [];

    // -> Promise<{ W, H, levels } | null> (null: decode on the main thread instead)
    function decode(url, onBytes) {
        if (!usable) return Promise.resolve(null);
        try {
            if (!worker) {
                worker = new Worker(
                    URL.createObjectURL(
                        new Blob([WORKER], { type: 'text/javascript' }),
                    ),
                );
                worker.onmessage = (e) => {
                    const job = pending.get(e.data.id);
                    if (!job) return;
                    if (e.data.p) {
                        job.onBytes(...e.data.p);
                        return;
                    }
                    pending.delete(e.data.id);
                    job.resolve(e.data.err ? null : e.data);
                };
            }
            const id = ++nextId;
            return new Promise((resolve) => {
                pending.set(id, { resolve, onBytes });
                worker.postMessage({ id, url, strip: STRIP_BYTES });
            });
        } catch {
            return Promise.resolve(null);
        }
    }

    // queue a decoded sheet's strips; onShow(texture) when it can be drawn, onFull() when the full level is in
    function queue(decoded, onShow, onFull) {
        const gl = renderer.getContext(),
            state = renderer.state,
            n = decoded.levels.length;
        const glTex = gl.createTexture();
        state.bindTexture(gl.TEXTURE_2D, glTex);
        gl.texStorage2D(gl.TEXTURE_2D, n, gl.RGBA8, decoded.W, decoded.H);
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, n - 1);
        const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
        if (aniso)
            gl.texParameterf(
                gl.TEXTURE_2D,
                aniso.TEXTURE_MAX_ANISOTROPY_EXT,
                renderer.capabilities.getMaxAnisotropy(),
            );
        state.unbindTexture();
        const texture = new THREE.ExternalTexture(glTex);
        textures.push({ texture, glTex });
        const strips = (l) =>
            decoded.levels[l].map(([y, bitmap]) => [l, y, bitmap]);
        const small = [];
        for (let l = n - 1; l >= 1; l -= 1) small.push(...strips(l));
        jobsA.push({ glTex, list: small, done: () => onShow(texture) });
        jobsB.push({ glTex, list: strips(0), full: true, done: onFull });
    }

    function uploadOne() {
        const job = jobsA[0] || jobsB[0];
        if (!job) return false;
        const gl = renderer.getContext(),
            state = renderer.state,
            [level, y, bitmap] = job.list.shift();
        state.bindTexture(gl.TEXTURE_2D, job.glTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage2D(
            gl.TEXTURE_2D,
            level,
            0,
            y,
            bitmap.width,
            bitmap.height,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            bitmap,
        );
        try {
            bitmap.close();
        } catch {
            /* already released */
        }
        if (!job.list.length && job.full)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
        state.unbindTexture();
        if (!job.list.length) {
            (job === jobsA[0] ? jobsA : jobsB).shift();
            job.done?.();
        }
        return true;
    }

    return {
        decode,
        queue,
        get pending() {
            return jobsA.length + jobsB.length;
        },
        // upload strips for up to budgetMs (behind the loader), or exactly one (budgetMs = 0, during the flight)
        drain(budgetMs = 0) {
            const t0 = performance.now();
            if (!uploadOne()) return;
            while (
                budgetMs > 0 &&
                performance.now() - t0 < budgetMs &&
                uploadOne()
            );
        },
        dispose() {
            worker?.terminate();
            const gl = renderer.getContext();
            for (const { glTex } of textures) gl.deleteTexture(glTex);
        },
    };
}
