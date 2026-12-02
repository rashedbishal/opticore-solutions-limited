# Glass theme guideline

The rules every page and component of the new website follows. It describes how the glass
looks, how it handles light, how it moves and how it responds. Values live in
`resources/js/design-lab/glass-theme/tokens.ts`; this guideline explains what they mean and
when to use them.

**Status:** iteration 1. The rules are written for the whole system; only the homepage's
components are built so far (see [components.md](components.md)).

## The idea in one paragraph

Every interactive object is a **soft packet of clear glass filled with water**. It sits in a
softly lit studio. It bends what's behind it, mostly at its rounded edge. It catches the light
on its rim, splits light into faint rainbows at the edges and focuses a little light onto the
surface below. Touch it and it responds like the real thing: it swells toward you, the liquid
inside gathers and lights up, and a press sends ripples across its face. A press also makes the
outline wobble, because the water has to go somewhere. Nothing snaps; everything settles.

## Principles

1. **Physical first.** Every effect has a physical cause (refraction, absorption, Fresnel
   reflection, mass and springs, volume conservation, damped waves). If an effect can't be
   explained physically, it doesn't belong.
2. **Content stays readable.** Glass never sits on top of text it would blur. Text on glass
   meets contrast rules in both modes.
3. **Calm at rest, alive on touch.** Idle glass is clear and quiet. Motion and colour belong to
   interaction.
4. **One material, few variants.** The same glass everywhere, tuned by tokens, never
   restyled per page.
5. **Respect the user.** Reduced motion, keyboard and screen readers get a first-class version,
   not a degraded one.

## Chapters

| Chapter                                        | Covers                                                                                                               |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [foundations.md](foundations.md)               | Studio backdrop, depth layers, colour, typography, layout, accessibility, fallbacks, performance                     |
| [material-and-light.md](material-and-light.md) | The glass material: refraction, dispersion, frost, Fresnel, rim, highlights, liquid, caustics, shadows, shared light |
| [physics.md](physics.md)                       | The physical model: body springs, volume conservation, skin, liquid, ripples, presets, units                         |
| [interaction.md](interaction.md)               | Every state and event: idle, hover, press, release, focus, disabled, appear, disappear, morph, drag                  |
| [components.md](components.md)                 | Rules per component (built and planned)                                                                              |
| [tokens.md](tokens.md)                         | Every token, its unit and its default                                                                                |

## Sources

- **Designer's brief (visual direction only).** An Apple-style liquid-glass UI with:
    - layered transparency, real refraction, specular highlights and edge light
    - background colour bleeding, depth and pointer-responsive light
    - smooth micro-interactions
    - accessibility, reduced motion and fallbacks

    Its technology suggestions (Next.js, Framer Motion) were not adopted; development decisions
    are recorded in the [dossier](../DOSSIER.md).

- **Reference video:** Apple's Liquid Glass introduction. We took principles from it, not assets:
    - lensing at the rim
    - highlights that move with light and motion
    - adaptive tint
    - a press that lights the glass from the touch point
    - thumbs that become lenses while dragged
    - morphing and materialising
- **Start-flow images** (`../references/home-start-flow/`): idle, hover, click. They define the
  internal liquid, rainbow fringes, floor caustics, ripples that also warp the label, and the
  wobbling outline.
