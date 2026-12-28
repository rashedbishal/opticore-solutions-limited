# Glass theme: overview

How the live glass theme is built. Written from the code on 2026-12-26. The theme came from an external demo
(`OSL_demo/index.html`), which is now outdated: **the code is the source of truth**, not the demo.

Rule for all work: **the raw theme is not to be changed.** Fix bugs and remove what doesn't belong; don't
restyle or retune.

## Two implementations

|                 | Public home                                                                                                           | CMS, employee portal, client portal                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Code            | [`resources/js/new-home/`](../../../resources/js/new-home/)                                                           | [`resources/js/cms-glass/`](../../../resources/js/cms-glass/) + [`resources/css/cms-glass.css`](../../../resources/css/cms-glass.css) |
| Served at       | `/` (its own Blade shell `new-home.blade.php` and Vite entry `new-home/main.tsx`)                                     | `/admin/*` (`AdminLayout`), the employee portal (`StaffLayout`), client portal pages (`clientLayout`)                                 |
| How it was made | The demo copied over unchanged: static HTML plus the demo's scripts, now one module per part (`engine.js` + `parts/`) | Adapted: the demo's button and modal glass rebuilt as one WebGL layer laid over the existing React pages                              |
| Docs            | `new-home.md` (to be written, second pass)                                                                            | This folder                                                                                                                           |

The rest of the public website (about, blogs, portfolio, services, hire-us, etc.) lives at `/old-web/*` with the
old look. Nothing there uses the glass theme.

The two implementations share no code. The wave background exists twice:
`cms-glass/waveBackground.js` (fallback only) and in `new-home/parts/waveBackground.js`.

## CMS: the pieces

| Part             | File                                                                                                                                                                | What it does                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Glass layer      | [`GlassEngine.ts`](../../../resources/js/cms-glass/GlassEngine.ts)                                                                                                  | One WebGL canvas under the page. Draws the moving wave background and, in the same pass, the glass of every button, field, card, table panel and modal. Runs the springs that move them.                                                                                      |
| Engine helpers   | [`engine/`](../../../resources/js/cms-glass/engine/)                                                                                                                | Moved out of `GlassEngine.ts` unchanged on 2026-12-26: `config.ts` (what becomes glass, limits), `shaders.ts` (button, sheet, blur and wave-copy shaders), `springs.ts`, `colour.ts` (brightness and opacity of CSS colours and media), `types.ts`, `gl.ts` (shader compile). |
| Mount            | [`CmsBackground.tsx`](../../../resources/js/cms-glass/CmsBackground.tsx)                                                                                            | Starts two engines: the **page layer** (under the page) and the **overlay layer** (a transparent canvas above everything, for modals). Also adds the SVG lens filter used by pressed checkboxes. Imports `cms-glass.css`.                                                     |
| Styles           | [`cms-glass.css`](../../../resources/css/cms-glass.css) → [`cms-glass/`](../../../resources/css/cms-glass/) (17 ordered partials, imported in their original order) | Converts the pages' old dark-theme classes into the light glass look, styles controls as CSS glass (used inside modals and as the fallback), and holds the layout shell (sidebar, header, phone layout).                                                                      |
| Light only       | [`useCmsLight.ts`](../../../resources/js/cms-glass/useCmsLight.ts)                                                                                                  | Removes `dark` from `<html>` while a CMS screen is open and puts it back afterwards. Adds `cms-glass-root`. Feeds `--mx`/`--my` (pointer position) to buttons for the CSS hover light.                                                                                        |
| Dropdown         | [`GlassSelect.tsx`](../../../resources/js/cms-glass/GlassSelect.tsx)                                                                                                | Drop-in replacement for `<select>` (77 files use it). Field melts into a drop that swells into a frosted panel of options.                                                                                                                                                    |
| Dropdown motion  | [`useGlassDrop.ts`](../../../resources/js/cms-glass/useGlassDrop.ts) | How a dropdown or picker comes out of its field and goes back. |
| Date picker      | [`GlassDate.tsx`](../../../resources/js/cms-glass/GlassDate.tsx) | Drop-in replacement for `<input type="date">` (also month, time, datetime-local). |
| Quiet buttons    | [`buttons.ts`](../../../resources/js/cms-glass/buttons.ts) | `QUIET`, `QUIET_SMALL`, `QUIET_DANGER`: the capsule shape for secondary buttons and links. |
| Glass physics    | [`engine/physics.ts`](../../../resources/js/cms-glass/engine/physics.ts) | How far, how fast and how much each size of piece moves. |
| Panel morph      | [`morphPanel.ts`](../../../resources/js/cms-glass/morphPanel.ts)                                                                                                    | A panel grows out of the button that opened it and folds back into it (the sidebar).                                                                                                                                                                                          |
| Sidebar pill     | [`useSelectionPill.ts`](../../../resources/js/cms-glass/useSelectionPill.ts)                                                                                        | The selected sidebar item is one glass pill that travels between items.                                                                                                                                                                                                       |
| Sidebar spill    | [`useSidebarSpill.ts`](../../../resources/js/cms-glass/useSidebarSpill.ts)                                                                                          | Colour from nearby content spills onto the sidebar's surface and shadow.                                                                                                                                                                                                      |
| Client portal    | [`ClientGlass.tsx`](../../../resources/js/cms-glass/ClientGlass.tsx)                                                                                                | Light theme: waves and glass scoped to the page content (site header and footer untouched). Dark theme: no WebGL, a CSS dark-glass look (`.client-glass-dark`).                                                                                                               |
| Security pages   | [`securityLayout.tsx`](../../../resources/js/cms-glass/securityLayout.tsx)                                                                                          | Puts the shared security screens in the admin or employee frame, by the `cmsFrame` prop.                                                                                                                                                                                      |

