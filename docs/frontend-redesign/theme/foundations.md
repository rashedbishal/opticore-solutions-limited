# Foundations

> **2026-12-08:** dark mode is dropped (designer's decision). Anything below about dark mode no
> longer applies.

> **Iteration 3 (2026-12-06):** the studio backdrop is a pale monochrome **curtain** hanging in wind (random gusts; the cursor is a gentle breeze that pushes it), not silk folds that drift left to right. `backdrop.drift` is the wind's speed and `backdrop.pointerReact` the breeze strength. The tuning panel no longer exists; only a light/dark toggle remains.

## Studio backdrop

- **The page is a softly lit studio:** a vertical gradient (`palette.*.canvasTop` →
  `canvasBottom`) with silk folds, each a bright crest with soft shade falling away below it.
- **The silk drifts slowly** (`backdrop.drift`) and reacts to the cursor: folds lean toward it
  in parallax and a broad lamp-like light follows it (`backdrop.pointerReact`). Under reduced
  motion it is still.
- **The floor** (the lowest part of the page) darkens slightly. It's where shadows and caustics
  land.
- **Images and video**, when added, go into this WebGL scene, so glass can refract them (see
  the dossier's to-do list).

## Depth layers

From back to front:

| Layer          | What                                         | Drawn by                  |
| -------------- | -------------------------------------------- | ------------------------- |
| 0. Studio      | Backdrop, shadows, caustics, light spill     | WebGL pass 1              |
| 1. Scene media | Images, video (planned)                      | WebGL pass 1              |
| 2. Glass       | Raised bodies, then insets                   | WebGL pass 2              |
| 3. Content     | DOM text and controls, transparent hit areas | DOM                       |
| 4. Overlays    | Tooling (tuning panel), later modals         | DOM, plus glass if needed |

Rules:

- **Content never sits under glass.** Lay out so text is on glass or beside it, not behind it.
- **One glass level per spot.** Glass on glass is allowed only as an inset or a nested panel,
  never as stacks of floating panes.

## Colour

- **Placeholders** until the new (purplish) brand guide arrives. Swapping the palette is a
  token edit in `tokens.ts`; nothing else changes.
- **Roles, not names:** `ink`, `inkActive`, `inkMuted` (text); `canvas*`, `silk*` (studio);
  `liquid[3]` (excitation); `env*`, `keyLight` (reflections); `caustic`, `shadow`, `tint`.
- **Colour belongs to interaction.** Idle surfaces are near-neutral; liquid colour appears on
  hover, press and focus.

## Typography

- **Family:** SF Pro on Apple devices via the system font stack, **Inter** elsewhere (already
  self-hosted in this repo). SF Pro must not be self-hosted (licence).
- **Labels in glass:** uppercase, 21 px, weight 500 → 650 when active, +0.03 em tracking.
- **Headlines:** tight tracking (−0.03 em), weight 600, `inkActive`.
- The type scale is to be finalised with the brand guide.

## Layout

- **The canvas fills the viewport** (fixed); content scrolls over it.
- **Primary actions sit low and centred** on the homepage (thumb reach on phones; image 1).
- **Glass bodies need breathing room** of at least ½ their height around them, so shadows,
  caustics and wobble don't collide with neighbours.

## Accessibility

- **Every glass element is a real DOM element** (button, input, …) with its native semantics.
  The canvas is `aria-hidden`.
- **Labels drawn in glass** keep a visually hidden DOM copy.
- **Contrast:** text on glass meets WCAG AA (4.5:1 body, 3:1 large) in both modes. Check it
  against the _excited_ state too, not just idle.
- **Focus is always visible:** a 2 px accent ring on buttons, a lit lip on fields.
- **Reduced motion** is honoured everywhere (see [physics.md](physics.md)).
- **Status messages** (such as the greeting) use `role="status"`.

## Fallbacks

| Situation                                             | Behaviour                                                                                                                                     |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| No WebGL2, context lost, or a shader fails to compile | Switch to the CSS rendition (`.gl-fallback`): layered gradients, inner and outer shadows, `backdrop-filter`; labels shown as DOM text; static |
| Reduced motion                                        | WebGL stays on; motion is calmed (no wobble, ripples or drift)                                                                                |
| SSR                                                   | Glass pages mount client-only; the server renders a placeholder                                                                               |

## Performance

- **One canvas and one WebGL context** for the whole page; at most 6 bodies and 8 ripples.
- **The drawing buffer is capped** at 2× device pixel ratio and about 4.2 M pixels (so 4K
  screens stay fast).
- **Frost is a separable Gaussian** at half and quarter resolution (four cheap passes per
  frame), shared by every body; each body only mixes the levels.
- **Shaders skip pixels** outside each body's bounds early.
- **Browsers pause the loop** when the tab is hidden.
- **Target:** 60 fps on a mid-range laptop and a recent phone. Not yet measured on real
  hardware (see the dossier).
