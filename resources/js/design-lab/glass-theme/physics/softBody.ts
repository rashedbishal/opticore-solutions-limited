import type { Drag, Interaction, Physics } from '../tokens';

/**
 * Motion model of one glass object, as in the reference clip.
 *
 * All springs are integrated with semi-implicit Euler at a fixed step (see
 * `PHYSICS_HZ`):
 *
 * 1. Body: centre (x, y), area and aspect ratio chase the layout target (or
 *    the pointer, while dragged). They never swing.
 * 2. Lift: hovering raises the object a little. A tap raises it further,
 *    with a soft label and a glow, for at least `tapHold`; let go, and it
 *    drops a little below rest before settling, the glow fading last.
 * 3. Stretch: a dragged object (and one springing home) lengthens along its
 *    motion and narrows across it. The outline never ripples.
 */

export const PHYSICS_HZ = 120;

export interface BodyTarget {
    cx: number;
    cy: number;
    w: number;
    h: number;
}

export interface BodyInput {
    /** A finger is holding the body down (not dragging). */
    pressed: boolean;
    /** The body is being dragged. */
    dragging: boolean;
    hovered: boolean;
    /** Buttons play the tap; panels and fields don't. */
    tappable: boolean;
    /**
     * A control's thumb: it stretches with its own speed, fully at this many
     * px/s and not at all below a fifth of it.
     */
    elastic?: number;
    /**
     * The element animates its own shape: the glass takes its box exactly,
     * so nothing inside can show outside the glass.
     */
    exact?: boolean;
    /**
     * A thumb held under a finger: its position spring is this many times
     * stiffer, so it trails less (4 halves the trail).
     */
    follow?: number;
    /**
     * Water-droplet motion: let go after a drag, it bounces past home along
     * the way it came and wobbles as it settles.
     */
    droplet?: boolean;
    /**
     * The most it may trail behind when scrolling moves it up or down, px.
     * Unlimited if not given.
     */
    give?: number;
}

export interface StepParams {
    physics: Physics;
    drag: Drag;
    interaction: Interaction;
    /** Reduced motion: no lift, no stretch, nothing overshoots. */
    calm: boolean;
}

/** The droplet's way home: soft and underdamped (about 20% overshoot). */
const BOUNCE = { stiffness: 150, zeta: 0.45 };
/** The droplet's shape: wobbles two or three times before it rests. */
const WOBBLE = { stiffness: 420, zeta: 0.22 };

class Spring {
    x: number;
    v = 0;

    constructor(x: number) {
        this.x = x;
    }

    step(target: number, k: number, c: number, m: number, dt: number) {
        const a = (-k * (this.x - target) - c * this.v) / m;
        this.v += a * dt;
        this.x += this.v * dt;
    }

    snap(x: number) {
        this.x = x;
        this.v = 0;
    }
}

/** How much bigger than rest: a share, but never more than `max` px a side. */
function extra(scale: number, max: number, size: number) {
    return Math.min(scale - 1, (2 * max) / Math.max(1, size));
}

function clamp01(x: number) {
    return Math.min(1, Math.max(0, x));
}

/**
 * How far behind a body is once its place has moved on by `step` px more,
 * having been `lag` px behind (negative: ahead). Resistance builds toward
 * `give`, so it is never passed; a body already further behind (after a drag)
 * is carried along no further back.
 */
function eased(lag: number, step: number, give: number) {
    // First it catches up from being ahead, freely.
    if (lag + step <= 0) {
        return lag + step;
    }

    const from = Math.max(0, lag);

    if (from >= give) {
        return from;
    }

    return give - (give - from) * Math.exp(-(step - (from - lag)) / give);
}

export class SoftBody {
    readonly cx: Spring;
    readonly cy: Spring;
    /** log(area): logs keep growth and shrink symmetric. */
    readonly logArea: Spring;
    /** log(width / height). */
    readonly logAspect: Spring;
    /** How raised it is: 0 rest, 1 the full tap, below 0 the dip after. */
    readonly lift = new Spring(0);
    /** The tap's light, 0-1. */
    readonly glow = new Spring(0);
    /** Stretch as (s cos 2a, s sin 2a): amount s along direction a. */
    private readonly stretchX = new Spring(0);
    private readonly stretchY = new Spring(0);

