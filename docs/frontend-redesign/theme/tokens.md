# Tokens

All values live in `resources/js/design-lab/glass-theme/tokens.ts` (`DEFAULT_THEME`). Its
JSDoc comments define each token's meaning and unit and are authoritative. The table below lists
the defaults as of iteration 1.

## How to change a value

1. Open a glass demo in the Design Lab and click **Tune** (top right).
2. Adjust the sliders and colours. The scene updates instantly.
3. Click **Copy values** and send the JSON. Approved values are written into `tokens.ts`.

The panel tunes one physics preset at a time and shows its natural frequency and damping ratio.

## Groups

| Group                        | What it controls                                 | Chapter                                                            |
| ---------------------------- | ------------------------------------------------ | ------------------------------------------------------------------ |
| `mode`                       | `light` or `dark`                                | [foundations](foundations.md)                                      |
| `palette.{light,dark}`       | Colour roles (placeholders)                      | [foundations](foundations.md)                                      |
| `material`                   | The glass: refraction, dispersion, frost, rim, … | [material-and-light](material-and-light.md)                        |
| `lighting.{light,dark}`      | Key light, cursor light, caustics, shadow, spill | [material-and-light](material-and-light.md)                        |
| `physics.{water,jelly,firm}` | Body and skin springs per preset                 | [physics](physics.md)                                              |
| `liquid`                     | Fill, slosh, attraction, absorption, glow        | [physics](physics.md), [material-and-light](material-and-light.md) |
| `ripple`                     | Press ripples                                    | [physics](physics.md)                                              |
| `interaction`                | Hover and press responses                        | [interaction](interaction.md)                                      |
| `backdrop`                   | Silk drift and cursor reaction                   | [foundations](foundations.md)                                      |
| `typography`                 | Label font and sizes                             | [foundations](foundations.md)                                      |

## Defaults (iteration 1)

