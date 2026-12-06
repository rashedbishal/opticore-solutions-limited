# Tokens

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

| Group                   | What it controls                                              | Chapter                                                            |
| ----------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `mode`                  | `light` or `dark`                                             | [foundations](foundations.md)                                      |
| `tune`                  | Which ready-made tune was last applied (`custom` after edits) | [physics](physics.md)                                              |
| `palette.{light,dark}`  | Colour roles (placeholders)                                   | [foundations](foundations.md)                                      |
| `material`              | Refraction, dispersion, blur behind (frost), rim, …           | [material-and-light](material-and-light.md)                        |
| `lighting.{light,dark}` | Key light, cursor light, caustics, shadow, spill              | [material-and-light](material-and-light.md)                        |
| `physics`               | The jelly body and skin springs; panel firmness               | [physics](physics.md)                                              |
| `press`                 | Dent, squash, bulge, stick, rebound, release waves            | [physics](physics.md), [interaction](interaction.md)               |
| `drag`                  | When a press becomes a drag; stretch and tail                 | [physics](physics.md), [interaction](interaction.md)               |
| `liquid`                | Fill, slosh, attraction, absorption, glow                     | [physics](physics.md), [material-and-light](material-and-light.md) |
| `ripple`                | Ripples from press and release                                | [physics](physics.md)                                              |
| `interaction`           | Light-up on hover and press                                   | [interaction](interaction.md)                                      |
| `backdrop`              | Silk drift and cursor reaction                                | [foundations](foundations.md)                                      |
| `typography`            | Label font and sizes                                          | [foundations](foundations.md)                                      |

## Defaults (iteration 2)

