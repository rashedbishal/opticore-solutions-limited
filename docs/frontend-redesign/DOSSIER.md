# Frontend redesign: dossier

**Read this first in every session.** It records where the redesign stands, what has been
decided, what's open and what to remember. Update it at the end of every iteration.

Last updated: 2026-12-06 (iteration 4).

## Where we are

| Item          | Status                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------- |
| Current phase | Iteration 3 (curtain, jelly morph, new home and services flow), built and awaiting your review      |
| Live sandbox  | `/design-lab` (public but unlisted, `noindex`). Demos: `home`, `liquid-glass` (kept as a reference) |
| Next step     | Review `/design-lab/home` on a real laptop and phone (see the iteration 3 list); send feedback      |
| Storefront    | Untouched. The redesign replaces it only after the theme and the new homepage are approved          |

## How we work

1. **Plans first.** Every plan is approved before building.
2. **Ask, don't assume.** Open questions go to you as multiple-choice options.
3. **Minimal change.** Only what a task needs is changed. The storefront, CMS and backend stay
   untouched until the redesign is promoted.
4. **Few, efficient iterations.** Each iteration ends with screenshots and a review. Feedback
   and decisions are logged below.
5. **Development decisions come from you, not from the designer's briefs.** The briefs are
   used for visual and theme direction only.

## Decisions log

| Date       | Decision                                                                                                                                                                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02 | Design work lives in this repo's Design Lab. The old `video-animation-test` folder is frozen                                                                                                                                                               |
| 2026-12-02 | Design Lab is public but unlisted (no links, not in the sitemap, `noindex`)                                                                                                                                                                                |
| 2026-12-02 | Rendering: **WebGL for all glass**. One shared full-screen canvas draws every glass body                                                                                                                                                                   |
| 2026-12-02 | The renderer uses **plain WebGL2, not three.js**. three.js put the lab's chunk 18 KiB over the CI largest-chunk budget (106 KiB), which would block deploys; the renderer only needs two full-screen shader passes. The storefront bundle is unchanged     |
| 2026-12-02 | Motion: **our own physics core** (soft body + liquid + ripples), no animation library for glass                                                                                                                                                            |
| 2026-12-02 | Text: short labels are drawn inside the glass (they refract and ripple); typed and long text stays real DOM. Labels keep a hidden DOM copy for accessibility                                                                                               |
| 2026-12-02 | Glass refracts only what's in the WebGL scene (backdrop, images, video, other glass). DOM text is laid out so it never needs to sit _under_ glass; where unavoidable, the glass shows a frosted tint                                                       |
| 2026-12-02 | Theme modes: **light and dark** from the start                                                                                                                                                                                                             |
| 2026-12-02 | Colours: **placeholders** until the new brand guide arrives (the new logo is purplish). The palette is tokenised so swapping it is a token edit                                                                                                            |
| 2026-12-02 | Font: SF Pro via the system font stack on Apple devices (its licence forbids self-hosting); **Inter** elsewhere (already self-hosted in this repo)                                                                                                         |
| 2026-12-02 | Iteration 1 builds only what the homepage needs: Button, expanding container, text field. The other components are specified as rules in the guideline and built later                                                                                     |
| 2026-12-02 | Tuning: a live panel in the Design Lab with "Copy values"; approved values go into `tokens.ts`                                                                                                                                                             |
| 2026-12-02 | Homepage layout: studio backdrop with silk (drifts slowly and reacts to the cursor), placeholder logo, placeholder headline, Start Now button at bottom-centre                                                                                             |
| 2026-12-02 | Start flow: clicking Start Now grows a container out of the button with an "Enter your name" field. Submitting shows "Nice to meet you, {name}". Nothing is stored or sent                                                                                 |
| 2026-12-02 | The dossier lives in the repo (this file), linked from `CLAUDE.md`                                                                                                                                                                                         |
| 2026-12-02 | Iteration 2: **jelly glass is the theme.** One material (no water/firm presets); panels that carry content are a firmer jelly (`physics.contentFirmness`). The glass-theme specimen page is removed                                                        |
| 2026-12-02 | **Hover is light only**: rim, cursor light, a glow pool in the liquid. Nothing moves or grows                                                                                                                                                              |
| 2026-12-02 | **Button text is part of the effect**: the label is laid out in the body's rest shape and refracted with it, so it squashes, dents and ripples                                                                                                             |
| 2026-12-02 | **Press physics** from the reference clips: hold sinks a dent and squashes the body wide (sides bulge); release sticks briefly, rebounds taller, and sends waves round the outline (the air-bubble clip). See `theme/physics.md`                           |
| 2026-12-02 | **Hold and drag** any raised jelly; it stretches and trails, then **springs back home** on release. The DOM element moves with the jelly (content and hit area follow)                                                                                     |
| 2026-12-02 | **Tunes**: three ready-made feels chosen by us (Soft, default; Bouncy; Thick), one click each. Sliders are behind "Advanced"                                                                                                                               |
| 2026-12-02 | Adopted from the liquid-glass demo (as theme, not page flow): the panel **dropping in from the top** (project panel) and the **droplet-then-grow** morph (Start flow). The demo page stays as a reference                                                  |
| 2026-12-02 | **Blur behind glass** is a real Gaussian (half- and quarter-resolution passes), set per body: light on buttons (`material.frost`), strong on panels (`material.panelFrost`). Images are drawn in the WebGL scene so the glass bends and blurs them         |
| 2026-12-02 | Homepage: the **logo is formed from hundreds of project images**, sampled from the logo file (`glass-home/content.ts` `LOGO_SRC`; swapping the logo is a one-line change). Scrolling **bursts it into a fly-through galaxy** of projects; it loops forever |
| 2026-12-02 | Clicking a project image opens a **side panel** (title, category, description, "Let's discuss" CTA, which opens the Start flow). Closes with Close, Escape or a click outside                                                                              |
| 2026-12-02 | Start flow: slower (1.5 s expand via a droplet, 1.15 s collapse); logo, headline and button re-centre as it resizes; **a click outside closes it**                                                                                                         |
| 2026-12-02 | **Services live inside the Start flow**: after the name, the container grows full-screen into a scroll story (greeting → "Services" → each service with a line drawing → "Make your sales grow" circle and seedling → reverses → back to the button)       |
| 2026-12-02 | Content is **placeholder** (projects, services, images, seedling instead of the tree video), all in `glass-home/content.ts` and `story/storyArt.ts`                                                                                                        |

