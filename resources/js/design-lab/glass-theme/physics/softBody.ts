import type { Interaction, Liquid, PhysicsPreset } from '../tokens';

/**
 * Soft-body model of one glass object: a water-filled rubber packet.
 *
 * Three coupled parts, all integrated with semi-implicit Euler at a fixed
 * step (see `PHYSICS_HZ`):
 *
 * 1. Body: centre (x, y), area and aspect ratio are damped springs chasing
 *    the layout target. Area and aspect are separate so the body conserves
 *    volume while it wobbles: it can squash wide-and-flat or tall-and-thin,
 *    but its area only changes as fast as the stiff "incompressibility"
 *    spring allows.
 * 2. Skin: a ring of `RIM_NODES` radial offsets around the outline. Each
 *    node has a spring back to the rest outline, tension to its neighbours
 *    (so a dent travels around the rim as a wave) and damping. The mean
 *    offset is held at zero, so pushing the skin in at one point makes it
 *    bulge out elsewhere: the water has to go somewhere.
 * 3. Liquid: a 1D shallow-water simulation of `LIQUID_COLUMNS` columns
 *    across the body's width. Volume is conserved exactly (flux form).
 *    It sloshes when the body accelerates and gathers toward the cursor.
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
    hovered: boolean;
    /** Pointer position relative to the body centre, px. */
    pointerX: number;
    pointerY: number;
    /** Target excitation (light-up) of the liquid, 0–1. */
    excitation: number;
}

export interface StepParams {
    preset: PhysicsPreset;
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

export class SoftBody {
    readonly cx: Spring;
    readonly cy: Spring;
    /** log(area): logs keep growth and shrink symmetric. */
    readonly logArea: Spring;
    /** log(width / height). */
    readonly logAspect: Spring;
    readonly excitation = new Spring(0);
    /**
     * Face dent: pressing the top face of a water packet pushes water
     * sideways, so the whole outline swells, then springs back. The skin's
     * mean offset follows this value instead of being held at zero.
     */
    readonly dent = new Spring(0);

    /** Radial skin offset per rim node, px (positive = outward). */
    readonly rim = new Float32Array(RIM_NODES);
    private readonly rimV = new Float32Array(RIM_NODES);

    /** Liquid depth per column, fraction of body height. */
    readonly liquid = new Float32Array(LIQUID_COLUMNS);
    /** Flux between columns (one more face than columns). */
    private readonly flux = new Float32Array(LIQUID_COLUMNS + 1);

    /** Press glow, decays exponentially. */
    glow = 0;
    private lastVx = 0;
    private lastVy = 0;
    private settled = false;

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

    /** Jump straight to a target without animating (first frame). */
    snap(target: BodyTarget) {
        this.cx.snap(target.cx);
        this.cy.snap(target.cy);
        this.logArea.snap(Math.log(Math.max(1, target.w * target.h)));
        this.logAspect.snap(Math.log(target.w / Math.max(1, target.h)));
    }

    /**
     * A press at (x, y) relative to the centre. The finger dents the face;
     * the displaced water swells the outline (most near the press) and the
     * impact rings the skin's vibration modes, which is what makes the
     * outline go lumpy.
     */
    press(x: number, y: number, interaction: Interaction, calm: boolean) {
        this.glow = 1;
        this.settled = false;

        if (calm) {
            return;
        }

        const angle = Math.atan2(y, x);

        for (let i = 0; i < RIM_NODES; i++) {
            const nodeAngle = (i / RIM_NODES) * Math.PI * 2 - Math.PI;
            const d = angleDelta(nodeAngle, angle);
            const near = Math.exp(-(d * d) / 0.35);
            const modes = 0.35 * Math.cos(3 * d) + 0.25 * Math.cos(5 * d);
            this.rimV[i] += interaction.pressImpulse * (0.6 * near + modes);
        }

        this.dent.v += interaction.pressImpulse * 0.35;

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

        // The drop is a disturbance, not new liquid: keep volume constant.
        const mean = added / LIQUID_COLUMNS;

        for (let i = 0; i < LIQUID_COLUMNS; i++) {
            this.liquid[i] -= mean;
        }
    }

    /** Whether everything is at rest (lets the engine skip work). */
    isSettled() {
        return this.settled;
    }