| Token                             | Default                                                                                                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `mode`                            | `light`                                                                                                              |
| `palette.light.canvasTop`         | `#f2f3f8`                                                                                                            |
| `palette.light.canvasBottom`      | `#d8dbe6`                                                                                                            |
| `palette.light.silk`              | `#ffffff`                                                                                                            |
| `palette.light.silkShade`         | `#c9cddb`                                                                                                            |
| `palette.light.ink`               | `#3a4256`                                                                                                            |
| `palette.light.inkActive`         | `#16265e`                                                                                                            |
| `palette.light.inkMuted`          | `#6b7286`                                                                                                            |
| `palette.light.liquid`            | `#5fd4ff`, `#3d6bff`, `#a070ff`                                                                                      |
| `palette.light.envTop`            | `#ffffff`                                                                                                            |
| `palette.light.envBottom`         | `#c4c8d6`                                                                                                            |
| `palette.light.keyLight`          | `#ffffff`                                                                                                            |
| `palette.light.caustic`           | `#fff8ee`                                                                                                            |
| `palette.light.shadow`            | `#5a6075`                                                                                                            |
| `palette.light.tint`              | `#eef0ff`                                                                                                            |
| `palette.dark.canvasTop`          | `#181a22`                                                                                                            |
| `palette.dark.canvasBottom`       | `#07080b`                                                                                                            |
| `palette.dark.silk`               | `#9aa8d8`                                                                                                            |
| `palette.dark.silkShade`          | `#020305`                                                                                                            |
| `palette.dark.ink`                | `#eef1f8`                                                                                                            |
| `palette.dark.inkActive`          | `#ffffff`                                                                                                            |
| `palette.dark.inkMuted`           | `#a3a9bb`                                                                                                            |
| `palette.dark.liquid`             | `#45c8ff`, `#4f6dff`, `#b07bff`                                                                                      |
| `palette.dark.envTop`             | `#5a6074`                                                                                                            |
| `palette.dark.envBottom`          | `#0b0c10`                                                                                                            |
| `palette.dark.keyLight`           | `#dfe6ff`                                                                                                            |
| `palette.dark.caustic`            | `#cfd9ff`                                                                                                            |
| `palette.dark.shadow`             | `#000000`                                                                                                            |
| `palette.dark.tint`               | `#dde3ff`                                                                                                            |
| `material.ior`                    | `1.42`                                                                                                               |
| `material.refraction`             | `26`                                                                                                                 |
| `material.dispersion`             | `0.16`                                                                                                               |
| `material.thickness`              | `22`                                                                                                                 |
| `material.bevel`                  | `26`                                                                                                                 |
| `material.frost`                  | `0.6`                                                                                                                |
| `material.tint`                   | `0.03`                                                                                                               |
| `material.fresnel`                | `0.04`                                                                                                               |
| `material.rim`                    | `0.55`                                                                                                               |
| `material.spectral`               | `0.4`                                                                                                                |
| `lighting.light.keyAngle`         | `-35`                                                                                                                |
| `lighting.light.keyElevation`     | `55`                                                                                                                 |
| `lighting.light.keyIntensity`     | `0.4`                                                                                                                |
| `lighting.light.shininess`        | `140`                                                                                                                |
| `lighting.light.pointerLight`     | `0.3`                                                                                                                |
| `lighting.light.pointerHeight`    | `90`                                                                                                                 |
| `lighting.light.caustics`         | `0.55`                                                                                                               |
| `lighting.light.shadow`           | `0.18`                                                                                                               |
| `lighting.light.spill`            | `0.35`                                                                                                               |
| `lighting.dark.keyAngle`          | `-35`                                                                                                                |
| `lighting.dark.keyElevation`      | `40`                                                                                                                 |
| `lighting.dark.keyIntensity`      | `0.4`                                                                                                                |
| `lighting.dark.shininess`         | `90`                                                                                                                 |
| `lighting.dark.pointerLight`      | `0.6`                                                                                                                |
| `lighting.dark.pointerHeight`     | `90`                                                                                                                 |
| `lighting.dark.caustics`          | `0.4`                                                                                                                |
| `lighting.dark.shadow`            | `0.5`                                                                                                                |
| `lighting.dark.spill`             | `0.6`                                                                                                                |
| `physics.water.mass`              | `1`                                                                                                                  |
| `physics.water.stiffness`         | `170`                                                                                                                |
| `physics.water.damping`           | `10`                                                                                                                 |
| `physics.water.incompressibility` | `1`                                                                                                                  |
| `physics.water.rimStiffness`      | `260`                                                                                                                |
| `physics.water.rimTension`        | `900`                                                                                                                |
| `physics.water.rimDamping`        | `6`                                                                                                                  |
| `physics.jelly.mass`              | `1`                                                                                                                  |
| `physics.jelly.stiffness`         | `240`                                                                                                                |
| `physics.jelly.damping`           | `6`                                                                                                                  |
| `physics.jelly.incompressibility` | `0.9`                                                                                                                |
| `physics.jelly.rimStiffness`      | `380`                                                                                                                |
| `physics.jelly.rimTension`        | `1400`                                                                                                               |
| `physics.jelly.rimDamping`        | `3.5`                                                                                                                |
| `physics.firm.mass`               | `1`                                                                                                                  |
| `physics.firm.stiffness`          | `420`                                                                                                                |
| `physics.firm.damping`            | `34`                                                                                                                 |
| `physics.firm.incompressibility`  | `0.6`                                                                                                                |
| `physics.firm.rimStiffness`       | `1400`                                                                                                               |
| `physics.firm.rimTension`         | `600`                                                                                                                |
| `physics.firm.rimDamping`         | `30`                                                                                                                 |
| `liquid.fill`                     | `0.4`                                                                                                                |
| `liquid.gravity`                  | `9`                                                                                                                  |
| `liquid.viscosity`                | `1.6`                                                                                                                |
| `liquid.attraction`               | `14`                                                                                                                 |
| `liquid.inertia`                  | `0.0025`                                                                                                             |
| `liquid.absorption`               | `1.6`                                                                                                                |
| `liquid.glow`                     | `0.55`                                                                                                               |
| `liquid.pressTint`                | `0.45`                                                                                                               |
| `ripple.speed`                    | `170`                                                                                                                |
| `ripple.wavelength`               | `15`                                                                                                                 |
| `ripple.decay`                    | `2.2`                                                                                                                |
| `ripple.width`                    | `26`                                                                                                                 |
| `ripple.amplitude`                | `1`                                                                                                                  |
| `interaction.hoverScale`          | `1.2`                                                                                                                |
| `interaction.pressScale`          | `1.08`                                                                                                               |
| `interaction.hoverExcitation`     | `0.6`                                                                                                                |
| `interaction.pressExcitation`     | `1`                                                                                                                  |
| `interaction.hoverBulge`          | `5`                                                                                                                  |
| `interaction.pressImpulse`        | `260`                                                                                                                |
| `interaction.pressDrop`           | `0.18`                                                                                                               |
| `interaction.glowDecay`           | `2.4`                                                                                                                |
| `backdrop.drift`                  | `0.05`                                                                                                               |
| `backdrop.pointerReact`           | `0.5`                                                                                                                |
| `backdrop.silkContrast`           | `1`                                                                                                                  |
| `typography.family`               | `"SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter Variable", Inter, system-ui, sans-serif` |
| `typography.labelSize`            | `21`                                                                                                                 |
| `typography.labelWeight`          | `500`                                                                                                                |
| `typography.labelWeightActive`    | `650`                                                                                                                |
| `typography.labelTracking`        | `0.03`                                                                                                               |
