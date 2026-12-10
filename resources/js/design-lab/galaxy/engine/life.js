import * as THREE from 'three';
import { MOTES } from './field.js';
import { rng2 } from './random.js';

// The portrait is never still (P8):
//   arrival  after the loader, every portrait tile gathers out of the dark on its own time, the centre first
//   halo     tiles around the silhouette keep flowing in from the dark toward their place, fade as they arrive,
//            and set off again from further out (on curving paths through a slow flow field)
//   motes    small images keep drifting in from the dark and settle into the face (only near the portrait)

// a soft, divergence-light swirl (a sum of a few rotating sine waves)
export function flow(x, y, t) {
    return [
        Math.sin(y * 0.045 + t * 0.35) +
            0.6 * Math.sin((x + y) * 0.03 - t * 0.27),
        Math.cos(x * 0.045 - t * 0.31) +
            0.6 * Math.cos((x - y) * 0.03 + t * 0.23),
    ];
}

export function createLife(field, D) {
    const { world, N, T } = field;
    const P = D.period;
    const HS = { x: 0, y: 0, z: 0, dim: 1, s: 1 };
    const v = new THREE.Vector3(),
        tg = new THREE.Vector3();
    let introStart = -1,
        introEnd = 0;
    const motes = [];

    // where a halo tile is on its endless trip toward the silhouette (0: far out in the dark, 1: home)
    function haloState(i, now) {
        const w = world[i],
            f = w.float,
            cell = D.cells[i],
            k = cell[1] / D.D0,
            t = now / 1000;
        const u = (t * f[0] + f[2]) % 1;
        const out = (1 - u) ** 1.6;
        const bx = w.base.x / k,
            by = w.base.y / k - 10,
            len = Math.hypot(bx, by) || 1;
        const sw = flow(bx, by, t + f[3]);
        const R0 = f[4];
        HS.x =
            w.base.x + (bx / len) * out * R0 * k + sw[0] * out * R0 * 0.35 * k;
        HS.y =
            w.base.y + (by / len) * out * R0 * k + sw[1] * out * R0 * 0.35 * k;
        HS.z = w.base.z;
        HS.dim =
            cell[5] *
            Math.min(1, u / 0.3) *
            (1 - Math.max(0, (u - 0.82) / 0.18) * 0.85);
        HS.s = 0.6 + 0.4 * u;
        return HS;
    }

    function floatHalo(now, dist) {
        if (dist > P * 1.05 || introStart >= 0) return;
        for (const i of field.floaters) {
            if (field.tileGen[i] !== 0) continue;
            const w = world[i],
                h = haloState(i, now);
            w.pos.set(h.x, h.y, h.z);
            field.setDim(i, h.dim);
            field.drawTile(i, w.pos, w.h * h.s);
        }
    }

    // arrival: each tile starts out in the dark (further back, off to the side) and arrives on its own time
    function intro(now) {
        if (introStart < 0) return;
        const t = now - introStart;
        if (introEnd > 0 && t > introEnd) {
            introStart = -1;
            floatHalo(now, 0);
            return;
        } // all landed: hand over this frame
        let last = 0;
        for (let i = 0; i < N; i += 1) {
            if (field.tileGen[i] !== 0) continue;
            const w = world[i],
                cell = D.cells[i];
            if (!w.from) {
                const r = rng2(i + 101, 7),
                    k = cell[1] / D.D0,
                    a = r() * Math.PI * 2,
                    rad = (60 + r() * 120) * k;
                w.from = new THREE.Vector3(
                    Math.cos(a) * rad,
                    Math.sin(a) * rad,
                    -(cell[1] * (1.4 + r() * 1.2)),
                );
                w.delay =
                    r() * 1500 +
                    Math.hypot(cell[2] - D.cols / 2, cell[3] - D.rows * 0.4) *
                        9; // the centre settles first
                w.dur = 1300 + r() * 900;
            }
            last = Math.max(last, w.delay + w.dur);
            let p = Math.min(1, Math.max(0, (t - w.delay) / w.dur));
            p = 1 - (1 - p) ** 3;
            // the destination is where the tile will be once settled (halo tiles are already on their drifting trip)
            let dim = cell[5],
                s = 1;
            if (w.float) {
                const h = haloState(i, now);
                tg.set(h.x, h.y, h.z);
                dim = h.dim;
                s = h.s;
            } else tg.copy(w.pos);
            v.lerpVectors(w.from, tg, p);
            field.setDim(i, dim * Math.min(1, p * 1.6));
            field.drawTile(i, v, w.h * s * (0.35 + 0.65 * p));
        }
        introEnd = last + 50;
    }

    function updateMotes(now, ease) {
        const ramp =
            introStart < 0
                ? 1
                : Math.min(
                      1,
                      Math.max(
                          0,
                          ((now - introStart) / (introEnd || 3200) - 0.35) /
                              0.65,
                      ),
                  );
        const show = (1 - ease) * ramp * ramp;
        for (let m = 0; m < MOTES; m += 1) {
            const i = T + m;
            let st = motes[m];
            if (!st || now > st.t0 + st.dur) {
                // a new trip: from a random point far out in the dark to a random place on the portrait
                let tgt = 0;
                for (let t = 0; t < 20; t += 1) {
                    tgt = Math.floor(Math.random() * N);
                    if (!D.cells[tgt][6] && D.cells[tgt][5] >= 1) break;
                }
                const tw = world[tgt],
                    k = D.cells[tgt][1] / D.D0,
                    a = Math.random() * Math.PI * 2,
                    rad = (110 + Math.random() * 140) * k;
                st = motes[m] = {
                    t0:
                        now +
                        (st ? Math.random() * 1500 : Math.random() * 6000),
                    dur: 5000 + Math.random() * 4000,
                    tgt,
                    from: new THREE.Vector3(
                        Math.cos(a) * rad,
                        Math.sin(a) * rad * 0.8,
                        tw.pos.z * (1.3 + Math.random() * 0.6),
                    ),
                    h: tw.h0 * (0.4 + Math.random() * 0.5),
                };
                field.setImage(i, Math.floor(Math.random() * D.images.length));
            }
            const w = world[i],
                tw = world[st.tgt];
            const p = (now - st.t0) / st.dur;
            if (p < 0 || show <= 0.01) {
                field.setDim(i, 0);
                field.drawTile(i, w.pos, 0);
                continue;
            }
            const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
            v.lerpVectors(st.from, tw.pos, e);
            const kz = -v.z / D.D0,
                sw = flow(v.x / kz, v.y / kz, now / 1000 + m);
            v.x += sw[0] * (1 - e) * 12 * kz; // carried by the same slow currents
            v.y += sw[1] * (1 - e) * 12 * kz;
            w.pos.copy(v);
            w.h = st.h * (1 - 0.3 * e);
            field.setDim(
                i,
                show * Math.min(1, p / 0.3) * Math.min(1, (1 - p) / 0.15) * 0.9,
            );
            field.drawTile(i, v, w.h);
        }
    }

    return {
        get introStart() {
            return introStart;
        },
        get introEnd() {
            return introEnd;
        },
        startIntro(now) {
            introStart = now;
            introEnd = 0;
            for (let i = 0; i < N; i += 1) world[i].from = null;
        },
        update(now, dist, ease) {
            intro(now);
            floatHalo(now, dist);
            updateMotes(now, ease);
            field.flush();
        },
    };
}
