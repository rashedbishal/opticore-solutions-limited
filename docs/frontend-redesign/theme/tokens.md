# Tokens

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
| `interaction`           | Light-up on hover and press                                   | [interaction](interaction.md)                                      |
| `backdrop`              | Backdrop picture, its sway and cursor bend                    | [foundations](foundations.md)                                      |
| `typography`            | Label font and sizes                                          | [foundations](foundations.md)                                      |

## Defaults (iteration 2)

| Token                          | Default                                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `mode`                         | `light`                                                                                                              |
| `tune`                         | `soft`                                                                                                               |
| `palette.light.canvasTop`      | `#f2f3f8`                                                                                                            |
| `palette.light.canvasBottom`   | `#d8dbe6`                                                                                                            |
| `palette.light.ink`            | `#3a4256`                                                                                                            |
| `palette.light.inkActive`      | `#16265e`                                                                                                            |
| `palette.light.inkMuted`       | `#6b7286`                                                                                                            |
| `palette.light.secondary`      | `#092149`                                                                                                            |
| `palette.light.liquid`         | `#5fd4ff`, `#3d6bff`, `#a070ff`                                                                                      |
| `palette.light.envTop`         | `#ffffff`                                                                                                            |
| `palette.light.envBottom`      | `#c4c8d6`                                                                                                            |
| `palette.light.keyLight`       | `#ffffff`                                                                                                            |
| `palette.light.caustic`        | `#fff8ee`                                                                                                            |
| `palette.light.shadow`         | `#5a6075`                                                                                                            |
| `palette.light.tint`           | `#eef0ff`                                                                                                            |
| `palette.dark.canvasTop`       | `#181a22`                                                                                                            |
| `palette.dark.canvasBottom`    | `#07080b`                                                                                                            |
| `palette.dark.ink`             | `#eef1f8`                                                                                                            |
| `palette.dark.inkActive`       | `#ffffff`                                                                                                            |
| `palette.dark.inkMuted`        | `#a3a9bb`                                                                                                            |
| `palette.dark.secondary`       | `#092149`                                                                                                            |
| `palette.dark.liquid`          | `#45c8ff`, `#4f6dff`, `#b07bff`                                                                                      |
| `palette.dark.envTop`          | `#5a6074`                                                                                                            |
| `palette.dark.envBottom`       | `#0b0c10`                                                                                                            |
| `palette.dark.keyLight`        | `#dfe6ff`                                                                                                            |
| `palette.dark.caustic`         | `#cfd9ff`                                                                                                            |
| `palette.dark.shadow`          | `#000000`                                                                                                            |
| `palette.dark.tint`            | `#dde3ff`                                                                                                            |
| `material.ior`                 | `1.42`                                                                                                               |
| `material.refraction`          | `26`                                                                                                                 |
| `material.dispersion`          | `0.09`                                                                                                               |
| `material.thickness`           | `22`                                                                                                                 |
| `material.bevel`               | `26`                                                                                                                 |
| `material.frost`               | `0`                                                                                                                  |
| `material.panelFrost`          | `0.85`                                                                                                               |
| `material.tint`                | `0.03`                                                                                                               |
| `material.fresnel`             | `0.04`                                                                                                               |
| `material.rim`                 | `0.75`                                                                                                               |
| `material.edge`                | `0.36`                                                                                                               |
| `material.pickup`              | `1`                                                                                                                  |
| `lighting.light.keyAngle`      | `-35`                                                                                                                |
| `lighting.light.swing`         | `35`                                                                                                                 |
| `lighting.light.keyElevation`  | `55`                                                                                                                 |
| `lighting.light.keyIntensity`  | `0.07`                                                                                                               |
| `lighting.light.shininess`     | `120`                                                                                                                |
| `lighting.light.pointerLight`  | `0.35`                                                                                                               |
| `lighting.light.pointerHeight` | `90`                                                                                                                 |
| `lighting.light.caustics`      | `0.55`                                                                                                               |
| `lighting.light.shadow`        | `0.16`                                                                                                               |
| `lighting.light.spill`         | `0.6`                                                                                                                |
| `lighting.dark.keyAngle`       | `-35`                                                                                                                |
| `lighting.dark.swing`          | `35`                                                                                                                 |
| `lighting.dark.keyElevation`   | `40`                                                                                                                 |
| `lighting.dark.keyIntensity`   | `0.07`                                                                                                               |
| `lighting.dark.shininess`      | `90`                                                                                                                 |
| `lighting.dark.pointerLight`   | `0.6`                                                                                                                |
| `lighting.dark.pointerHeight`  | `90`                                                                                                                 |
| `lighting.dark.caustics`       | `0.4`                                                                                                                |
| `lighting.dark.shadow`         | `0.5`                                                                                                                |
| `lighting.dark.spill`          | `0.25`                                                                                                               |
| `physics.mass`                 | `1`                                                                                                                  |
| `physics.stiffness`            | `300`                                                                                                                |
| `physics.damping`              | `7`                                                                                                                  |
| `physics.incompressibility`    | `1`                                                                                                                  |
| `physics.contentFirmness`      | `2.4`                                                                                                                |
| `drag.threshold`               | `6`                                                                                                                  |
| `drag.stretch`                 | `0.25`                                                                                                               |
| `drag.stretchSpeed`            | `2400`                                                                                                               |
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