Components built on top: see [`components.md`](components.md).

## CMS: how a frame is drawn

Per animation frame ([`GlassEngine.ts` `draw()`](../../../resources/js/cms-glass/GlassEngine.ts#L2302)):

1. **Waves** are drawn into an offscreen texture at 0.6× the canvas size (`WAVE_SCALE`), then stretched to the
   screen.
2. If any card ("sheet") is on the page, the waves are blurred twice more (¼ then ¹⁄₁₆ size) for the card glass.
3. The page's text, icons and coloured areas are read as marks (`refreshMarks`), for the lens of a piece that lies over them.
4. Each glass element is drawn as a quad around its box, back to front: pieces at rest, then reacting pieces, then
   the held piece last (`paintOrder`). Buttons and fields use the **button shader**; cards, tables and modals use
   the **sheet shader** (see [`material.md`](material.md)).
5. Up to 6 pieces per frame also get a **lens** pass that redraws what is under them, magnified (`lensBudget`).

The element's own text stays real DOM on top of the canvas. The engine makes the element's background transparent
(inline `!important`) so the canvas shows through.

**Speed:** device pixel ratio is capped at `min(dpr, 1.5, √(2.6M / (w × h)))`, and lowered further by `keepPace()` on
a computer that cannot keep up. The glass canvas lies on the page (`.cms-glass-layer`, 140 px taller than the screen
at both ends) and scrolls with it, so glass and text never come apart, even when a frame is late. The page is not read in
the middle of a scroll. Measure a change with
`e2e/audit/scroll.mjs`. When nothing is touched or moving
for 800 ms, frames are drawn at half rate. Nothing is drawn while the tab is hidden.

## CMS: the two layers

|                     | Page layer                                                 | Overlay layer                                                                                                              |
| ------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Canvas              | Waves: `.cms-wave-bg canvas`, fixed. Glass: `.cms-glass-layer canvas`, moves with the page. Both under the page | `.cms-glass-overlay`, fixed, `z-index: 2147483001`, `pointer-events: none`, above everything but dropdowns and pickers                               |
| Draws               | Waves + glass for everything **not** in a modal            | Only the **edges** (rim, gloss, touch light) of pieces **inside** a modal; the modal body keeps its CSS glass and CSS blur |
| Marks elements with | `data-gl="ctl"` / `data-gl="panel"`                        | `data-gl-ov="ctl"` / `data-gl-ov="panel"`                                                                                  |
| Started when        | always (client portal: scoped to `.cms-glass`, no overlay) | CMS and employee portal only                                                                                               |

When two dialogs are open (a confirmation over a form), only the top one is drawn on the overlay. The one beneath
keeps CSS glass so the top dialog's backdrop blurs it with the page.

## When WebGL is missing or fails

- `GlassEngine.create()` returns `null` if there is no WebGL context or a shader fails to compile. `CmsBackground`
  then replaces the canvas and runs the plain demo waves (`waveBackground.js`); every control keeps its **CSS
  glass** from `cms-glass.css`. The CSS is written so that this fallback looks complete.
- `html.cms-gl` is set only while the page layer runs. CSS that hands control to the engine is gated on it.
- A lost WebGL context stops drawing. When the context comes back, **the page reloads**.

## Accessibility settings

Read live from the system (`prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`), in both
the engine and the CSS:

| Setting             | Effect                                                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reduce Motion       | No springs, squash, stretch or growth (all set to 0 each frame). Light still reacts to touch. Waves slow to 0.35× (normal 1.8×). Panel morph and sidebar pill jump at once. |
| Reduce Transparency | Frostier glass: more white mixed in (+0.5 to 0.55), 3.4× frost blur on buttons, no lens pass.                                                                               |
| Increase Contrast   | More white in the glass, a crisp dark outline at the rim, white text on tinted buttons.                                                                                     |
