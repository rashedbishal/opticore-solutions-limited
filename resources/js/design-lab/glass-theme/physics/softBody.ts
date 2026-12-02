import type { Drag, Interaction, Liquid, Physics, Press } from '../tokens';

/**
 * Soft-body model of one jelly glass object.
 *
 * Four coupled parts, all integrated with semi-implicit Euler at a fixed
 * step (see `PHYSICS_HZ`):
 *
 * 1. Body: centre (x, y), area and aspect ratio are damped springs chasing
 *    the layout target (or the pointer, while dragged). Area and aspect are
 *    separate so the body conserves volume while it wobbles: it can squash
 *    wide-and-flat or spring up tall-and-thin, but its area barely changes.
 * 2. Dent: how far a finger has sunk into the face (0 = rest, 1 = full,
 *    below 0 = the face domes up on the rebound). Holding sinks it; letting
 *    go sticks for a moment, then it springs back past rest. The dent
 *    squashes the body and pushes the sides out, because jelly can't
 *    compress: it has to go somewhere.
 * 3. Skin: a ring of `RIM_NODES` radial offsets around the outline. Each
 *    node has a spring back to the rest outline, tension to its neighbours
 *    (so a dent travels around the rim as a wave) and damping. The mean
 *    offset follows the dent, so the outline only swells while pressed.
 * 4. Liquid: a 1D shallow-water simulation of `LIQUID_COLUMNS` columns
 *    across the body's width. Volume is conserved exactly (flux form).
 */

export const PHYSICS_HZ = 120;
export const RIM_NODES = 64;
export const LIQUID_COLUMNS = 64;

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
    /** Target excitation (light-up) of the liquid, 0–1. */
    excitation: number;
}

export interface StepParams {
    physics: Physics;
    press: Press;
    drag: Drag;
    liquid: Liquid;
    interaction: Interaction;
    /** Reduced motion: critically damped, no skin waves, no slosh. */
    calm: boolean;
}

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

function angleDelta(a: number, b: number) {
    let d = a - b;

    while (d > Math.PI) {
        d -= Math.PI * 2;
    }

    while (d < -Math.PI) {
        d += Math.PI * 2;
    }

    return d;
}

function nodeAngle(i: number) {
    return (i / RIM_NODES) * Math.PI * 2 - Math.PI;
}

export class SoftBody {
    readonly cx: Spring;
    readonly cy: Spring;
    /** log(area): logs keep growth and shrink symmetric. */
    readonly logArea: Spring;
    /** log(width / height). */
    readonly logAspect: Spring;
    readonly excitation = new Spring(0);
    /** Finger dent, 0 = rest, 1 = fully sunk, < 0 = domed up (rebound). */
    readonly dent = new Spring(0);
    /** Where the finger went in, relative to the centre, px. */
    pressX = 0;
    pressY = 0;

    /** Radial skin offset per rim node, px (positive = outward). */
    readonly rim = new Float32Array(RIM_NODES);
    private readonly rimV = new Float32Array(RIM_NODES);

    /** Liquid depth per column, fraction of body height. */
    readonly liquid = new Float32Array(LIQUID_COLUMNS);
    /** Flux between columns (one more face than columns). */
    private readonly flux = new Float32Array(LIQUID_COLUMNS + 1);

    /** Press glow, decays exponentially. */
    glow = 0;
    private holding = false;
    /** Seconds since release; the jelly sticks for `press.stick` first. */
    private releaseAge = Infinity;
    private letGoPending = false;
    private letGo = false;

    constructor(target: BodyTarget, fill: number) {
        this.cx = new Spring(target.cx);
        this.cy = new Spring(target.cy);
        this.logArea = new Spring(Math.log(Math.max(1, target.w * target.h)));
        this.logAspect = new Spring(Math.log(target.w / Math.max(1, target.h)));
        this.liquid.fill(fill);
    }

    /** Current rendered width and height, from area and aspect. */
    size() {
        const area = Math.exp(this.logArea.x);
        const aspect = Math.exp(this.logAspect.x);

        return { w: Math.sqrt(area * aspect), h: Math.sqrt(area / aspect) };
    }

