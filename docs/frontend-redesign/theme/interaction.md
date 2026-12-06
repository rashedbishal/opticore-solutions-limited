# Interaction

> **Iteration 3 (2026-12-06):** hover is no longer "light only": the cursor's light glints on the glass as it nears, and entering starts a **mild random jelly wave** across the body. A click starts the same wave **much harder**. Dragging and stopping morph the outline (inertial skin lag) instead of squashing a rigid pill. No liquid level, no bottom fill, no lamp.

How jelly glass responds to every event. Feedback runs in the engine at frame rate; React
state is only used for real UI changes (for example, the button becoming a form).

References: the jelly-button press clip ("You Won't Believe…"), the air-bubble-in-a-water-drop
clip (the after-click waves) and the "Jelly Inside" button clip (squash wide, spring up tall,
label squashes with it). Principles only; no assets.

## States

| State                  | Trigger                                    | What happens                                                                                                                                                                                                                                           | Token(s)                                                 |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| **Idle**               | —                                          | Clear jelly, liquid invisible, label in `ink`. Only the silk backdrop drifts                                                                                                                                                                           | —                                                        |
| **Appear**             | Body mounts                                | It materialises: refraction and opacity rise together on a slightly underdamped spring (the lens "forms"). It never fades in like a sticker                                                                                                            | —                                                        |
| **Hover** (mouse only) | Pointer enters                             | **Light only; nothing moves or grows.** The liquid lights to `hoverExcitation`, the rim brightens, the cursor's highlight slides over the surface and lights a soft pool under it. The label shifts to `inkActive` and the active weight               | `interaction.hoverExcitation`, `lighting.*.pointerLight` |
| **Press and hold**     | Pointer down, Enter or Space               | The face sinks into a dent under the finger at `press.sink` speed, up to `press.depth`. Jelly can't compress, so the body squashes wider and flatter (`press.squash`) and the sides bulge (`press.bulge`). The label is pressed with it. Full light-up | `press.*`, `interaction.pressExcitation`                 |
| **Release**            | Pointer up or key up                       | The jelly clings for `press.stick` s, then lets go: it springs back past rest (taller and narrower, the face domes), waves run round the outline (`press.wave`) and ripples spread from the press point. Everything settles; nothing is cut short      | `press.rebound`, `press.reboundDamping`, `ripple.*`      |
| **Drag**               | Hold, then move more than `drag.threshold` | The press becomes a drag: the dent lets go and the body follows the finger, stretching along its path with a trailing tail. On release it **springs back home** with a wobble. A drag never counts as a click                                          | `drag.*`                                                 |
| **Focus** (keyboard)   | `:focus-visible`                           | Same light-up as hover, plus a 2 px accent ring outside the glass for buttons. Fields light up their lip instead                                                                                                                                       | —                                                        |
| **Disabled**           | —                                          | _Planned:_ frosted more, no light-up, no press response, ink at muted                                                                                                                                                                                  | —                                                        |
| **Disappear**          | Body unmounts or is hidden                 | Dematerialises (the reverse of appear)                                                                                                                                                                                                                 | —                                                        |
| **Morph**              | The element's box changes size or position | The same body springs to the new box, conserving volume (the button → container growth)                                                                                                                                                                | `physics.*`                                              |

**The DOM moves with the jelly.** While a body wobbles, squashes or is dragged, the engine moves
and scales its DOM element to match, so content and hit areas stay on the glass.

## Motion of panels

Adopted from the liquid-glass demo:

- **Morphing open:** shrink into a droplet first, then spring open into the new shape. Closing
  squeezes into a rounded square, then settles. Unhurried: about 1.5 s to open, 1.15 s to close.
- **Dropping in:** a sheet falls from the top on a long ease-out (about 1.3 s) and the jelly
  lands with a wobble. It leaves upward, faster (0.75 s).

## Sequencing rules

- **A press reads before it acts.** If a press opens something, wait about 160 ms so the dent
  is seen before the glass morphs.
- **Content appears after the glass has mostly grown** (`.gl-reveal`, delayed to match the
  morph), so text never appears in mid-air.
- **Focus follows the morph.** When a container opens, focus moves to its first field. When it
  closes, focus returns to the control that opened it.
- **Escape and a click outside step back** one level.

## Touch

- **There is no hover on touch.** The press does all the work.
- **Tap targets** are at least 44 × 44 px.
- **Dragging a body never scrolls the page** (`touch-action: none` on draggable bodies).

## Homepage

1. **Hero:** the logo, formed from hundreds of project images, above the headline and the
   Start Now pill. The tiles breathe gently and shy away from the cursor.
2. **Scroll:** the logo bursts into a galaxy of project images that fly toward you and past.
   Hovering one highlights it and shows its number and title; clicking opens its side panel
   (drops in from the top). Keep scrolling and the images re-form the logo; it loops forever.
3. **Start:** the pill morphs (droplet, then open) into "Enter your name". The logo and headline
   glide to stay centred. A click outside or Escape closes it.
4. **Services story:** submitting the name grows the container to fill the screen; it melts
   away and the story plays as you scroll: greeting, "Services", each service on a jelly card
   with a line drawing behind it, then "Make your sales grow" (the centre circle grows to fill
   the screen as the seedling grows). Then it all reverses and shrinks back into the Start
   button. Close or Escape ends it early.
