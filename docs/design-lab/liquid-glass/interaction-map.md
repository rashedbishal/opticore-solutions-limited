# Interaction map — Liquid glass control

Visual and motion reference: `references/Screencast from 2026-12-01 18-45-44.webm`,
`references/animation-spec.md` (motion rows `#1`–`#22`) and `references/keyframes/`.

The video is a showcase reel. It shows the states but never shows a cursor, tap or keypress.
Every trigger below is therefore an **inferred** interaction; the shapes, sizes, easing and
durations of each transition come from the video.

## States

| Mode | What's on screen | From the video at |
|---|---|---|
| `intro` | Sphere swelling in over a construction grid (plays once on load) | 0–4.5 s |
| `sphere` | Idle clear glass sphere, 650 px | 0–6.3 s, 10.1 s, 18.6 s |
| `controls` | Horizontal pill with `<  +  O` (930 × 356) | 7.0–9.2 s |
| `menu` | Vertical list: One / Two / Three / Four (580 × 735) | 12.2–14.2 s |
| `viewer` | `<  >` pill plus detached `X` bubble (660 × 350 + 310) | 15.0–17.3 s |

`scene` (only changes in `viewer`): **Studio** (home) → **Horizon** → **Dark** → **Dunes** → **Flower**.
These are the video's later backdrops (19–29.9 s), presented as pages the viewer browses.

## Mapping

| UI element | Current state | User action | Destination state | Animation |
|---|---|---|---|---|
| Page | — | Load | `intro` → `sphere` (automatic) | Grid fades in; sphere scales 0.74 → 1 with squash and elastic settle (#8). Grid fades out at 2.4 s |
| Sphere | `intro`, `sphere` | Hover | same | Swells to 1.035× (spring), elastic return on leave |
| Sphere | `intro`, `sphere` | Click / Enter / Space | `controls` | Squeeze to 500 × 340 → stretch to 990 × 330 → spring into the pill. Icons un-blur and rise 24 px (#1–#5) |
| `<` (Collapse) | `controls` | Click | `sphere` | Icons blur and smear down (#7). Pill collapses to a tilted 520 × 350 blob, rebounds round, elastic wobble (#6, #8) |
| `+` (Open menu) | `controls` | Click | `menu` | Shrinks to a 230 × 270 droplet, springs open into the menu. Rows fade in, staggered (#9–#13). Studio light swings right |
| `O` (Open viewer) | `controls` | Click | `viewer`, scene Studio | Flattens, stretches into the action pill. `X` bubble buds off the right end on a shrinking liquid neck (#16) |
| Menu row One–Four | `menu` | Click / Enter | `viewer`, scene 1–4 (Horizon, Dark, Dunes, Flower) | Rows blur out. Menu → rounded square → flat blob → action pill, bubble buds off (#14–#16). Backdrop transitions to the chosen scene |
| Menu | `menu` | ↑ ↓ Home End | same | Focus moves between rows |
| Menu | `menu` | Escape / click outside | `controls` | Menu squeezes to a rounded square, springs back into the pill, icons return |
| `<` Previous / `>` Next | `viewer` | Click | `viewer`, scene −1 / +1 | Backdrop change (below). Disabled at the first and last scene |
| `X` (Close viewer) | `viewer` | Click / Escape | `sphere`, scene Studio | Bubble slides into the pill. Blob stretches and tilts (720 × 430, −4°), springs round, wobbles (#17, #18). Backdrop returns to Studio |
| Control pill | `controls` | Escape / click outside | `sphere` | Same as `<` |

### Backdrop (scene) transitions

| Entering | Animation |
|---|---|
| Horizon | Split sky/ground fades in, 300 ms linear |
| Dark | Fades in over 500 ms, cool glow rises bottom-right over 1.6 s. Icons turn light |
| Dunes | Photo fades in and settles from 1.12×. Glass sheet with home bar drops in from the top, 2.85 s `power4.out` (#21) |
| Flower | Hard cut, then the flower rises 260 px, 849 ms ease-out (#22) |

Leaving a scene reverses it: the sheet lifts out, layers fade, and the flower cuts once the next layer is up.

## Assumptions

1. **The sphere is the entry point.** It's the resting state the video always returns to, so clicking it opens the controls.
2. **`<` in the control pill means collapse.** In the video that pill collapses back to a sphere straight after showing `<`.
3. **`+` opens the menu.** The menu is the next state the video reaches after the pill.
4. **`O` opens the viewer directly.** The video only reaches the action bar from the menu. A shortcut gives the third icon a job.
5. **Menu rows choose a scene.** The labels One–Four are kept from the video. Each row jumps to one of the four non-studio backdrops, which the menu exists to choose between.
6. **The action bar is a pager.** `<` `>` move between scenes and `X` leaves the viewer. In the video the `X` bubble merges back and the sphere returns.
7. **The pager doesn't wrap.** Chevrons are disabled at the ends. That state isn't in the video.
8. **Escape and outside clicks step back one level,** like a popover. The viewer only closes with `X` or Escape, so a stray click doesn't throw away your place.
9. **Not reproduced:** the horizon segment where the pill sinks into the ground and turns dark with a white slot (21–22 s). It reads as a showcase effect with no UI meaning.
10. **Interruptions retarget.** Any action mid-transition starts the new transition from wherever the glass is. Every transition ends on its state's resting shape, so nothing drifts.

## Accessibility

- All controls are real `<button>`s with labels, and the menu uses `role="menu"` / `menuitem`.
- Layers for inactive states stay mounted for exit animations but are `inert`, so they can't be clicked, tabbed to or announced.
- Focus moves into each newly active layer. If the preferred button is disabled, it falls back to the next enabled one.
- Scene changes are announced through a polite live region.
