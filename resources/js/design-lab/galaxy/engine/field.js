import * as THREE from 'three';
import { MAX_SHEETS, createTileMaterial } from './tileMaterial.js';
import { rng2 } from './random.js';

// The field: one instanced 4:3 plane per tile.
//   tiles 0..N-1   the portrait cells. Generation 0 is the portrait; as the camera passes a cell's depth the cell
//                  is re-placed one period (P) further on (generation g) as atmosphere, or hidden.
//   tiles N..T-1   the lane: the work in time order, straight ahead, one piece every LANE.step.
//   tiles T..CAP-1 motes: small images drifting in from the dark to join the portrait (driven by life.js).
const TILE_FULL = 0.94; // a tile's full height as a share of its cell height
const STREAM_R = 150; // radius of the tunnel the atmosphere flies through
export const LANE = {
    step: 55,
    h: 7.5,
    x: 12,
    y: 7,
    z0: 270,
    n: 52,
    rx: 30,
    ry: 22,
}; // spacing, size, spread, keep-out
const ATMOS_AHEAD = 20; // atmosphere shows work reaching the lane 20..520 steps from now
const ATMOS_SPAN = 500;
export const MOTES = 260;

// onTileChange(i): tile i shows other work or moved (its sharp hi-res copy, if any, must go)
export function createField(D, { tilePx, bg, onTileChange = () => {} }) {
    if (D.atlases.length > MAX_SHEETS)
        throw new Error(
            `cosmos has ${D.atlases.length} sheets; the shader supports ${MAX_SHEETS}`,
        );
    const N = D.cells.length,
        T = N + LANE.n,
        CAP = T + MOTES,
        M = D.images.length,
        P = D.period;
    // only every STRIDE-th cell flies on as atmosphere (sized to the amount of work, as on the reference)
    const STRIDE = Math.max(1, Math.ceil(N / (M * 0.8)));

    const geometry = new THREE.PlaneGeometry(D.cell[0] / D.cell[1], 1);
    const material = createTileMaterial({
        cols: D.atlases[0].cols,
        tilePx,
        bg,
    });
    D.atlases.forEach((a, i) => {
        material.uniforms.uRows.value[i] = a.rows;
    });
    const mesh = new THREE.InstancedMesh(geometry, material, CAP);
    mesh.frustumCulled = false;
    const attr = {
        aSlot: new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2),
        aSheet: new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1),
        aMean: new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3),
        aDim: new THREE.InstancedBufferAttribute(
            new Float32Array(CAP).fill(1),
            1,
        ),
        aFill: new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1),
        aHero: new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1),
    };
    for (const [name, a] of Object.entries(attr)) {
        a.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute(name, a);
    }

    const m4 = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        sc = new THREE.Vector3();
    const world = Array.from({ length: CAP }, () => ({
        pos: new THREE.Vector3(0, 0, 1e6),
        h: 0,
        h0: 0,
        base: null,
        hideFly: false,
        float: null,
    }));
    const tileImg = new Int32Array(CAP).fill(-1);
    const tileGen = new Int32Array(N).fill(-1);
    const live = new Int32Array(M); // how many tiles currently show image j
    const memo = new Map(); // gen * N + i -> image, so flying back shows the same work in the same place
    const laneK = new Int32Array(LANE.n).fill(-1);
    let grow = 0,
        dirty = false;

    const writeMatrix = (i) => {
        const w = world[i];
        mesh.setMatrixAt(i, m4.compose(w.pos, q, sc.set(w.h, w.h, 1)));
        dirty = true;
    };
    const laneIndexAt = (z) =>
        Math.max(0, Math.floor((z - LANE.z0) / LANE.step));

    function setImage(i, j) {
        const old = tileImg[i];
        if (old === j) return;
        onTileChange(i);
        if (old >= 0) live[old] -= 1;
        tileImg[i] = j;
        if (j < 0) return;
        live[j] += 1;
        const image = D.images[j],
            sheet = D.atlases[image[2]];
        attr.aSheet.array[i] = image[2];
        attr.aSlot.array[i * 2] = image[3] % sheet.cols;
        attr.aSlot.array[i * 2 + 1] = Math.floor(image[3] / sheet.cols);
        attr.aMean.array.set(
            [image[5] / 255, image[6] / 255, image[7] / 255],
            i * 3,
        );
        dirty = true;
    }

    function place(i, gen) {
        const [, depth, col, row, share, dim, filler] = D.cells[i];
        const w = world[i];
        onTileChange(i);
        if (gen === 0) {
            const k = depth / D.D0;
            w.h0 = D.cell[1] * k * TILE_FULL;
            w.h = w.h0 * (share + (1 - share) * (filler ? 0 : grow)); // fillers always keep their halftone size
            w.pos.set(
                (col + 0.5 - D.cols / 2) * D.cell[0] * k,
                (D.rows / 2 - row - 0.5) * D.cell[1] * k,
                -depth,
            );
            w.base = w.pos.clone();
            // fillers, and portrait tiles inside the lane's keep-out, dissolve as you fly in
            w.hideFly =
                !!filler ||
                (Math.abs(w.pos.x) < LANE.rx && Math.abs(w.pos.y) < LANE.ry);
        } else if (i % STRIDE) {
            w.h = 0;
            w.hideFly = false;
        } else {
            const r = rng2(i + 1, gen);
            const angle = r() * Math.PI * 2,
                radius = LANE.rx + (STREAM_R - LANE.rx) * r() ** 0.8;
            w.h = 1.4 + r() ** 2.2 * 7;
            w.pos.set(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius * 0.8,
                -(depth + gen * P),
            );
            w.hideFly = false;
        }
        attr.aDim.array[i] = gen === 0 ? dim : 1;
        attr.aFill.array[i] = w.hideFly ? 1 : 0;
        writeMatrix(i);
    }

    // atmosphere: a piece from the stretch of work that reaches the lane over the next few hundred steps,
    // skipping anything already on screen when possible
    function atmosphereImage(i, gen) {
        const key = gen * N + i;
        let j = memo.get(key);
        if (j === undefined) {
            const r = rng2(i + 3, gen);
            let k =
                (laneIndexAt(-world[i].pos.z) +
                    ATMOS_AHEAD +
                    Math.floor(r() * ATMOS_SPAN)) %
                M;
            j = D.seq[k];
            for (let t = 0; t < 60 && live[j]; t += 1) {
                k = (k + 7) % M;
                j = D.seq[k];
            }
            memo.set(key, j);
        }
        return j;
    }

    function setGen(i, gen) {
        if (tileGen[i] === gen) return;
        tileGen[i] = gen;
        place(i, gen);
        setImage(
            i,
            gen === 0
                ? D.cells[i][0]
                : world[i].h
                  ? atmosphereImage(i, gen)
                  : -1,
        );
    }

    // a cell belongs to the first generation that is still ahead of the camera
    function recycle(dist) {
        for (let i = 0; i < N; i += 1) {
            const depth = D.cells[i][1];
            const gen = dist > depth ? Math.ceil((dist - depth) / P) : 0;
            if (gen !== tileGen[i]) setGen(i, gen);
        }
    }

    // at the portrait each tile is drawn at its halftone share; flying in, they grow to full size
    // (halo tiles are drawn by life.js's halo flow, so only their size is updated here)
    function setGrow(g) {
        if (Math.abs(g - grow) < 0.002) return;
        grow = g;
        for (let i = 0; i < N; i += 1) {
            if (tileGen[i] !== 0 || D.cells[i][6]) continue;
            const w = world[i],
                share = D.cells[i][4];
            w.h = w.h0 * (share + (1 - share) * grow);
            if (!w.float) writeMatrix(i);
        }
    }

    // where lane piece k sits: a loose cluster around the centre, two or three pieces wide (shared with the fly-to,
    // so the camera can aim at a piece before it is placed)
    function lanePos(k) {
        const r = rng2(k + 11, 99);
        const angle = r() * Math.PI * 2,
            rr = Math.sqrt(r());
        const h = LANE.h * (0.85 + r() * 0.3);
        return {
            x: Math.cos(angle) * rr * LANE.x,
            y: Math.sin(angle) * rr * LANE.y,
            z: LANE.z0 + k * LANE.step,
            h,
        };
    }

    // the lane: the work in time order
    function updateLane(dist) {
        const first = Math.max(0, laneIndexAt(dist) - 1);
        for (let k = first; k < first + LANE.n; k += 1) {
            const s = k % LANE.n,
                i = N + s;
            if (laneK[s] === k) continue;
            laneK[s] = k;
            onTileChange(i);
            const q = lanePos(k),
                w = world[i];
            w.h = q.h;
            w.pos.set(q.x, q.y, -q.z);
            writeMatrix(i);
            setImage(i, D.seq[k % M]);
        }
    }

    function flush() {
        if (!dirty) return;
        mesh.instanceMatrix.needsUpdate = true;
        for (const a of Object.values(attr)) a.needsUpdate = true;
        mesh.boundingSphere = null; // tiles moved: picking must not test a stale bounding sphere
        dirty = false;
    }

    for (let i = N; i < T; i += 1) attr.aHero.array[i] = 1; // lane pieces appear only once you leave the portrait
    // halo tiles (portrait cells outside the silhouette, dim < 1) each get their own slow loop toward the silhouette:
    // [speed, -, phase, swirl seed, how far out it starts]
    const floaters = [];
    for (let i = 0; i < N; i += 1) {
        const dim = D.cells[i][5];
        if (dim >= 1) continue;
        const r = rng2(i + 7, 1);
        world[i].float = [
            0.05 + r() * 0.07,
            0,
            r(),
            r() * 40,
            20 + r() * 40 + (1 - dim) * 40,
        ];
        floaters.push(i);
    }
    for (let i = T; i < CAP; i += 1) {
        attr.aDim.array[i] = 0;
        world[i].hideFly = true;
        writeMatrix(i);
    } // motes start hidden (h 0)
    for (let i = 0; i < N; i += 1) setGen(i, 0);
    updateLane(0);
    flush();

    return {
        mesh,
        world,
        material,
        N,
        T,
        CAP,
        tileImg,
        tileGen,
        floaters,
        laneIndexAt,
        lanePos,
        setImage,
        // low-level access for life.js: draw tile i at pos with height h (world[i] unchanged), set its dim
        drawTile(i, pos, h) {
            mesh.setMatrixAt(i, m4.compose(pos, q, sc.set(h, h, 1)));
            dirty = true;
        },
        setDim(i, v) {
            attr.aDim.array[i] = v;
            dirty = true;
        },
        flush,
        update(dist, ease) {
            setGrow(ease);
            recycle(dist);
            updateLane(dist);
            flush();
        },
        setSheet(index, texture, now) {
            material.uniforms[`uSheet${index}`].value = texture;
            material.uniforms.uReady.value[index] = now;
        },
        dispose() {
            geometry.dispose();
            material.dispose();
        },
    };
}
