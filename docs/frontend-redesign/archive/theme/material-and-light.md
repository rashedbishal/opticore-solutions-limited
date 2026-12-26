# Material and light

> **2026-12-08:** dark mode is dropped (designer's decision). Anything below about dark mode no
> longer applies.

> **Iteration 3 (2026-12-06) supersedes parts of this page.** There is no liquid inside the glass any more (no fill, absorption, glow, meniscus or press tint; the `liquid` tokens are gone). The glass has **no colour of its own**: it shows the colours of what is around it (curtain, logo and image tiles) through refraction, and **mirrors** them at the rim (`material.reflect`): light that has crossed the refraction point is turned back at the far wall, so the rim shows the scene just outside the body, reversed. Iteration 4: the cursor and the glass emit **no light** (the glints, caustic and spill are removed); waves in the skin bend and mirror the scene more strongly along the edge, which is what shows them. `palette.*.liquid` survives only as accent colours for the story's drawings. The studio is now a **wind-blown curtain**, not silk folds. Nearby DOM text does not yet cast light on the glass (open item in the dossier).

How the glass looks, and why. Each rule names its token(s); see [tokens.md](tokens.md).
Implementation: `renderer/shaders.ts` (`GLASS_FRAGMENT`, `BACKDROP_FRAGMENT`).

## Shape and thickness

- **A body is a rounded slab of glass.** Its outline is a rounded rectangle (a pill when the
  radius is half the height), deformed by the skin physics.
- **The face is flat in the middle and rounds over at the edge**, like a thick lens. The
  rounding has a circular profile across `material.bevel` px; the body's optical thickness is
  `material.thickness`.
- **Bending happens at the rim.** The steeper the surface, the more it bends what's behind it.
  The flat centre shows the backdrop almost undistorted, and the rim magnifies and curves it.
  This is the single most important visual cue of "glass, not blur".

## Seeing through it

| Effect     | Rule                                                                                                                                             | Token(s)                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Refraction | The view through the glass shifts by the surface tilt × `(1 − 1/ior)`, as in Snell's law at small angles. Water ≈ 1.33, glass ≈ 1.5; we use 1.42 | `material.ior`, `material.refraction` |
| Dispersion | Red bends a little less and blue a little more, so edges over contrast get faint rainbow fringes                                                 | `material.dispersion`                 |
| Frost      | What's behind is blurred (a real Gaussian, mixed from half- and quarter-resolution passes). Light on buttons, strong behind content panels       | `material.frost`, `panelFrost`        |
| Tint       | A faint body colour. Keep it barely visible in idle                                                                                              | `material.tint`, `palette.*.tint`     |

## Reflecting light

| Effect             | Rule                                                                                                                                                                                        | Token(s)                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Fresnel reflection | Glass reflects more at grazing angles, so the rim reflects the studio and the centre is see-through                                                                                         | `material.fresnel`                                                 |
| Key light          | One studio light, from the top-left by default. Its highlight sits on the bevel facing it, with a softer echo on the opposite bevel (light passing through and reflecting off the far wall) | `lighting.*.keyAngle`, `keyElevation`, `keyIntensity`, `shininess` |
| Rim                | A thin bright line traces the edge, brighter on the lit side                                                                                                                                | `material.rim`                                                     |
| Rainbow edge       | The rim splits light into a soft spectrum. Faint at rest, stronger when hovered or excited                                                                                                  | `material.spectral`                                                |
| Cursor light       | The cursor is a small light hovering above the glass; its highlight slides across the surface as you move                                                                                   | `lighting.*.pointerLight`, `pointerHeight`                         |

## The liquid inside

- **Every raised body is partly filled with liquid**, `liquid.fill` of its height at rest. It's
  always there (it's what makes the object a filled jelly), but invisible while idle.
- **Excitation lights it up.** Hover brings it to `interaction.hoverExcitation` and a press to
  `pressExcitation`. Think of a fluorescent liquid lit by touch.
- **Colour.** The liquid colour runs across the body through the three `palette.*.liquid` stops
  (cyan → blue → violet placeholders), slowly shifting.
- **Absorption (Beer–Lambert).** Light through the liquid loses the colours the liquid absorbs,
  more with depth (`liquid.absorption`). Deep liquid is richer in colour; the shallow edge is
  paler.
- **Glow and surface.** Excited liquid also glows (`liquid.glow`). Its surface (the meniscus)
  catches a bright line and bends the view slightly where it slopes.
- **Lighting up throughout.** A struck body lights up throughout (`liquid.pressTint`), as in
  reference image 3.

## The finger dent

- A press sinks a smooth bowl into the face (`press.depth`, `press.radius`); on the rebound it
  becomes a shallow dome. Its slope bends the backdrop and the label toward the press point.
- A deep dent is slightly darker at its centre (thinner jelly).

## Images behind the glass

- Project images (the logo of images, the galaxy) and the story's drawings are drawn into the
  WebGL scene, so the glass refracts and blurs them. DOM content can't be refracted.

## Below and around the body

| Effect         | Rule                                                                                                                                                                        | Token(s)                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Contact shadow | Soft, slightly below and narrower than the body. Never a hard drop shadow                                                                                                   | `lighting.*.shadow`                        |
| Caustics       | The body is a lens, so it focuses light into a bright band just below itself, with rainbow ends. The band takes the liquid colour as the body is excited                    | `lighting.*.caustics`, `palette.*.caustic` |
| Light spill    | An excited body casts coloured light onto its surroundings                                                                                                                  | `lighting.*.spill`                         |
| Shared light   | Spill and caustics are drawn into the backdrop, so **neighbouring glass refracts them**. That's how nearby components shed light on each other. Don't fake it per component | —                                          |

## Text in the glass

- **Short labels** (buttons) are drawn _inside_ the jelly. They are laid out in the body's rest
  shape, so squash and stretch carry them, and the same refraction that bends the backdrop
  (bevel, finger dent, ripples, liquid surface) bends them at half strength, as if they sat
  halfway into the body. A visually hidden DOM copy keeps them accessible.
- **Long and editable text** is real DOM on top of the glass, never refracted: crisp,
  selectable, readable.
- **Ink colours.** `palette.*.ink` at rest, shifting to `inkActive` (and from `labelWeight` to
  `labelWeightActive`) on hover or focus.

## Light vs dark mode

|                | Light                                | Dark                                                |
| -------------- | ------------------------------------ | --------------------------------------------------- |
| Studio         | Pale lavender-white, soft silk folds | Near-black, silk catches cool rim light             |
| Glass reads by | Refraction and caustics              | Rim light and reflections (the body itself is dark) |
| Liquid         | Coloured, absorbing                  | Coloured, glowing more strongly                     |
| Shadow         | Light, soft                          | Deep                                                |
| Ink            | Slate → navy (placeholder)           | Near-white → white                                  |

## Insets (wells)

An **inset** is a well pressed into the body it sits on: a text field, for example.

- It adds no refraction of its own; it shades what's already there.
- Its upper lip is darker and its lower lip catches light.
- On focus its lip lights up in the accent colour.
