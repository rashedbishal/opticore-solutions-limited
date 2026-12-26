# Frontend redesign: dossier

**Read this first in every session.** Where the redesign stands, what has been decided, what's open and what to
remember. Update it at the end of every iteration.

Last updated: 2026-12-26 (new documentation: CMS and new home).

## Where we are

| Item         | Status                                                                                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base         | Rashed's work (2026-12-10 to 2026-12-26): the new home at `/` and the glass CMS. Incomplete; we continue from it.                                                      |
| Theme source | Ported from `OSL_demo/index.html`, now **outdated**. The ported code is the source of truth.                                                                           |
| Public site  | `/` = new home (`resources/js/new-home/`). All other pages at `/old-web/*`, old look.                                                                                  |
| CMS          | Glass theme on every admin, employee portal and client portal page (`resources/js/cms-glass/`). Many UI bugs, to be discussed.                                         |
| Refactor     | Phases 0–2 done (new home and CMS split into modules, verified identical).                                                                                             |
| Docs         | CMS and new home documented (this folder).                                                                                                                             |
| Earlier work | The Design Lab glass (WebGL2 soft-body "jelly") and its docs are archived in [`archive/`](archive/README.md). The code is kept at `/design-lab`; no live page uses it. |
| Next step    | The CMS bug list with you.                                                                                                                                             |

## How we work

1. **Plans first.** Every plan is approved before building.
2. **Ask, don't assume.** Open questions go to you as multiple-choice options.
3. **Minimal change.** Only what a task needs is changed.
4. **Don't change the raw theme.** Fix bugs and remove what doesn't belong; no restyling or retuning.
5. **Few, efficient iterations.** Each ends with a review; feedback and decisions are logged below.

## Documents

| File                                           | Contents                                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`theme/overview.md`](theme/overview.md)       | How the theme is built: the two implementations, the CMS layers, frame pipeline, fallback, accessibility             |
| [`theme/glass-rules.md`](theme/glass-rules.md) | **How an element becomes glass**: class vocabulary, engine selectors, markers, limits. Read before fixing a CMS bug. |
| [`theme/foundations.md`](theme/foundations.md) | Colour, type, shapes, layout, breakpoints, modes                                                                     |
| [`theme/material.md`](theme/material.md)       | The glass material and light (shaders, CSS glass, adaptive dark)                                                     |
| [`theme/motion.md`](theme/motion.md)           | Springs and every animation, with values                                                                             |
| [`theme/components.md`](theme/components.md)   | Every piece, its component and behaviour; the demo comparison                                                        |
| [`theme/new-home.md`](theme/new-home.md)       | The public home: parts, scroll timeline, how parts talk, glass, placeholders                                         |
| [`known-issues.md`](known-issues.md)           | Issues and things that don't belong                                                                                  |

## Decisions log

| Date       | Decision                                                                                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-26 | The colleague's implementation (new home + CMS glass) is the base for further work. It is incomplete.                                                                            |
| 2026-12-26 | The raw theme is kept as it is; only fixes.                                                                                                                                      |
| 2026-12-26 | The old dossier and theme docs are archived in `archive/`; the Design Lab code is kept.                                                                                          |
| 2026-12-26 | The OSL demo is outdated: document from the ported code only.                                                                                                                    |
| 2026-12-26 | `docs/design/glass-parity.md` folded into `theme/components.md` and archived.                                                                                                    |
| 2026-12-26 | Order: CMS docs first, then the new home. Screenshots to be added once a signed-in browser session is available.                                                                 |
| 2026-12-26 | CMS bugs to be discussed in a later session.                                                                                                                                     |
| 2026-12-26 | All redesign work is **frontend only**: no backend changes, no functionality changes; design changes and pure refactors only. The core glass mechanics stay exactly as they are. |

## Iteration log

### Documentation, CMS pass (2026-12-26)

Read `cms-glass/` (engine, shaders, springs, mount, dropdown, sidebar helpers), `cms-glass.css` and the shared CMS
components. Wrote the theme docs and `known-issues.md` from them. No code changed. Not done: screenshots and
in-browser checks (the browser session was waiting at the two-factor screen). Entries marked "verify" in
`known-issues.md` need a browser check.

### Documentation, new home pass (2026-12-26)

Read `new-home/` (engine parts, timeline, markup, CSS) and wrote `theme/new-home.md`; added issues H1–H8 to
`known-issues.md`. No code changed. Assessed the architecture of both implementations; proposal given in chat,
waiting for your decision.

### Refactor phase 0–1: new home (2026-12-26)

Approved: phases 0–2 of the refactor, new home first. Rules: code is only moved, never rewritten; no numbers,
timings or shaders change; frontend only.

