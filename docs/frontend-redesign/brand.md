# Brand guideline (final, December 2026)

Taken from "opticore solutions ltd New ( Brand Style Guide ) Final 01.pdf" (14 pages), kept by the project lead outside
the repository in the folder "Opticore solutions design research".

## Colours

| Group     | Name          | Hex       | Use                             |
| --------- | ------------- | --------- | ------------------------------- |
| Primary   | Optic Blue    | `#13A9E9` | Buttons, links and key elements |
| Primary   | Electric Blue | `#2452D9` | Buttons, links and key elements |
| Primary   | Core Purple   | `#7925E8` | Buttons, links and key elements |
| Secondary | Midnight Navy | `#080B3A` | Backgrounds and headlines       |
| Secondary | Vivid Violet  | `#A52BFA` | Accents, sparingly              |
| Secondary | Sky Cyan      | `#35D0F5` | Accents, sparingly              |
| Neutral   | Pure White    | `#FFFFFF` | Backgrounds                     |
| Neutral   | Cloud Grey    | `#F2F4F8` | Backgrounds                     |
| Neutral   | Slate Grey    | `#68718A` | Body text and captions          |

Gradient, sparingly, for hero moments: `#35D0F5 → #13A9E9 → #2452D9 → #7925E8 → #A52BFA`.

Suggested share, not a rule: white 30, navy 20, cloud 15, electric 8, optic 6, core purple 6, slate 5, gradient 4,
sky 3, vivid 3 percent.

Contrast on white (needs 4.5 for normal text): Core Purple 6.5, Electric Blue 6.4, Slate Grey and Vivid
Violet 4.9 pass; Optic Blue 2.7
and Sky Cyan 1.8 do not, so use those two for fills and icons, not for text.

## Typeface

SF Pro, Thin to Heavy; −3% letter spacing if needed. Five steps (display, heading 1, heading 2, body, caption), each
1.618 times the next.

## Logo

- Horizontal (icon left of the wordmark) or stacked with the icon above the **right** part of the wordmark. Never
  centre the icon above the wordmark.
- Dark ground: white wordmark with a cyan "solutions ltd." and the same icon.
- Leave a generous margin around it. Never stretch, rotate, recolour, outline, add effects or shadows, or rearrange it.

## Applied (project lead's decision, 2026-12-27)

- The base colour and main button of the CMS, staff portal and client portal are **Electric Blue** (was `#007AFF`). The
  glass adds light, so `--gl-tint` is given a deeper blue (`0 50 198`) and the button on screen is Electric Blue.
- Tags and statuses: blue is **Optic Blue**, indigo is **Electric Blue**, purple is **Core Purple**, sky is **Sky
  Cyan** (it was almost the same as Optic Blue). Their text uses a darker step of the same colour, because Optic Blue and
  Sky Cyan are too light to read. Green, amber, red and the rest keep their meaning.
- The scales are at the top of `resources/css/cms-glass/01-base.css`.

Not applied: the public pages, and the type steps.
