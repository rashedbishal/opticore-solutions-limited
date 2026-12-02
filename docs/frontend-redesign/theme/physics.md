# Physics

Every glass object is modelled as a **water-filled rubber packet**. Motion is simulated, not
keyframed, so it responds to where and how you touch it. Implementation:
`resources/js/design-lab/glass-theme/physics/softBody.ts`.

## Units and integration

- **Units:** lengths in CSS px, time in seconds, a nominal mass unit. Stiffness is force per
  px per unit mass; damping is force per (px/s).
- **Integration:** semi-implicit Euler at a **fixed 120 Hz** step, independent of frame rate.
  Frames that take longer run several steps, capped at 0.1 s per frame. The liquid runs two
  substeps per step to keep its waves stable.
- **Two derived numbers** describe any spring (the tuning panel shows both):
    - natural frequency `f = √(k/m) / 2π`
    - damping ratio `ζ = c / (2√(km))`. Below 1 it wobbles; 1 or more means no overshoot.

## 1. Body: position and size

- **Following the layout.** The body's centre and size are damped springs chasing the layout
  target (the DOM element's box, scaled by hover and press). Layout changes never snap; the
  glass travels and settles.
- **Volume conservation.** Size is stored as **area** and **aspect ratio**, not width and
  height.
    - Area has a much stiffer spring (`incompressibility`), so the body keeps its volume while its
      aspect wobbles: it flattens and widens, then narrows and heightens, like a water balloon.
    - When the layout target itself grows (the button becoming a container), the area grows to
      match, still through the springs.
- **Inertia squash.** Accelerating vertically flattens the body against the push; accelerating
  horizontally narrows it.

## 2. Skin: the outline

- **The outline is a ring of 64 points**, each able to move in or out. Three forces act on each
  point:
    - **Stiffness** pulls it back to the rest outline.
    - **Tension** couples it to its neighbours, so a dent travels around the rim as a wave.
    - **Damping** removes energy.
- **Incompressible.** The skin's mean offset is pinned, so pushing in at one place bulges it out
  elsewhere.
- **A press dents the face.** The displaced water swells the outline for a moment (the face
  dent, a spring of its own). The impact also rings the skin's low vibration modes, which makes
  the outline go lumpy, then settle (image 3).
- **Hover** pulls a gentle bulge toward the cursor (`interaction.hoverBulge`).

## 3. Liquid

- **The liquid is a 1D shallow-water simulation**: 64 columns across the body's width.
    - Volume is conserved exactly.
    - Wave speed comes from `liquid.gravity` and the fill level.
    - Sloshing settles at a rate set by `liquid.viscosity`.
- **Forces on the liquid:**
    - the body's acceleration (it lags behind, `liquid.inertia`)
    - a potential well at the cursor while hovered (it gathers toward you, `liquid.attraction`)
    - a press, which drops a pulse into the liquid at the press point
- **Light-up.** Excitation comes on fast (an impact is instant) and fades slowly (a fluorescent
  liquid relaxing).

## 4. Ripples

- **A press starts a ring wave at the press point.** It's the closed-form damped travelling
  wave for a drop:
    - crests move out at `ripple.speed`, `ripple.wavelength` apart, within a packet `ripple.width`
      wide
    - the wave spreads as 1/√r and decays at `ripple.decay` per second
- **Ripples tilt the surface,** so they bend the backdrop, the highlights and the label.
- **Limits:** up to 8 ripples at a time; the oldest is dropped first.

## Presets

| Preset            | Use for                                           | Character                                                          |
| ----------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| `water` (default) | Buttons, containers, most objects                 | Heavy, soft, incompressible; wobbles and settles in about a second |
| `jelly`           | Playful, small objects (toggles, badges)          | Springier; keeps wobbling longer                                   |
| `firm`            | Insets, large surfaces, anything carrying content | Barely deforms; settles quickly; no visible wobble                 |

Rule of thumb: **the more content an object carries, the firmer it is.** A container full of
text shouldn't wobble enough to make the text hard to read.

## Reduced motion

When the OS asks for reduced motion:

- Every spring is critically damped, so nothing overshoots.
- The skin doesn't wave, the liquid doesn't slosh, there are no ripples, and the backdrop
  doesn't drift.
- State changes still happen (size, light-up), but quickly and without bounce.
