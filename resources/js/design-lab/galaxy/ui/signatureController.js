// The signature (P8, D35): signed by hand as the portrait settles, and again each time you come back to it.
// - The pen doesn't move at one speed: fast on long straight runs, slower into loops and tight turns, starting from
//   rest and lifting off gently. That speed profile is computed once from the path's curvature.
// - Liquid ink: SVG filters (turbulence, displacement, blur + alpha threshold). Filters are rasterised on the CPU,
//   so the finished ink is rendered ONCE (behind the loader) into a bitmap; the writing is then a plain stroke used as
//   a mask that reveals it, and nothing filtered is drawn per frame. If baking fails, the live filtered strokes stay.
// - The ink goes soft where it runs behind the intro text and the big name ("zones"), and a soft hole opens around
//   the head (CSS mask driven by --hx/--hy/--hrx/--hry).
// - Safari (P9): it rasterises SVG filters on the CPU and draws dashed strokes unreliably, so it starts with a clean
//   line without filters, grown point by point; once the ink is baked it gets the real ink too (nothing filtered is
//   drawn per frame then), revealed the same point-by-point way.
import { SAFARI } from '../engine/Engine.js';

const DUR = 2900; // ms to sign
const TIP = 60; // the bright pen head: the last 60 units of the line
const BLEED = [-60, -40, 1830, 840]; // the signature's box plus room for the ink to bleed (in signature units)
const NS = 'http://www.w3.org/2000/svg';