| Token                          | Default                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `mode`                         | `light`                                                                                                              |
| `tune`                         | `soft`                                                                                                               |
| `palette.light.canvasTop`      | `#f2f3f8`                                                                                                            |
| `palette.light.canvasBottom`   | `#d8dbe6`                                                                                                            |
| `palette.light.silk`           | `#ffffff`                                                                                                            |
| `palette.light.silkShade`      | `#c9cddb`                                                                                                            |
| `palette.light.ink`            | `#3a4256`                                                                                                            |
| `palette.light.inkActive`      | `#16265e`                                                                                                            |
| `palette.light.inkMuted`       | `#6b7286`                                                                                                            |
| `palette.light.liquid`         | `#5fd4ff`, `#3d6bff`, `#a070ff`                                                                                      |
| `palette.light.envTop`         | `#ffffff`                                                                                                            |
| `palette.light.envBottom`      | `#c4c8d6`                                                                                                            |
| `palette.light.keyLight`       | `#ffffff`                                                                                                            |
| `palette.light.caustic`        | `#fff8ee`                                                                                                            |
| `palette.light.shadow`         | `#5a6075`                                                                                                            |
| `palette.light.tint`           | `#eef0ff`                                                                                                            |
| `palette.dark.canvasTop`       | `#181a22`                                                                                                            |
| `palette.dark.canvasBottom`    | `#07080b`                                                                                                            |
| `palette.dark.silk`            | `#9aa8d8`                                                                                                            |
| `palette.dark.silkShade`       | `#020305`                                                                                                            |
| `palette.dark.ink`             | `#eef1f8`                                                                                                            |
| `palette.dark.inkActive`       | `#ffffff`                                                                                                            |
| `palette.dark.inkMuted`        | `#a3a9bb`                                                                                                            |
| `palette.dark.liquid`          | `#45c8ff`, `#4f6dff`, `#b07bff`                                                                                      |
| `palette.dark.envTop`          | `#5a6074`                                                                                                            |
| `palette.dark.envBottom`       | `#0b0c10`                                                                                                            |
| `palette.dark.keyLight`        | `#dfe6ff`                                                                                                            |
| `palette.dark.caustic`         | `#cfd9ff`                                                                                                            |
| `palette.dark.shadow`          | `#000000`                                                                                                            |
| `palette.dark.tint`            | `#dde3ff`                                                                                                            |
| `material.ior`                 | `1.42`                                                                                                               |
| `material.refraction`          | `26`                                                                                                                 |
| `material.dispersion`          | `0.16`                                                                                                               |
| `material.thickness`           | `22`                                                                                                                 |
| `material.bevel`               | `26`                                                                                                                 |
| `material.frost`               | `0.25`                                                                                                               |
| `material.panelFrost`          | `0.85`                                                                                                               |
| `material.tint`                | `0.03`                                                                                                               |
| `material.fresnel`             | `0.04`                                                                                                               |
| `material.rim`                 | `0.55`                                                                                                               |
| `material.spectral`            | `0.4`                                                                                                                |
| `lighting.light.keyAngle`      | `-35`                                                                                                                |
| `lighting.light.keyElevation`  | `55`                                                                                                                 |
| `lighting.light.keyIntensity`  | `0.4`                                                                                                                |
| `lighting.light.shininess`     | `140`                                                                                                                |
| `lighting.light.pointerLight`  | `0.35`                                                                                                               |
| `lighting.light.pointerHeight` | `90`                                                                                                                 |
| `lighting.light.caustics`      | `0.55`                                                                                                               |
| `lighting.light.shadow`        | `0.18`                                                                                                               |
| `lighting.light.spill`         | `0.35`                                                                                                               |
| `lighting.dark.keyAngle`       | `-35`                                                                                                                |
| `lighting.dark.keyElevation`   | `40`                                                                                                                 |
| `lighting.dark.keyIntensity`   | `0.4`                                                                                                                |
| `lighting.dark.shininess`      | `90`                                                                                                                 |
| `lighting.dark.pointerLight`   | `0.6`                                                                                                                |
| `lighting.dark.pointerHeight`  | `90`                                                                                                                 |
| `lighting.dark.caustics`       | `0.4`                                                                                                                |
| `lighting.dark.shadow`         | `0.5`                                                                                                                |
| `lighting.dark.spill`          | `0.6`                                                                                                                |
| `physics.mass`                 | `1`                                                                                                                  |
| `physics.stiffness`            | `300`                                                                                                                |
| `physics.damping`              | `7`                                                                                                                  |
| `physics.incompressibility`    | `1`                                                                                                                  |
| `physics.rimStiffness`         | `300`                                                                                                                |
| `physics.rimTension`           | `1100`                                                                                                               |
| `physics.rimDamping`           | `4`                                                                                                                  |
| `physics.contentFirmness`      | `2.4`                                                                                                                |
| `press.depth`                  | `9`                                                                                                                  |
| `press.radius`                 | `0.9`                                                                                                                |
| `press.sink`                   | `70`                                                                                                                 |
| `press.stick`                  | `0.09`                                                                                                               |
| `press.rebound`                | `150`                                                                                                                |
| `press.reboundDamping`         | `0.26`                                                                                                               |
| `press.squash`                 | `0.22`                                                                                                               |
| `press.bulge`                  | `5`                                                                                                                  |
| `press.wave`                   | `220`                                                                                                                |
| `ripple.speed`                 | `150`                                                                                                                |
| `ripple.wavelength`            | `16`                                                                                                                 |
| `ripple.decay`                 | `2`                                                                                                                  |
| `ripple.width`                 | `28`                                                                                                                 |
| `ripple.amplitude`             | `1`                                                                                                                  |
| `drag.threshold`               | `6`                                                                                                                  |
| `drag.stretch`                 | `0.00018`                                                                                                            |
| `drag.tail`                    | `7`                                                                                                                  |
| `liquid.fill`                  | `0.4`                                                                                                                |
| `liquid.gravity`               | `9`                                                                                                                  |
| `liquid.viscosity`             | `1.6`                                                                                                                |
| `liquid.attraction`            | `14`                                                                                                                 |
| `liquid.inertia`               | `0.0025`                                                                                                             |
| `liquid.absorption`            | `1.6`                                                                                                                |
| `liquid.glow`                  | `0.55`                                                                                                               |
| `liquid.pressTint`             | `0.45`                                                                                                               |
| `interaction.hoverExcitation`  | `0.6`                                                                                                                |
| `interaction.pressExcitation`  | `1`                                                                                                                  |
| `interaction.pressDrop`        | `0.14`                                                                                                               |
| `interaction.glowDecay`        | `2.4`                                                                                                                |
| `backdrop.drift`               | `0.05`                                                                                                               |
| `backdrop.pointerReact`        | `0.5`                                                                                                                |
| `backdrop.silkContrast`        | `1`                                                                                                                  |
| `typography.family`            | `"SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter Variable", Inter, system-ui, sans-serif` |
| `typography.labelSize`         | `21`                                                                                                                 |
| `typography.labelWeight`       | `500`                                                                                                                |
| `typography.labelWeightActive` | `650`                                                                                                                |
| `typography.labelTracking`     | `0.03`                                                                                                               |