- **Phase 0 (new home):** a capture script (Playwright, real GPU, frozen page clock, seeded randomness, wheel
  notches) takes 15 screenshots along the whole scroll timeline at 1440 × 900 (`?off=swarm,reels` to leave out the
  random video parts). Two runs of the original code match at 0.000% on most stops; the noise is the sprout video
  and a pre-existing random black Start Now pill (`known-issues.md` H10). The script lives in the session
  scratchpad; it can be added to `e2e/` if you want it kept.
- **Phase 1:** `engine.js` split into `parts/` (13 parts), `shared.js` (`PHONE`, cleanups) and `clipPool.js`;
  `engine.js` now only starts them in the original order. Checked: every moved function byte-identical to the
  original; no undefined names (ESLint `no-undef`); all parts start; project lint, types and Prettier pass; the
  15 captures match the baselines within the baselines' own noise (Start Now masked).
- Not changed (on purpose): the `window.oc*` globals, `@ts-nocheck`/lint-off in the part files, and the demo's
  unused leftover variables. Content is not yet moved into a config file.
- H6 fixed: SEO tags in `new-home.blade.php` (same wording and structured data as the old home).
- To check in a real browser: the black area under the brand-story curve in the headless captures, and H10.

### Fixes, Reduce Motion and refactor phase 2 (2026-12-26)

- **H9:** Google Tag Manager added to the new home (same deferred loader as the old site), approved.
- **H2:** the placeholder clips and logos downloaded into `public/new-home/clips` and `logos` (8.4 MB); nothing
  loads from third parties now. Origin noted in `public/new-home/PLACEHOLDERS.md`.
- **H10:** not a bug. It only appears under the capture tool's frozen clock; real-clock captures are correct.
  Your Chrome could not show `/` (signed-in admins are redirected to the CMS).
- **Reduce Motion (new home):** only with the system setting on; the CMS's rule. Details in `theme/new-home.md`.
  Without the setting the 15 captures match the baselines (Tag Manager blocked); with it no errors.
- **Phase 2 (CMS):** `cms-glass.css` split into 17 ordered partials in `resources/css/cms-glass/` (their
  concatenation is byte-identical to the original, and the built CSS is identical down to its hash).
  `GlassEngine.ts`'s helpers moved into `resources/js/cms-glass/engine/` (config, shaders, springs, colour, types,
  gl): the class body is byte-identical; the moved helpers are identical apart from Prettier's line wrapping.
  Types, lint, Prettier pass; checked in your Chrome (sections, dashboard, Brands, Add Brand modal): no console errors.
- **Not split further:** the `GlassEngine` class itself (about 2,700 lines). Moving its methods out needs code
  changes (methods turned into functions, `private` removed), not just moves; offered as an option.
- Docs: line references updated to the new files.

### CMS bug list, first batch (2026-12-26)

From your list (decisions in chat):

- **Sections page:** whole card is the link; "Group N" and "Open" removed; tighter padding; equal-height rows so
  the line above the module count is aligned on every card; the entrance animation moved to a wrapper (it used
  to move the glass card itself, against the springs).
- **The six links under the cards** placed by `lib/cmsExtraLinks.ts` (frontend only): Governance gets Locked
  accounts, Actions that need a reason (both mother/full-access only, as their pages require), Changes waiting
  for approval and Recycle bin, as tiles on its page and as sidebar tabs (shown on those pages too). Two-step
  sign-in and Signed-in devices sit in the sidebar's account card for everyone; admins without Governance also get
  Recycle bin and Changes waiting for approval there, so nobody loses a link.
- **Section pages:** arrows removed from the module pills; figure tiles are cards, not capsules.
- **Tables:** one compact row height on every CMS table on desktop (`cms-glass/18-fixes.css`); row action buttons
  32 px.
- **C5** fixed (dialog scrollbar rule scoped to the CMS).
- `e2e/10-new-home-timeline.spec.ts` added (15 snapshots, passes).
- Not done yet: the Brands modal closing glitch (needs the CMS unlocked to see it); the page-built modal rewrite
  (C2); the full traversal of the CMS.

### Merge, modal rewrite and the closing glitch (2026-12-26)

