# Glass theme: motion (CMS)

How the glass moves. All values are the code's own; they came from the OSL demo's `initLiquidButton` and
`initServiceModal`. Material and light are in [`material.md`](material.md).

## Springs

Everything is a damped spring, stepped at **240 Hz** inside each frame (frame time capped at 50 ms):

```
v += ((target − x) × k − v × c) × dt;   x += v × dt
```

`k` is stiffness and `c` is damping. Only pieces that are touched, hovered, entering, leaving or still moving are
stepped ("awake"); the rest sleep. With **Reduce Motion**, every movement spring is zeroed each frame; light still
reacts.

## Buttons and links (draggable controls)

In [`GlassEngine.ts` `draw()`](../../../resources/js/cms-glass/GlassEngine.ts#L2614).

| Moment               | What happens                                                                                                                                                                                                             | Values                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | --- | ------------- |
| Pointer enters       | small squash and slosh toward the pointer                                                                                                                                                                                | squash +1.25, slosh ±0.8                                 |
| Pointer leaves       | small dip                                                                                                                                                                                                                | squash −0.5 (not within 1.2 s of a release)              |
| Hover                | the label drifts slightly toward the pointer; the glass grows a little                                                                                                                                                   | offset `mx × 0.03`, `my × 0.13`; swell 0.07              |
| Press                | squash and slosh toward the press point; **at least 260 ms** of press response even on a quick tap; label blurs (up to 2.4 px) and fades into the light under the fingertip (radial mask, radius `max(85, 0.9 × width)`) | squash +0.5; slosh `x/width × 1.4`; grow 0.17            |
| Drag                 | rubber band: follows with growing resistance, limited to `2.0 × height` across and `1.4 × height` down                                                                                                                   | `band(d, limit) = sign(d) × limit × (1 − 1 / (0.55·      | d   | /limit + 1))` |
| Release after a drag | swings free, then settles (jelly)                                                                                                                                                                                        | free for **3 s**, settling eased from 1.7 s; jiggle 0.65 |
| Release outside      | a release more than 20 px outside the box **cancels the click** (iOS style)                                                                                                                                              |                                                          |
| Keyboard             | Space and Enter press it, like a pointer                                                                                                                                                                                 |                                                          |

**The CMS has its own body of glass** ([`engine/physics.ts`](../../../resources/js/cms-glass/engine/physics.ts), decided
2026-12-27: learn the laws from the home page's "Start now", do not copy its measures). The laws: springs, a rubber
band, the side facing the finger drawn out into a drop, swinging free when let go, and a **volume that stays the
same** (what it gains in length it loses in height). The measures come from the piece itself through `bodyOf()`:

- a large piece is heavier: it travels less and answers more slowly;
- growth and stretch are counted in pixels (hover at most 5 px, press at most 11 px), so a wide button never balloons;
- only buttons on the page become a droplet; cards and pieces in a dialog keep their outline and give a little.

A piece that is held or still reacting rises above its neighbours but stays under the page's header (`Z_REACTING` 14,
`Z_HELD` 16, scroll edge 20, header 30), and the header never turns see-through.

Spring constants (held / free):

| Spring               | k                | c               |
| -------------------- | ---------------- | --------------- |
| pull (follow)        | 105 / 190        | 10 / 12         |
| body (band)          | 260 / 300        | 26 / 15         |
| grab point           | 85 / 130         | 12 / 20         |
| stretch              | 115 / 210        | 8 / 18          |
| squash               | 190              | 12              |
| slosh                | 105              | 8.5             |
| swell                | 320              | 17              |
| grow                 | 330              | 24 pressed / 21 |
| jiggle               | 260              | 32              |
| hover                | 120              | 22              |
| press light (`blur`) | 300 pressed / 75 | 33 / 17.5       |
| light position       | 240              | 31              |

While swinging free after a release, damping drops to 8.6 and stiffness to 170, easing back to the values above.

## Cards, table panels, modals (sheets)

| Moment                                         | What happens                                                                   | Values                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Hover                                          | the card leans toward the pointer (not while scrolling)                        | `mx × 0.012`, `my × 0.016`                                                                                   |
| Press anywhere (not on a control or scrollbar) | the card swells; contents fade into the light near the fingertip               | swell 0.07; mask radius 130 px, down to 15%                                                                  |
| Drag                                           | the whole card follows, held back                                              | band limits **90 px** across, **62 px** down; extra pull `give × 20/24 px`, `give = d/(d+190)`; stretch 0.35 |
| Release                                        | swings free (jelly) if pulled more than 6 px; a drag over 12 px is not a click | free **2.2 s**, settling from 1.2 s; jiggle 1.4                                                              |
| Text selection                                 | dragging a card never selects its text                                         |                                                                                                              |

Sheet springs: pull k190 c22, body k260/300 c26/15, stretch k210 c18, wobble k175 c4.8, jiggle k260 c32,
swell k330 c24/21, grab point k130 c20. While free, damping drops to 5.4 and stiffness to 170.

A card's contents move and scale **with** it. The shape squashes and stretches, roughly keeping its area
(`1 + longX × 0.07 − longY × 0.045`, and the reverse for height).

**Held card over other content:** a card dragged more than 10 px is "lifted". It sits above its neighbours (its
wrappers are raised too), frosts what is under it, and the page text it covers is cut out with a `clip-path`, so only
the lens's copy shows. It drops back below 3 px.

## Modals

Choreography shared by every CMS modal and the lock screen: [`cmsModalMotion.ts`](../../../resources/js/components/Admin/cmsModalMotion.ts).

|          | Values                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **In**   | Pane and backdrop fade in over **0.28 s**, ease-out. At the same time the overlay layer starts the glass at scale **0.97 × 0.90** and springs it round (w k260 c25, h k230 c21). The contents start invisible, 7 px blurred and magnified (×1.5 across, ×1.9 down about the modal's centre), then sharpen and shrink into place between 0.06 s and 0.48 s. The modal appears where it stands: no slide, no growing out of a control. |
| **Out**  | **0.5 s** (`MODAL_EXIT_SECONDS`). Opacity holds at 0.99 for the first **30%** (`MODAL_EXIT_HOLD`), then fades ease-out. The engine reads the 0.99 as its signal and plays the entrance backwards: contents go soft and magnified, then the empty glass shrinks 10% and fades with the pane. The glass of fields and buttons inside fades with their contents.                                                                        |
| Backdrop | `CmsModal`: `rgba(20,24,52,.38)`, `blur(14px) saturate(1.1)`, covering the sidebar and top bar too (rendered at the top of `.cms-glass`). Clicking it closes the modal.                                                                                                                                                                                                                                                              |
| Drag     | A modal pane is a sheet: it can be dragged and released like a card. Its rim is drawn exactly at the pane's own position and scale, so it can't come away from the pane.                                                                                                                                                                                                                                                             |

## Sidebar

- **Opening and closing** ([`morphPanel.ts`](../../../resources/js/cms-glass/morphPanel.ts)): the panel is one body of
  liquid glass. The whole movement hangs on one critically damped spring (k42.25 c13, no bounce), about 0.8 s, so a
  change of mind halfway turns it round and opening is closing played backwards. Each edge takes its own share of the
  way: the bottom first, so closing turns the panel into one round drop instead of a tall column, and opening spreads
  sideways before it pours down. The glass aims at the button where it is in each frame, and on a laptop the page takes
  its room back on the same timing (800 ms, set on the element directly so the glass moves in the frame of the press),
  so the two meet. The dark panel clears into glass while it is still large (no grey stage), the contents sink into a
  blur first and rise out of it last, and at the end the drop fades into the button in 120 ms. The panel is clipped,
  never scaled, so its text keeps its shape. While it moves, `html[data-gl-quiet]` stops the engine from reading the
  page. Reduce Motion: no animation. Tuned 2026-12-28 at the project lead's request (smoother into the button).
- **Selection pill** ([`useSelectionPill.ts`](../../../resources/js/cms-glass/useSelectionPill.ts)): one glass pill
  travels to the chosen item. The leading edge runs ahead (k330 c25) and the trailing edge follows (k175 c18), so it
  stretches on the way and settles with a little give. It glows with speed (`--pill-glow`). Its position survives
  page visits. Reduce Motion: it jumps.
- **Colour spill** ([`useSidebarSpill.ts`](../../../resources/js/cms-glass/useSidebarSpill.ts)): the page beside the
  sidebar is sampled at 16 points down its height; colourful content (saturation over 0.08) is laid along the
  sidebar's inner edge as a soft glow (`--spill`, up to 85%). Updates on scroll and every few seconds.

## Dropdown and date picker (GlassSelect, GlassDate)

Both open and close with [`useGlassDrop.ts`](../../../resources/js/cms-glass/useGlassDrop.ts). The motion is the
project lead's reference video (2026-12-31), measured frame by frame; the panel's own glass (03-select.css) is unchanged.
The panel is already at its final place and size and grows out of the middle of its field, with `transform-origin` at
the field's centre. **Opening:** scale from 0.25 to 1, opacity from 0 (full by about 0.4 of the way), blur 5 px to 0, in
about 0.25 s, with a hair of overshoot (spring k190 c21, peak about 1.02). **Closing:** the same backwards and much
quicker, about 0.11 s, no overshoot (k2600 c102): the panel shrinks back into the field while it fades. There is no bright
flash, no drop and no slide of the contents. The field's own text blurs and fades while the panel is over it and comes back
as it leaves. Reduced motion jumps straight to the end. Once settled the panel carries no transform, filter or fade.

- [`GlassSelect.tsx`](../../../resources/js/cms-glass/GlassSelect.tsx): 44 px rows, 10 px padding; long lists scroll
  inside, with dissolving top and bottom edges. A hovered option turns bold by cross-fading a bold copy.
- [`GlassDate.tsx`](../../../resources/js/cms-glass/GlassDate.tsx): the picker for `date`, `month`, `time` and
  `datetime-local`. The browser's own field stays (typing, validation and screen readers work as before), only its
  picker is replaced. Arrow keys, Home, End, Page Up and Page Down move; Enter chooses; Escape closes.

## Rules for code that touches glass

- Never put CSS `transition` on `translate`/`scale`/`transform`, a CSS hover transform or a framer-motion transform
  on a glass piece. The engine writes `translate` and `scale` every frame.
- Move a wrapper, not the glass element, if something must slide.
- A modal that should animate out must use `CmsModal` (or the same `MODAL_EXIT` values). The engine depends on the
  0.99 opacity hold.