    step(target: BodyTarget, input: BodyInput, p: StepParams, dt: number) {
        const { preset, liquid, interaction, calm } = p;
        const m = preset.mass;
        // Reduced motion: raise damping to critical so nothing overshoots.
        const critical = 2 * Math.sqrt(preset.stiffness * m);
        const c = calm ? Math.max(preset.damping, critical) : preset.damping;

        const vx0 = this.cx.v;
        const vy0 = this.cy.v;
        this.cx.step(target.cx, preset.stiffness, c, m, dt);
        this.cy.step(target.cy, preset.stiffness, c, m, dt);

        // Area is held by a much stiffer spring than aspect: volume barely
        // changes while the shape wobbles.
        const areaK = preset.stiffness * (1 + 3 * preset.incompressibility);
        const areaC = calm
            ? 2 * Math.sqrt(areaK * m)
            : c * (1 + preset.incompressibility);
        this.logArea.step(
            Math.log(Math.max(1, target.w * target.h)),
            areaK,
            areaC,
            m,
            dt,
        );

        // Inertia squashes the body along its acceleration, like a water
        // balloon that is pushed: it flattens against the push.
        const ax = (this.cx.v - vx0) / dt;
        const ay = (this.cy.v - vy0) / dt;
        const squash = calm ? 0 : (Math.abs(ay) - Math.abs(ax)) * 0.00012;
        this.logAspect.step(
            Math.log(target.w / Math.max(1, target.h)) + squash,
            preset.stiffness,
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
        this.dent.step(
            0,
            preset.rimStiffness * 0.6,
            calm ? 2 * Math.sqrt(preset.rimStiffness) : preset.rimDamping * 1.5,
            preset.mass,
            dt,
        );
        this.glow *= Math.exp(-interaction.glowDecay * dt);

        this.stepRim(input, preset, interaction, calm, dt);
        this.stepLiquid(input, liquid, calm, ax, dt);

        const moving =
            Math.abs(this.cx.v) +
            Math.abs(this.cy.v) +
            Math.abs(this.logArea.v) * 100 +
            Math.abs(this.logAspect.v) * 100;
        this.settled =
            moving < 0.02 &&
            this.glow < 0.002 &&
            Math.abs(this.excitation.x - input.excitation) < 0.002;
        this.lastVx = this.cx.v;
        this.lastVy = this.cy.v;
    }

    private stepRim(
        input: BodyInput,
        preset: PhysicsPreset,
        interaction: Interaction,
        calm: boolean,
        dt: number,
    ) {
        const hoverAngle = Math.atan2(input.pointerY, input.pointerX);
        let mean = 0;

        for (let i = 0; i < RIM_NODES; i++) {
            const u = this.rim[i];
            const left = this.rim[(i + RIM_NODES - 1) % RIM_NODES];
            const right = this.rim[(i + 1) % RIM_NODES];
            // Rim nodes are ~1/RIM_NODES of the perimeter apart; tension is
            // scaled so the travelling-wave speed doesn't depend on node count.
            const tension =
                (preset.rimTension * (left + right - 2 * u)) /
                (RIM_NODES / 16) ** 2;
            let force =
                -preset.rimStiffness * u +
                tension -
                preset.rimDamping * this.rimV[i];

            if (input.hovered && !calm) {
                const nodeAngle = (i / RIM_NODES) * Math.PI * 2 - Math.PI;
                const d = angleDelta(nodeAngle, hoverAngle);
                force +=
                    preset.rimStiffness *
                    interaction.hoverBulge *
                    Math.exp(-(d * d) / 0.5);
            }

            this.rimV[i] += (force / preset.mass) * dt;
        }

        for (let i = 0; i < RIM_NODES; i++) {
            if (calm) {
                this.rimV[i] *= 0.5;
            }

            this.rim[i] += this.rimV[i] * dt;
            mean += this.rim[i];
        }

        // Incompressible: the skin can move, but the enclosed volume can't,
        // so the mean offset is pinned to the face dent (zero at rest).
        mean /= RIM_NODES;
        const shift = mean - this.dent.x;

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
        const px = input.pointerX / Math.max(1, w) + 0.5;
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

                    if (input.hovered) {
                        // Potential well at the cursor: liquid flows toward it.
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

    /** Velocity of the centre last step, px/s (used for motion effects). */
    velocity() {
        return { vx: this.lastVx, vy: this.lastVy };
    }
}
