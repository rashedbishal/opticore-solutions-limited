/**
 * The demo's droplet behaviour for one control: press, drag like a rubber band, stretch, and swing free on
 * release. The numbers are the demo's own (initLiquidButton). GlassEngine has the same logic inline for page
 * controls; this class serves the dropdown pills, which are drawn by their own liquid surface.
 */
type Spring = { x: number; v: number };
const sp = (): Spring => ({ x: 0, v: 0 });
const step = (s: Spring, target: number, k: number, c: number, dt: number) => {
    s.v += ((target - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
};
const band = (d: number, limit: number) =>
    Math.sign(d) * limit * (1 - 1 / ((Math.abs(d) * 0.55) / limit + 1));

export default class Jelly {
    pullX = sp();
    pullY = sp();
    bodyX = sp();
    bodyY = sp();
    squash = sp();
    swell = sp();
    grow = sp();
    slosh = sp();
    longX = sp();
    longY = sp();
    jiggle = sp();
    hover = sp();
    blur = sp();
    mouseX = sp();
    mouseY = sp();

    over = false;
    down = false;
    cancelled = false;
    sx = 0;
    sy = 0;
    mx = 0;
    my = 0;
    tapUntil = 0;
    wobbleFrom = -1e9;

    /** Output: how far the content moves and how it is scaled (the glass is scaled fully). */
    nx = 0;
    ny = 0;
    cScaleX = 1;
    cScaleY = 1;
    scaleX = 1;
    scaleY = 1;

    get awake() {
        return (
            this.over ||
            this.down ||
            performance.now() < this.tapUntil ||
            [
                this.pullX,
                this.pullY,
                this.bodyX,
                this.bodyY,
                this.squash,
                this.swell,
                this.grow,
                this.slosh,
                this.longX,
                this.longY,
                this.jiggle,
                this.blur,
            ].some((s) => Math.abs(s.x) > 0.002 || Math.abs(s.v) > 0.01)
        );
    }

    /** Held, or still swinging away from where it was held. */
    get displaced() {
        return (
            this.down ||
            Math.abs(this.bodyX.x) +
                Math.abs(this.bodyY.x) +
                Math.abs(this.pullX.x) +
                Math.abs(this.pullY.x) >
                0.4
        );
    }

    press(x: number, y: number, w: number) {
        this.down = true;
        this.mx = this.sx = x;
        this.my = this.sy = y;
        this.tapUntil = performance.now() + 260;
        this.cancelled = false;
        this.squash.v += 0.5;
        this.slosh.v += (x / Math.max(w, 1)) * 1.4;
    }

    release(x: number, y: number, w: number, h: number) {
        if (!this.down) {
            return;
        }

        this.mx = x;
        this.my = y;
        this.cancelled = Math.abs(x) > w / 2 + 20 || Math.abs(y) > h / 2 + 20;
        this.down = false;
        const px = (this.pullX.x + this.bodyX.x) / h;
        const py = (this.pullY.x + this.bodyY.x * 2) / h;

        if (Math.hypot(px, py) > 0.08) {
            this.wobbleFrom = performance.now();
        } else {
            this.squash.v -= 0.5;
        }
    }

    enter(dirX: number) {
        this.squash.v += 1.25;
        this.slosh.v += Math.sign(dirX) * 0.8;
    }

    update(dt: number, now: number, h: number) {
        const pressed = this.down || now < this.tapUntil;
        let tx = 0;
        let ty = 0;
        let bx = 0;
        let by = 0;
        let stretchX = 0;
        let stretchY = 0;

        if (this.down) {
            const dx = this.mx - this.sx;
            const dy = this.my - this.sy;
            const dist = Math.hypot(dx, dy) || 1;
            const give = dist / (dist + h * 1.35);
            bx = band(dx, h * 2.0);
            by = band(dy, h * 1.4);
            tx = (dx / dist) * give * h * 0.22;
            ty = (dy / dist) * give * h * 0.35;
            stretchX = (Math.abs(dx) / dist) * give * 0.6;
            stretchY = (Math.abs(dy) / dist) * give * 0.6;
        } else if (this.over) {
            tx = this.mx * 0.03;
            ty = this.my * 0.13;
        }

        const since = (now - this.wobbleFrom) / 1000;
        const free = !this.down && since < 3;
        const settle = Math.min(Math.max((since - 1.7) / 1.3, 0), 1);
        const ease = settle * settle * (3 - 2 * settle);
        const damp = (held: number) =>
            free ? 8.6 + (held - 8.6) * ease : held;
        const tune = (k: number) => (free ? 170 + (k - 170) * ease : k);

        if (this.awake) {
            for (let left = dt; left > 0; left -= 1 / 240) {
                const t = Math.min(left, 1 / 240);
                step(
                    this.pullX,
                    tx,
                    tune(this.down ? 105 : 190),
                    damp(this.down ? 10 : 12),
                    t,
                );
                step(
                    this.pullY,
                    ty,
                    tune(this.down ? 105 : 190),
                    damp(this.down ? 10 : 12),
                    t,
                );
                step(
                    this.bodyX,
                    bx,
                    this.down ? 260 : 300,
                    this.down ? 26 : 15,
                    t,
                );
                step(
                    this.bodyY,
                    by,
                    this.down ? 260 : 300,
                    this.down ? 26 : 15,
                    t,
                );
                step(this.squash, 0, 190, 12, t);
                step(this.slosh, 0, 105, 8.5, t);
                step(this.swell, pressed || this.over ? 0.07 : 0, 320, 17, t);
                step(this.grow, pressed ? 0.17 : 0, 330, pressed ? 24 : 21, t);
                step(
                    this.longX,
                    stretchX,
                    tune(this.down ? 115 : 210),
                    damp(this.down ? 8 : 18),
                    t,
                );
                step(
                    this.longY,
                    stretchY,
                    tune(this.down ? 115 : 210),
                    damp(this.down ? 8 : 18),
                    t,
                );
                step(this.jiggle, free ? 0.65 * (1 - ease) : 0, 260, 32, t);
                step(this.hover, this.over || this.down ? 1 : 0, 120, 22, t);
                step(
                    this.blur,
                    pressed ? 1 : 0,
                    pressed ? 300 : 75,
                    pressed ? 33 : 17.5,
                    t,
                );
                step(this.mouseX, this.mx, 240, 31, t);
                step(this.mouseY, this.my, 240, 31, t);
            }
        }

        const wide = 1 + this.jiggle.x;
        const tall = (this.longY.x - this.longX.x) * this.jiggle.x;
        this.scaleX =
            (1 + this.swell.x * 0.8) *
            (1 + this.grow.x) *
            (1 + this.squash.x * 0.6) *
            (1 + (this.longX.x * 0.14 - this.longY.x * 0.09) * wide) *
            (1 - tall * 0.05);
        this.scaleY =
            (((1 + this.swell.x * 1.5) * (1 + this.grow.x)) /
                (1 + this.squash.x)) *
            (1 + (this.longY.x * 0.04 - this.longX.x * 0.08) * wide) *
            (1 + tall * 0.07);
        this.nx =
            this.pullX.x * 0.3 +
            this.bodyX.x +
            this.mouseX.x * 0.012 * this.hover.x;
        this.ny =
            this.pullY.x * 0.3 +
            this.bodyY.x +
            this.mouseY.x * 0.04 * this.hover.x;
        this.cScaleX = 1 + (this.scaleX - 1) * 0.7;
        this.cScaleY = 1 + (this.scaleY - 1) * 0.7;
    }
}