    /** A finger goes down at (x, y) relative to the centre. */
    press(x: number, y: number, interaction: Interaction, calm: boolean) {
        this.glow = 1;
        this.holding = true;
        this.releaseAge = Infinity;
        this.letGoPending = false;
        this.pressX = x;
        this.pressY = y;

        if (calm) {
            return;
        }

        const { w } = this.size();
        const px = Math.min(1, Math.max(0, x / w + 0.5));
        let added = 0;

        for (let i = 0; i < LIQUID_COLUMNS; i++) {
            const cx = (i + 0.5) / LIQUID_COLUMNS;
            const drop =
                interaction.pressDrop * Math.exp(-((cx - px) ** 2) / 0.004);
            this.liquid[i] += drop;
            added += drop;
        }

        // The pulse is a disturbance, not new liquid: keep volume constant.
        const mean = added / LIQUID_COLUMNS;

        for (let i = 0; i < LIQUID_COLUMNS; i++) {
            this.liquid[i] -= mean;
        }
    }

    /** The finger lifts. The jelly sticks for a moment, then lets go. */
    release() {
        if (!this.holding) {
            return;
        }

        this.holding = false;
        this.releaseAge = 0;
        this.letGoPending = true;
    }

    /**
     * True once, on the step the jelly lets go of the finger (after the
     * sticky moment). The engine starts the surface ripple then.
     */
    consumeLetGo() {
        const value = this.letGo;
        this.letGo = false;

        return value;
    }

    step(target: BodyTarget, input: BodyInput, p: StepParams, dt: number) {
        const { physics, press, drag, liquid, interaction, calm } = p;
        const m = physics.mass;
        // Reduced motion: raise damping to critical so nothing overshoots.
        const critical = 2 * Math.sqrt(physics.stiffness * m);
        const c = calm ? Math.max(physics.damping, critical) : physics.damping;

        const vx0 = this.cx.v;
        const vy0 = this.cy.v;
        // A dragged body follows the finger closely; it still lags a little,
        // which is what makes it stretch.
        const followK = input.dragging
            ? physics.stiffness * 2.2
            : physics.stiffness;
        const followC = input.dragging ? 2 * Math.sqrt(followK * m) * 0.9 : c;
        this.cx.step(target.cx, followK, followC, m, dt);
        this.cy.step(target.cy, followK, followC, m, dt);

        this.stepDent(press, calm, dt);

        // Area is held by a much stiffer spring than aspect: volume barely
        // changes while the shape wobbles.
        const areaK = physics.stiffness * (1 + 3 * physics.incompressibility);
        const areaC = calm
            ? 2 * Math.sqrt(areaK * m)
            : c * (1 + physics.incompressibility);
        this.logArea.step(
            Math.log(Math.max(1, target.w * target.h)),
            areaK,
            areaC,
            m,
            dt,
        );

        // Aspect: the dent squashes the body wide and flat (and the rebound
        // makes it tall and narrow); motion stretches it along its path.
        const ax = (this.cx.v - vx0) / dt;
        const ay = (this.cy.v - vy0) / dt;
        let shape = press.squash * this.dent.x;

        if (!calm) {
            shape += (Math.abs(ay) - Math.abs(ax)) * 0.00006;

            if (input.dragging) {
                shape +=
                    (Math.abs(this.cx.v) - Math.abs(this.cy.v)) * drag.stretch;
            }
        }

        this.logAspect.step(
            Math.log(target.w / Math.max(1, target.h)) +
                Math.max(-0.6, Math.min(0.6, shape)),
            physics.stiffness,
            c,
            m,
            dt,
        );

        // Light-up is fast to come on (an impact is instant) and slow to
        // fade, like a fluorescent liquid relaxing.
        const excitationK = input.excitation > this.excitation.x ? 500 : 40;
        this.excitation.step(
            input.excitation,
            excitationK,
            2 * Math.sqrt(excitationK),
            1,
            dt,
        );
        this.glow *= Math.exp(-interaction.glowDecay * dt);

        this.stepRim(input, physics, press, drag, calm, dt);
        this.stepLiquid(input, liquid, calm, ax, dt);
    }

    private stepDent(press: Press, calm: boolean, dt: number) {
        let k: number;
        let zeta: number;

        if (this.holding) {
            // Sinking under the finger: firm, barely overshooting.
            k = press.sink;
            zeta = 0.85;
        } else if (this.releaseAge < press.stick) {
            // Sticky: the jelly clings to the lifting finger for a moment.
            k = press.sink * 0.12;
            zeta = 2.5;
        } else {
            k = press.rebound;
            zeta = press.reboundDamping;

            if (this.letGoPending) {
                this.letGoPending = false;
                this.letGo = true;
                this.kickRim(press.wave * Math.max(0.25, this.dent.x), calm);
            }
        }

        if (calm) {
            zeta = Math.max(1, zeta);
        }

        this.releaseAge += dt;
        this.dent.step(this.holding ? 1 : 0, k, 2 * zeta * Math.sqrt(k), 1, dt);
    }

