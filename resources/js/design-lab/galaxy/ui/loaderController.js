// The loader (P8, D34): the Opticore icon is drawn exactly as fast as the site loads. Progress comes from the
// engine (sheet bytes, then building the scene). The drawing follows it smoothly but never faster than a natural
// hand (at least ~1.6 s): pen 1 sweeps the ring, pen 2 (starting just before pen 1 ends) runs along the beam into
// the dot. When both have closed, the exact icon replaces the drawn layers (.drawn), then the loader fades (.done).
const MIN_MS = 1600;
const ease = (x) =>
    x <= 0
        ? 0
        : x >= 1
          ? 1
          : x < 0.5
            ? 4 * x * x * x
            : 1 - (-2 * x + 2) ** 3 / 2;

export function createLoaderController(root) {
    const pens = [...root.querySelectorAll('.ld-pen')];
    const s = {
        target: 0,
        shown: 0,
        t0: performance.now(),
        last: performance.now(),
        resolve: null,
        raf: 0,
    };

    function frame(now) {
        const dt = Math.min(0.25, (now - s.last) / 1000);
        s.last = now;
        const pace = Math.min(1, (now - s.t0) / MIN_MS);
        const goal = Math.min(s.target, pace);
        s.shown += (goal - s.shown) * (1 - Math.exp(-dt * 7));
        if (s.target >= 1 && pace >= 1 && s.shown > 0.996) s.shown = 1;
        const p = s.shown;
        const s1 = ease(p / 0.58),
            s2 = ease((p - 0.44) / 0.56);
        if (pens[0]) pens[0].style.strokeDashoffset = (1 - s1).toFixed(4);
        if (pens[1]) pens[1].style.strokeDashoffset = (1 - s2).toFixed(4);
        if (p >= 1) root.classList.add('drawn');
        if (p >= 1 && s.resolve) {
            const r = s.resolve;
            s.resolve = null;
            r();
            s.raf = 0;
            return;
        }
        s.raf = requestAnimationFrame(frame);
    }
    s.raf = requestAnimationFrame(frame);

    return {
        setProgress(p) {
            s.target = Math.max(s.target, Math.min(1, p));
        },
        drawn() {
            return new Promise((resolve) => {
                if (s.shown >= 1) resolve();
                else s.resolve = resolve;
            });
        },
        done() {
            root.classList.add('done');
        },
        // undo DOM changes, so a new controller (remount, hot reload) starts from the markup as rendered
        dispose() {
            if (s.raf) cancelAnimationFrame(s.raf);
            root.classList.remove('drawn', 'done');
            for (const pen of pens)
                pen.style.removeProperty('stroke-dashoffset');
        },
    };
}
