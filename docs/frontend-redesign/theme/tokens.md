# Tokens

> **2026-12-08:** dark mode is dropped (designer's decision). There is one palette and one
> lighting set, and no `mode` or `palette.secondary` token.

> **Light fix (2026-12-07):** all light on the glass now comes from the scene, so the painted-light tokens (`material.tint/fresnel/reflect/pickup`, `lighting.*.keyIntensity/shininess/pointer*`, `palette.*.envTop/envBottom/keyLight/tint`) are removed.
>
> **Motion stage 2 (2026-12-07):** the wave tokens (`press.*`, `physics.rim*`, `drag.jiggle/maxWave`, the old `interaction.*`) and `material.spectral` are removed; `drag.stretch*` and the lift tokens in `interaction.*` replace them.
>
> **Iteration 3 (2026-12-06):** the `tune`, `liquid` and `drag.stretch`/`drag.tail` tokens are removed, and there is no tuning panel. Added: `material.reflect`, `drag.jiggle/maxWave`, `interaction.hoverWave/clickWave/randomness`. Iteration 4 also removed the `ripple` token and `press.depth/radius`. Defaults now come from `JELLY` in `tokens.ts`. To retune, edit `tokens.ts` (the JSDoc comments define each token). Values in the tables below are from iteration 2.

All values live in `resources/js/design-lab/glass-theme/tokens.ts` (`DEFAULT_THEME`, and the
three `TUNES`). Its JSDoc comments define each token's meaning and unit and are authoritative.
The table below lists the defaults as of iteration 2 (the `soft` tune applied).

## How to change a value

1. Open `/design-lab/home`. Top right: pick a tune (**Soft**, **Bouncy**, **Thick**) and press,
   hold and drag the jelly. That's usually all the tuning needed.
2. For finer control, click **Advanced**. Sliders update the scene instantly; the tune shows
   as "custom" once edited.
3. Click **Copy values** and send the JSON. Approved values are written into `tokens.ts`.

## Groups

| Group         | What it controls                                              | Chapter                                                            |
| ------------- | ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `tune`        | Which ready-made tune was last applied (`custom` after edits) | [physics](physics.md)                                              |
| `palette`     | Colour roles (brand guide, Dec 2026)                          | [foundations](foundations.md)                                      |
| `material`    | Refraction, dispersion, blur behind (frost), rim, …           | [material-and-light](material-and-light.md)                        |
| `lighting`    | Key light, cursor light, caustics, shadow, spill              | [material-and-light](material-and-light.md)                        |
| `physics`     | The jelly body and skin springs; panel firmness               | [physics](physics.md)                                              |
| `press`       | Dent, squash, bulge, stick, rebound, release waves            | [physics](physics.md), [interaction](interaction.md)               |
| `drag`        | When a press becomes a drag; stretch and tail                 | [physics](physics.md), [interaction](interaction.md)               |
| `liquid`      | Fill, slosh, attraction, absorption, glow                     | [physics](physics.md), [material-and-light](material-and-light.md) |
| `interaction` | Light-up on hover and press                                   | [interaction](interaction.md)                                      |
| `backdrop`    | Backdrop picture, its sway and cursor bend                    | [foundations](foundations.md)                                      |
| `typography`  | Label font and sizes                                          | [foundations](foundations.md)                                      |

## Defaults (iteration 2)

| Token                          | Default                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `tune`                         | `soft`                                                                                                               |
| `palette.canvasTop`            | `#ffffff`                                                                                                            |
| `palette.canvasBottom`         | `#f2f4f8`                                                                                                            |
| `palette.ink`                  | `#080b3a`                                                                                                            |
| `palette.inkActive`            | `#080b3a`                                                                                                            |
| `palette.inkMuted`             | `#68718a`                                                                                                            |
| `palette.liquid`               | `#35d0f5`, `#2452d9`, `#a52bfa`                                                                                      |
| `palette.caustic`              | `#fff8ee`                                                                                                            |
| `palette.shadow`               | `#5a6075`                                                                                                            |
| `material.ior`                 | `1.42`                                                                                                               |
| `material.refraction`          | `26`                                                                                                                 |
| `material.magnify`             | `1.35`                                                                                                               |
| `material.edgeRound`           | `0.75`                                                                                                               |
| `material.floatHeight`         | `0.65`                                                                                                               |
| `material.thickness`           | `22`                                                                                                                 |
| `material.bevel`               | `26`                                                                                                                 |
| `material.frost`               | `0`                                                                                                                  |
| `material.panelFrost`          | `0.85`                                                                                                               |
| `material.rim`                 | `0.75`                                                                                                               |
| `material.edge`                | `0.36`                                                                                                               |
| `lighting.keyAngle`            | `-35`                                                                                                                |
| `lighting.swing`               | `35`                                                                                                                 |
| `lighting.keyElevation`        | `55`                                                                                                                 |
| `lighting.caustics`            | `0.55`                                                                                                               |
| `lighting.shadow`              | `0.16`                                                                                                               |
| `lighting.spill`               | `0.6`                                                                                                                |
| `physics.mass`                 | `1`                                                                                                                  |
| `physics.stiffness`            | `300`                                                                                                                |
| `physics.damping`              | `7`                                                                                                                  |
| `physics.incompressibility`    | `1`                                                                                                                  |
| `physics.contentFirmness`      | `2.4`                                                                                                                |
| `drag.threshold`               | `6`                                                                                                                  |
| `drag.stretch`                 | `0.25`                                                                                                               |
| `drag.stretchSpeed`            | `2400`                                                                                                               |
| `scroll.give`                  | `14`                                                                                                                 |
| `interaction.hoverScale`       | `1.04`                                                                                                               |
| `interaction.hoverMax`         | `8`                                                                                                                  |
| `interaction.tapScale`         | `1.2`                                                                                                                |
| `interaction.tapMax`           | `16`                                                                                                                 |
| `interaction.tapHold`          | `0.35`                                                                                                               |
| `interaction.mergeReach`       | `14`                                                                                                                 |
| `backdrop.image`               | `/design-lab/backdrop.jpg`                                                                                           |
| `backdrop.sway`                | `4`                                                                                                                  |
| `backdrop.bend`                | `12`                                                                                                                 |
| `typography.family`            | `"SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter Variable", Inter, system-ui, sans-serif` |
| `typography.labelSize`         | `21`                                                                                                                 |
| `typography.labelWeight`       | `500`                                                                                                                |
| `typography.labelWeightActive` | `650`                                                                                                                |
| `typography.labelTracking`     | `0.03`                                                                                                               |