## Iteration log

### Iteration 1 (2026-12-02)

Built:

- Glass theme engine in `resources/js/design-lab/glass-theme/` (plain WebGL2, no 3D library):
    - **Tokens:** `tokens.ts`, the one source of truth for every value.
    - **Physics:** `physics/softBody.ts`.
    - **WebGL renderer:** `renderer/`.
    - **React components and light/dark toggle:** `react/`.
- Theme guideline in `docs/frontend-redesign/theme/`.
- Demo pages: `/design-lab/home` (Start flow) and `/design-lab/glass-theme` (specimens).

Verified (headless Chromium, software WebGL):

- Shaders compile; light and dark modes; idle, hover, press, expand and greeting states.
- The CSS fallback with WebGL disabled.

Not verified yet:

- Smoothness on a real GPU. The test machine renders WebGL in software at 1–2 fps, so timing
  could only be judged by reading the code. **First thing to check in review.**
- Phones and tablets, and Safari or Firefox.

Provisional choices, made because the brief didn't cover them. Accept or reject each:

- **Escape** collapses the open container back into the button (standard keyboard behaviour).
- **An empty name** is ignored on submit; no error message.
- **Hover size:** the button grows to 1.2× on hover. Image 2 suggests about 1.3×, but the three
  reference images were framed differently, so the exact value isn't reliable. Tune it.
- **Placeholder headline:** "Clarity, in motion."

### Iteration 2 (2026-12-02)

Feedback addressed: hover without bounce; text inside the effect; jelly press/hold/release from
the three reference clips; drag; ready-made tunes; jelly-only theme; liquid-glass motion
adopted; proper blur; bigger logo made of images; galaxy fly-through with clickable projects;
slower, re-centring Start flow with click-away; services story and "Make your sales grow"; loop.

Built:

- Theme: `tokens.ts` (tunes, `press`, `drag`), `physics/softBody.ts` (dent, release waves, drag
  stretch), `renderer/` (Gaussian blur passes, image tiles, canvas layer, dent and label in the
  shader, DOM follows the jelly), `react/` (drag, tunes panel).