    /** Size multiplier from lift, applied on top of `size()`. */
    scale = 1;
    /** How soft the label is, 0-1 (sharp again at once on the drop). */
    soft = 0;

    /** Seconds since the last press began. */
    private sincePress = Infinity;
    /** Coming down from a tap (it may dip below rest). */
    private dropping = false;
    /** Springing home after a drag (still stretches). */
    private returning = false;
    private dragged = false;
    /** Where its place was on the last step. */
    private place: BodyTarget;

    constructor(target: BodyTarget) {
        this.place = { ...target };
        this.cx = new Spring(target.cx);
        this.cy = new Spring(target.cy);
        this.logArea = new Spring(Math.log(Math.max(1, target.w * target.h)));
        this.logAspect = new Spring(Math.log(target.w / Math.max(1, target.h)));
    }

    /** Current width and height before lift and stretch. */
    size() {
        const area = Math.exp(this.logArea.x);
        const aspect = Math.exp(this.logAspect.x);

        return { w: Math.sqrt(area * aspect), h: Math.sqrt(area / aspect) };
    }

    /**
     * The stretch matrix [[1 + x, y], [y, 1 - x]]: longer by s along the
     * motion, narrower by s across it.
     */
    stretch(max: number) {
        const x = this.stretchX.x;
        const y = this.stretchY.x;
        const s = Math.hypot(x, y);
        const k = s > max ? max / s : 1;

        return { x: x * k, y: y * k };
    }

    /** Dragged, or still on its way home. */
    get adrift() {
        return this.returning;
    }

    /** A finger or key goes down. */
    press() {
        this.sincePress = 0;
    }

    /** Set the shape wobbling: longer by `amount` along the unit axis. */
    wobble(ax: number, ay: number, amount: number) {
        this.stretchX.x += amount * (ax * ax - ay * ay);
        this.stretchY.x += amount * 2 * ax * ay;
    }

    step(target: BodyTarget, input: BodyInput, p: StepParams, dt: number) {
        const { physics } = p;
        const m = physics.mass;
        // Never underdamped: the body glides to where it belongs without
        // swinging back and forth.
        const critical = 2 * Math.sqrt(physics.stiffness * m);
        const c = Math.max(physics.damping, critical);
        this.carry(target, input);

        // A dragged body follows the finger closely.
        const tight = input.dragging ? 2.2 : input.follow;
        const followK = physics.stiffness * (tight ?? 1);
        const followC = tight ? 2 * Math.sqrt(followK * m) : c;
        const bouncing =
            input.droplet && !p.calm && this.returning && !input.dragging;
        const k = bouncing ? BOUNCE.stiffness : followK;
        const damp = bouncing
            ? 2 * BOUNCE.zeta * Math.sqrt(BOUNCE.stiffness * m)
            : followC;
        this.cx.step(target.cx, k, damp, m, dt);
        this.cy.step(target.cy, k, damp, m, dt);

        // Let go: the pull toward home sets the shape wobbling that way.
        if (this.dragged && !input.dragging && input.droplet && !p.calm) {
            const dx = this.cx.x - target.cx;
            const dy = this.cy.x - target.cy;
            const far = Math.hypot(dx, dy);

            if (far > 8) {
                this.wobble(dx / far, dy / far, Math.min(0.18, far / 900));
            }
        }

        this.dragged = input.dragging;

        // Area is held by a much stiffer spring than aspect.
        const areaK = physics.stiffness * (1 + 3 * physics.incompressibility);
        // Exactly critical. Anything much higher is numerically unstable at
        // PHYSICS_HZ for firm (content) bodies: their size runs away.
        const areaC = 2 * Math.sqrt(areaK * m);
        this.logArea.step(
            Math.log(Math.max(1, target.w * target.h)),
            areaK,
            areaC,
            m,
            dt,
        );
        this.logAspect.step(
            Math.log(target.w / Math.max(1, target.h)),
            physics.stiffness,
            c,
            m,
            dt,
        );

        if (input.exact) {
            this.cx.snap(target.cx);
            this.cy.snap(target.cy);
            this.logArea.snap(Math.log(Math.max(1, target.w * target.h)));
            this.logAspect.snap(Math.log(target.w / Math.max(1, target.h)));
        }

        this.stepLift(target, input, p, dt);
        this.stepStretch(target, input, p, dt);
    }

