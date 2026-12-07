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
 * 3. Skin: a ring of `RIM_NODES` radial offsets around the outline. It is a
 *    damped wave equation on a ring (weak spring to rest, strong tension
 *    between neighbours), so a disturbance travels round the outline as a
 *    sine wave in both directions and fades. This is what makes it jelly
 *    rather than a rigid pill. A touch (hover, click) or a change of speed
 *    (dragging, stopping) starts a `Wave`: a short burst of sine motion at a
 *    point on the outline with a random frequency, length and phase, so no
 *    two feel the same. The body itself never swings: its position and
 *    shape springs are critically damped.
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

/** A burst of sine motion driven into the skin at one point. */
interface Wave {
    angle: number;
    /** Peak displacement, px. */
    amplitude: number;
    /** Cycles per second. */
    freq: number;
    age: number;
    /** How long it is driven, s. */
    duration: number;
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

    /** Waves being driven into the skin right now. */
    private readonly waves: Wave[] = [];
    /** Smoothed acceleration of the centre, px/s². */
    private accX = 0;
    private accY = 0;
    /** Speed change since the last drag wave, px/s, and time since it. */
    private impulse = 0;
    private sinceWave = 1;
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
     * Start a wave in the skin where something touched it (x, y relative to
     * the centre). `amplitude` is the wave's height in px: a hover is a mild
     * wave, a click a much stronger one. Spot, frequency and length are
     * randomised, so each is a little different.
     */
    poke(x: number, y: number, amplitude: number, randomness: number) {
        this.startWave(
            Math.atan2(y, x) + (Math.random() * 2 - 1) * 0.3 * randomness,
            amplitude,
            randomness,
        );
    }

    private startWave(angle: number, amplitude: number, randomness: number) {
        const rnd = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;
        const freq = 3.4 * rnd(0.35 + randomness * 0.4);
        const cycles = 1.5 + Math.random() * 1.5;
        this.waves.push({
            angle,
            amplitude: amplitude * rnd(randomness),
            freq,
            age: 0,
            duration: cycles / freq,
        });

        if (this.waves.length > 6) {
            this.waves.shift();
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
        const { physics, press, drag, calm } = p;
        const m = physics.mass;
        // Reduced motion: raise damping to critical so nothing overshoots.
        // Never underdamped: the body glides to where it belongs without
        // swinging back and forth. The jelly's wobble lives in the skin.
        const critical = 2 * Math.sqrt(physics.stiffness * m);
        const c = Math.max(physics.damping, critical);

        const vx0 = this.cx.v;
        const vy0 = this.cy.v;
        // A dragged body follows the finger closely; it still lags a little,
        // which is what makes it stretch.
        const followK = input.dragging
            ? physics.stiffness * 2.2
            : physics.stiffness;
        const followC = input.dragging ? 2 * Math.sqrt(followK * m) : c;
        this.cx.step(target.cx, followK, followC, m, dt);
        this.cy.step(target.cy, followK, followC, m, dt);

        this.stepDent(press, calm, dt);

        // Area is held by a much stiffer spring than aspect: volume barely
        // changes while the shape wobbles.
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

        // Aspect: the dent squashes the body wide and flat (and the rebound
        // makes it tall and narrow); motion stretches it along its path.
        const ax = (this.cx.v - vx0) / dt;
        const ay = (this.cy.v - vy0) / dt;
        const shape = press.squash * this.dent.x;
        // Smoothed, so a single noisy step doesn't kick the skin.
        const mix = 1 - Math.exp(-dt * 40);
        this.accX += (ax - this.accX) * mix;
        this.accY += (ay - this.accY) * mix;
        this.dragWaves(drag, calm, dt);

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
        this.stepRim(physics, press, calm, dt);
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
     * Speeding up, slowing down or changing direction starts waves on the
     * side the jelly's inertia pushes against: bigger changes, bigger waves.
     */
    private dragWaves(drag: Drag, calm: boolean, dt: number) {
        this.sinceWave += dt;

        if (calm) {
            return;
        }

        const a = Math.hypot(this.accX, this.accY);
        this.impulse += a * dt;

        if (this.impulse > 90 && this.sinceWave > 0.09) {
            const amplitude = Math.min(
                drag.maxWave,
                this.impulse * drag.jiggle,
            );
            // The trailing side: opposite to the acceleration.
            this.startWave(Math.atan2(-this.accY, -this.accX), amplitude, 0.5);
            this.impulse = 0;
            this.sinceWave = 0;
        }

        this.impulse *= Math.exp(-dt * 6);
    }

    private stepRim(physics: Physics, press: Press, calm: boolean, dt: number) {
        let mean = 0;

        for (let i = 0; i < RIM_NODES; i++) {
            const u = this.rim[i];
            const left = this.rim[(i + RIM_NODES - 1) % RIM_NODES];
            const right = this.rim[(i + 1) % RIM_NODES];
            // Wave equation on the ring: tension between neighbours carries
            // a disturbance round the outline at a speed set by
            // `rimTension` (scaled so it doesn't depend on node count).
            const tension =
                (physics.rimTension * (left + right - 2 * u)) /
                (RIM_NODES / 16) ** 2;
            const force =
                -physics.rimStiffness * u +
                tension -
                physics.rimDamping * this.rimV[i];
            this.rimV[i] += (force / physics.mass) * dt;
        }

        for (let i = 0; i < RIM_NODES; i++) {
            this.rim[i] += this.rimV[i] * dt;
        }

        // Drive each wave: the skin near its point is moved along a sine
        // (shaped by a smooth window), which sends travelling waves both ways.
        for (let w = this.waves.length - 1; w >= 0; w--) {
            const wave = this.waves[w];
            wave.age += dt;

            if (calm || wave.age > wave.duration) {
                this.waves.splice(w, 1);
                continue;
            }

            const window =
                0.5 * (1 - Math.cos((2 * Math.PI * wave.age) / wave.duration));
            const target =
                wave.amplitude *
                window *
                Math.sin(2 * Math.PI * wave.freq * wave.age);

            for (let i = 0; i < RIM_NODES; i++) {
                const d = angleDelta(nodeAngle(i), wave.angle);
                const weight = Math.exp(-(d * d) / 0.12);
                this.rim[i] += (target - this.rim[i]) * weight * 0.6;
            }
        }

        for (let i = 0; i < RIM_NODES; i++) {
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