    /**
     * Letting go sends waves around the outline from the press point, like
     * the surface of a water drop after an air bubble bursts inside it.
     */
    private kickRim(strength: number, calm: boolean) {
        if (calm) {
            return;
        }

        const angle = Math.atan2(this.pressY, this.pressX);

        for (let i = 0; i < RIM_NODES; i++) {
            const d = angleDelta(nodeAngle(i), angle);
            const near = Math.exp(-(d * d) / 0.35);
            const modes =
                0.4 * Math.cos(2 * d) +
                0.3 * Math.cos(3 * d) +
                0.18 * Math.cos(5 * d);
            this.rimV[i] += strength * (0.5 * near + modes);
        }
    }

    private stepRim(
        input: BodyInput,
        physics: Physics,
        press: Press,
        drag: Drag,
        calm: boolean,
        dt: number,
    ) {
        const speed = Math.hypot(this.cx.v, this.cy.v);
        const motionAngle = Math.atan2(this.cy.v, this.cx.v);
        const tail = input.dragging && !calm ? (drag.tail * speed) / 1000 : 0;
        let mean = 0;

        for (let i = 0; i < RIM_NODES; i++) {
            const u = this.rim[i];
            const left = this.rim[(i + RIM_NODES - 1) % RIM_NODES];
            const right = this.rim[(i + 1) % RIM_NODES];
            // Rim nodes are ~1/RIM_NODES of the perimeter apart; tension is
            // scaled so the travelling-wave speed doesn't depend on node count.
            const tension =
                (physics.rimTension * (left + right - 2 * u)) /
                (RIM_NODES / 16) ** 2;
            let rest = 0;

            if (tail > 0) {
                // Dragged: the trailing side lags into a tail, the leading
                // side flattens against the motion.
                const d = Math.cos(angleDelta(nodeAngle(i), motionAngle));
                rest = d < 0 ? -d * tail : -d * tail * 0.4;
            }

            const force =
                -physics.rimStiffness * (u - rest) +
                tension -
                physics.rimDamping * this.rimV[i];
            this.rimV[i] += (force / physics.mass) * dt;
        }

        for (let i = 0; i < RIM_NODES; i++) {
            if (calm) {
                this.rimV[i] *= 0.5;
            }

            this.rim[i] += this.rimV[i] * dt;
            mean += this.rim[i];
        }

        // Incompressible: the skin can move, but the enclosed volume can't,
        // so the mean offset follows the dent (the sides swell as the face
        // goes in) and is zero at rest.
        mean /= RIM_NODES;
        const shift = mean - press.bulge * this.dent.x;

        for (let i = 0; i < RIM_NODES; i++) {
            this.rim[i] -= shift;
        }
    }

    private stepLiquid(
        input: BodyInput,
        liquid: Liquid,
        calm: boolean,
        ax: number,
        dt: number,
    ) {
        const n = LIQUID_COLUMNS;
        const dx = 1 / n;
        const g = liquid.gravity;
        const meanDepth = Math.max(0.02, liquid.fill);
        const { w } = this.size();
        const px = this.pressX / Math.max(1, w) + 0.5;
        // Two substeps keep the wave CFL number well under 1.
        const sub = 2;
        const h = dt / sub;

        for (let s = 0; s < sub; s++) {
            for (let i = 1; i < n; i++) {
                const x = i * dx;
                let force = (-g * (this.liquid[i] - this.liquid[i - 1])) / dx;

                if (!calm) {
                    // The body accelerating right pushes the liquid left.
                    force -= ax * liquid.inertia;

                    if (input.pressed) {
                        // The liquid gathers under the pressing finger.
                        const d = x - px;
                        force +=
                            -liquid.attraction * d * Math.exp(-(d * d) / 0.06);
                    }
                }

                this.flux[i] += force * h;
                this.flux[i] *= Math.exp(-(calm ? 20 : liquid.viscosity) * h);
            }

            this.flux[0] = 0;
            this.flux[n] = 0;

            for (let i = 0; i < n; i++) {
                this.liquid[i] -=
                    (meanDepth * (this.flux[i + 1] - this.flux[i]) * h) / dx;
            }
        }

        // Relax toward the resting fill if the token changed (keeps volume
        // tied to the `fill` token rather than drifting with rounding).
        let mean = 0;

        for (let i = 0; i < n; i++) {
            mean += this.liquid[i];
        }

        mean /= n;
        const correction = (liquid.fill - mean) * Math.min(1, dt * 2);

        for (let i = 0; i < n; i++) {
            this.liquid[i] = Math.max(0, this.liquid[i] + correction);
        }
    }
}
