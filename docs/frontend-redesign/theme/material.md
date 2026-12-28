# Glass theme: material and light (CMS)

What the glass looks like and how it is lit, from the shaders in
[`GlassEngine.ts`](../../../resources/js/cms-glass/GlassEngine.ts) and the CSS glass in
[`cms-glass.css`](../../../resources/css/cms-glass.css). Movement is in [`motion.md`](motion.md).

**There is no fixed light.** Light comes from three places only: the waves in the background, the pointer
(hover and press) and a touch on a neighbouring piece.

## The waves (background)

[`waveShaders.js`](../../../resources/js/cms-glass/waveShaders.js) draws the demo's silk artwork:

- Designed on a **1600 × 900 artboard**, scaled evenly to cover the screen and centred (sides cropped on phones).
- Two sweeping curves (A main, B lower, fading in from the centre) plus a faint fold near the right edge. Each has a
  soft fold shade, a light rim and a crisp hairline highlight. Slow glints glide along the lines; a warm pearl glow
  sits low; soft light drifts across.
- Colour comes from an **11 × 7 grid** of pale greys and lavenders, B-spline blended (no banding), with dithering.
- Motion: layered travelling waves that never visibly repeat. Time runs at 1.8× (0.35× with Reduce Motion).
- The pointer lifts or presses the silk near it (radius about 230 units, height up to 46) and adds a faint white halo
  (16%). The pointer position eases in (rate 3.5/s).