- Homepage `glass-home/`: `HomeDemo.tsx` (hero, loop, wiring), `StartFlow.tsx`,
  `ProjectPanel.tsx`, `galaxy/` (logo sampling, tile atlas, fly-through), `story/` (services
  story and its drawings), `scroll.ts` (wheel/touch/keys drive the scenes), `content.ts`.

Verified in headless Chromium (software WebGL, about 2 fps): hover, hold, drag and spring-back,
burst and flight, tile hover and panel, Start expand, click-away, story stages, exit. Not
verified: smoothness on a real GPU, phones, Safari and Firefox.

Provisional choices (accept or reject):

- The project CTA "Let's discuss" returns to the hero and opens the name step.
- Scrolling is paused while the name step, the story or a project panel is open.
- Service cards have no buttons (GPG has "Learn more"; we have no service pages to link yet).
- The story's Close button and Escape both end the story early.
- In the hero, the logo tiles breathe slightly and shy away from the cursor.

### Iteration 3 (2026-12-06): plan, approved

Feedback items 1-8 from the 2026-12-06 review. Decisions made with you:

| Topic         | Decision                                                                                                                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home          | Static logo (plain image), company name, Start now. Single screen, scrolling does nothing. No galaxy on home                                                                                       |
| Start now     | Opens the services flow directly (droplet-then-grow as before). The separate name step is removed                                                                                                  |
| Flow opening  | Logo as image tiles + greeting + **optional** name field in a glass container. A name personalises the greeting; scrolling continues with a generic one                                            |
| Logo tiles    | Hold the logo shape (no scrambling), tinted and sized from the logo pixels, denser. Loosen into an outline-keeping cloud on scroll, others stream past, then re-form (reference: vadimcarazan.com) |
| Cards         | Holographic by distance: solid when far, see-through (edge glow, scanlines, colour split) as the camera nears and passes through                                                                   |
| Project panel | Fix: Close button below the screen and an unwanted scrollbar, desktop and mobile                                                                                                                   |
| Tree video    | `Garvinpromo.mp4` replaces the seedling; scrubbed by scroll (all-keyframe copy); drawn into the scene layer                                                                                        |
| Sliding text  | Only "Make your" (from left) and "sales grow" (from right)                                                                                                                                         |
| Background    | Pale monochrome pleated curtain, random wind gusts plus the cursor as a breeze (reference image `WhatsApp Image 2026-12-06 at 1.20.55 PM.jpeg`)                                                    |
| Glass         | Colourless; takes colour from nearby scene objects and cursor light. Remove cursor bulb, bottom fill and slosh. Keep **Bouncy only**; remove the tuner                                             |
| Jelly motion  | Hover = mild random wave from the cursor point; click = same, much stronger; drag/stop = soft outline deformation, not a rigid squash                                                              |

Build order: 1+3, then 2, then 4, then 5. Status and results are logged below as each lands.

### Iteration 3 (2026-12-06)

Feedback addressed (items 1-8, plan above): tree video, sliding text, static logo on home,
logo that holds its shape, holographic cards and the project panel bug, new home and services
flow, curtain background, colourless jelly glass and its motion.

Built:

- **Home** (`glass-home/HomeDemo.tsx`): static logo image, headline, Start now. No galaxy, no
  scroll. Start now grows the body straight into the services flow (`StartFlow.tsx`, the name
  step is gone).
- **Services flow** (`story/ServicesStory.tsx`): opens on the logo (as image tiles), a greeting and
  an optional name field in a glass container (a name personalises the greeting and moves on;
  scrolling moves on with "Welcome."). Scrolling then loosens the logo into a cloud that keeps
  its outline while cards stream past, then it re-forms; then Services, the five services,
  "Make your / sales grow" (slide in from the left and right) and the tree video. The story
  shares state with the home through `story/StoryShared.ts` (the home owns the tiles and the
  project panel).
- **Tiles** (`galaxy/Galaxy.ts`, `logoShape.ts`, tile shader): about 2200 logo tiles, each tinted
  from the logo's colour at its spot, hold their cells (only a small bounded loosening). 260 cards
  fly past; each gets a hologram amount from its depth: solid far away, see-through with an edge
  glow, scan lines and a colour split as it nears.
- **Project panel** (`ProjectPanel.tsx`): no scrollbar (the image shrinks to fit), Close and
  "Let's discuss" always on screen. Root cause of the missing Close: see "Points to remember"
  (draw order and the body limit).
