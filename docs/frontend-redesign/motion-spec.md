# Motion and material requirements (from the reference clip)

> **2026-12-08:** dark mode is dropped (designer's decision). Anything below about dark mode no
> longer applies.
>
> **2026-12-08, droplet motion:** I4 is reversed for the specimen page (droplet and teardrop,
> C3, G1, G2). See the droplet motion plan in the dossier.

**Status: open points settled 2026-12-07. All five stages of the build plan (end of file) are built;
stage 5 awaits review.** Section J describes the state before stage 1. Later review changes (light
from the scene only, always-magnifying lens) are in the dossier.
The rainbow fringe (A8) was removed on review: it showed colour with no source.
Written 2026-12-07. Where sections A to G differ from the decisions in H and I, H and I win.

## Source

- `references/jelly/Screencast from 2026-12-07 14-28-01.webm`: 28.3 s screen recording,
  1617 x 908, about 27 fps. It is Apple's Liquid Glass presentation footage.
- **Use it for principles only.** It is kept locally and ignored by git (16 MB, Apple's material).
  Don't copy Apple's art, icons, text or photos. This matches the earlier rule in the dossier.
- **Decision (2026-12-07):** the designer wants every animation in the clip, "all as it is".
- **How it was read:** frames extracted at 10 to 30 per second and compared. Times are good to about
  ±0.05 s. The camera moves, so sizes are given as ratios, not pixels.

## What the clip does not show

There is **no mouse pointer or finger** anywhere. The interactions play by themselves. So the clip
does not define:

- hover (nothing in it can be identified as hover);
- press-and-hold as different from a quick tap;
- grabbing, free dragging, letting go or throwing an object;
- what happens where the pointer is, as opposed to the object's centre;
- keyboard focus or disabled states;
- dark mode (every scene is light).

These need your or the designer's decision. Proposals are in section H.

## Timeline

| Time           | What is on screen                                                                        |
| -------------- | ---------------------------------------------------------------------------------------- |
| 0.0 to 21.3 s  | Six glass controls on a gridded surface, each looping on its own, camera slowly orbiting |
| 21.3 to 23.7 s | A photo with a glass toolbar that opens into a menu                                      |
| 23.7 to 28.3 s | A glass sidebar, then the camera pulls back to the whole app                             |

## A. Material and lighting (applies to every glass object)

| ID  | Requirement                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Glass is colourless and clear. What is behind stays sharp in the middle                                                                                                    |
| A2  | It is a thick lens with a rounded edge: lines behind (the grid) bend only near the edge                                                                                    |
| A3  | A bright, thin highlight on the edge facing the light; a thin darker line on other parts of the edge. The highlight is not even all the way round                          |
| A4  | Highlights move as the view or light changes (the camera orbit shows this)                                                                                                 |
| A5  | A soft shadow below and offset: the object floats above the surface                                                                                                        |
| A6  | Light focused through the glass brightens the surface just below it                                                                                                        |
| A7  | Glass picks up the colour of what is under it. The ring thumb's rim takes the exact colour beneath it, changing as it moves; the toggle's rim turns green over green       |
| A8  | A faint rainbow fringe on some edges                                                                                                                                       |
| A9  | Large panels over a photo are frosted: blurred, tinted by the photo (yellow and pink), text stays dark and readable                                                        |
| A10 | Surfaces next to bright artwork catch its colour as a soft glow on the near edge (sidebar: pink and teal), which moves with the artwork. This is the "lighting at the end" |

## B. Tap (the round + button), 8.87 to 9.50 s

| ID  | Requirement                                                                             |
| --- | --------------------------------------------------------------------------------------- |
| B1  | The button **lifts** toward the viewer and **grows to about 1.2x**, in about 0.1 s      |
| B2  | While lifted, its icon becomes **soft and blurred** (as seen through a thicker lens)    |
| B3  | A **white glow** appears in its lower half and spills onto the surface below            |
| B4  | It stays like this for about 0.25 s                                                     |
| B5  | It **drops back quickly**, a little below its rest place, and the icon is sharp at once |
| B6  | It settles in about 0.25 s; the glow fades last                                         |
| B7  | The outline stays a smooth circle: **no ripples and no dent**                           |

## C. Shape change: panel to pill and back, 9.47 to 9.95 s and 6.87 to 7.40 s

| ID  | Requirement                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------- |
| C1  | One object changes shape; nothing cross-fades between two objects                                                          |
| C2  | Content blurs and smears with the lens first, then disappears                                                              |
| C3  | The panel shrinks into a **small wobbly droplet** (under half its width), with a few shallow, uneven bulges on its outline |
| C4  | The droplet stretches into the new shape, then settles                                                                     |
| C5  | New content fades in blurred, then sharpens, only as the shape arrives                                                     |
| C6  | A soft glow inside the object during the change                                                                            |
| C7  | About 0.5 s panel to pill, 0.6 s pill to panel                                                                             |
| C8  | Item order and meaning are kept (three items before and after)                                                             |

## D. Liquid merge and split (capsule and drop), 10.25 to 10.85 s and 11.9 to 12.55 s

| ID  | Requirement                                                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------- |
| D1  | **Split:** the capsule stretches, a waist forms, the neck thins, then snaps into a circle and a capsule        |
| D2  | The snapped tips pull back into their own shapes in about 0.1 s                                                |
| D3  | **Merge:** a thin neck jumps across the gap, widens, and the two become one capsule; the bumps smooth out last |
| D4  | The surface stays one continuous piece of glass while joined (highlights run across the neck)                  |
| D5  | Each takes about 0.6 s. Total volume looks the same before and after                                           |

## E. Toggle, 11.63 to 12.10 s

| ID  | Requirement                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------- |
| E1  | The thumb is a glass capsule **larger than its track**, floating above it                             |
| E2  | It slides across in about 0.4 s, easing in and out                                                    |
| E3  | While travelling it **stretches along the direction of travel**, then shortens on arrival and settles |
| E4  | The track changes from green to grey **gradually, as the thumb moves**                                |
| E5  | The track is seen through the thumb, shifted and magnified                                            |

## F. Sliders

| ID  | Requirement                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------- |
| F1  | Value slider: a glass capsule thumb over a track; the filled part is seen bent inside the thumb                     |
| F2  | When it moves fast it **stretches along the motion and flattens** (about 1.25x longer, 0.75x as tall), then returns |
| F3  | The shadow follows the thumb                                                                                        |
| F4  | Colour slider: a round clear thumb that eases along a gradient; its rim and fill take the colour under it (A7)      |
| F5  | The round thumb moving slowly does **not** deform                                                                   |

## G. Larger scenes

| ID  | Requirement                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------- |
| G1  | **Toolbar to menu** (21.75 to 22.25 s): the pill collapses into a small drop at the pressed icon        |
| G2  | The drop rises as a **teardrop with a tail** pointing back to where it came from                        |
| G3  | It swells past the final size slightly, then settles into a rounded panel                               |
| G4  | Menu text is warped by the lens while it grows and is sharp once settled. Total about 0.5 s             |
| G5  | Buttons not involved stay still                                                                         |
| G6  | **Sidebar and pull-back** (23.7 to 28.3 s): the view zooms out smoothly from the panel to the whole app |
| G7  | The selected row is a soft grey capsule with a coloured icon and label                                  |
| G8  | Edge highlight on the panel and window; colour glow from the artwork (A10)                              |

## H. Not in the clip: decided 2026-12-07

| ID  | Topic                          | Decision                                                                               |
| --- | ------------------------------ | -------------------------------------------------------------------------------------- |
| H1  | Hover                          | Small lift: about 1.04x and a brighter edge highlight; the outline does not move       |
| H2  | Press and hold                 | Stays lifted and glowing (B1 to B4) while held; drops and settles on release (B5, B6)  |
| H3  | Drag                           | Follows the pointer and stretches with speed (as F2)                                   |
| H4  | Release after a drag           | Springs back home with a soft settle                                                   |
| H5  | Two draggable objects touching | Merge like liquid (neck joins when close, snaps when pulled away); separate on release |
| H6  | Dark mode                      | Same motion; only highlight, shadow and glow strengths differ                          |
| H7  | Toggle, sliders, menu, sidebar | Built on a separate Design Lab specimen page, after the buttons and panels             |

## I. Conflicts with earlier decisions: settled 2026-12-07

| ID     | Topic                           | Decision                                                                                                  |
| ------ | ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| I1, I2 | Outline waves, rings, liquid    | **Clip only.** Outline waves, ripple rings and the Start Now image effects are dropped                    |
| I3     | Glows                           | **Only on interaction:** tap (B3) and shape change (C6). No resting light below the glass (A6 is dropped) |
| I4     | Droplet                         | **No droplet.** Shapes morph directly: C3, G1 and G2 are dropped; C4 and G3 start from the old shape      |
| I5     | 3D perspective, orbiting camera | **Flat, moving light:** the page stays front-on; highlights shift with the cursor and scroll (A4)         |

A10 (colour from nearby artwork on the glass edge) is reflected colour, not an interaction glow, so
it stays.

## J. Where we stand today

| Area                                                                 | Today                                            |
| -------------------------------------------------------------------- | ------------------------------------------------ |
| Clear lens, edge refraction, shadow, rainbow fringe (A1, A2, A5, A8) | Present, simpler than the clip                   |
| Uneven edge highlight, moving highlights (A3, A4)                    | Partly                                           |
| Colour pick-up and glow from neighbours (A7, A10)                    | Partly: the rim mirrors the scene                |
| Light focused below the glass (A6)                                   | Removed in iteration 3                           |
| Frosted panels (A9)                                                  | Present, no tint from the photo                  |
| Tap (B)                                                              | Different: ours squashes and sends outline waves |
| Shape change (C), merge and split (D), toolbar to menu (G1 to G4)    | Not built                                        |
| Toggle and sliders (E, F)                                            | Not built; the site does not use them yet        |
| Drag stretch (F2, H3)                                                | Partly: ours waves the outline instead           |

## Where these appear on our pages

The homepage has buttons (Start now, Close, Let's discuss), panels (name box, service cards,
project panel) and one field. Toggle, sliders, toolbar menu and sidebar go on the specimen page
(H7).

## Build plan (stage 1 approved 2026-12-07)

One stage at a time; you review each before the next starts.

| Stage | Contents                                                                                | Requirements               |
| ----- | --------------------------------------------------------------------------------------- | -------------------------- |
| 1     | Material and lighting                                                                   | A1 to A5, A7 to A10        |
| 2     | Hover, tap, hold, drag, release on existing buttons and panels; waves and rings removed | B, H1 to H4, H6, I1        |
| 3     | Direct shape change with content blur: Start now and the project panel                  | C1, C2, C4 to C8, G3 to G5 |
| 4     | Liquid merge and split, including drag-to-merge                                         | D, H5                      |
| 5     | Specimen page: toggle, sliders, toolbar menu, sidebar                                   | E, F, G3 to G8, H7         |

### Stage 1 detail: material and lighting

- **Clear middle, bent edge (A1, A2):** buttons lose their slight frost (`material.frost` 0.25 to
  0); bending stays in the rounded edge.
- **Edge (A3):** a bright thin highlight on the side facing the light and a thin darker line on
  other parts, replacing the more even rim.
- **Moving light (A4, I5):** the light's direction turns with the cursor (up to about 35 degrees
  either way) and with scroll. Touch screens: scroll only. Reduced motion: fixed.
- **Shadow (A5):** softer and offset away from the light.
- **Colour (A7, A10):** the rim takes the colour beneath it; nearby bright artwork tints the near
  edge softly.
- **Rainbow fringe (A8):** kept, tuned to the clip.
- **Frosted panels (A9):** tinted by what is behind them; text stays dark and readable.
- **Files:** `renderer/shaders.ts`, `renderer/GlassEngine.ts`, `tokens.ts`, `theme/tokens.md`.
  Nothing about movement or page flow changes.
- **Check:** compared with frames from the clip, light and dark, plus the usual type, lint and
  build checks. The backdrop is pale, so colour pick-up will show mostly over images and video.