The waves are drawn at 0.6× resolution and stretched. Without WebGL the same artwork runs from
`waveBackground.js` (an unchanged copy of the demo's script).

## Button glass (controls and fields)

`GLASS_FRAG` ([`shaders.ts:45`](../../../resources/js/cms-glass/engine/shaders.ts#L45)). A rounded box (the
element's radius). Layers, bottom to top:

| Layer           | What it does                                                                                          | Values                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Lens            | Magnifies what is behind; the thick rim pulls the surroundings in                                       | offset `p × (0.32, 0.42) × min(30/halfHeight, 1)`, rim `h × 0.85`                                                            |
| Frost           | Light blur of the waves, a little stronger toward the rim                                             | 6 taps + centre; radius `h × (0.09 + 0.10 × edge)`; ×3.4 with Reduce Transparency. Controls only, not panels |
| Scene           | What lies under the piece (page text, icons, coloured areas), redrawn **soft**, through the same lens | 9 taps at 2.8 px; up to 6 pieces a frame                                                                     |
| Nested          | A control inside a card shows the card through                                                        | behind at 30% instead of 100%                                                                                |
| White veil      | Keeps the glass bright                                                                                | 8.5% white (+50% Reduce Transparency, +50% Increase Contrast)                                                |
| Dark veil       | Only when the control turned dark                                                                     | 34% of `rgb(.04,.045,.06)`, white veil off                                                                   |
| Tint            | Primary blue or destructive red                                                                       | strength 0.92 × 0.84; brighter over a bright ground (`tint × mix(0.6, 1.12, lum)`)                           |
| Wave light      | A wave running past the border lights it                                                              | samples the waves outward from the edge; inner glow `0.9·e^(−depth/1.1) + 0.1·e^(−depth/3)`                  |
| Rim             | Thin border band at about 1.1 px in                                                                   | grey 25%, then white 55–100%, strongest top left and bottom right                                                                |
| Reflection      | None of the page: labels, icons and colours beside a piece never show in its rim (decided by the project lead, 2026-12-27). As on the home page's button, the rim reflects light: the moving waves, the fixed light and the pointer | – |
| Hover glow      | Soft white pool under the pointer                                                                     | 32% × hover                                                                                                  |
| Press light     | Starts under the fingertip and spreads through the whole piece as the press is held                   | `amount × (0.04 + 0.7 × near)`                                                                               |
| Neighbour light | A touch on a nearby piece lights this one                                                             | falls off over 150 px                                                                                        |
| High contrast   | Dark outline at the rim                                                                               | only with Increase Contrast                                                                                  |

Rim and light keep a steady thickness on big pieces: the light scale `h` is capped at 28 px.

**Shadow:** soft grey `rgb(.10,.10,.12)` below the piece (tinted pieces cast a tinted shadow). Light at rest.
Strength `0.85 + 0.9 × busy`, where `busy` is how much text and icons lie in the shadow zone: darker over text,
lighter over plain ground. Panels cast 55% as much. **A held piece casts no shadow.** Hover never grows a shadow.

## Sheet glass (cards, table panels, modals)

`SHEET_FRAG` ([`shaders.ts:220`](../../../resources/js/cms-glass/engine/shaders.ts#L220)), the demo modal's lens.

| Layer                       | Values                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| Lens                        | Zoom `0.62` (small) to `0.86` (≥ 120 px half-size), around the part that is on the screen; the rim bends (at most 22 px on cards). Sharp waves, saturation ×1.15        |
| Scene                       | What lies under it, sharp (not blurred, unlike buttons)                                  |
| White                       | 5% (+55% Reduce Transparency, +50% Increase Contrast)                                    |
| Wave light, rim | as the button glass, with fixed distances (outward sample 95 px, band 3–65 px)           |
| Hover                       | 22% white pool, radius about 40 px                                                       |
| Press                       | `0.04 + 0.7 × near`; spreads with the press                                              |
| Shadow                      | Below only; 45% strength on cards (none while held), full on modals; softer on big cards |

**Modal edges (overlay layer):** a modal's body is a CSS blur, so the overlay draws only its edges: a shade under
the rim, grey and white rim lines with a highlight toward the top left (and weaker at the bottom right), two gloss
bands, hover and press light. Modal shadows grow a little on hover and press; card shadows never do.

## CSS glass (inside modals, and the fallback)

When the WebGL layer isn't drawing a piece, the CSS draws it:

| Piece                                                                                                  | Fill                                              | Blur                  | Shadow                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Button, pill link ([`cms-glass/04-buttons.css:1`](../../../resources/css/cms-glass/04-buttons.css#L1)) | white gradient `.26 → .10 → .18`                  | `14px`, saturate 1.2  | inner bottom shade, inner top highlight, soft drop; a 0.5 px gradient hairline rim (`::before`); pointer light `::after` at `--mx/--my` |
| Field ([`cms-glass/05-fields.css:1`](../../../resources/css/cms-glass/05-fields.css#L1))               | same as button                                    | `14px`                | same, plus a 0.5 px white ring                                                                                                          |
| Modal pane ([`cms-glass/06-modals.css:1`](../../../resources/css/cms-glass/06-modals.css#L1))          | white gradient `.55 → .34 → .46`                  | `24px`, saturate 1.15 | `0 24px 56px -18px` drop, white border `.85`                                                                                            |
| Panel from a dark class                                                                                | `rgba(255,255,255,.34)`                           | `18px`, saturate 1.25 |                                                                                                                                         |
| Held card (lifted)                                                                                     | white gradient `.10 → .04`, inset 1 px white ring |                       |                                                                                                                                         |

CSS-only hover: buttons scale 1.022, fields 1.012; pressed buttons `scale(0.965, 0.91)`. These are switched off
where the WebGL layer moves the piece.

## Light and dark (adaptive)

A **small control** (under 64 px tall, page layer) checks the brightness of the ground under it at three points,
every 12 frames: the first solid colour, picture or video beneath it, looking through glass.

- Below 0.36: it turns **dark**. Dark veil in the shader, light text `#f3f4f8`, and a dark frosted skin
  `rgba(46,50,64,.5) → rgba(22,24,34,.42)`, `blur(14px) saturate(1.4)`, because a solid picture under it hides the canvas.
- Above 0.48: back to light. Between the two: no change (hysteresis). The change eases at 7/s.
- Big panels never flip.

## Pressed checkbox and radio

[`cms-glass/13-checkbox.css:1`](../../../resources/css/cms-glass/13-checkbox.css#L1). A small CSS glass box. While pressed it lifts
into a clear, thick lens (bright rim, inner light, deeper shadow) and bends what is behind it through the SVG filter
`#cms-lens` (`CmsBackground.tsx`: a displacement map, scale 0.2). Chrome applies the filter; other browsers show
plain clear glass.