- **Tree video:** `public/design-lab/tree-grow.mp4`, an all-keyframe 1280-wide copy of
  `Garvinpromo.mp4` (4.7 MB), loaded as a blob so seeking works on any server (the PHP dev server
  has no range requests). Drawn into the scene layer inside the growing circle, scrubbed by scroll.
- **Curtain** (`BACKDROP_FRAGMENT`): pleated cloth, random gusts, the cursor as a breeze.
- **Glass** (`tokens.ts`, `softBody.ts`, `GlassEngine.ts`, `GLASS_FRAGMENT`): liquid, bulb/pool,
  colour tint and the tuning panel removed; Bouncy kept as the only feel (`JELLY`); edge
  reflection of nearby objects; cursor glints; hover wave, hard click wave and inertial skin lag for
  drag and stop, all randomised. Only a light/dark toggle (`react/ModeToggle.tsx`) remains.

Verified in Chrome with a real GPU (1536x650 window): home, Start now, opening scene, logo
cloud and cards, panel Close and CTA, curtain, tree video drawing, hover/drag rendering, lint,
types, Prettier, build and `perf:bundle-check` all pass. Vitest has 5 failing tests in Career,
Profile and Admin PortfolioSubCategory pages, which this iteration does not touch.

Not verified: the feel of the motion in real time (screenshots only show single frames; judge
hover, click, drag and spring-back by hand), phones, Safari and Firefox, the video's last frames
(the playhead was reached only partly while testing), dark mode with the new glass.

Provisional choices (accept or reject each):

- The home headline stays the placeholder "Clarity, in motion." (you said "company name": say if
  you want the name written out instead).
- The project panel's "Let's discuss" closes the panel and returns the story to its opening scene,
  where the name field is.
- A dark/light toggle stays top right (only the tuner itself was removed).
- Nearby text does **not** yet cast light on the glass; only scene objects (curtain, tiles, logo
  tiles) and the cursor do.
- The tiles' tint blends the logo colour with each project image (72%), so the logo reads as one
  figure.
- Placeholders unchanged: project images, services text, headline.

### Iteration 4 (2026-12-06)

Second round of feedback on iteration 3. Decisions: the jelly wave is a sine wave along the
edge only; its colour comes from refracted and reflected scene colours; the video circle grows a
little then holds (about 60% of the screen height across, my proposal, adjust `maxRadius` in
`ServicesStory.tsx`).

Built:

- **Jelly** (`softBody.ts`, `GlassEngine.ts`, `GLASS_FRAGMENT`, `tokens.ts`): the skin is a wave
  equation on a ring; hover, click and speed changes start random sine `Wave`s. Face ripples, the
  centre dent and the sideways body swing are gone (body springs are critically damped). Waves
  tilt the surface along the edge, so they show as lensing; the label warps only while a wave
  runs. No cursor light, bulb, caustic or spill.
- **Labels** are crisp at rest; `typography.labelSize` 21 to 17 so Close and "Let's discuss" are not
  oversized.
- **Start now** (`StartFlow.tsx`): no droplet. The container grows from its own place to the full
  page (fixed to the viewport while it travels; its slot keeps the page layout). The logo then
  forms slowly (`Galaxy` `form`), then the greeting, then the name field and the hint, all on
  delays. The back animation is unchanged.
- **Cards** (`Galaxy.ts`): the random galaxy is gone. 150 cards are thrown out one by one, each
  from its own tile of the logo, growing as they fly at the camera, larger than before and
  hologram-like near the camera.
- **Video circle and text:** the circle grows from small to a capped size and holds; "Make your" and
  "sales grow" slide from the sides (from top and bottom on narrow screens) and stay dark.
- **Curtain:** much larger, softer folds, slower and subtler sway, fewer thin lines.

Verified in Chrome (real GPU): hover and drag render, the grow-to-page sequence and the logo
forming, cards leaving the logo with the hologram look, the capped video circle with the text
beside it, lint, types, Prettier, build and bundle check.

Not verified: how the waves feel in motion (tune `interaction`, `drag` and `JELLY` in `tokens.ts`),
phones, Safari and Firefox. One frame of huge navy letters was seen once while scrolling between
the last service and "Make your sales grow"; it did not reproduce.

