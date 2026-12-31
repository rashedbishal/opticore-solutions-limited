/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { ocClipPool } from '../clipPool.js';
import { createSwarmPool } from '../swarmPool.js';
import { initStillSwarm } from './stillSwarm.js';
import { LITE, REDUCE, VIDEOS, cleanups } from '../shared.js';

/**
 * The video swarm: a mosaic of rounded video tiles with even gaps, filling the screen behind the
 * logo (between the background and the logo), after the user's sample. It is endless and random:
 * columns of random widths, each split into one to three tiles of random heights, are made at the
 * right as they are needed and dropped at the left, while the whole mosaic drifts slowly right to
 * left (about 40 px/s). It arrives with the service buttons (from the right edge, easing into the
 * drift) and leaves with them: its tiles fade out one after another from the right side towards
 * the left (all at once on a fast scroll back). Tiles play the shared sample clips (ocClipPool).
 * Sizes scale with the screen. Returns a cleanup function.
 */
export function initVideoSwarm(icon) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    if (!page) return () => {};
    if (LITE) return initStillSwarm(icon); // (weak phones: one looping picture instead)
    const SPEED = 40; // drift, px per second (right to left)
    const ARRIVE = 1.2; // seconds for the left-to-right fade-in sweep to finish
    const STABLE = 197.5; // same moment as the service buttons
    const COVERED = 252; // the purple circle has covered the screen (the ball is full size at 245)
    const LEAVE = 0.9,
        FADE = 0.3; // seconds: the right-to-left sweep, each tile's fade

    const canvas = document.createElement('canvas');
    canvas.className = 'oc-swarm';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        antialias: false,
        preserveDrawingBuffer: true,
    });
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 8) return () => {};
    page.prepend(canvas); // behind the logo, above the background

    const vs = `
    attribute vec2 aPos, aLocal, aHalf, aUv;
    attribute float aTex, aAlpha;
    uniform vec2 uRes;
    varying vec2 vLocal, vHalf, vUv;
    varying float vTex, vAlpha;
    void main() {
      vLocal = aLocal; vHalf = aHalf; vUv = aUv; vTex = aTex; vAlpha = aAlpha;
      gl_Position = vec4(aPos / uRes * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    }`;
    const fs = `
    precision mediump float;
    uniform sampler2D uV0, uV1, uV2, uV3, uV4, uV5, uV6, uV7;
    uniform float uRadius;
    varying vec2 vLocal, vHalf, vUv;
    varying float vTex, vAlpha;
    vec3 pick(float i, vec2 uv) {
      if (i < 0.5) return texture2D(uV0, uv).rgb;
      if (i < 1.5) return texture2D(uV1, uv).rgb;
      if (i < 2.5) return texture2D(uV2, uv).rgb;
      if (i < 3.5) return texture2D(uV3, uv).rgb;
      if (i < 4.5) return texture2D(uV4, uv).rgb;
      if (i < 5.5) return texture2D(uV5, uv).rgb;
      if (i < 6.5) return texture2D(uV6, uv).rgb;
      return texture2D(uV7, uv).rgb;
    }
    void main() {
      // a rounded rectangle, with a soft one-pixel edge
      vec2 q = abs(vLocal) - vHalf + uRadius;
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
      float a = clamp(0.5 - d, 0.0, 1.0) * vAlpha;
      gl_FragColor = vec4(pick(vTex, vUv) * a, a);
    }`;
    const program = gl.createProgram();
    for (const [type, src] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
    ]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(sh));
            canvas.remove();
            return () => {};
        }
        gl.attachShader(program, sh);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const STRIDE = 10; // floats per vertex
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [
        ['aPos', 2, 0],
        ['aLocal', 2, 2],
        ['aHalf', 2, 4],
        ['aUv', 2, 6],
        ['aTex', 1, 8],
        ['aAlpha', 1, 9],
    ].forEach(([name, n, off]) => {
        const loc = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4);
    });
    const uRes = gl.getUniformLocation(program, 'uRes'),
        uRadius = gl.getUniformLocation(program, 'uRadius');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    // the swarm's own clips, each with its own texture here (only refreshed when the clip has a new picture)
    // (with swarm items from the CMS, their own category-aware players: videos and images; else the shared clips)
    const spool = VIDEOS.swarm.length > 0 ? createSwarmPool() : null;
    const pool = spool || ocClipPool('swarm');
    // they start downloading with the first notches of scroll, as the reels' do (the swarm comes in at frame 197.5)
    const loadSwarmClips = () => {
        const state = icon.logoState;
        if (state && state.f >= 6) {
            pool.load();
            document.removeEventListener('opticore:logomove', loadSwarmClips);
        }
    };
    document.addEventListener('opticore:logomove', loadSwarmClips);
    cleanups.push(() =>
        document.removeEventListener('opticore:logomove', loadSwarmClips),
    );
    loadSwarmClips();
    const clips = (spool ? spool.slots : pool.videos).map((player, i) => {
        const video = spool ? player.video : player;
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([40, 30, 90, 255]),
        );
        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
            gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.uniform1i(gl.getUniformLocation(program, 'uV' + i), i);
        const clip = {
            player,
            video,
            tex,
            fresh: true,
            aspect: 16 / 9,
            swappedAt: 0,
        };
        if (spool) {
            // a player that holds a video or an image: its picture is ready when its element has loaded
            clip.ready = () => player.ready;
            clip.source = () => player.el;
            player.onFresh = () => {
                const el = player.el;
                clip.aspect =
                    (el.videoWidth || el.naturalWidth || 16) /
                    (el.videoHeight || el.naturalHeight || 9);
                clip.fresh = true;
            };
            if (video.requestVideoFrameCallback) {
                const onFrame = () => {
                    if (player.el === video) clip.fresh = true;
                    video.requestVideoFrameCallback(onFrame);
                };
                video.requestVideoFrameCallback(onFrame);
            }
            return clip;
        }
        clip.ready = () => video.readyState >= 2;
        clip.source = () => video;
        const onData = () => {
            clip.aspect = (video.videoWidth || 16) / (video.videoHeight || 9);
            clip.fresh = true;
        };
        if (video.readyState >= 2) onData();
        video.addEventListener('loadeddata', onData); // (again whenever the player is given another video)
        if (video.requestVideoFrameCallback) {
            const onFrame = () => {
                clip.fresh = true;
                video.requestVideoFrameCallback(onFrame);
            };
            video.requestVideoFrameCallback(onFrame);
        }
        return clip;
    });

    // ---- the mosaic: columns in "world" x (it drifts left as the view moves right) ----
    let columns = [],
        worldRight = 0,
        view = 0,
        recent = [];
    let unit = 1,
        gap = 8,
        radius = 20,
        vw = 1,
        vh = 1;
    const rand = (a, b) => a + Math.random() * (b - a);
    const pickClip = () => {
        if (spool) {
            // the selected category's players (ready ones; before any is ready, the ones that are loading), random but
            // not the same as the last two
            let list = spool.candidates(false);
            if (list.length === 0) list = spool.candidates(true);
            if (list.length === 0) list = clips.map((_, i) => i);
            const memory = Math.min(2, list.length - 1);
            let c,
                tries = 0;
            do {
                c = list[Math.floor(Math.random() * list.length)];
            } while (recent.includes(c) && ++tries < 60);
            recent.push(c);
            if (recent.length > memory) recent.shift();
            return c;
        }
        // random, but not the same as the last two
        // (with only one or two videos there is nothing else to pick: remember at most one fewer than there are)
        const memory = Math.min(2, clips.length - 1);
        // (when videos roll through the players, a player still loading its new video is not picked)
        const ok = (i) => !pool.rolling || clips[i].video.readyState >= 2;
        let c,
            tries = 0;
        do {
            c = Math.floor(Math.random() * clips.length);
        } while ((recent.includes(c) || !ok(c)) && ++tries < 60);
        recent.push(c);
        if (recent.length > memory) recent.shift();
        return c;
    };
    // With more videos than the 8 players, a player that no tile uses any more (all its tiles have drifted off the
    // left) is given the next video of the list; tiles made after that may show it. So over time every video of
    // the list comes round, in the CMS order. (With 8 videos or fewer nothing rolls.)
    const rollFreePlayers = () => {
        const used = new Set();
        columns.forEach((col) => col.tiles.forEach((t) => used.add(t.clip)));
        const now = performance.now();
        clips.forEach((c, i) => {
            if (used.has(i) || now - c.swappedAt < 8000) return;
            if (pool.roll(i)) c.swappedAt = now;
        });
    };
    function measure() {
        vw = page.clientWidth;
        vh = page.clientHeight;
        unit = Math.sqrt(vw * vh); // sizes scale with the screen
        gap = Math.max(5, unit * 0.011);
        radius = Math.max(10, unit * 0.025);
    }
    // card shapes measured from the user's sample (width x height, in a 1600 x 897 image)
    const CARDS = [
        [358, 356],
        [357, 220],
        [142, 224],
        [306, 480],
        [184, 130],
        [296, 408],
        [155, 146],
        [276, 276],
        [293, 148],
        [218, 230],
        [503, 236],
    ];
    const SAMPLE = Math.sqrt(1600 * 897); // the sample's own size, to scale them by
    function addColumn() {
        // a column as wide as one of the sample cards, filled top to bottom with cards that each take
        // the proportions of a random sample card (so none is ever longer than the sample's)
        const base = CARDS[Math.floor(Math.random() * CARDS.length)];
        const w = (base[0] / SAMPLE) * unit;
        const tiles = [];
        let y = -rand(0, 0.45) * ((w * base[1]) / base[0]); // (the top runs off the screen a little, at random)
        let first = true;
        while (y < vh) {
            const card = first
                ? base
                : CARDS[Math.floor(Math.random() * CARDS.length)];
            first = false;
            const h = (w * card[1]) / card[0];
            tiles.push({ y, h, clip: pickClip(), fadeAt: 0 });
            y += h + gap;
        }
        columns.push({ x: worldRight, w, tiles });
        worldRight += w + gap;
        if (pool.rolling && !spool) rollFreePlayers();
    }
    // the players no tile uses (the swarm's own players are looked after every frame)
    const usedPlayers = () => {
        const used = new Set();
        columns.forEach((col) => col.tiles.forEach((t) => used.add(t.clip)));
        return used;
    };
    // a category was chosen on the service buttons: the tiles that come in next show its content
    const onCategory = (e) =>
        spool && spool.select(e.detail && e.detail.category);
    document.addEventListener('opticore:category', onCategory);
    cleanups.push(() =>
        document.removeEventListener('opticore:category', onCategory),
    );
    function reset() {
        measure();
        columns = [];
        worldRight = 0;
        view = 0;
        recent = [];
    }

    // ---- phases: off, in (arriving), on, out (leaving) ----
    let phase = 'off',
        since = 0,
        last = performance.now(),
        frame = 0,
        arrivedAt = 0;
    let verts = new Float32Array(0);
    const ease = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
    function render(now) {
        frame = requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const st = icon.logoState,
            f = st ? st.f : 0;
        const want = f >= STABLE;
        if (want && (phase === 'off' || phase === 'out')) {
            if (phase === 'off') reset();
            else
                columns.forEach((c) =>
                    c.tiles.forEach((t) => {
                        t.fadeAt = 0;
                    }),
                ); // came back before it had gone
            if (phase === 'off') {
                since = 0;
                arrivedAt = now / 1000;
            }
            phase = since >= ARRIVE ? 'on' : 'in';
        } else if (!want && (phase === 'in' || phase === 'on')) {
            phase = 'out';
            // fade one after another from the right side towards the left
            const shift = 0;
            columns.forEach((c) => {
                const sx = c.x - view + shift + c.w / 2;
                const delay = Math.min(Math.max(1 - sx / vw, 0), 1) * LEAVE;
                c.tiles.forEach((t) => {
                    t.fadeAt = now / 1000 + delay;
                });
            });
        }
        if (phase === 'out' && f < STABLE - 7)
            // a fast scroll back: the rest go at once
            columns.forEach((c) =>
                c.tiles.forEach((t) => {
                    if (t.fadeAt > now / 1000) t.fadeAt = now / 1000;
                }),
            );
        // From frame 252 the purple circle covers the whole screen, and it stays over the mosaic until the page starts
        // over (checked pixel by pixel: hiding the mosaic changes nothing on screen from there on). So the mosaic is not
        // drawn, its clips are paused and the glass button does not copy it; scrolling back above 252 brings it straight
        // back, where it was.
        const shown = phase !== 'off' && f < COVERED;
        pool.use('swarm', shown);
        canvas.dataset.on = shown ? '1' : '';
        if (!shown) return;

        since += dt;
        if (phase === 'in' && since >= ARRIVE) phase = 'on';
        if (!REDUCE) view += SPEED * dt; // the drift (right to left on screen); Reduce Motion: the mosaic stays still
        const shift = 0; // (arriving: no slide; the tiles fade in where they are)
        // make columns as they are needed at the right, drop those gone past the left
        if (spool) spool.service(usedPlayers());
        while (
            worldRight - view + shift < vw * 1.15 &&
            (!spool || spool.canAdd())
        )
            addColumn();
        while (
            columns.length &&
            columns[0].x + columns[0].w - view + shift < -vw * 0.1
        )
            columns.shift();

        const dpr = Math.min(devicePixelRatio || 1, 1.5);
        if (
            canvas.width !== Math.round(vw * dpr) ||
            canvas.height !== Math.round(vh * dpr)
        ) {
            canvas.width = Math.round(vw * dpr);
            canvas.height = Math.round(vh * dpr);
        }
        clips.forEach((c, i) => {
            if (!c.fresh || !c.ready()) return;
            // (an image is uploaded once; a video again with each new picture)
            c.fresh =
                c.source().tagName === 'VIDEO' &&
                !c.source().requestVideoFrameCallback;
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, c.tex);
            try {
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGB,
                    gl.RGB,
                    gl.UNSIGNED_BYTE,
                    c.source(),
                );
            } catch (e) {
                /* not ready */
            }
        });

        // one quad per visible tile
        let count = 0,
            alive = 0;
        const t = now / 1000;
        const need =
            columns.reduce((n, c) => n + c.tiles.length, 0) * 6 * STRIDE;
        if (verts.length < need) verts = new Float32Array(need * 2);
        for (const c of columns) {
            const x0 = c.x - view + shift;
            if (x0 > vw || x0 + c.w < 0) continue;
            for (const tile of c.tiles) {
                // arriving: they fade in one after another from the right side towards the left; tiles
                // further left come in later (tiles made later, off the right edge, are already in)
                const sx = 1 - Math.min(Math.max((x0 + c.w / 2) / vw, 0), 1);
                const inA = Math.min(
                    Math.max((t - arrivedAt - sx * LEAVE) / FADE, 0),
                    1,
                );
                const alpha =
                    inA *
                    (tile.fadeAt
                        ? 1 - Math.min(Math.max((t - tile.fadeAt) / FADE, 0), 1)
                        : 1);
                if (alpha <= 0) continue;
                alive++;
                if (tile.y > vh || tile.y + tile.h < 0) continue;
                const cx = x0 + c.w / 2,
                    cy = tile.y + tile.h / 2,
                    hx = c.w / 2,
                    hy = tile.h / 2;
                // the clip covers the tile (cropped to fit, never stretched)
                const a = c.w / tile.h,
                    va = clips[tile.clip].aspect;
                const su = a < va ? a / va : 1,
                    sv = a < va ? 1 : va / a;
                const corners = [
                    [-1, -1],
                    [1, -1],
                    [1, 1],
                    [-1, -1],
                    [1, 1],
                    [-1, 1],
                ];
                for (const [ux, uy] of corners) {
                    let o = count * STRIDE;
                    verts[o++] = cx + ux * hx;
                    verts[o++] = cy + uy * hy;
                    verts[o++] = ux * hx;
                    verts[o++] = uy * hy;
                    verts[o++] = hx;
                    verts[o++] = hy;
                    verts[o++] = 0.5 + (ux * su) / 2;
                    verts[o++] = 0.5 + (uy * sv) / 2;
                    verts[o++] = tile.clip;
                    verts[o++] = alpha;
                    count++;
                }
            }
        }
        if (phase === 'out' && !alive) {
            // all gone: rest until it is wanted again
            phase = 'off';
            gl.clear(gl.COLOR_BUFFER_BIT);
            return;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uRes, vw, vh);
        gl.uniform1f(uRadius, radius);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            verts.subarray(0, count * STRIDE),
            gl.DYNAMIC_DRAW,
        );
        gl.drawArrays(gl.TRIANGLES, 0, count);
    }
    frame = requestAnimationFrame(render);
    // a new screen size: start the mosaic afresh at the new sizes (keeping where it is in its arrival)
    const onResize = () => {
        if (phase !== 'off') {
            const keep = since;
            reset();
            since = keep;
        }
    };
    addEventListener('resize', onResize);
    // everything starting over (initLogoScroll): gone at once, with no fading
    const onRestart = () => {
        phase = 'off';
        canvas.dataset.on = '';
        pool.use('swarm', false);
        gl.clear(gl.COLOR_BUFFER_BIT);
    };
    document.addEventListener('opticore:restart', onRestart);

    return function destroy() {
        cancelAnimationFrame(frame);
        removeEventListener('resize', onResize);
        pool.use('swarm', false);
        canvas.remove();
    };
}
