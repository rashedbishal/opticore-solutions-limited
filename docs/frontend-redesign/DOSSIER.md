# Frontend redesign: dossier

**Read this first in every session.** It records where the redesign stands, what has been
decided, what's open and what to remember. Update it at the end of every iteration.

Last updated: 2026-12-10 (scroll limit on the glass).

## Where we are

| Item          | Status                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------ |
| Current phase | Droplet glass on the homepage, awaiting your review                                              |
| Live sandbox  | `/design-lab` (public but unlisted, `noindex`). Demos: `home`, `glass-specimens`, `liquid-glass` |
| Next step     | Try `/design-lab/home`; decide how much the service cards should stretch when dragged            |
| Storefront    | Untouched. The redesign replaces it only after the theme and the new homepage are approved       |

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

### Iteration 5 (2026-12-07): plan, approved

Feedback: jelly still wrong; logo cards don't come out of the logo and are too dense; service
cards vanish; the tree circle should fill the screen and not reverse.

Decisions made with you:

| Topic           | Decision                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------- |
| Jelly look      | Outline waves (W/U) plus ripple rings on the face. No liquid or glow. Supersedes "edge only" |
| Jelly timing    | Parked until you have made an AI reference clip                                              |
| Logo flow       | The real logo cut into about 40 fragments; 3-4 come forward at a time until none are left    |
| Services        | Fix the bug; each card holds longer; scrolling stays free (no snapping)                      |
| Tree circle     | Video grows as now, then holds its size while the window opens to full screen. No reverse    |
| Text over video | Secondary colour: Prussian Blue `#092149`                                                    |
| Close button    | Move it so the "Design Lab" link no longer covers it                                         |

Build order: A, B, C, then D.

**A. Service cards (bug).** Cause: iteration 4 raised body damping, which made the area spring of
content panels (`contentFirmness`) numerically unstable at 120 Hz. The panel's size runs away
(`scale(3.4e38)`), so it disappears. This affects every `GlassPanel`, including the name box.

- `physics/softBody.ts`: area damping becomes critical damping (`2 * sqrt(areaK * mass)`).
  Buttons are practically unchanged (80 to 78).
- `story/ServicesStory.tsx`: each service gets about 2000 px of scroll (now about 950), of which
  about 1500 px is at rest. Other scenes keep their current scroll distances.
- Add one Vitest test: a content panel's size stays finite and settles.

**B. Close button.** `story/ServicesStory.tsx`: move it below the "Design Lab" link.

**C. Tree circle** (`story/ServicesStory.tsx`, `story/storyArt.ts`, `tokens.ts`).

- Phase 1 as now: circle and video grow together to the current cap.
- Phase 2: the video holds that size; the window opens until it covers the screen. Outside the
  video frame, its pale grey background is extended with soft edges. Risk: the extended area is
  smooth, without the snow texture. To be judged from a screenshot.
- Remove the reverse phase and the automatic exit. Further scrolling stays on the full scene;
  scrolling up goes back. Close returns home.
- Escape also returns home (an earlier note says it does, but the code has no such handler).
- "Make your / sales grow" turn `#092149` as the window reaches them (new `secondary` palette
  token). Note: in light mode the current text is `#16265e`, so the change will be hard to see.

**D. Logo fragments** (`galaxy/logoShape.ts`, `galaxy/Galaxy.ts`, tile shaders and `drawTiles` in
`renderer/`, `HomeDemo.tsx`, `story/ServicesStory.tsx`).

- The logo is cut into about 40 irregular fragments (same cut on every visit). Assembled, it
  looks like the logo file. The fragments fly in to form it, as the tiles do now.
- On scroll, 3-4 fragments leave from their own places, come forward and turn into project cards,
  then pass the camera. The next group follows, so no more than about 4 are on screen.
- Cards are capped in size and stay nearer the middle.
- The logo does not re-form. When it is used up, "Services" follows. Scrolling up reassembles it.
- About 500 px of scroll per group (about 5500 px in total, now about 2000).
- Clicking a card still opens the project panel.
- Replaces the 2200 tinted tiles and the "loosen into a cloud" behaviour of iteration 3.

**Jelly (parked): findings for when the clip arrives.**

- The 64 skin points are spaced by angle from the centre. On a 320 x 80 pill, 16 of the roughly
  27 points on each long side sit in the middle quarter of the width, so motion bunches there.
  Space them by distance along the outline instead.
- Each touch drives one narrow bump. W/U shapes need wider, multi-lobe wave shapes.
- Face ripples need to return (removed in iteration 4). Whether hover also ripples is open.
- A tuning page with sliders for the button was offered; decide when the clip arrives.
- Save clips in `references/`.

**Checks before handing over:** lint, types, Prettier, Vitest, build and bundle check; screenshots
of each scene. Also check for a lost WebGL context after Start now: seen while investigating in
two headless setups (OpenGL, SwiftShader), not with Vulkan; unknown in a normal browser.

### Iteration 5 (2026-12-07): built, awaiting your review

Built (A to D of the plan above):

- **A. Service cards:** area damping is exactly critical (`softBody.ts`), with a test
  (`resources/js/__tests__/DesignLab/softBody.test.ts`; it fails without the fix). Each service has
  2000 px of scroll (`SERVICE_PX`). The timeline in `ServicesStory.tsx` is now written in scroll px.
- **B. Close** sits below the "Design Lab" link. On narrow screens it hides while a project panel
  is open, so it doesn't cover the panel.
- **C. Tree circle:** opens to the whole screen and stays; no reverse, no automatic exit; Escape
  added; words turn `palette.*.secondary`. The surround is the video's own background colours
  (`TREE_BACKGROUND` in `storyArt.ts`; re-measure if the video changes) with the frame's edges
  faded into it. This replaces a first attempt (stretched edge pixels) that left visible smears.
- **D. Logo:** `logoShape.ts` cuts the logo file into 40 fragments; `Galaxy.ts` sends them out in
  11 groups of 3-4 (`GROUPS`, `GROUP_PX`, `CARD_HALF`, `LANES` are the values to tune).

Verified in headless Chromium on the machine's GPU (Vulkan), 1536 x 700 and 390 x 780: assembled
logo, fragments turning into cards, card click and panel, service cards staying, circle opening,
holding and scrolling back, text colour, Escape. Types, lint, Prettier, build and bundle check pass.
Vitest: the same 5 tests fail as in iteration 3 (Career, Profile, PortfolioSubCategory).