Gotchas found: `npm run build` deletes `public/hot`, so run it only when the dev server is stopped
(or recreate the file), otherwise the page silently loads the old build.

## Open items (waiting on you or the team)

- [ ] New brand guide: colours, logo (purplish), fonts. Then replace the placeholder palette in
      `tokens.ts` and the logo on the homepage.
- [ ] Headline copy for the homepage.
- [x] The tree video is in (iteration 3).
- [ ] Light cast by nearby text onto the glass (not built).
- [ ] Real projects and services from the CMS (Portfolio items, service Categories).
- [ ] Designer review of the material and physics. Feedback goes into the next iteration.
- [ ] Confirm the provisional choices above.

## To-do (next iterations)

- [ ] Tune the material against reference image 1. Idle glass should be clearer, with thicker
      rim refraction.
- [ ] Adaptive ink: text and labels switch between light and dark depending on what's behind
      the glass (a principle from the reference video; not implemented yet).
- [ ] Metaball merging (two bodies joining with a liquid neck), needed for menus and toggles.
- [ ] Slider and toggle thumbs that become magnifying lenses while dragged.
- [ ] The remaining components: nav bar, sidebar, cards, modal, dropdown, toggle, slider,
      floating action controls, image containers and animated navigation. Their rules are in
      `theme/components.md`.
- [ ] Video in the WebGL scene (images are done), for the tree video.
- [ ] Glass on glass: a body refracts the scene, not other bodies in front of it.
- [ ] Performance pass on a real mid-range laptop and phone.
- [ ] Accessibility pass: contrast in both modes, focus, reduced motion and screen readers.

## Points to remember

- **The React Compiler memoises on object identity.** The theme store therefore replaces the
  theme object on every change (`tokens.ts`). Never mutate it in place, or React will miss the
  change.
- **React StrictMode mounts twice in dev.** The engine and bodies must survive
  mount → unmount → mount. For example, label-atlas slots are reclaimed on every mount.
- **The engine writes `style.transform` on draggable bodies** so the DOM follows the jelly.
  Never put your own `transform` on a body element; move a wrapper instead (see the service
  cards and the project panel).
- **An ancestor with `transform` or `filter` traps `position: fixed` children.** The story's
  reveal wrapper is itself fixed for this reason.
- **At most 12 bodies draw at once** (`MAX_BODIES`, was 8); hidden bodies (appear ≈ 0) don't count. Mount glass bodies only while they are near the screen (the story's service cards do): bodies beyond the limit silently don't draw, which hid the project panel's Close button in iteration 2.
- **Draw order:** raised bodies draw first, inset bodies (fields) last; within each group, a
  body nested inside another draws after it (sorted by DOM depth). Without this a button on a
  panel is buried under the panel's glass.
- **A shader compile error switches to the CSS fallback** instead of showing a black screen.
  Check the console for `[glass] shader error`.
- **Lab CSS never adds global rules.** Everything is scoped under `.gl-stage`, and the
  storefront's `app.css` doesn't scan the lab.
- **The reference video** is Apple's Liquid Glass introduction (`Jelly Liquid Glass - Demo.mp4`,
  561 MB, kept in the old `video-animation-test/references/`, not in git). Take principles from
  it, never assets or branding.
- **The three Start-flow reference images** are in `references/home-start-flow/`.
- **Design research** (brand guide PDF, earlier mockup rounds) lives outside the repo in
  `Opticore solutions design research/`. Its `design-phase-plan.md` has the old brand palette,
  which is now being replaced.

## Where things are

| What                        | Where                                                     |
| --------------------------- | --------------------------------------------------------- |
| Theme guideline (rules)     | `docs/frontend-redesign/theme/README.md`                  |
| Theme tokens (values)       | `resources/js/design-lab/glass-theme/tokens.ts`           |
| Physics                     | `resources/js/design-lab/glass-theme/physics/softBody.ts` |
| Renderer and shaders        | `resources/js/design-lab/glass-theme/renderer/`           |
| Components and tuning panel | `resources/js/design-lab/glass-theme/react/`              |
| Homepage demo               | `resources/js/design-lab/glass-home/`                     |
| Placeholder content, logo   | `resources/js/design-lab/glass-home/content.ts`           |
| Designer's briefs (summary) | `theme/README.md`, "Sources"                              |
