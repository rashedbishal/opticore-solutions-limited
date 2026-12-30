/* eslint-disable */
// @ts-nocheck
// Part of the new home (see engine.js, which starts the parts in order). Moved here unchanged from the single
// engine.js; behaviour, numbers and shaders are exactly as before.

import { LITE, PHONE, REDUCE, cleanups, underCover } from '../shared.js';
import { ocClipPool } from '../clipPool.js';
import { createReelCaption } from './reelCaption.js';

/**
 * The reels: one continuous band of 8 video panels lying flat on the sky-blue ring, bent along its
 * curve, with glowing edges and thin glowing dividers (after the reference site). It is drawn on its
 * own canvas between the logo and the glass cone (which refracts it), and it is trimmed to the sky-
 * blue part only: inside the logo's circle, outside the purple crescent and the centre hole.
 * When the scroll reaches the zoomed-in hold (frame 48) the band slides in from the right edge of
 * the screen on its own, then keeps circling anticlockwise by itself (about a turn a minute); the
 * scroll does not drive it. Towards the end of the scroll (frames 145-205) it fades out with the
 * scroll. Scrolling back above frame 48 sends it back out to the right. Returns a cleanup function.
 */

export function initLogoReels(icon) {
    const hero = icon && icon.closest('.oc-hero'),
        page = hero && hero.parentElement;
    if (!page) return () => {};
    // sample clips (free stock from Mixkit, small 360p files; self-hosted in public/new-home/clips)
    const pool = ocClipPool('reels');
    // the clips start downloading with the first notches of scroll (the reels slide in at frame 48)
    const LOAD_AT = 6;
    const loadClips = () => {
        const state = icon.logoState;
        if (state && state.f >= LOAD_AT) {
            pool.load();
            document.removeEventListener('opticore:logomove', loadClips);
        }
    };
    document.addEventListener('opticore:logomove', loadClips);
    cleanups.push(() =>
        document.removeEventListener('opticore:logomove', loadClips),
    );
    loadClips();
    const N = pool.videos.length;
    const TURN = 60; // seconds per full turn
    const ENTER_AT = 48,
        FADE_FROM = 145,
        FADE_TO = 205; // video frames (see initLogoScroll)
    const LEAVE_BY = 24; // going back, it fades out between frames 48 and 24

    const caption = createReelCaption(document.getElementById('startNow'));
    const canvas = document.createElement('canvas');
    canvas.className = 'oc-reels';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    const gl = canvas.getContext('webgl', {
        premultipliedAlpha: true,
        antialias: false,
        preserveDrawingBuffer: true,
    });
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < N) return () => {};
    hero.after(canvas); // above the logo, below the glass cone

    const vs =
        'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
    const fs = `
    precision highp float;
    uniform sampler2D uV0, uV1, uV2, uV3, uV4, uV5, uV6, uV7;
    uniform vec2 uRes, uC;
    uniform vec3 uHole, uCres;
    uniform float uDpr, uR, uIn, uHead, uLen, uAlpha, uTime;
    uniform vec2 uAspect[8];
    const float TAU = 6.2831853, ARC = 6.2831853 / 8.0;
    vec3 pick(int i, vec2 uv) {
      if (i == 0) return texture2D(uV0, uv).rgb;
      if (i == 1) return texture2D(uV1, uv).rgb;
      if (i == 2) return texture2D(uV2, uv).rgb;
      if (i == 3) return texture2D(uV3, uv).rgb;
      if (i == 4) return texture2D(uV4, uv).rgb;
      if (i == 5) return texture2D(uV5, uv).rgb;
      if (i == 6) return texture2D(uV6, uv).rgb;
      return texture2D(uV7, uv).rgb;
    }
    vec2 aspectOf(int i) {
      for (int k = 0; k < 8; k++) if (k == i) return uAspect[k];
      return vec2(1.0);
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x / uDpr, uRes.y - gl_FragCoord.y / uDpr);
      vec2 v = p - uC;
      float r = length(v);
      // the sky-blue part only: inside the logo's circle, outside the hole and the crescent
      float dOut = uR - r;
      float dHole = length(p - uHole.xy) - uHole.z;
      float dCres = length(p - uCres.xy) - uCres.z;
      float edge = min(dOut, min(dHole, dCres));
      if (edge < -1.0) { gl_FragColor = vec4(0.0); return; }
      float ang = atan(-v.y, v.x);                                   // anticlockwise, from the right
      float back = mod(uHead - ang, TAU);                            // 0 at the band's front end
      if (back > uLen + 1.0 / max(r, 1.0)) { gl_FragColor = vec4(0.0); return; }
      float slot = back / ARC;
      int slotNo = int(mod(floor(slot), 8.0));
      // (the band always has 8 panels, as in the demo; the videos repeat in order to fill them)
      int i = int(mod(float(slotNo), ${N}.0));
      float u = fract(slot);
      float t = clamp((r - uIn) / (uR - uIn), 0.0, 1.0);           // 0 inner, 1 outer (the top)
      // the clip fills its panel (cover), upright with its top facing outwards
      float panelW = ARC * (uIn + uR) * 0.5, panelH = uR - uIn;
      vec2 a = aspectOf(i);
      float k = max(panelW / a.x, panelH / a.y);
      vec2 uv = vec2(0.5 + (u - 0.5) * panelW / (a.x * k), 0.5 - (t - 0.5) * panelH / (a.y * k));
      vec3 col = pick(i, uv) * 0.92;
      // glowing edges along every border of the band, and thin glowing dividers between panels
      float ends = min(back, uLen - back) * r;                       // its two ends while it slides in
      float e = min(edge, ends);
      float div = min(u, 1.0 - u) * ARC * r;
      vec3 glowA = vec3(0.36, 0.86, 1.0), glowB = vec3(0.66, 0.46, 1.0);
      vec3 glowC = mix(glowA, glowB, 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.6));
      // (as on the site: a bright white-cyan core line with a wide coloured glow spilling inwards)
      float line = exp(-pow(e / 2.0, 2.0)), halo = exp(-e / 14.0), soft = exp(-e / 40.0);
      float dline = exp(-pow(div / 1.3, 2.0)), dhalo = exp(-div / 8.0);
      col = mix(col, glowC, clamp(halo * 0.7 + soft * 0.18 + dhalo * 0.45, 0.0, 1.0));
      col += vec3(0.9, 0.97, 1.0) * (line * 1.1 + dline * 0.8);
      col += glowC * (halo * 0.55 + dhalo * 0.3);
      float cover = smoothstep(-1.0, 0.6, edge) * smoothstep(-1.0, 0.6, ends) * uAlpha;
      gl_FragColor = vec4(min(col, 1.0) * cover, cover);
    }
  `;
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
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name) => gl.getUniformLocation(program, name);
    const U = {};
    for (const name of [
        'uRes',
        'uC',
        'uHole',
        'uCres',
        'uDpr',
        'uR',
        'uIn',
        'uHead',
        'uLen',
        'uAlpha',
        'uTime',
        'uAspect',
    ])
        U[name] = u(name);
    gl.clearColor(0, 0, 0, 0);

    // the clips: muted, looping and playing on their own (no controls); each feeds its own texture
    const aspects = new Float32Array(N * 2).fill(1);
    const clips = pool.videos.map((_, i) => {
        const video = pool.videos[i]; // (shared with the video swarm)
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
            new Uint8Array([20, 40, 90, 255]),
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(u('uV' + i), i);
        const clip = { video, tex, fresh: false, ready: false };
        const onData = () => {
            clip.ready = true;
            clip.fresh = true;
            aspects[i * 2] = video.videoWidth || 16;
            aspects[i * 2 + 1] = video.videoHeight || 9;
        };
        if (video.readyState >= 2) onData();
        video.addEventListener('loadeddata', onData); // (again whenever the player is given another video)
        // only upload a new picture when the clip has one (not every screen frame)
        if (video.requestVideoFrameCallback) {
            const onFrame = () => {
                clip.fresh = true;
                video.requestVideoFrameCallback(onFrame);
            };
            video.requestVideoFrameCallback(onFrame);
        }
        return clip;
    });
    const setPlaying = (on) => pool.use('reels', on);

    // the band: s = how far its front end has travelled (degrees) from the screen's right edge
    // len = how much of the ring it covers behind its front end; its tail grows on round the hidden
    // (off-screen) side quickly, so the band soon closes into a full ring without the panels hurrying
    let s = 0,
        len = 0,
        edgeAt = 66,
        time = 0,
        last = performance.now(),
        frame = 0;
    // hovering a reel eases the circling to a stop and leaves only that reel playing, the others paused where they
    // are; leaving lets them all play again and the circling eases back up (about 0.3 s each way, as the user
    // chose). On touch screens a touch on a reel does the same and it stays so after the finger is lifted, until
    // a touch anywhere else (touching another reel switches to it), as the user asked
    let pointer = null,
        pinned = -1,
        hovered = -1,
        go = 1,
        geo = null;
    const reelAt = (cx, cy) => {
        // which clip is drawn at this point (viewport), or -1
        if (!geo) return -1;
        const box = page.getBoundingClientRect(),
            x = cx - box.left,
            y = cy - box.top;
        const vx = x - geo.x,
            vy = y - geo.y,
            r = Math.hypot(vx, vy);
        if (
            geo.r - r < 0 ||
            Math.hypot(x - geo.hole[0], y - geo.hole[1]) < geo.holeR ||
            Math.hypot(x - geo.cres[0], y - geo.cres[1]) < geo.cresR
        )
            return -1; // (the sky-blue part only)
        const TAU = Math.PI * 2,
            back = (((geo.head - Math.atan2(-vy, vx)) % TAU) + TAU) % TAU;
        if (back > geo.len) return -1; // (not where the band is, while it slides in)
        return (Math.floor(back / (TAU / 8)) % 8) % N; // (the band has 8 panels; the videos repeat to fill them)
    };
    const onTop = (el) =>
        el &&
        el.closest &&
        el.closest(
            'button, a, input, select, textarea, #serviceModal, .oc-svc',
        );
    const onMove = (e) => {
        if (e.pointerType === 'touch') return; // (touch: see onDown)
        pointer = onTop(e.target) ? null : [e.clientX, e.clientY];
    };
    const onDown = (e) => {
        if (e.pointerType !== 'touch') return;
        pinned =
            canvas.dataset.on && geo && geo.alpha > 0.1 && !onTop(e.target)
                ? reelAt(e.clientX, e.clientY)
                : -1;
    };
    const onOut = (e) => {
        if (!e.relatedTarget && e.pointerType !== 'touch') pointer = null;
    }; // (the mouse left the window)
    const onBlur = () => {
        pointer = null;
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerout', onOut, { passive: true });
    addEventListener('blur', onBlur);
    // With more videos than the 8 players, a panel is given the next video of the list once it has gone out of
    // sight (off the screen), so that the change is never seen: as the ring turns, the videos come round one
    // after another, in the CMS order. (With 8 videos or fewer nothing rolls.)
    const wasShown = new Array(N).fill(false);
    const rollHiddenChunks = (vw, vh) => {
        const ARC = (Math.PI * 2) / 8,
            MARGIN = 50;
        for (let k = 0; k < N; k++) {
            let shown = false;
            for (let a = 0; a <= 8 && !shown; a++) {
                const back = (k + a / 8) * ARC;
                if (back > geo.len) break; // (the band has not grown to this panel yet)
                const ang = geo.head - back,
                    c = Math.cos(ang),
                    s = Math.sin(ang);
                for (let b = 0; b <= 4; b++) {
                    const rr = geo.holeR + ((geo.r - geo.holeR) * b) / 4;
                    const x = geo.x + rr * c,
                        y = geo.y - rr * s;
                    if (
                        x > -MARGIN &&
                        x < vw + MARGIN &&
                        y > -MARGIN &&
                        y < vh + MARGIN
                    ) {
                        shown = true;
                        break;
                    }
                }
            }
            if (wasShown[k] && !shown) pool.roll(k);
            wasShown[k] = shown;
        }
    };
    const showOnly = (h) => {
        // only clip h plays (or, with -1, all of them again)
        pool.videos.forEach((v, i) => {
            const play = h < 0 ? pool.active() : i === h;
            if (play && v.paused) v.play().catch(() => {});
            else if (!play && !v.paused) v.pause();
        });
    };
    let skip = false;
    function render(now) {
        frame = requestAnimationFrame(render);
        if (LITE && (skip = !skip)) return; // (half the frames)
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        time += dt;
        const st = icon.logoState;
        const f = st ? st.f : 0;
        canvas.style.visibility = underCover(f) ? 'hidden' : '';
        if (underCover(f)) return;
        // (weak phones: they fade away as the ball starts to grow, instead of being redrawn under it)
        const giveWay = LITE && f > 206;
        canvas.style.transition = LITE ? 'opacity .25s' : '';
        canvas.style.opacity = giveWay ? '0' : '';
        if (giveWay) return;
        const want = f >= ENTER_AT;
        const visible = canvas.dataset.on && geo && geo.alpha > 0.1;
        if (!visible) pinned = -1; // (scrolled away: a touched reel is let go)
        const h = !visible
            ? -1
            : pointer
              ? reelAt(pointer[0], pointer[1])
              : pinned;
        if (h !== hovered || h >= 0) showOnly(h); // (kept up while hovering, so nothing else restarts the others)
        hovered = h;
        const text = h >= 0 ? pool.info(h) : null; // (the CMS's title and description of the reel under the pointer)
        caption.set(
            text && (text.title || text.description) ? pool.videoAt(h) : -1,
            text,
        );
        go += ((h >= 0 ? 0 : 1) - go) * Math.min(dt / 0.1, 1); // (eases to a stop, or back up to speed)
        if (Math.abs(go - (h >= 0 ? 0 : 1)) < 0.002) go = h >= 0 ? 0 : 1;
        if (want) {
            if (s === 0 && st) {
                // the band starts where the ring's inner edge meets the right edge of the screen, so its
                // starting cut lies wholly off screen (no uncovered blue beside it); a little past it, for the glow
                const inner = (st.r * 356.5) / 679;
                edgeAt =
                    (Math.acos(
                        Math.max(
                            -1,
                            Math.min(1, (page.clientWidth - st.x) / inner),
                        ),
                    ) *
                        180) /
                        Math.PI -
                    4;
            }
            if (REDUCE) {
                // Reduce Motion: the band is simply there, whole, and does not turn
                s = Math.max(s, 360);
                len = 360;
            } else {
                const slide = 200 * (1 - s / 250); // slides in quickly, easing into the slow turn
                s += Math.max(360 / TURN, s < 360 ? slide : 0) * dt * go;
                len = Math.min(360, Math.max(len + 200 * dt, s));
            }
        } else if (s > 0) {
            // going back: the band stays whole (still covering the sky-blue as the ring zooms out and its
            // right side comes on screen) and fades out with the scroll; once gone, the next arrival slides
            // in from the right edge again
            if (f <= LEAVE_BY) s = len = 0;
            else if (!REDUCE) s += (360 / TURN) * dt * go; // (keeps turning while it fades)
        }
        const fade =
            1 -
            Math.min(Math.max((f - FADE_FROM) / (FADE_TO - FADE_FROM), 0), 1);
        const leave = Math.min(
            Math.max((f - LEAVE_BY) / (ENTER_AT - LEAVE_BY), 0),
            1,
        );
        const alpha =
            s > 0
                ? fade * fade * (3 - 2 * fade) * leave * leave * (3 - 2 * leave)
                : 0;
        const on = alpha > 0.002 && st;
        setPlaying(!!on);
        canvas.dataset.on = on ? '1' : '';
        if (!on) {
            geo = null;
            if (canvas.width) {
                gl.clear(gl.COLOR_BUFFER_BIT);
            }
            return;
        }

        const vw = page.clientWidth,
            vh = page.clientHeight;
        const dpr = LITE ? 1 : Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2);
        if (
            canvas.width !== Math.round(vw * dpr) ||
            canvas.height !== Math.round(vh * dpr)
        ) {
            canvas.width = Math.round(vw * dpr);
            canvas.height = Math.round(vh * dpr);
        }
        clips.forEach((c, i) => {
            if (!c.ready || (!c.fresh && c.video.requestVideoFrameCallback))
                return;
            if (pool.rolling && c.video.readyState < 2) return; // (a player that has just been given another video keeps its last picture)
            c.fresh = false;
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, c.tex);
            try {
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGB,
                    gl.RGB,
                    gl.UNSIGNED_BYTE,
                    c.video,
                );
            } catch (e) {
                c.ready = false;
            }
        });
        // where the hole and the crescent are now (they turn with the scroll, round the ring's centre)
        const k = st.r / 679,
            a = (-st.spin * Math.PI) / 180,
            ca = Math.cos(a),
            sa = Math.sin(a);
        const place = (ux, uy) => {
            const X = ux - 702,
                Y = uy - 703;
            return [st.x + (X * ca - Y * sa) * k, st.y + (X * sa + Y * ca) * k];
        };
        const hole = place(722, 702.5),
            cres = place(920, 700);
        geo = {
            x: st.x,
            y: st.y,
            r: st.r,
            hole,
            holeR: 356.5 * k,
            cres,
            cresR: 523 * k,
            head: ((edgeAt + s) * Math.PI) / 180,
            len: (len * Math.PI) / 180,
            alpha,
        }; // (for finding the hovered reel)
        if (pool.rolling) rollHiddenChunks(vw, vh);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(U.uRes, vw, vh);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform2f(U.uC, st.x, st.y);
        gl.uniform1f(U.uR, st.r);
        gl.uniform1f(U.uIn, 356.5 * k);
        gl.uniform3f(U.uHole, hole[0], hole[1], 356.5 * k);
        gl.uniform3f(U.uCres, cres[0], cres[1], 523 * k);
        gl.uniform1f(U.uHead, ((edgeAt + s) * Math.PI) / 180);
        gl.uniform1f(U.uLen, (len * Math.PI) / 180);
        gl.uniform1f(U.uAlpha, alpha);
        gl.uniform1f(U.uTime, time);
        gl.uniform2fv(U.uAspect, aspects);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    frame = requestAnimationFrame(render);

    return function destroy() {
        cancelAnimationFrame(frame);
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerdown', onDown);
        document.removeEventListener('pointerout', onOut);
        removeEventListener('blur', onBlur);
        if (hovered >= 0) showOnly(-1);
        pool.use('reels', false);
        caption.destroy();
        canvas.remove();
    };
}
