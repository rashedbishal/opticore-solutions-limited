// Deterministic random per (tile, generation): the same place and the same work every time you pass it.
export function rng2(a, b) {
    let t = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
    return () => {
        t = (t + 0x6d2b79f5) >>> 0;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}
