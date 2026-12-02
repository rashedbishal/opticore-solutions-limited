# Interaction

How glass responds to every event. Feedback runs in the engine at frame rate; React state is
only used for real UI changes (for example, the button becoming a form).

## States

| State                  | Trigger                                    | What happens                                                                                                                                                                                                                                                         | Token(s)                                                                             |
| ---------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Idle**               | —                                          | Clear glass, liquid invisible, label in `ink`. Only the silk backdrop drifts                                                                                                                                                                                         | —                                                                                    |
| **Appear**             | Body mounts                                | It materialises: refraction and opacity rise together on a slightly underdamped spring (the lens "forms"). It never fades in like a sticker                                                                                                                          | —                                                                                    |
| **Hover** (mouse only) | Pointer enters                             | Swells (mostly in width) to `hoverScale`. Liquid lights to `hoverExcitation` and gathers toward the cursor. The skin bulges toward the cursor. The cursor light follows. The label shifts to `inkActive` and the active weight. Rainbow edge and caustics strengthen | `interaction.hoverScale`, `hoverExcitation`, `hoverBulge`, `lighting.*.pointerLight` |
| **Press**              | Pointer down, Enter or Space               | Body grows a further `pressScale`; full light-up; ripples from the press point; the face dents and the outline goes lumpy; a coloured glow at the press point fades at `glowDecay`                                                                                   | `interaction.press*`, `ripple.*`                                                     |
| **Release**            | Pointer up or key up                       | Body returns to hover size and the light-up relaxes. Ripples and wobble play out naturally; nothing is cut short                                                                                                                                                     | —                                                                                    |
| **Focus** (keyboard)   | `:focus-visible`                           | Same light-up as hover, plus a 2 px accent ring outside the glass for buttons. Fields light up their lip instead                                                                                                                                                     | —                                                                                    |
| **Disabled**           | —                                          | _Planned:_ frosted more, no light-up, no hover response, ink at muted                                                                                                                                                                                                | —                                                                                    |
| **Disappear**          | Body unmounts                              | Dematerialises (the reverse of appear) before it's removed                                                                                                                                                                                                           | —                                                                                    |
| **Morph**              | The element's box changes size or position | The same body springs to the new box, conserving volume (the button → container growth)                                                                                                                                                                              | `physics.*`                                                                          |
| **Drag**               | _Planned_                                  | A dragged thumb lifts and becomes a magnifying lens; the liquid lags behind the motion                                                                                                                                                                               | —                                                                                    |

## Sequencing rules

- **A press reads before it acts.** If a press opens something, wait about 180 ms
  (`EXPAND_DELAY` in the homepage demo) so the ripple is seen before the glass morphs.
- **Content appears after the glass has mostly grown.** It fades in 160 ms late and unblurs
  as it rises 6 px (`.gl-reveal`), so text never appears in mid-air.
- **Focus follows the morph.** When a container opens, focus moves to its first field. When it
  closes, focus returns to the control that opened it.
- **Escape steps back** one level (provisional, see the dossier).

## Touch

- **There is no hover on touch.** The press does all the work.
- **Tap targets** are at least 44 × 44 px (the glass may look smaller while morphing; the hit
  area doesn't shrink).
- **No delay on tap:** `touch-action: manipulation`.

## Start flow (homepage)

1. **Idle:** the Start Now pill at bottom-centre.
2. **Hover:** swell, liquid gathers toward the cursor and lights, label goes navy and bolder
   (image 2).
3. **Press:** ripples from the press point, the body lights up throughout and the outline goes
   lumpy (image 3).
4. **Grow:** after 180 ms the same body grows upward into a container. The label fades and
   "Enter your name" plus a field appear; focus goes to the field.
5. **Greet:** submitting shows "Nice to meet you, {name}." Nothing is stored or sent.
6. **Close:** Escape returns to the button (provisional).
