import type { Drag, Interaction, Physics, Press } from '../tokens';

/**
 * Soft-body model of one jelly glass object.
 *
 * Three coupled parts, all integrated with semi-implicit Euler at a fixed
 * step (see `PHYSICS_HZ`):
 *
 * 1. Body: centre (x, y), area and aspect ratio are damped springs chasing
 *    the layout target (or the pointer, while dragged). Area and aspect are
 *    separate so the body conserves volume while it wobbles.
 * 2. Dent: how far a finger has sunk into the face (0 = rest, 1 = full,
 *    below 0 = the face domes up on the rebound). Holding sinks it; letting
 *    go sticks for a moment, then it springs back past rest.
 * 3. Skin: a ring of `RIM_NODES` radial offsets around the outline. Each
 *    node has a spring back to the rest outline, tension to its neighbours
 *    (so a poke travels around the rim as a wave) and damping. This is what
 *    makes it jelly rather than a rigid pill: when the body speeds up or
 *    slows down, the skin lags (inertia pushes the trailing side out and
 *    the leading side in) and then wobbles back; a hover or click shoves
 *    the skin at the touch point and the wave spreads around.
 */

export const PHYSICS_HZ = 120;
export const RIM_NODES = 64;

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
    interaction: Interaction;
    /** Reduced motion: critically damped, no skin waves. */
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

    /** Smoothed acceleration of the centre, px/s²: what the skin lags behind. */
    private accX = 0;
    private accY = 0;
    private holding = false;
    /** Seconds since release; the jelly sticks for `press.stick` first. */
    private releaseAge = Infinity;
    private letGoPending = false;
    private letGo = false;

    constructor(target: BodyTarget) {
        this.cx = new Spring(target.cx);
        this.cy = new Spring(target.cy);
        this.logArea = new Spring(Math.log(Math.max(1, target.w * target.h)));
        this.logAspect = new Spring(Math.log(target.w / Math.max(1, target.h)));
    }

    /** Current rendered width and height, from area and aspect. */
    size() {
        const area = Math.exp(this.logArea.x);
        const aspect = Math.exp(this.logAspect.x);

        return { w: Math.sqrt(area * aspect), h: Math.sqrt(area / aspect) };
    }

    /** A finger goes down at (x, y) relative to the centre. */
    press(x: number, y: number) {
        this.holding = true;
        this.releaseAge = Infinity;
        this.letGoPending = false;
        this.pressX = x;
        this.pressY = y;
    }

    /**
     * Shove the skin at a point (relative to the centre): a hover is a soft
     * touch, a click a hard one. `strength` is a velocity, px/s. Each shove
     * is a little different: the mix of wobble modes and the exact spot
     * are randomised, so no two feel the same.
     */
    poke(x: number, y: number, strength: number, randomness: number) {
        const rnd = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;
        const angle =
            Math.atan2(y, x) + (Math.random() * 2 - 1) * 0.35 * randomness;
        this.kickRim(strength * rnd(randomness), angle, randomness);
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
        const { physics, press, drag, calm } = p;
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
        const shape = press.squash * this.dent.x;
        // Smoothed, so a single noisy step doesn't kick the skin.
        const mix = 1 - Math.exp(-dt * 40);
        this.accX += (ax - this.accX) * mix;
        this.accY += (ay - this.accY) * mix;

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
        this.stepRim(physics, press, drag, calm, dt);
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

                if (!calm) {
                    this.poke(
                        this.pressX,
                        this.pressY,
                        press.wave * Math.max(0.25, this.dent.x),
                        0.3,
                    );
                }
            }
        }

        if (calm) {
            zeta = Math.max(1, zeta);
        }

        this.releaseAge += dt;
        this.dent.step(this.holding ? 1 : 0, k, 2 * zeta * Math.sqrt(k), 1, dt);
    }

    /**
     * A shove at one point on the outline: a bump right there plus a random
     * mix of the outline's wobble modes (oval, triangle, pentagon...), so
     * the wave spreads round and the whole body shivers.
     */
    private kickRim(strength: number, angle: number, randomness: number) {
        const mode = (base: number) =>
            base * (1 + (Math.random() * 2 - 1) * randomness);
        const phase2 = (Math.random() * 2 - 1) * 0.4 * randomness;
        const phase3 = (Math.random() * 2 - 1) * 0.4 * randomness;

        for (let i = 0; i < RIM_NODES; i++) {
            const d = angleDelta(nodeAngle(i), angle);
            const near = Math.exp(-(d * d) / 0.35);
            const modes =
                mode(0.4) * Math.cos(2 * (d + phase2)) +
                mode(0.3) * Math.cos(3 * (d + phase3)) +
                mode(0.18) * Math.cos(5 * d);
            this.rimV[i] += strength * (0.5 * near + modes);
        }
    }

    private stepRim(
        physics: Physics,
        press: Press,
        drag: Drag,
        calm: boolean,
        dt: number,
    ) {
        // Inertia: when the body accelerates, the skin lags. Material on the
        // trailing side is flung outward and the leading side is pushed in,
        // then the skin's spring and tension pull it back and it wobbles.
        const accel = calm ? 0 : drag.jiggle;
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
            const a = nodeAngle(i);
            const inertia =
                -accel * (this.accX * Math.cos(a) + this.accY * Math.sin(a));
            const force =
                -physics.rimStiffness * u +
                tension +
                inertia -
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
}