// fullD: the signature's whole path (from src/content/signature.js). The controller only ever changes the DOM in
// ways dispose() undoes, so it can be created again on the same SVG (React StrictMode, hot reload, remounts).
export function createSignatureController(svg, fullD) {
    const pen = svg.querySelector('#sig-stroke'),
        soft = svg.querySelector('#sig-stroke-soft');
    const tip = svg.querySelector('#sig-tip'),
        glow = svg.querySelector('#sig-glow'),
        rot = svg.querySelector('#sig-rot');
    const softGroup = soft.closest('g[mask]');
    const viewW = svg.viewBox.baseVal.width;
    const penAttrs = {
            filter: pen.getAttribute('filter'),
            mask: pen.getAttribute('mask'),
        },
        tipFilter = tip.getAttribute('filter');
    pen.setAttribute('d', fullD);
    if (SAFARI) {
        pen.removeAttribute('filter');
        pen.removeAttribute('mask');
        softGroup.style.display = 'none';
        tip.style.display = 'none';
        svg.classList.add('lite');
    }

    // ---------- the pen's speed profile ----------
    const L = pen.getTotalLength(),
        n = 900,
        ds = L / n,
        pts = [];
    for (let i = 0; i <= n; i += 1) {
        const q = pen.getPointAtLength(i * ds);
        pts.push([q.x, q.y]);
    }
    const curv = new Float32Array(n + 1);
    for (let i = 1; i < n; i += 1) {
        const a1 = Math.atan2(
            pts[i][1] - pts[i - 1][1],
            pts[i][0] - pts[i - 1][0],
        );
        const a2 = Math.atan2(
            pts[i + 1][1] - pts[i][1],
            pts[i + 1][0] - pts[i][0],
        );
        let d = Math.abs(a2 - a1);
        if (d > Math.PI) d = 2 * Math.PI - d;
        curv[i] = d / ds;
    }
    const sm = new Float32Array(n + 1); // smoothed, so the speed changes like a hand, not a machine
    for (let i = 0; i <= n; i += 1) {
        let s = 0,
            w = 0;
        for (let k = -14; k <= 14; k += 1) {
            const j = i + k;
            if (j < 0 || j > n) continue;
            const g = Math.exp(-(k * k) / 60);
            s += curv[j] * g;
            w += g;
        }
        sm[i] = s / w;
    }
    const times = new Float32Array(n + 1);
    for (let i = 1; i <= n; i += 1) {
        const u = i / n,
            ramp = Math.min(1, u / 0.06) * Math.min(1, (1 - u) / 0.08 + 0.15);
        times[i] =
            times[i - 1] + ds / ((0.25 + 0.75 * ramp) / (1 + 38 * sm[i]));
    }
    for (let i = 0; i <= n; i += 1) times[i] /= times[n];
    for (const el of [pen, soft]) {
        el.style.strokeDasharray = `${L} ${L}`;
        el.style.strokeDashoffset = `${L}`;
    }
    tip.setAttribute('d', fullD);
    tip.style.opacity = '0';
    glow.style.opacity = '0';
    const full = fullD;
    if (SAFARI) {
        pen.style.strokeDasharray = 'none';
        pen.style.strokeDashoffset = '0';
        pen.setAttribute('d', 'M0 0');
    }
    const pointAt = (len) =>
        pts[Math.min(n, Math.max(0, Math.round(len / ds)))];

    const lengthAt = (p) => {
        // time (0..1) -> how much of the line is drawn
        let lo = 0,
            hi = n;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (times[mid] < p) lo = mid;
            else hi = mid;
        }
        const f = (p - times[lo]) / Math.max(1e-6, times[hi] - times[lo]);
        return (lo + Math.min(1, Math.max(0, f))) * ds;
    };

    // ---------- soft zones: the intro text and the big name, in signature units ----------
    function zones() {
        const ctm = (rot || pen).getScreenCTM();
        if (!ctm) return null;
        const inv = ctm.inverse(),
            out = [];
        for (const el of [
            document.querySelector('.lead'),
            document.querySelector('.bigname'),
        ]) {
            if (!el) return null;
            const b = el.getBoundingClientRect(),
                pad = 6;
            const p1 = new DOMPoint(b.left - pad, b.top - pad).matrixTransform(
                    inv,
                ),
                p2 = new DOMPoint(
                    b.right + pad,
                    b.bottom + pad,
                ).matrixTransform(inv);
            out.push(
                [p1.x, p1.y, p2.x - p1.x, p2.y - p1.y].map(
                    (v) => +v.toFixed(1),
                ),
            );
        }
        return out;
    }
    const setZones = (root, zs) =>
        root.querySelectorAll('.sig-zone').forEach((z, k) => {
            const v = zs[k % 2],
                key = v.join(',');
            if (z.__k === key) return;
            z.__k = key;
            z.setAttribute('x', v[0]);
            z.setAttribute('y', v[1]);
            z.setAttribute('width', v[2]);
            z.setAttribute('height', v[3]);
        });

    // ---------- the bake ----------
    let baked = false,
        revealPath = null,
        image = null,
        bakeTimer = 0,
        grownD = '';
    // Safari: the visible part of the line as its own path (instead of a dash)
    function grow(len) {
        let d;
        if (len >= L - 0.5) d = full;
        else if (len <= 0) d = 'M0 0';
        else {
            const k = Math.min(n - 1, Math.floor(len / ds)),
                f = len / ds - k,
                parts = [`M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`];
            for (let i = 1; i <= k; i += 1)
                parts.push(`L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`);
            parts.push(
                `L${(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f).toFixed(1)} ${(pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f).toFixed(1)}`,
            );
            d = parts.join('');
        }
        if (d !== grownD) {
            grownD = d;
            (baked ? revealPath : pen).setAttribute('d', d);
        }
    }
    const last = { off: undefined, h: '' };

    async function bake() {
        const zs = zones();
        if (!zs) throw new Error('no layout');
        const r = svg.getBoundingClientRect(),
            scale = r.width / viewW,
            dpr = Math.min(devicePixelRatio || 1, 2);
        const pw = Math.min(8192, Math.round(BLEED[2] * scale * dpr)),
            ph = Math.min(8192, Math.round(BLEED[3] * scale * dpr));
        const defs = svg.querySelector('defs').cloneNode(true);
        setZones(defs, zs);
        defs.querySelectorAll('mask#sig-reveal').forEach((m) => m.remove());
        const d = full,
            S =
                'fill="none" stroke="#f2f2f2" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
        const markup =
            `<svg xmlns="${NS}" width="${pw}" height="${ph}" viewBox="${BLEED.join(' ')}">${new XMLSerializer().serializeToString(defs)}` +
            `<g mask="url(#sig-blur)"><path d="${d}" ${S} filter="url(#sig-soft)" opacity="0.32"/></g><path d="${d}" ${S} mask="url(#sig-sharp)" filter="url(#sig-ink)"/></svg>`;
        const img = new Image();
        await new Promise((res, rej) => {
            img.onload = res;
            img.onerror = () => rej(new Error('svg'));
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
        });
        const cv = document.createElement('canvas');
        cv.width = pw;
        cv.height = ph;
        cv.getContext('2d').drawImage(img, 0, 0, pw, ph);
        // a blank result means the browser couldn't render the filters: keep the live version
        const th = document.createElement('canvas');
        th.width = 64;
        th.height = 32;
        const tc = th.getContext('2d');
        tc.drawImage(cv, 0, 0, 64, 32);
        const px = tc.getImageData(0, 0, 64, 32).data;
        let on = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i] > 6) on += 1;
        if (on < 12) throw new Error('blank');
        const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
        if (!blob) throw new Error('blob');
        const url = URL.createObjectURL(blob);
        if (!image) {
            const m = document.createElementNS(NS, 'mask');
            for (const [k, v] of Object.entries({
                id: 'sig-reveal',
                maskUnits: 'userSpaceOnUse',
                x: '-500',
                y: '-500',
                width: '3000',
                height: '2000',
            }))
                m.setAttribute(k, v);
            revealPath = document.createElementNS(NS, 'path');
            for (const [k, v] of Object.entries({
                d,
                fill: 'none',
                stroke: '#fff',
                'stroke-width': '11',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
            }))
                revealPath.setAttribute(k, v);
            m.appendChild(revealPath);
            svg.querySelector('defs').appendChild(m);
            image = document.createElementNS(NS, 'image');
            for (const [k, v] of Object.entries({
                x: BLEED[0],
                y: BLEED[1],
                width: BLEED[2],
                height: BLEED[3],
                preserveAspectRatio: 'none',
                mask: 'url(#sig-reveal)',
            }))
                image.setAttribute(k, v);
            pen.parentNode.insertBefore(image, pen);
        }
        const old = image.getAttribute('href');
        image.setAttribute('href', url);
        if (old?.startsWith('blob:'))
            setTimeout(() => URL.revokeObjectURL(old), 2000);
        if (!baked) {
            // hand over: the live filtered strokes are no longer drawn; the reveal mask carries on from the same point
            const len = last.off !== undefined ? L - parseFloat(last.off) : 0;
            if (SAFARI) {
                revealPath.style.strokeDasharray = '';
                grownD = '';
                baked = true;
                grow(len);
            } else {
                revealPath.style.strokeDasharray = `${L} ${L}`;
                revealPath.style.strokeDashoffset = (L - len).toFixed(1);
                baked = true;
            }
            pen.style.display = 'none';
            softGroup.style.display = 'none';
            tip.removeAttribute('filter'); // the bright pen head stays, without the blur
            if (SAFARI) {
                tip.style.display = '';
                svg.classList.remove('lite');
            } // Safari gets the real ink now too
        }
    }
    const onResize = () => {
        if (!baked) return;
        clearTimeout(bakeTimer);
        bakeTimer = setTimeout(() => bake().catch(() => {}), 350);
    };
    addEventListener('resize', onResize);

    function apply(len) {
        // show the first len units of the line
        const off = (L - len).toFixed(1);
        if (SAFARI) grow(len);
        else if (baked) revealPath.style.strokeDashoffset = off;
        else {
            pen.style.strokeDashoffset = off;
            soft.style.strokeDashoffset = off;
        }
    }

    // ---------- per frame ----------
    let start = -1,
        wasAway = false;
    function update({ now, dist, introStart, introEnd, project }) {
        if (dist > 8) {
            // away from the portrait (hidden by then): wipe, so coming back starts from a blank page
            if (!wasAway) {
                wasAway = true;
                last.off = String(L);
                apply(0);
            }
            return;
        }
        if (wasAway) {
            wasAway = false;
            start = now + 350;
        } // back at the portrait: sign again as it settles
        if (start < 0 && introStart >= 0 && introEnd > 0)
            start = introStart + introEnd * 0.22;
        if (start < 0) start = now;
        const p = Math.min(1, Math.max(0, (now - start) / DUR));
        const drawn = lengthAt(p),
            off = (L - drawn).toFixed(1);
        if (last.off !== off) {
            last.off = off;
            apply(drawn);
        }
        if (p > 0 && p < 1) {
            tip.style.strokeDasharray = `${Math.min(TIP, drawn)} ${L * 2}`;
            tip.style.strokeDashoffset = (-Math.max(0, drawn - TIP)).toFixed(2);
        }
        if (drawn > 0.5 && p < 1) {
            const q = pointAt(drawn);
            glow.setAttribute('cx', q[0]);
            glow.setAttribute('cy', q[1]);
        }
        const live = p > 0 && p < 1,
            tipO = live ? '0.5' : '0';
        if (tip.style.opacity !== tipO) {
            tip.style.opacity = tipO;
            glow.style.opacity = live ? '1' : '0';
        }
        if (!baked) {
            const zs = zones();
            if (zs) setZones(svg, zs);
        }
        // a soft hole around the head
        const r = svg.getBoundingClientRect();
        const pt = (fx, fy) => {
            const [x, y] = project(fx, fy);
            return [x - r.left, y - r.top];
        };
        const c = pt(0.5, 0.34),
            ex = pt(0.5 + 0.24, 0.34),
            ey = pt(0.5, 0.34 + 0.3);
        const hk = [
            c[0],
            c[1],
            Math.abs(ex[0] - c[0]),
            Math.abs(ey[1] - c[1]),
        ].map((v) => v.toFixed(1));
        if (last.h !== hk.join()) {
            last.h = hk.join();
            svg.style.setProperty('--hx', `${hk[0]}px`);
            svg.style.setProperty('--hy', `${hk[1]}px`);
            svg.style.setProperty('--hrx', `${hk[2]}px`);
            svg.style.setProperty('--hry', `${hk[3]}px`);
        }
    }

    // undo every DOM change, so a new controller starts from the markup as rendered
    function dispose() {
        removeEventListener('resize', onResize);
        clearTimeout(bakeTimer);
        if (image) {
            const old = image.getAttribute('href');
            image.remove();
            if (old?.startsWith('blob:')) URL.revokeObjectURL(old);
        }
        revealPath?.closest('mask')?.remove();
        pen.setAttribute('d', fullD);
        for (const [k, v] of Object.entries(penAttrs))
            if (v) pen.setAttribute(k, v);
        if (tipFilter) tip.setAttribute('filter', tipFilter);
        for (const el of [pen, soft, tip, glow, softGroup])
            el.removeAttribute('style');
        svg.classList.remove('lite');
        for (const v of ['--hx', '--hy', '--hrx', '--hry'])
            svg.style.removeProperty(v);
    }

    return { bake, update, dispose };
}
