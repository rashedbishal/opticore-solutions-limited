# Glass theme: foundations (CMS)

Colour, type, layout and modes, as implemented in
[`resources/css/cms-glass.css`](../../../resources/css/cms-glass.css). Values are the code's own.

## Modes

| Area                               | Mode                                                                                                                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMS (`/admin`) and employee portal | **Light only.** `useCmsLight` removes `dark` from `<html>` while open and restores it on leaving.                                                                                                                                                                                     |
| Client portal                      | Follows the visitor's site theme. Light: waves and WebGL glass (`.cms-glass.client-glass`). Dark: no WebGL, the existing dark page with a CSS dark-glass skin (`.client-glass-dark`, [`cms-glass/07-client-portal.css:7`](../../../resources/css/cms-glass/07-client-portal.css#L7)). |
| Small controls over a dark ground  | Turn **dark** automatically (see [`material.md`](material.md), "Light and dark").                                                                                                                                                                                                     |

## Colour

### Ink (text)

| Token             | Value     | Use                                   |
| ----------------- | --------- | ------------------------------------- |
| `--glass-ink`     | `#1b1d2a` | Main text (also `.cms-glass` `color`) |
| `--glass-ink-2`   | `#3c4054` | Secondary                             |
| `--glass-ink-3`   | `#5b6076` | Muted                                 |
| `--glass-ink-4`   | `#7a7f95` | Faint, placeholders in mapped fields  |
| controls          | `#151a28` | Button and field text                 |
| field placeholder | `#565773` |                                       |
| dark control text | `#f3f4f8` | A control that turned dark            |

### Surfaces

| Token                                       | Value                                                               |
| ------------------------------------------- | ------------------------------------------------------------------- |
| Page background (under the waves; fallback) | `#e2e3eb`; waves fallback gradient `#efeef2 → #d3d6e2`              |
| `--glass-fill`                              | `rgba(255,255,255,0.34)`                                            |
| `--glass-fill-hover`                        | `rgba(255,255,255,0.5)`                                             |
| `--glass-rim`                               | `rgba(255,255,255,0.78)`                                            |
| `--glass-shadow`                            | `0 10px 30px rgba(110,116,145,.2), 0 2px 6px rgba(110,116,145,.12)` |

### Accent and tints