    /**
     * Scrolling moves its place up or down without changing its size: keep it
     * within reach. Drags, growth and sideways layout moves are left alone.
     */
    private carry(target: BodyTarget, input: BodyInput) {
        const moved = target.cy - this.place.cy;
        const resized =
            Math.abs(target.w - this.place.w) > 0.5 ||
            Math.abs(target.h - this.place.h) > 0.5;
        this.place = { ...target };

        if (
            input.give === undefined ||
            input.dragging ||
            // Just let go: its place jumps from the finger back home.
            this.dragged ||
            resized ||
            moved === 0
        ) {
            return;
        }

        const way = Math.sign(moved);
        const lag = way * (this.place.cy - moved - this.cy.x);
        this.cy.x = target.cy - way * eased(lag, Math.abs(moved), input.give);
    }

    private stepLift(
        target: BodyTarget,
        input: BodyInput,
        { interaction, calm }: StepParams,
        dt: number,
    ) {
        this.sincePress += dt;

        if (input.dragging) {
            this.sincePress = Infinity;
        }

        // A quick tap still stays up long enough to be seen.
        const tapping =
            input.tappable &&
            !input.dragging &&
            (input.pressed || this.sincePress < interaction.tapHold);
        const size = Math.max(target.w, target.h);
        const tap = extra(interaction.tapScale, interaction.tapMax, size);
        const hover = extra(interaction.hoverScale, interaction.hoverMax, size);
        const raised = tap > 0 ? hover / tap : 0;
        const goal = calm
            ? 0
            : tapping
              ? 1
              : input.hovered || input.dragging
                ? raised
                : 0;

        if (tapping) {
            this.dropping = true;
        } else if (
            Math.abs(this.lift.x - goal) < 0.005 &&
            Math.abs(this.lift.v) < 0.05
        ) {
            this.dropping = false;
        }

        // Up fast (about 0.1 s); down from a tap fast with a small dip.
        const k = tapping ? 2000 : this.dropping ? 900 : 400;
        const zeta = calm || tapping || !this.dropping ? 1 : 0.55;
        this.lift.step(goal, k, 2 * zeta * Math.sqrt(k), 1, dt);
        this.scale = 1 + this.lift.x * tap;
        this.soft =
            tapping && !calm
                ? clamp01((this.lift.x - raised) / (1 - raised || 1))
                : 0;

        // The light comes on at once and is the last thing to go.
        const light = tapping ? 900 : 40;
        this.glow.step(tapping ? 1 : 0, light, 2 * Math.sqrt(light), 1, dt);
    }

    private stepStretch(
        target: BodyTarget,
        input: BodyInput,
        { drag, calm }: StepParams,
        dt: number,
    ) {
        const vx = this.cx.v;
        const vy = this.cy.v;
        const speed = Math.hypot(vx, vy);

        if (input.dragging) {
            this.returning = true;
        } else if (
            speed < 30 &&
            Math.hypot(target.cx - this.cx.x, target.cy - this.cy.x) < 2
        ) {
            this.returning = false;
        }

        let x = 0;
        let y = 0;

        // Only a drag and its way home (layout moves must not stretch), or a
        // control's thumb, which stretches with its own motion.
        const from = input.elastic ? input.elastic * 0.2 : 0;
        // A control's thumb keeps its own, steadier shape.
        const wobbly = input.droplet && !input.elastic && !calm;
        const full =
            input.elastic ?? drag.stretchSpeed / (input.droplet ? 2 : 1);
        const moving = input.elastic ? speed > from : this.returning;

        if (!calm && moving && speed > 1) {
            const s = drag.stretch * clamp01((speed - from) / (full - from));
            x = (s * (vx * vx - vy * vy)) / (speed * speed);
            y = (s * 2 * vx * vy) / (speed * speed);
        }

        const k = wobbly ? WOBBLE.stiffness : 300;
        const zeta = calm ? 1 : wobbly ? WOBBLE.zeta : 0.75;
        const c = 2 * zeta * Math.sqrt(k);
        this.stretchX.step(x, k, c, 1, dt);
        this.stretchY.step(y, k, c, 1, dt);
    }
}
