# Physics

> **Iterations 3 and 4 (2026-12-06) supersede parts of this page.** There is no liquid and no finger dent or face ripple. One feel only (`JELLY` in `tokens.ts`). The jelly motion is a **sine wave travelling along the outline**: the skin is a damped wave equation on a ring (weak spring, strong tension: `physics.rimStiffness`, `rimTension`, `rimDamping`). A hover, a click, or a change of speed (dragging, stopping) starts a `Wave`: a short burst of sine motion at a point on the edge with random frequency, length and phase, which runs both ways round the outline (`interaction.hoverWave` mild, `clickWave` much stronger, `drag.jiggle` and `drag.maxWave` for drag; `interaction.randomness`). The body's own position and shape springs are critically damped, so it never swings side to side.

Every object is modelled as a **jelly packet**: clear, heavy, incompressible, a little sticky.
Motion is simulated, not keyframed, so it responds to where and how you touch it.
Implementation: `resources/js/design-lab/glass-theme/physics/softBody.ts`.

## Units and integration

- **Units:** lengths in CSS px, time in seconds, a nominal mass unit. Stiffness is force per
  px per unit mass; damping is force per (px/s).
- **Integration:** semi-implicit Euler at a **fixed 120 Hz** step, independent of frame rate.
  Frames that take longer run several steps, capped at 0.1 s per frame. The liquid runs two
  substeps per step to keep its waves stable.
- **Two derived numbers** describe any spring:
    - natural frequency `f = √(k/m) / 2π`
    - damping ratio `ζ = c / (2√(km))`. Below 1 it wobbles; 1 or more means no overshoot.

## 1. Body: position and size

- **Following the layout.** The body's centre and size are damped springs chasing the layout
  target (the DOM element's box). Layout changes never snap; the jelly travels and settles.
  Hover never changes the target.
- **Volume conservation.** Size is stored as **area** and **aspect ratio**. Area has a much
  stiffer spring (`incompressibility`), so the body keeps its volume while its aspect wobbles.
- **Content is firmer.** Panels that carry content use the same jelly, `contentFirmness` times
  stiffer and better damped, with a shallower dent, so text stays readable.

## 2. Dent: press, hold, release

The dent is one number: 0 at rest, 1 fully pressed, below 0 domed up (the rebound).

- **Hold:** it sinks toward 1 at `press.sink` (ζ 0.85: firm, barely overshooting).
- **Stick:** after release it clings for `press.stick` seconds (weak, overdamped spring), as
  thick jelly holds on to a lifting finger.
- **Rebound:** then it springs back at `press.rebound` with ζ = `press.reboundDamping`, so it
  overshoots below 0: the face domes and the body stands taller, then settles.
- **What the dent drives:**
    - the face: a smooth bowl `press.depth` px deep and `press.radius` × the shorter side wide,
      which tilts the surface (it bends the backdrop and the label)
    - the shape: aspect target + `press.squash` × dent (wide and flat while pressed, tall and
      narrow on the rebound; area stays constant)
    - the sides: the skin's mean offset is `press.bulge` × dent

## 3. Skin: the outline

- **A ring of 64 points**, each able to move in or out, with stiffness back to the rest outline,
  tension to its neighbours (a dent travels round the rim as a wave) and damping.
- **Incompressible:** the mean offset is pinned to the dent's bulge, so pushing in at one place
  bulges out elsewhere.
- **Letting go sends waves round the outline** (the air-bubble clip): an impulse into the
  skin's low modes (2, 3 and 5 lobes) plus a bump at the press angle, scaled by `press.wave`.
- **Drag:** the trailing side lags into a tail and the leading side flattens (`drag.tail`), and
  the body stretches along its motion (`drag.stretch`). While dragged, the centre follows the
  finger on a stiffer, near-critical spring; released, it springs home on the normal one.

## 4. Liquid

- **A 1D shallow-water simulation**: 64 columns across the body's width; volume conserved;
  waves from `liquid.gravity`; settles at `liquid.viscosity`.
- **Forces:** the body's acceleration (it lags, `liquid.inertia`); a well under a pressing
  finger (`liquid.attraction`); a pulse dropped in at the press point. Hover doesn't move it.
- **Light-up** comes on fast and fades slowly (a fluorescent liquid relaxing).

## 5. Ripples

- **Closed-form damped ring waves** from the press point: a small one on press, the main one
  when the jelly lets go. Crests move at `ripple.speed`, `ripple.wavelength` apart, in a packet
  `ripple.width` wide; spread as 1/√r and decay at `ripple.decay`.
- **Ripples tilt the surface**, so they bend the backdrop, the highlights and the label.
- **Limits:** up to 8 at a time; the oldest is dropped first.

## Tunes

Three ready-made feels (`TUNES` in `tokens.ts`); one click in the Design Lab applies one.

| Tune             | From                        | Character                                                    |
| ---------------- | --------------------------- | ------------------------------------------------------------ |
| `soft` (default) | The jelly-button press clip | Deep, squishy press; a soft sticky lift; one tall rebound    |
| `bouncy`         | The "Jelly Inside" clip     | Quick squash wide and flat; springs up tall; several wobbles |
| `thick`          | Heavy, viscous jelly        | Slow to give; sticky; barely overshoots; slow rolling waves  |

## Reduced motion

- Every spring is critically damped, so nothing overshoots; the dent still shows, without a
  rebound.
- No skin waves, no slosh, no ripples, no drag stretch, no backdrop drift, no breathing tiles.
- State changes still happen, quickly and without bounce. Scroll scenes follow the scroll
  directly.