The CMS's base colour is the brand's **Electric Blue** (it was Apple's system blue until 2026-12-27). Every `violet-*` Tailwind colour inside
`.cms-glass` is remapped to one blue scale ([`cms-glass/01-base.css:31`](../../../resources/css/cms-glass/01-base.css#L31)):

| Step | 50        | 100       | 200       | 300       | 400       | 500       | **600**       | 700       | 800       | 900       | 950       |
| ---- | --------- | --------- | --------- | --------- | --------- | --------- | ------------- | --------- | --------- | --------- | --------- |
| Hex  | `#eef2fd` | `#dce5fb` | `#b9caf7` | `#8fa9f0` | `#5c80e8` | `#3a65e0` | **`#2452d9`** | `#1c43b8` | `#173794` | `#122a70` | `#0b1a48` |

`--cms-accent: #2452d9`. Focus ring: `1px solid rgba(36,82,217,.7)`, offset 1 px.

**Tint only two things** ([`cms-glass/15-tint.css:1`](../../../resources/css/cms-glass/15-tint.css#L1)):

| Action                           | Tint                                       | Without WebGL                                          |
| -------------------------------- | ------------------------------------------ | ------------------------------------------------------ |
| Primary (Save, Add, main action) | `0 50 198` (seen as `#2452d9`), white text | gradient `rgba(92,128,232,.92) → rgba(36,82,217,.82)`  |
| Destructive (Delete)             | `255 56 60` (`#FF383C`), white text        | gradient `rgba(255,100,104,.94) → rgba(255,56,60,.88)` |
| Delete icon in a table row       | icon `#ff383c` (`data-tone="danger"`)      | same                                                   |
| Add / Save icon                  | icon `#2452d9` (`data-tone="accent"`)      | same                                                   |

### Status chips

`StatusChip` / `.cms-chip` ([`cms-glass/11-shell.css:453`](../../../resources/css/cms-glass/11-shell.css#L453)). Pill, 11.5 px,
weight 600, capitalised, with a dot. `statusTone()` in
[`StatusChip.tsx`](../../../resources/js/components/UI/StatusChip.tsx) maps a status word to a tone:

| Tone  | Meaning        | Text      | Fill        | Border      |
| ----- | -------------- | --------- | ----------- | ----------- |
| green | done, approved | `#0b7a4b` | emerald 14% | emerald 32% |
| amber | waiting        | `#95590a` | amber 16%   | amber 34%   |
| red   | late, failed   | `#b3242d` | red 13%     | red 30%     |
| blue  | in progress    | `#0a6590` | blue 14%    | blue 30%    |
| gray  | anything else  | `#4b5263` | slate 13%   | slate 28%   |

### Sidebar

Deep navy glass with light text, `#e6eaff` ([`cms-glass/11-shell.css:8`](../../../resources/css/cms-glass/11-shell.css#L8)):
two blue radial glows over `rgba(13,20,56,.94) → rgba(9,14,40,.96) → rgba(14,12,52,.95)`, `blur(26px) saturate(1.5)`.
It is CSS glass, not WebGL (`data-gl-skip`).

## Type

- **SF Pro Display is the only CMS font**, forced on every element under `html.cms-glass-root` with `!important`.
  Fallbacks: `-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif`. It is **self-hosted** from
  `public/fonts/sf-pro/` (9 files: regular, medium, bold covering 600–900, and six italics). See
  [`known-issues.md`](../known-issues.md) about the licence.
- Sizes ([`cms-glass/11-shell.css:192`](../../../resources/css/cms-glass/11-shell.css#L192), [`cms-glass/12-type.css:1`](../../../resources/css/cms-glass/12-type.css#L1)):

| Element (inside `main`)                                  | Size                                                                           | Weight |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ | ------ |
| `h1`                                                     | `clamp(1.4rem, 1.05rem + 1.1vw, 1.85rem)`, line-height 1.15, tracking −0.012em | 700    |
| `h2`                                                     | 1.0625rem                                                                      | 650    |
| `h3`                                                     | 0.9375rem                                                                      | 650    |
| `label.block`                                            | 0.8125rem                                                                      | 600    |
| field text                                               | 15 px                                                                          |        |
| validation text (`text-red-*`/`text-rose-*` + `text-xs`) | 0.78rem                                                                        | 500    |
| status chip                                              | 11.5 px                                                                        | 600    |

## Shapes

| Piece                       | Radius                                      | Height                                                    |
| --------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| Button, pill link           | 999 px (capsule)                            | min 40 px                                                 |
| Icon-only button            | circle                                      | 40 px (`AddAction`), 44 px (`SaveAction`, `CancelAction`) |
| Text field, text area       | 12 px (rounded rectangle, not a capsule)    | min 40 px                                                 |
| Search field                | 999 px                                      |                                                           |
| Sidebar selection pill      | 12 px                                       | 40 px                                                     |
| Modal on a phone (≤ 640 px) | 28 px                                       |                                                           |
| Cards, panels               | whatever the page's `rounded-*` class gives |                                                           |

## Layout and breakpoints

| Width     | Behaviour                                                                                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ≥ 1024 px | Sidebar beside the content (`lg:w-64`). Stat tiles 4 across.                                                                                                                                          |
| ≤ 1023 px | Tables scroll inside their glass card instead of being clipped. Stat tiles 2 across.                                                                                                                  |
| ≤ 767 px  | Rows of controls wrap; forms one field per row; **each table row becomes a card** (`ResponsiveTables` copies header text into `data-label`; opt out with `data-cards="off"`); number tiles 2 per row. |
| ≤ 640 px  | Modals get 28 px corners.                                                                                                                                                                             |

The page header ([`cms-glass/11-shell.css:192`](../../../resources/css/cms-glass/11-shell.css#L192)): a `div` whose first child is
an `h1` followed by actions becomes a wrapping flex row (title left, actions right). (The icon
and sentence that stood above the title were removed on 2026-12-27 as unnecessary.) Long text and wide content never push the page sideways
(`overflow-x: clip` on `html`, `body`, `#app`).

The top bar is sticky, so it keeps CSS glass. Under it, a **scroll edge** (`.cms-scroll-edge`) fades content into the
background once something has scrolled beneath.