Not verified: how it feels in motion, a normal (headed) browser, real phones, Safari, Firefox,
dark mode. With headless OpenGL and SwiftShader the WebGL context was lost after Start now
(seen before this iteration's changes).

**Start button collapse (found, then approved and fixed):** after Close or Escape the button
sometimes stayed full-screen sized (3 of about 9 headless runs), because the grow animation
(`fill: 'forwards'`) was never cancelled. `StartFlow.tsx` now cancels it when the collapse
finishes: 12 correct runs of 12.

### Iteration 6 (2026-12-07): review feedback and plan, approved

- **Logo:** go back to the logo made of many small images (iteration 4 look), not cut fragments.
  Keep real pieces of the logo coming forward, as a continuous flow (not batches), with fewer at
  once. Each flies fully past the viewport, as if the camera moves through them, strictly along
  the line from the logo's centre through the place it left.
- **Tree text:** in light mode the words should visibly change, to the colour they have in dark
  mode (white).
- **Jelly:** you will make a clip from the designer's reference. The wave looks good on the small
  Close button. From the code: the same 14 px click wave is about 32% of its height (18% on Start);
  content panels divide it by `contentFirmness` (2.6); the name box takes no hover or click at all.

Decisions: the logo of about 2200 small images is used up as images leave; 3-4 on screen; the
logo glides to the screen's centre to fly; light-mode words turn white with a soft shadow.

Build:

- **Logo:** restore the iteration 4 mosaic (`logoShape.ts` and the tile tint in the shader, as
  committed); drop the cut fragments.
- **Glide:** as the greeting fades, the logo moves to the screen's centre, before images leave.
- **Flow:** 36 images (one per project) leave one after another, evenly (about every 150 px of
  scroll), 3-4 on screen. Each starts as its own small tile and takes about 60 neighbouring tiles,
  which fade away, so the logo is gone with the last one.
- **3D flight:** true perspective from the logo's centre. Position and size grow together along
  the line from the centre through the starting spot, until the card is completely off screen. No
  early fade. Images are not picked from the very centre, where they would only fill the screen.
- **Length:** about 6000 px of scroll (now 5540). Scrolling back reassembles the logo. Clicking a
  card still opens its panel.
- **Text:** in light mode, each word turns white with a soft shadow as the circle covers it. Dark
  mode stays as it is (white turning Prussian Blue).
- **Files:** `galaxy/Galaxy.ts`, `galaxy/logoShape.ts`, `HomeDemo.tsx`, `renderer/shaders.ts`,
  `renderer/GlassEngine.ts`, `story/ServicesStory.tsx`.

### Iteration 6 (2026-12-07): built, awaiting your review

Built as planned above. The cut-fragment logo of iteration 5 (D) is gone; `logoShape.ts` and the
renderer are back to their iteration 4 versions. Values to tune are at the top of `Galaxy.ts`:
`FLYERS`, `SPACING_PX` and `LIFE_PX` (their ratio is the number on screen), `CARD_HALF`,
`MIN_RADIUS`. Flight speed is exponential in scroll; position and size always share one scale.

Verified: measured on 1536 x 700, 1920 x 1080 and 390 x 780: no drift from the starting direction,
3-4 cards on screen mid-flight, none removed while still on screen, no tiles left at the end.
Screenshots in headless Chromium (Vulkan): flight, tree text in light and dark, phone, card panel
and Escape. Types, lint, Prettier, build and bundle check pass; the same 5 Vitest tests fail as
before.

Not verified: how the flight feels in motion, a headed browser, real phones, Safari, Firefox.

Seen, not changed:

- A card grows large just before it leaves (up to about 640 px square on a 700 px tall screen).
- Dark mode: over the full-screen pale video the white **Close** label was nearly invisible.
  Approved and fixed: the label turns to the light mode's ink once the video is behind it
  (`GlassButton` `darkLabel`).

### Iteration 7 (2026-12-07): review feedback and plan, approved

- **Logo flight:** the images are a bit too spread apart; bring them slightly closer to the screen.
- **Tree:** grows a bit slower, finishing when the screen is full. The words keep sliding until
  close to the centre. Their colour changes only where the circle has passed, continuously.
- **Ending:** after the tree has grown, loop back to the home screen.
- **Jelly:** clip to follow in `references/jelly/`.

Decisions: less gap between cards; words stop just beside the plant; the tree scene takes about
1.5x the scrolling; keep scrolling to fade back home.

Build:

- **Cards:** one leaves every 120 px of scroll instead of 150 (`SPACING_PX`), so 4-5 are on
  screen. Size, direction and speed are unchanged. The flight shortens from 5810 to 4760 px.
- **Tree pace:** words arrive over 500 px, circle and video grow over 1480 px, the circle opens
  over 1500 px. The tree grows through both stages and finishes as the screen fills.
- **Words:** slide in, then keep moving inward all the while, stopping just clear of the plant
  (above and below it on narrow screens) when the screen is full.
- **Words' colour:** a second copy in the new colour is clipped to the circle, so only the parts
  the circle has passed over change (light: white with soft shadow; dark: Prussian Blue).
- **Loop:** the full scene holds for 600 px, then fades over the next 700 px of scroll and returns
  home. Scrolling back during the fade restores it. Home fades in with the button already in
  place, without the squeeze animation. Close and Escape stay as they are.
- **Files:** `galaxy/Galaxy.ts`, `story/ServicesStory.tsx`, `story/storyArt.ts`, `StartFlow.tsx`,
  `HomeDemo.tsx`.

### Iteration 7 (2026-12-07): built, awaiting your review

Built as planned above. Notes:

- The video is scrubbed from 0 to `TREE_GROWN` (8 s) of its 11.2 s: the plant is full size by
  then, so growth ends as the screen fills. `PLANT_X`/`PLANT_Y` say where the words stop.
- `GlassBodyHandle.snap()` was added so the button doesn't travel back from full screen after
  the fade.

Verified in headless Chromium (Vulkan), light, dark and 390 x 780: tree sequence, words stopping
clear of the plant, colour changing only inside the circle, fade, scrolling back during the fade,
two loops in a row with the button in place, Close and Escape, 4-5 cards on screen with exact
direction. Types, lint, Prettier, build and bundle check pass; the same 5 Vitest tests fail as
before. Not verified: the feel in motion, a headed browser, real phones, Safari, Firefox.

Seen, not changed: on a 390 px wide screen the **home** logo is wider than the screen, so
"OPTICORE" is cut off at both sides (the home logo is sized by height only, `HomeDemo.tsx`).
Approved and fixed 2026-12-07: the logo is also limited by the screen's width.

### Iteration 8 (2026-12-07): review feedback and plan, approved

- **Jelly:** the clip in `references/jelly/` is the right one; the designer wants everything in it.
  Requirements are written out in [`motion-spec.md`](motion-spec.md) for your check.
- **Logo flight:** more projects, so each image takes a smaller chunk of the logo.
- **Logo flight:** the images are still a bit too far apart; bring them closer to the screen.
- **Background:** use the shared reference image (`WhatsApp Image 2026-12-06 at 1.20.55 PM.jpeg`,
  in the design research folder), soft, with only very small movement.

Decisions: 108 projects; cards stay nearer the middle; the background is the reference image
itself; dark mode gets a dark version of it.

Build:

- **108 projects** (placeholders, `content.ts`); the card atlas grows from 8 x 8 to 11 x 11. Each
  image takes about 20 logo tiles. Spacing is unchanged, so the logo section grows from about
  4,800 to 13,400 px of scroll and the whole story from about 21,000 to 29,600 px.
- **Nearer the middle:** cards grow as now but move outward more slowly at first, catching up so
  each still leaves the screen completely. Direction stays on the same line. This bends strict
  perspective a little (size grows ahead of distance from the centre).
- **Background:** the reference image (1600 x 900) is added as `public/design-lab/backdrop.jpg`,
  fitted to cover the screen, swaying by a few pixels over about 12 s. It replaces the curtain, and
  the cursor breeze goes. Still when reduced motion is on.
- **Dark mode:** the same image recoloured in the shader to deep navy and charcoal, curves lighter.
- **Files:** `content.ts`, `galaxy/tileArt.ts`, `galaxy/Galaxy.ts`, `story/ServicesStory.tsx`,
  `renderer/shaders.ts`, `renderer/GlassEngine.ts`, `tokens.ts`, the new image.

### Iteration 8 (2026-12-07): built, awaiting your review

Built as planned above. Values to tune: `FLYERS`, `OUTWARD_LAG` (`Galaxy.ts`) and `backdrop.sway`
(`tokens.ts`). The curtain, its silk palette tokens and the cursor breeze are removed. The dark
recolour reads slightly blurred copies of the picture, because darkening magnified its JPEG blocks;
its curves are faint and a little rough. A higher-quality original would help both modes.

Verified: 4-5 cards on screen, exact direction, none vanishing while visible, no tiles left (three
screen sizes); the page renders without the fallback in light and dark and loops home. Types, lint,
Prettier, SSR build and bundle check pass; the same 5 Vitest tests fail. Not shown to you as
screenshots (you will check by hand). Not verified: the feel in motion, real phones, Safari,
Firefox.

### Background: cursor bend (2026-12-07): approved and built

Requested: the background should also move a little with the cursor. Chosen: it **bends near the
cursor** (not a whole-picture shift), **about 12 px**. Folds around the cursor are pushed away from
it, mostly sideways, easing after the cursor and fading out when it leaves the window. The sway
stays. Touch screens keep only the sway; reduced motion keeps the picture still. Value to tune:
`backdrop.bend` (`tokens.ts`); the reach is in `picture()` (`shaders.ts`).

Also approved: commit and push the Design Lab work, leaving the reference clip out
(`references/jelly/` is now in `.gitignore`).

### CI: security advisories (2026-12-07)

`composer audit` failed in CI. Approved, committed (`455bab5`, `composer.lock` only) and pushed to
GitHub and GitLab: `laravel/framework` 13.45.0, `web-token/jwt-library` 4.2.10. Local run: audit,
Pint and Larastan clean; Pest 960 passed, 1 skipped, 1 failed only because this machine lacks PHP's
`imap` extension (`EmailLeadsTest`; CI installs it). The CI run itself was not watched.

A second set appeared later the same day (12 advisories, `spomky-labs/pki-framework`). Approved,
committed (`1e949c7`) and pushed: 1.6.4. Same local results as above. The Design Lab work is
`b439fc3`.

### Motion decisions (2026-12-07)

All open points in [`motion-spec.md`](motion-spec.md) are settled (its sections H and I). In short:
follow the clip only (no outline waves or rings), glows only on interaction, no droplet, flat page
with moving light, small hover lift, stay lifted while held, drag stretches and springs home, drag
can merge like liquid, same motion in dark mode, extra components on a specimen page. These replace
the earlier wave, glow and droplet decisions. The five-stage build plan is at the end of that file
and is **not yet approved**.

### Motion stage 1: material and lighting (2026-12-07): approved, built, awaiting your review

Built as detailed in `motion-spec.md`. Not committed.

- Clear buttons; bright edge arcs facing the light and opposite, with a thin darker line elsewhere.
- Light turns up to 35 degrees with the cursor and scroll; shadows fall away from it.
- Colour pick-up reacts only to clearly coloured surroundings: taking all colour tinted the glass
  lavender over the pale backdrop. Frosted panels tint from what is behind.
- The broad highlight was reduced (`keyIntensity` 0.4 to 0.07), as it drew a white bar along the
  top of panels.
- Tuning knobs (`tokens.ts`): `material.rim`, `edge`, `pickup`, `lighting.*.swing`, `shadow`.
- Checked in headless Chromium screenshots (light, dark, project panel). Not checked: the feel of
  the moving light, real phones, Safari, Firefox, frame rate (the shader now samples a little more).

### Stage 1 review and stage 2 plan (2026-12-07): approved

Feedback on stage 1: go on to stage 2; fix the three points below.

**Causes found**

- **Name field jump:** `submitName` sends the story to a fixed 1,100 px, 1.1 s after Enter. That
  runs past the start of the image flight (620 px) and overrides scrolling already begun.
- **Green edge:** the decorative rainbow fringe (`material.spectral`). Its hue depends on edge
  direction and screen position, and it goes to full strength on hover and drag. Reproduced in dark
  mode; with it off, the green is gone.

**Decisions:** gentle auto-advance after Enter; the project container grows from the clicked image
into the side panel; the rainbow fringe is removed; Start now begins growing as the tap drops.

**Plan**

1. **After Enter:** wait 1.1 s, then glide slowly (about 2 s) to 600 px, just before the images
   start. Only ever forward. Your first scroll stops it for good; if you scroll during the wait it
   never starts. (`ServicesStory.tsx`)
2. **Project container:** grows from the clicked image to today's side panel with Start now's
   timing and easing (1.5 s); contents fade in as it arrives. Closing shrinks it back into the
   image. Opened by keyboard (no image), it grows from the screen's centre. (`ProjectPanel.tsx`,
   `HomeDemo.tsx`, `Galaxy.ts` to report the card's box)
3. **Rainbow fringe:** removed, with its token. Colour then comes only from what is behind or
   beside the glass. (`shaders.ts`, `GlassEngine.ts`, `tokens.ts`)
4. **Stage 2 motion** (`softBody.ts`, `GlassEngine.ts`, `shaders.ts`, `tokens.ts`,
   `StartFlow.tsx`, the soft-body test):
    - Hover (buttons and panels): lift to 1.04x with a brighter edge; at most 8 px per side.
    - Tap (buttons): lift to 1.2x in 0.1 s, at most 16 px per side so wide buttons stay in their
      place; label softens; white glow in the lower half, spilling below; hold 0.25 s; drop slightly
      below rest; settle in 0.25 s; glow fades last.
    - Hold: stays lifted and glowing until release.
    - Drag (what is draggable today): follows the pointer, stretches along the motion up to 1.25x
      long and 0.75x across, springs home.
    - Removed: outline waves, the finger dent and squash, and their tokens.
    - Start now grows 0.35 s after the click.
    - Reduced motion: no lift or stretch. The name field is unchanged.

### Motion stage 2 and fixes (2026-12-07): built, awaiting your review

Built as planned above. Not committed.

- Tuning knobs (`tokens.ts`): `interaction.*` (lift sizes, tap hold), `drag.stretch` and
  `stretchSpeed`, `lighting.*.spill` (tap glow). After-Enter timing: `ADVANCE_*`
  (`ServicesStory.tsx`).
- Because of the 16 px cap, Start now lifts to 1.1x on a tap; small buttons reach 1.2x.
- Removed: the rim wave simulation and its texture, the dent, the wave tokens, the rainbow fringe.
- The wheel is ignored while the cursor is over the name field (as before); it does stop the glide.
- Checked in headless Chromium: hover, hold and drag values; the glide; the container opening,
  closing and an interrupted close; Start now back to 320 x 80 after repeated closes (desktop and
  phone width); no green edge in dark mode. Not checked: the feel in motion, real touch devices,
  Safari, Firefox, frame rate.

### Motion stage 3 plan (2026-12-07): direct shape change, approved

Stages 1 and 2 were committed (`ab87ff8`) and pushed to GitHub and GitLab. Requirements: C1, C2,
C4 to C7 and G3 to G5 in `motion-spec.md` (no droplet).

**Decisions:** open in 0.6 s as in the clip; keep Start now's two-step squeeze on closing; a subtle
overshoot.

**Plan**

1. **Timing:** Start now and the project container open in 0.6 s. The container closes in 0.5 s
   (C7). Start now's closing squeeze stays as it is (1.15 s).
2. **Story timings:** what appears after Start now (logo forming, Close, greeting, name field,
   scroll hint) comes 0.9 s earlier, so the faster growth leaves no gap.
3. **Overshoot (G3):** the container, and the button on its return, swell at most 10 px a side
   past their size and settle. Full-screen growth stays exact.
4. **Contents blur (C2, C5, G4):** on leaving, text blurs, stretches slightly and fades before the
   shape moves much; on arriving, it fades in blurred and sharpens. Applies to the container's
   contents and the "Start now" label. Labels of buttons that are appearing also start soft. Page
   text can blur and stretch, but cannot truly be bent by the glass.
5. **Glow (C6):** a soft white glow inside the shape while it changes, with no spill below.
6. **Reduced motion:** no blur, overshoot or glow.

Files: `StartFlow.tsx`, `ProjectPanel.tsx`, `ServicesStory.tsx`, `HomeDemo.tsx`,
`GlassEngine.ts`, `shaders.ts`, `glass-theme.css`.

### Motion stage 3 (2026-12-07): built, awaiting your review

Built as planned above, plus a `changing` prop on `GlassPanel` (`components.tsx`) for the glow. Committed
after the review below.

- Tuning knobs: `EXPAND_MS`, `OVERSHOOT` (`StartFlow.tsx`); `CLOSE_MS`, `CONTENT_AT`,
  `CONTENT_OUT`, `OVERSHOOT` (`ProjectPanel.tsx`); blur in `glass-theme.css` (`gl-change-*`).
- The springs soften the button's 8 px overshoot to about 6 px a side.
- Checked in headless Chromium: frames of both openings, the container's overshoot and close, the
  button's return (desktop and phone width), closing part-way through. Not checked: the feel in
  motion, reduced motion by eye, real devices, Safari, Firefox, frame rate.

### Stage 3 review (2026-12-07): approved changes, built

Feedback: the old Start now opening was better. Decisions:

- **Start now opens as in stage 2:** the tap, then 1.5 s growth, with no change glow. The story's
  timings (logo forming, Close, greeting, name field, hint) are back to their stage 2 values. Its
  label still softens as it fades, which stage 2 did not do.
- **Project container:** opens in 1.5 s too, keeping its blur, overshoot and glow; closes in 0.5 s.
- **Closing the story:** keeps the stage 3 overshoot, glow and late label.

This replaces the 0.6 s opening (C7) for both. Committed and pushed with stage 3.

### Motion stage 4 plan (2026-12-07): liquid merge and split, approved

Stage 3 was committed (`b60e1cd`) and pushed to GitHub and GitLab. Requirements: D1 to D5 and H5 in
`motion-spec.md`.

**Decisions:** a new demo page as well as the homepage; only buttons and plain shapes merge (text
panels and fields stay solid); on the demo a capsule splits and joins on tap.

**Plan**

1. **Merge by dragging:** while a button is dragged (and until it is home again), its glass and any
   nearby button's glass are drawn as one surface: a neck jumps the gap at about 14 px, widens, and
   snaps when pulled apart. Highlights run across the neck. Labels stay with their own button.
   Buttons resting near each other do not merge.
2. **Release:** the dragged button springs home, so the two separate.
3. **Demo page** `/design-lab/glass-specimens` (public but unlisted, like the other demos): a
   capsule that splits into a circle and a capsule on tap and joins on the next tap (0.6 s each
   way); a circle and two buttons to drag onto each other; a light/dark switch. Behind them, a
   faint grid and two coloured discs, so lensing and colour can be judged. Stage 5 adds its
   controls to this page.
4. **Volume (D5):** kept by eye; the neck adds a little glass while joined.
5. **Reduced motion:** no merging; the capsule splits and joins at once.

Files: `shaders.ts`, `GlassEngine.ts`, `tokens.ts` (merge reach), `theme/tokens.md`, new
`design-lab/glass-specimens/`, `design-lab/registry.ts`.

### Motion stage 4 (2026-12-07): built

Built as planned above. Committed and pushed.

- Tuning knobs: `interaction.mergeReach` (`tokens.ts`); `SPLIT_MS`, grid and discs
  (`glass-specimens/SpecimensDemo.tsx`).
- At rest nothing is drawn differently; the joined drawing runs only while something is liquid.
- Seen while checking, not changed: deeply overlapped shapes bulge a little and show a faint inner
  line; over the saturated discs, the glass looks more vivid than the disc itself (stage 1 colour
  pick-up).
- Checked in headless Chromium: split, join, drag merge and release, dark mode; the homepage's
  opening and closing again. Not checked: the feel in motion, frame rate while merged, real touch
  devices, Safari, Firefox.

### Stage 4 review (2026-12-07): glass light fix, approved

Stage 4 was committed (`5207248`) and pushed to GitHub and GitLab. Feedback: the edge shows white
where it should reflect nearby pink; light from underneath does not behave like glass.

**Findings** (clip frames against the specimen page, both over colour)

- The clip magnifies what is under the glass at its true colour. We keep its size and add colour on
  top (pink turns magenta).
- The clip has a crisp narrow band inside the edge. We show wedges and creased lines.
- The clip's edge takes the colour under and around it. We look only about 36 px outward.
- Our white is painted: the key light's colour, two fixed environment colours, a white wash on
  frosted panels, and white glows.

**Decisions:** with nothing coloured nearby the edge shows a brightened version of the
surroundings; colour reaches about 150 px; panels magnify too; glows take nearby colour.

**Plan** (`shaders.ts`, `GlassEngine.ts`, `tokens.ts`, `theme/tokens.md`)

1. **Lens:** the whole body magnifies, up to 1.25x; large panels less, shifting the image no more
   than 30 px.
2. **Rim band:** a crisp band 4 to 12 px wide that shows the image just outside, compressed.
3. **True colour:** nothing is added over what is seen through the glass. The wash on frosted
   panels goes (blur stays); text contrast is checked in both modes.
4. **Edge:** its colour is sampled from the scene: outward up to 150 px, fading with distance, and
   from underneath, carried to the far rim. The brightening raises that colour, never adds white.
   The moving light still decides which arcs are brighter. Fields follow the same rule.
5. **Glows:** tap, spill and shape-change glows use the colour under and around the object.

Replaces parts of stages 1 to 3 (A3, A7, A9, A10, B3, C6). In light mode a pale surrounding still
gives a pale, near-white edge, because that is what is there.

### Motion stage 5 plan (2026-12-07): controls on the specimen page, outline approved (detailed plan below replaces it)

**Decisions:** sidebar without the zoom-out; reusable, keyboard-accessible components; the menu
opens in 0.5 s as in the clip.

1. **Toggle** (E1 to E5): thumb larger than its track, 0.4 s slide with stretch, track colour
   changes as it moves.
2. **Value and colour sliders** (F1 to F5): capsule thumb that stretches with speed (up to 1.25x
   by 0.75x); round colour thumb that takes the colour under it.
3. **Toolbar to menu** (G3 to G5): grows straight from the toolbar in 0.5 s with a small overshoot
   and content blur; closes back.
4. **Sidebar** (G7, G8): selected row as a soft capsule; nearby placeholder artwork colours the
   edge.
5. Tracks and artwork are drawn behind the glass. Own placeholder icons and text, nothing from the
   clip. Same motion in dark mode; no stretch with reduced motion.

Files: new components in `glass-theme/react/`, `glass-specimens/`, engine changes only if a
control needs them.

### Glass light fix (2026-12-07): built

Built as planned; committed with the lens correction below. All light on the glass is now sampled from the scene (`edgeLight`,
`glowLight`, `brighten` in `shaders.ts`).

- Added while checking: unlit parts of the edge are a deeper shade of the same colour, so the
  outline still reads over one flat colour; a faint step marks where the edge band begins.
- A focused field is outlined in the ink colour, since there is no white light to catch it.
- Tuning knobs: `material.rim`, `edge`; the sample distances in `edgeLight`.
- Known: the tap glow is now barely visible on the pale light-mode background; the project panel's
  small grey line is hard to read over bright artwork; the edge band can read as a double outline.
- Checked in headless Chromium (specimen page over the pink disc, panels, name field, light and
  dark); the live page opened once in your Chrome for comparison before the change. Not checked:
  motion, frame rate (more samples along edges), real devices, Safari, Firefox.

### Light fix review (2026-12-07): lens and Start now, waiting for your choices

Feedback: the magnification is wrong and there is a double ring; the homepage Start now shows no
lens or reflection.

- **Double ring:** the step I drew where the edge band begins, next to the edge line.
- **Lens:** I enlarged everything evenly by up to 1.25x and switched abruptly to a mirrored band.
  Clip frames measured again: the middle barely enlarges; bending builds smoothly toward the rim.
  Choices are drawn in [`references/lens-options.png`](references/lens-options.png) (A, B, C).
  These are still sketches, not the live renderer.
- **Start now:** the logo and headline are page elements above the glass canvas, so the glass
  cannot see them; behind the button at rest there is only the soft, pale backdrop.

The light fix is still uncommitted. Stage 5 waits.

### Lens correction plan (2026-12-07): approved

**Choices:** the effect meant is the one at 10 to 20 s of the clip; the homepage logo and headline
go into the glass layer.

**Read from 10 to 20 s:** at rest (11.0 s) the middle is clear and barely enlarged, and lines bend
near the rim. Lifted or changing shape (12.5, 16.0, 19.0 s), what is underneath grows by about a
third, turns soft and bends hard at the rim. Sketch of both:
[`references/lens-states.png`](references/lens-states.png).

**Plan**

1. **At rest:** middle at true size; the outer 40% of the shape bends smoothly. The mirrored band
   and its step line are removed, leaving one outline.
2. **Lifted** (held, dragged or changing shape): middle enlarged to 1.35x and soft, rim bending
   harder, easing in and out with the lift. Text on panels stays sharp (it sits on the glass).
3. The outline keeps taking its colour from the surroundings.
4. **Homepage:** the logo and headline are drawn into the glass layer, so the glass bends them and
   reflects their colour. They look the same at rest and stay readable to screen readers.

Files: `shaders.ts`, `GlassEngine.ts`, `softBody.ts`, `tokens.ts`, `theme/tokens.md`,
`HomeDemo.tsx`.

### Lens correction (2026-12-07): built

Approved as sketched, with the enlargement **present at all times** (1.35x at rest too); held,
dragged or changing adds growth, softness and a harder bend at the rim. Committed and pushed, together with the scene-only light.

- `material.magnify` (1.35) replaces `material.dispersion`. Large bodies enlarge less, so the image
  shifts at most 42 px (was planned as 30 px for the earlier fix; raised so both directions match
  on Start now).
- New `glass-home/useHomeUnderlay.ts` and `GlassEngine.setUnderlay`: the homepage logo and
  headline are drawn behind the glass; the page copies are invisible but kept for layout and screen
  readers (shown as before without WebGL).
- Known: on wide shapes the enlargement eases away toward the ends, so letters there look
  squeezed; over a grid, lines bunch near the rim into what can look like a faint inner line; Start
  now at rest has only the pale backdrop under it, so little shows until it is dragged; its label
  is hard to read while dragged over the headline.
- Checked in headless Chromium (desktop and phone width, light and dark, drag over the headline,
  specimens, panels, opening and closing). Not checked: motion, frame rate, real devices, Safari
  (canvas letter spacing), Firefox.

### Motion stage 5, detailed plan (2026-12-08): approved

The lens and light work was committed (`cfd48e1`) and pushed to GitHub and GitLab.

**Decisions:** the controls go on the specimen page, which becomes scrollable; clip colours (green
toggle, blue value slider, rainbow colour slider); Opticore service names, our own icons and the
placeholder project tiles. Earlier ones stand: reusable and keyboard accessible, sidebar without
the zoom-out, menu opens in 0.5 s.

All controls use the current glass (always enlarging; grows and softens when held).

1. **Toggle** (E1 to E5): glass thumb larger than its track; slides in 0.4 s, stretching on the
   way; the track turns from green to grey as it moves. Click, Space or Enter.
2. **Value slider** (F1 to F3): capsule thumb over a blue track; stretches with speed up to 1.25x
   by 0.75x; shadow follows. Pointer and arrow, Home and End keys.
3. **Colour slider** (F4, F5): round clear thumb on a rainbow track; eases to its place and does
   not stretch when moving slowly; edge takes the colour under it.
4. **Toolbar to menu** (G3 to G5): a pill with three icon buttons; choosing one grows a menu from
   it in 0.5 s with a small overshoot, contents blurring in; other buttons stay still. Escape, a
   click outside or a choice closes it.
5. **Sidebar** (G7, G8): frosted panel listing the five services; the chosen row is a soft grey
   capsule with a coloured icon and label; project tiles beside it colour its edge.
6. **Page:** one section per control under the existing split and merge, on the same grid.
7. Tracks and artwork are drawn behind the glass, so it can bend them. Dark mode moves the same;
   reduced motion has no stretch, blur or overshoot.

Files: new `GlassToggle`, `GlassSlider`, `GlassMenu`, `GlassSidebar` in `glass-theme/react/`; a
small addition to `GlassEngine.ts` so components can draw behind the glass; `softBody.ts` (thumb
stretch); `glass-theme.css`; `glass-specimens/`; Vitest tests for the controls' keyboard and
states.

### Motion stage 5 (2026-12-08): built, awaiting your review

Built as planned. Not committed.

- New: `react/GlassToggle`, `GlassSlider`, `GlassMenu`, `GlassSidebar`, `usePainter`;
  `GlassEngine.addPainter`; body options `elastic` (thumbs stretch with their speed) and `exact`
  (the menu's glass follows its box, so rows never show outside it);
  `glass-specimens/Controls.tsx`.
- Choices made while building: the three toolbar icons open the same list of five services, with
  the pressed one highlighted; the chosen sidebar row uses the theme's blue accent.
- Checked in headless Chromium (desktop and phone width, light and dark): toggle states, slider
  drag and Home key, menu open and close, sidebar choice, no sideways overflow; new Vitest tests
  for keyboard and states. Not checked: the feel in motion, frame rate, touch devices, screen
  readers, Safari, Firefox.

### Stage 5 review (2026-12-08): colour slider more responsive, approved

Stage 5 was committed (`95ee915`) and pushed. Feedback: the colour slider feels unresponsive.
Cause: a 200 ms ease on the thumb that restarted on every drag movement, on top of the glass's
own trailing (about 0.1 s). **Chosen: tight follow.** No ease while dragging (a tap on the track
and the keys still ease), and a 4x stiffer position spring for this thumb (body option `follow`),
so it trails about 0.05 s. It still stretches when flung. The value slider is unchanged.

### New brand plan (2026-12-08): logo, colours and font, approved

Source: `Logo.webp` and "opticore solutions ltd New ( Brand Style Guide ) Final.pdf" (Dec 2026),
both in the design research folder. **Only logo and branding change.**

**Decided:** Design Lab only (live site, CMS, favicon, invoice and emails unchanged for now); use
the logo as supplied although it misspells "solutions"; font is SF Pro on Apple devices, Inter
elsewhere (already the theme's font stack); the other logo versions are taken from the guide PDF
until the designer sends them (see Reminders).

**Brand colours:** Optic Blue `#13A9E9`, Electric Blue `#2452D9`, Core Purple `#7925E8`,
Midnight Navy `#080B3A`, Vivid Violet `#A52BFA`, Sky Cyan `#35D0F5`, Pure White `#FFFFFF`,
Cloud Gray `#F2F4F8`, Slate Gray `#68718A`. Gradient: Sky, Optic, Electric, Core, Vivid.

1. **Logo files** in `public/design-lab/brand/`: stacked and side-by-side, each for light and
   dark, and the icon alone ([preview](references/logo-versions.png)). The old
   `public/images/logo/` files stay, because the live site uses them.
2. **Homepage logo:** the new stacked logo, light or dark version to match the mode, never
   stretched, recoloured or shadowed.
3. **Theme colours** (`tokens.ts`):

| Token             | Light                | Dark                          |
| ----------------- | -------------------- | ----------------------------- |
| canvas top/bottom | White / Cloud Gray   | Midnight Navy / near black    |
| ink, inkActive    | Midnight Navy        | Cloud Gray, White             |
| inkMuted          | Slate Gray           | a lighter Slate (readability) |
| secondary         | Midnight Navy        | Midnight Navy                 |
| liquid (accents)  | Sky, Electric, Vivid | Sky, Electric, Vivid          |

4. **Dark backdrop:** the shader's recolour of the picture moves to Midnight Navy. The light
   picture stays as it is.
5. **Font:** no change to the stack; headlines keep the guide's -3% spacing.
6. **Not changed:** glass material and motion, layout, content, tree video, placeholder project
   art, the old `liquid-glass` demo, the browser tab icon.

Files: `public/design-lab/brand/`, `glass-home/content.ts`, `HomeDemo.tsx`,
`useHomeUnderlay.ts` (if needed), `tokens.ts`, `renderer/shaders.ts`, `theme/tokens.md`.

### New brand (2026-12-08): built, awaiting your review

Extra choices: the image tiles form the **lens icon only**; the toggle and value slider turn
**Electric Blue**, the colour slider stays rainbow; text sizes unchanged (no golden-ratio scale).

Checked in headless Chromium (1280 and 390 wide, light and dark): homepage, story, controls and
sidebar; no errors or sideways overflow. **Open:** in dark mode the selected sidebar and menu
text in Electric Blue is hard to read (about 2.4:1).

### Dark mode dropped (2026-12-08): approved and built

The designer asked to drop dark mode. **Chosen: remove it from the Design Lab now**; the live
site keeps its light/dark switch until the redesign replaces it. This also settles the dark
sidebar readability point above.

Removed: the lab's mode button, dark palette and lighting, the dark backdrop recolour, the dark
logo files, and the Close button's colour switch (it existed for dark mode only). The theme now
has one `palette` and one `lighting` set. Earlier dark-mode notes in this folder no longer apply.

### Droplet motion plan (2026-12-08): approved

The brand work was committed (`c19b63d`) and pushed. Feedback: merging, splitting and dragging
should behave like water droplets; a press should light up like the clip's + button; the shape
change at 22 s should be on the specimen page; letting go after a drag needs a real bounce in
the drag's direction.

Compared frame by frame (clip against a recording of ours): our split has hardly any neck, merge
is shapes sliding together, the press light is faint and takes nearby colour, the menu is a box
that grows, and release glides home without overshoot.

**Decisions:** lively droplet bounce (about a sixth overshoot, 2 to 3 wobbles, 0.8 s); white
light **only while pressed**; droplet shape change on the specimen menu only; **specimen page
first** (the homepage keeps today's behaviour until approved). This reverses I4 ("no droplet")
and, for the press light only, the "no fake white" rule.

1. **Release:** the object overshoots its home along the way it came, squashing and stretching,
   then settles. A longer drag bounces more.
2. **Press:** swells, label blurs, white light in the lower half spilling below; drops, label
   sharp at once, light fades last. On our pale background it will read softer than the clip.
3. **Split:** lengthens, forms a waist, the neck thins to a point and snaps; the tips pull back
   and both halves wobble. About 0.7 s.
4. **Merge** (tap and drag): a thin neck jumps the gap, widens, bumps smooth out last. Pulling a
   dragged object away thins the neck until it snaps.
5. **Menu (22 s):** the toolbar squeezes into a droplet at the pressed icon, rises as a teardrop
   with a tail, swells into a blob and settles; contents stay blurred until it settles. 0.5 s.
6. Reduced motion: none of the above movement.

Files: `physics/softBody.ts`, `renderer/GlassEngine.ts`, `renderer/shaders.ts`,
`react/GlassStage.tsx` (a switch that only the specimen page turns on), `react/GlassMenu.tsx`,
`glass-specimens/`, `tokens.ts`, tests.

### Droplet motion (2026-12-08): built, awaiting your review

Extra choices: the menu closes as the droplet in reverse; a round **+** button was added to the
specimen page.

- Turned on by `<GlassStage droplet>`, which only the specimen page uses. To bring it to the
  homepage later, add that prop there.
- New: `physics/liquid.ts` (when a neck joins, thins and snaps: 18 px and 30 px),
  `react/dropletMorph.ts` (the menu's shapes); body option `mark`, handle `setTail`.
- The menu now rises upward from its toolbar (it grew downward before), as in the clip.
- Control thumbs (toggle, sliders) keep their earlier motion and coloured light.
- Checked in headless Chromium: frames compared with the clip for press, split, join and menu;
  a 150 px drag bounces about 29 px past home; reduced motion and phone width; no errors. Not
  checked: the feel by hand, frame rate, real touch devices, Safari, Firefox.

### Droplet review (2026-12-08): smoother neck and blur, built

Feedback: the thin point at the split looked unnatural; the join showed a line; text and objects
looked rough while blurred on press. Fixed as defects, no behaviour change:

- **Neck:** now exact geometry, a circle on each side touching both shapes (`fillet` in
  `physics/liquid.ts`), so there is no corner. Don't blend it with a smooth union: that gave
  lumps where outlines overlap, and varying the blend per pixel rippled the edge.
- **Join:** the two shapes share one lens, softness and shadow, so no line shows between them.
- **Snap:** a rounded swelling that sinks back, instead of a pointed tip.
- **Blur:** many closely spread samples (text also from a smaller copy of the label atlas, the
    - drawn soft directly). This one applies to the homepage too.

### Droplet review 2 (2026-12-08): screen flash and merged contents, fixed

- **White flash:** a neck of zero length (one shape's centre inside the other, as at the start
  and end of every split) was painted over the whole screen. The shader now draws nothing for
  it. A regression from the previous round.
- **Merged contents:** each label showed only where its own shape was nearest, so a circle cut
  it; joined glass now draws every label whole. Corners where unlike outlines cross are rounded
  (`flow` in `physics/liquid.ts`: none for matching pills, more the more they differ).

### Rim bending (2026-12-08): previews made, waiting for your choices

The droplet work was committed (`9cea076`) and pushed. Feedback: light and background colour
should bend round the edge like liquid glass (clip at 19 s: the slider's blue wraps round the
top of the thumb although the track runs through the middle).

**Cause:** our rim samples what lies **outside** the glass. The clip's rim shows what lies under
the **middle**: a thin band wraps round the edge, with a clear window between it and the track.
**Fix:** near the edge, sample inward toward the centre, strongest at the very edge
(`renderer/shaders.ts` only). Previews: [rim-options.png](references/rim-options.png) (today,
A, B, C). Limits: the clip is filmed at an angle, so its colour curls further round than ours;
our toggle thumb sits almost wholly on its track, so it reads nearly solid blue.

**Plan (approved, toggle track 16 px).** Chosen: strength **B**; a **slimmer toggle track**
([toggle-options.png](references/toggle-options.png)); **all glass**, frosted panels included;
**specimen page first**.

1. Near the edge the glass shows what lies toward its middle (B: band 0.18 of the half height,
   reach 0.8), replacing today's pull from outside. The thin edge line and the colour caught
   from nearby objects stay.
2. Applies to buttons, controls, droplets, merged shapes, the menu and the sidebar, behind the
   switch only the specimen page turns on.
3. The toggle's track gets thinner under the same thumb.

Files: `renderer/shaders.ts`, `renderer/GlassEngine.ts`, `tokens.ts` and `theme/tokens.md`
(the two values), `react/GlassToggle.tsx`.

**Built 2026-12-08, awaiting your review.** Tokens `material.wrapWidth` and `wrapReach`
(uniform `uWrap`, reach 0 unless the droplet switch is on). Checked in headless Chromium:
sliders, toggle, circle, merged and split shapes, menu, sidebar; homepage looks as before; no
errors. Grid lines also wrap, showing as short arcs just inside the rim of clear shapes.

### Rim bending review (2026-12-08): physics-based refraction, approved and built

Feedback on the built rim bending (not committed): it needs to be smoother and more realistic,
following light physics. **Cause:** the bend was a hand-tuned curve squeezed into a few pixels,
read once per pixel, so edges looked hard and the grid broke into segments.

**Plan:** treat the glass as a rounded slab and bend light by **Snell's law**:

1. A smooth (squircle) edge profile of a chosen width, flat on top.
2. The surface slope gives the angle of incidence; `ior` gives the refracted angle; the sideways
   shift is that deviation times the distance to the surface below.
3. Four readings across each pixel, so strong bends stay smooth (no jagged edges).
4. Replaces the hand-tuned band (`wrapWidth`/`wrapReach` become edge width and float height).
   Specimen page only; shader, tokens and token notes.

Previews: [refraction-options.png](references/refraction-options.png) (today, A, B, C: edge
width and float 0.5/0.5, 0.75/0.65, 1.0/0.75 of the half height). Four readings cost more per
pixel; frame rate is still unmeasured.

**Chosen: B, no dispersion. Built:** tokens `material.edgeRound` 0.75 and `floatHeight` 0.65
(uniform `uRound`, off unless the droplet switch is on). It replaces `wrapWidth`/`wrapReach`.
Awaiting your review.

### Liquid text plan (2026-12-08): approved, in two stages

The refraction was committed (`223eaef`) and pushed. Feedback: text feels placed on the glass;
it should be a property of the component and react when it moves, is dragged, pressed or merged.

**Decisions:** follow the clip at 3 to 10 s and 21 to 23 s; **lively**; merging labels **make
room**; apply to **button labels, icons and the menu** (sidebar and reading panels stay steady).

**What the clip does** (read frame by frame; kept as principles only):

1. Content is **inside** the glass: it shrinks, squeezes and grows with the shape and never
   spills past the outline.
2. When a change starts it blurs at once, smears, and fades out as the glass reaches its
   smallest drop.
3. New content appears small and soft inside the drop, spreads out as the glass grows, and is
   the last thing to sharpen (about 0.2 s after the shape arrives).
4. The rim **refracts the content too**: letters bend and stretch along the edge mid-change.
5. In the menu, rows are squeezed into the teardrop and follow its outline.

**Plan**

1. Draw each component's content (label, +, toolbar icons, menu rows and highlight) into the
   glass renderer, so it is shaped and refracted by the same lens as the background. The real
   text stays in the page, invisible, for keyboard and screen readers.
2. Content is mapped to the glass's current shape; it blurs and fades by how fast the shape is
   changing.
3. Moving and dragging (not in the clip, from your request): content floats in the liquid, lags
   behind, overshoots on the bounce and wobbles with the shape; readable within about 0.5 s.
4. Merging: labels are carried toward each other inside the one droplet, never overlapping, and
   return when pulled apart.
5. Specimen page only (the homepage keeps today's text). Reduced motion: steady text.

Files: `renderer/` (a content texture replaces the label atlas for the specimen page),
`physics/` (content spring, make-room rule), `react/GlassMenu.tsx`, `components.tsx`, tests.

**Stage 1 (buttons and +) built, awaiting your review.** `physics/content.ts` (floating spring,
`makeRoom`), uniform `uFloat`. Labels lag when dragged, overshoot on the bounce, smear when
sloshing hard, are enlarged by the lens (more when held) and bent gently at the rim. Joined
labels sit side by side, or stacked when the shapes cover each other. Specimen page only; the
existing label atlas was kept (a new content texture is only needed for the menu, stage 2).
Learned: bending content with the background's own lens gave uneven letter spacing and a
second copy of a word at the rim.

**Stage 2 (toolbar icons and menu) built, awaiting your review.** Stage 1 was committed
(`a2efa06`). The component draws its content into a `Sheet` (`react/menuSheet.ts`); the glass
stretches it to its current shape, rounds it to the outline, bends it at the rim and blurs it
while changing (`contentAt` in `react/dropletMorph.ts`: out by the smallest drop, back inside
it, sharp 0.2 s after the shape arrives). The page's buttons stay, invisible, for input, focus
and screen readers; with reduced motion or no WebGL the page text shows instead. One sheet can
be drawn per page for now. The focus ring is hidden while the shape moves.

### Homepage droplet plan (2026-12-08): approved, both stages

Request: bring the specimen page's glass behaviour into `/design-lab/home`.

Your answers: keep START NOW's growth and the project panel's opening as they are; make the
panel text part of the glass; add no new controls (effects only).

Checked first: with the switch temporarily on, the homepage showed no errors and held 61
frames per second on this desktop. No phone tested.

**Stage 1: switch on droplet glass** (`<GlassStage droplet>` in `glass-home/HomeDemo.tsx`).
Gives droplet bounce, necks, white press light, edge refraction, one shared shadow and
floating button labels.

**Stage 2: panel text inside the glass** (name box, service cards, project details).

- The glass draws each panel's text as laid out in the page, including wrapped lines and
  letter spacing. The page's copy stays, invisible, for layout and screen readers.
- Up to three panels' text at once (today the glass holds one, for the specimen menu).
- At rest it should look as it does now. It differs in motion: it lags and settles with the
  glass, and blurs and sharpens while the glass changes shape (same timing as today).
- The typed name and its placeholder stay page text (caret and phone keyboards need it).
- Reduced motion and no-WebGL keep ordinary page text.
- This replaces the 2026-12-02 decision "long text stays real DOM" for these three panels.
- Chosen: gentle float (lag up to 10 px, one soft settle); the project picture goes in too.

Checks: format, lint, types, Design Lab tests, SSR build, bundle size, before and after
captures. The specimen page and the storefront should not change.

### Homepage droplet glass (2026-12-08): built, awaiting your review

- `HomeDemo.tsx` uses `<GlassStage droplet>`.
- `<GlassPanel ink>` (name box, service cards, project panel) has the glass draw its text and
  pictures: `react/panelInk.ts` paints them from the page layout, `react/usePanelInk.ts`
  redraws on content or size changes and copies the page's fade and blur each frame. Glass
  bodies inside a panel are left out; they draw themselves.
- Up to three sheets at once (`MAX_SHEETS`). A panel's sheet is pinned top left; the menu's is
  still stretched to its shape.
- Checked in headless Chromium: at rest it matches the page text closely; blur on opening;
  line-clamp ellipsis; phone-sized screen; reduced motion keeps page text; specimen menu
  unchanged; 61 fps on the development desktop.
- **To decide:** the droplet switch also doubles the drag stretch of the service cards (it
  was tuned for small drops), so a fast drag skews their text noticeably. Option: keep
  panels at the earlier, firmer stretch.
- Not checked: a real phone, Safari, Firefox, screen readers.

### Scroll limit (2026-12-10): approved and built, awaiting your review

Feedback: scrolling shakes the glass too much. It should still shake, but within a small
boundary. Only the scroll behaviour was to change.

**Cause:** each body follows its place on the page on a spring with no limit, so it trailed by
hundreds of pixels at a fast scroll.

**Decisions:** home and specimen page; reach 14 px; soft (resistance builds, no visible stop).

**Built:** token `scroll.give` (14) and `carry` in `physics/softBody.ts`. It applies only when a
body moves vertically at the same size and is not being dragged or just let go, so drag, bounce,
press, merge, split, the menu and growing containers are untouched. A window resize that only
moves a body vertically is limited the same way.

**Rule to keep:** measure against the layout place, never the drag target: on release the target
jumps from the finger to home, which must not count as scrolling (it would cut off the bounce).

Checked in headless Chromium (1536 x 700): furthest trail 260 to 14 px on the specimen page and
510 to 13 px on the home service cards; a 150 px drag still bounces about 29 px past home. Design
Lab tests, types, lint and Prettier pass. Not checked: the feel by hand, touch devices, Safari,
Firefox, production build and bundle size (the dev server was running).

## Reminders to raise with you

Raise these when branding or going live comes up.

- [ ] **Corrected logo:** the supplied artwork reads "soloutions ltd."; replace every file when
      the designer sends the fix.
- [ ] **Original SVG files:** stacked and side-by-side, light and dark, and the icon alone, to
      replace the versions taken from the PDF.
- [ ] The guide's side-by-side wordmark is a slightly different dark colour from the stacked
      one; ask the designer which is right.
- [ ] Live site, CMS, favicon, invoice and emails still carry the old brand.
- [ ] The live site still has its light/dark switch and follows the device's dark setting;
      remove it when the redesign replaces the site.

## Open items (waiting on you or the team)

- [x] New brand guide and logo received (2026-12-08). See the new brand plan above.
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

- **Running Vitest also deletes `public/hot`** (it loads the Vite config). With the dev server
  still running, the page then silently serves the old build: recreate the file with the dev
  server's URL, or restart `npm run dev`.
- **The React Compiler memoises on object identity.** The theme store therefore replaces the
  theme object on every change (`tokens.ts`). Never mutate it in place, or React will miss the
  change.
- **React StrictMode mounts twice in dev.** The engine and bodies must survive
  mount → unmount → mount. For example, label-atlas slots are reclaimed on every mount.
- **The engine writes `style.transform` on raised bodies** (lift on all, drag and stretch on
  draggable ones) so the DOM follows the glass.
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