- **Merged Rashed's 8 commits** (CMS home videos, reel captions, phone WebGL limits, no ?debug switches) into the
  split new home: each change carried into its part (`clipPool.js` per-list pools with rolling, `parts/reelCaption.js`
  new, reels, swarm, service icons, modal's lazy lens); every ported function compared to his version token by token.
  Committed and pushed to both remotes (`b371fed8`).
- **Brands modal closing glitch, fixed for every modal:** a glass card inside a modal (the logo drop zone) is a
  sheet of its own; on close it grew with the magnified contents and never faded, so it ballooned out of the
  pane. Its glass now fades with the other pieces inside (`GlassEngine.ts`, the sheet's `uFade`). One line.
- **C2 / C4 done:** the terminal modals are on `CmsModal` with the shared `components/Admin/CmsDialog.tsx`
  (`CmsDialogHead`, `CmsDialogActions`, `CmsPasswordField`, worded red/blue glass buttons): Client, Task,
  Subscription, Meal override, Customer Chat, Order ×2, Transaction ×2, `PendingPaymentsModal`,
  `CurrentOrdersModal` (both now inside `.cms-glass`, via the new `CmsModalFrame`), `CmsSuccessDialog`,
  `DeleteLogFileDialog`; the Offer and Custom email pages' cards are the house panel. Texts, steps, fields and
  handlers unchanged; the eyebrow lines ("Layer 1 of 2") folded into the text.
- Local note: `public/hot` had gone (an earlier scratch build removes it), so the app served an old build; restored.

## Open items

- [x] Document the new home (`theme/new-home.md`).
- [x] Architecture/refactor proposal: phases 0–2 approved, new home first (2026-12-26).
- [x] Phase 0 for the CMS, phase 2 (CMS engine and CSS split).
- [ ] Optional: split the `GlassEngine` class's methods (needs code changes, your decision).
- [ ] Screenshots for `theme/components.md` (needs you to sign in in a Chrome tab).
- [x] CMS bug list: first batch, modal rewrite and the closing glitch.
- [ ] `components/Offer/CreateOfferModal.tsx`: its own slate design, portalled outside `.cms-glass`, steps slide with
      transforms. Needs its own pass.
- [ ] Full CMS traversal for other theme discrepancies.
- [ ] Decisions in `known-issues.md` marked "decide" (the SF Pro licence).

## Points to remember

- **The CMS look depends on class names.** Write CMS markup in the old dark-theme vocabulary (`text-white`,
  `text-zinc-400`, `bg-[#060c1a]`, `border-white/10`, `from-violet-…`); the CSS and the engine turn it into glass.
  See `theme/glass-rules.md`.
- **Never move a glass piece with CSS.** The engine writes `translate`/`scale` every frame. No `transition-all`,
  hover transforms or framer-motion transforms on a glass element; move a wrapper.
- **Modals use `CmsModal`** (or `FormModal`). The engine's exit animation keys off its 0.99-opacity hold.
- **Sticky elements keep CSS glass** (`data-gl-keep`), because a sticky bar would blur the canvas beneath it.
- **`html.cms-gl`** means the WebGL page layer is running. Without it the CSS glass is the whole look; check
  both when fixing something.
- **Running Vitest also deletes `public/hot`** (it loads the Vite config). With the dev server running, recreate
  the file with the dev server's URL or restart `npm run dev`. (Carried over from the old dossier.)
- **React StrictMode mounts twice in dev**: engines must survive mount → unmount → mount (they do: `destroy()`
  untags everything).

## Where things are

| What                              | Where                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CMS glass engine (WebGL, springs) | `resources/js/cms-glass/GlassEngine.ts`, helpers in `cms-glass/engine/`                                                                                                              |
| CMS glass styles                  | `resources/css/cms-glass.css` (imports the partials in `resources/css/cms-glass/`)                                                                                                   |
| Wave artwork                      | `resources/js/cms-glass/waveShaders.js` (engine), `waveBackground.js` (fallback)                                                                                                     |
| Mount, lens filter                | `resources/js/cms-glass/CmsBackground.tsx`                                                                                                                                           |
| Dropdown                          | `resources/js/cms-glass/GlassSelect.tsx`, `jelly.ts`                                                                                                                                 |
| Sidebar motion                    | `resources/js/cms-glass/morphPanel.ts`, `useSelectionPill.ts`, `useSidebarSpill.ts`                                                                                                  |
| Modal motion                      | `resources/js/components/Admin/cmsModalMotion.ts`, `CmsModal.tsx`, `FormModal.tsx`                                                                                                   |
| Icon actions                      | `resources/js/components/Admin/RowActions.tsx`                                                                                                                                       |
| CMS frame                         | `resources/js/components/Layout/AdminLayout.tsx`, `StaffLayout.tsx`                                                                                                                  |
| Client portal frame               | `resources/js/cms-glass/ClientGlass.tsx`                                                                                                                                             |
| New home                          | `resources/js/new-home/` (`engine.js` starts the parts in `parts/`; `shared.js`, `clipPool.js`, `home.css`, `markup.html`), `resources/views/new-home.blade.php`, `public/new-home/` |
| Archived Design Lab docs          | `docs/frontend-redesign/archive/`                                                                                                                                                    |
