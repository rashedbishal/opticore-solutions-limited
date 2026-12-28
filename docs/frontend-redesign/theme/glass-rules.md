# Glass theme: how an element becomes glass (CMS)

The CMS pages were written for the old **dark** CMS and were not rewritten for the glass theme. Instead, two
things act on their existing markup from outside:

1. **`cms-glass.css`** converts the dark-theme classes to the light glass look.
2. **`GlassEngine.scan()`** finds elements by their classes and tags and turns them into WebGL glass.

So **the classes a page uses decide how it looks and behaves.** Most CMS UI bugs come from markup that doesn't
fit these rules. Read this before fixing one.

## 1. The authoring vocabulary

Write CMS markup in the **old dark-theme classes**. The CSS maps them (all scoped to `.cms-glass`):

| Write                                                                                                                     | Becomes                                                              | CSS                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `text-white`, `text-zinc-100/200`, `text-slate-200`                                                                       | `--glass-ink` `#1b1d2a`                                              | [`cms-glass/02-ink.css:12`](../../../resources/css/cms-glass/02-ink.css#L12)           |
| `text-zinc-300`, `text-slate-300`                                                                                         | `--glass-ink-2` `#3c4054`                                            |                                                                                        |
| `text-zinc-400/500`, `text-slate-400/500`, `text-white/55`, `/65`                                                         | `--glass-ink-3` `#5b6076`                                            |                                                                                        |
| `text-zinc-600/700`, `text-slate-600`, `text-white/40`, `/30`, `/25`, `/18`                                               | `--glass-ink-4` `#7a7f95`                                            |                                                                                        |
| `bg-[#060c1a]`, `bg-[#0a1224]`, any `bg-[#0…]` / `bg-[#1…]`                                                               | frosted fill `rgba(255,255,255,.34)` + `blur(18px) saturate(1.25)`   | [`cms-glass/02-ink.css:256`](../../../resources/css/cms-glass/02-ink.css#L256)         |
| `bg-white/…`, `bg-black/…`, `bg-zinc-800/900`                                                                             | `--glass-fill`                                                       |                                                                                        |
| `border-white/…`, `border-violet-…`, `border-cyan-…`                                                                      | `--glass-rim` `rgba(255,255,255,.78)`                                |                                                                                        |
| `text-{colour}-200…500` (cyan, violet, emerald, amber, rose, red, blue, indigo, purple, orange, sky, yellow, green, pink) | the same colour at **700**                                           |                                                                                        |
| `text-{colour}-50/100`                                                                                                    | the same colour at **800**                                           | [`cms-glass/04-buttons.css:183`](../../../resources/css/cms-glass/04-buttons.css#L183) |
| `violet-*` (any utility)                                                                                                  | **Electric Blue** scale (`-600` = `#2452d9`)                         | [`cms-glass/01-base.css:31`](../../../resources/css/cms-glass/01-base.css#L31)         |
| a button or pill link with `from-violet/cyan/indigo/blue/purple/emerald/teal-…`                                           | **blue tinted glass** (`--gl-tint: 0 122 255`), white text           | [`cms-glass/15-tint.css:1`](../../../resources/css/cms-glass/15-tint.css#L1)           |
| a button or pill link with `from-red-…` / `from-rose-…`                                                                   | **red tinted glass** (`--gl-tint: 255 56 60`, `#FF383C`), white text |                                                                                        |
| a button with `red-` / `rose-` anywhere in its classes                                                                    | red-700 text, red glow on hover                                      | [`cms-glass/04-buttons.css:162`](../../../resources/css/cms-glass/04-buttons.css#L162) |

A colour class missing from these lists keeps its Tailwind value. A dark background outside the list (say
`bg-slate-900`) stays dark on the light glass. Checked on 2026-12-26: the CMS pages currently use none of those, so
the vocabulary is consistent today. Keep it that way.

## 2. What the engine turns into glass

Selectors in [`engine/config.ts`](../../../resources/js/cms-glass/engine/config.ts#L4):

| Group           | Matches                                                                                                                                | Becomes                                                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CONTROLS`      | `button`; `a[data-icon]`; `a` with `rounded` **and** `px-` **and** `py-` in its class; `[role=button]`; text-like `input`s; `textarea` | **control** (`ctl`): button shader                                                                                                         |
| `PANELS`        | class contains `bg-[#0`, `bg-[#1`, `bg-white/`, `bg-black/`, `bg-zinc-8`, `bg-zinc-9`                                                  | **panel**                                                                                                                                  |
| `GENERIC`       | `[data-gl-sheet]`; `rounded-lg/xl/2xl/3xl/[2rem]` **with** `border`; `.neo-panel`, `.neo-panel-elevated`                               | **panel**, only if at least **140 × 64 px**                                                                                                |
| plain `a[href]` | a link not matched above                                                                                                               | **control** if it stands alone: not `display: inline`, at least 24 × 20 px, under 64 px tall, and has padding or a radius of at least 2 px |

**Never glass:** `SKIP` (`[role=switch]`, `[role=checkbox]`, checkboxes, radios, `[role=option]`, `[data-plain]`,
`.gs-option`, `.gs-pill`, `.gs-goo-on`, `[data-gl-skip]`); table parts (`tr td th thead tbody tfoot table caption`);
anything inside an `svg` or the wave background; anything smaller than 6 × 6 px, `display: none` or
`visibility: hidden`.

**Kept as CSS glass:** anything `position: sticky` (it is tagged `data-gl-keep`) and everything inside it.
A sticky bar blurs what scrolls under it, which would also blur WebGL glass drawn beneath.

### Control or sheet?

- **Draggable control:** a `ctl` that is a `button`, `a` or `[role=button]`. It can be pressed and dragged (button
  physics). Fields are controls too, but are not draggable: they only light up.
- **Sheet:** a panel that is at least 140 × 64 px, **not** nearly full-page (over 92% of the width and 70% of the
  height), **not** `fixed`/`sticky`. Or any element with `data-gl-sheet`. Sheets get the card physics: press
  anywhere, rubber-band drag, jelly release.
- **In a modal (overlay layer):** `[role=dialog]`/`[aria-modal=true]`, or any panel at least 260 × 120 px, is a
  sheet. Full-screen backdrops (over 95% of the screen) are skipped.

Pressing a control **inside** a sheet (button, link, input, label, `summary`, contenteditable) or its scrollbar
does not drag the sheet.

### What counts as "in a modal"

`MODAL` = `[role=dialog]`, `[aria-modal=true]`, `.fixed.inset-0`, `.gs-pills`, `.gs-sheet`. Elements inside these
are left to the **overlay layer**. All others go to the page layer.

## 3. Markers you can use

| Attribute                         | Effect                                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `data-gl-sheet`                   | Force card (sheet) physics on an element. `SheetCard` sets it.                                            |
| `data-gl-skip`                    | Never glass (the sidebar uses it; also a list row whose only background is a hover colour).                                              |
| `data-plain`                      | Never glass, and none of the CSS glass button styles or tints.                                            |
| `data-icon`                       | Icon-only control: a true circle (`aspect-ratio: 1`, no padding or min size), and makes an `a` a control. |
| `data-tone="accent"` / `"danger"` | Icon colour `#2452d9` / `#ff383c` (the Add/Save and Delete icons).                                        |
| `data-tiles`                      | A row of stat tiles: 4 across on desktop, 2 on tablet and phone, equal heights.                           |
| `data-cards="off"`                | Keep a table as a table on phones (normally each row becomes a card).                                     |
| `data-gl-keep`                    | Keep CSS glass for this element and its contents (set automatically on sticky elements).                  |

Set by the engine (don't write these yourself): `data-gl`, `data-gl-ov`, `data-gl-dark`, `data-gl-lift`,
`data-gl-lift-pos`.

## 4. What the engine does to a tagged element

- Inline `!important` styles: `background: transparent`, `box-shadow: none`, `backdrop-filter: none`. The element's
  own border is made transparent (`html.cms-gl [data-gl]`); its `::before`/`::after` are hidden. **The canvas draws
  the rim and fill instead.**
- While it moves: inline `translate`, `scale`, `z-index` (40 reacting, 45 held), `will-change`. On a held card, also
  `filter`, `mask-image` and a frosted background, and its wrappers are raised (`position: relative; z-index: 45`)
  up to `<main>`.
- CSS transitions on `translate`/`scale` are switched off for glass pieces (only colour and opacity fade), and CSS
  hover/active transforms are disabled. **Don't add a CSS `transform`, `transition-all` or a framer-motion
  transform to a glass piece:** it fights the springs.
- It re-scans 150 ms after any DOM change in the page (300 ms while something is held). A newly added modal is
  scanned at once, so it can animate in.

## 5. Limits

- **260 elements** at most per layer (`MAX_ELEMENTS`). Later ones in DOM order silently keep their CSS glass.
- **6 lens passes** per frame. Only the first 6 pieces with something underneath get the magnified view of it.
- Only rounded boxes. The shape comes from `border-top-left-radius`; other corners are assumed the same.
- Scrolling parents clip the glass (any ancestor with `overflow: auto/scroll/hidden/clip`).
- The lens redraws page **text, SVG icons and coloured areas**. It doesn't redraw photos or CSS gradients.
