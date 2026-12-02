# Frontend redesign: dossier

**Read this first in every session.** It records where the redesign stands, what has been
decided, what's open and what to remember. Update it at the end of every iteration.

Last updated: 2026-12-02 (iteration 1).

## Where we are

| Item          | Status                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| Current phase | Theme iteration 1, built and awaiting your review                                                              |
| Live sandbox  | `/design-lab` (public but unlisted, `noindex`). Demos: `home`, `glass-theme`, `liquid-glass`                   |
| Next step     | Review `/design-lab/home` and `/design-lab/glass-theme` with the designer; tune using the panel; send feedback |
| Storefront    | Untouched. The redesign replaces it only after the theme and the new homepage are approved                     |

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

| Date       | Decision                                                                                                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-02 | Design work lives in this repo's Design Lab. The old `video-animation-test` folder is frozen                                                                                                                                                           |
| 2026-12-02 | Design Lab is public but unlisted (no links, not in the sitemap, `noindex`)                                                                                                                                                                            |
| 2026-12-02 | Rendering: **WebGL for all glass**. One shared full-screen canvas draws every glass body                                                                                                                                                               |
| 2026-12-02 | The renderer uses **plain WebGL2, not three.js**. three.js put the lab's chunk 18 KiB over the CI largest-chunk budget (106 KiB), which would block deploys; the renderer only needs two full-screen shader passes. The storefront bundle is unchanged |
| 2026-12-02 | Motion: **our own physics core** (soft body + liquid + ripples), no animation library for glass                                                                                                                                                        |
| 2026-12-02 | Text: short labels are drawn inside the glass (they refract and ripple); typed and long text stays real DOM. Labels keep a hidden DOM copy for accessibility                                                                                           |
| 2026-12-02 | Glass refracts only what's in the WebGL scene (backdrop, images, video, other glass). DOM text is laid out so it never needs to sit _under_ glass; where unavoidable, the glass shows a frosted tint                                                   |
| 2026-12-02 | Theme modes: **light and dark** from the start                                                                                                                                                                                                         |
| 2026-12-02 | Colours: **placeholders** until the new brand guide arrives (the new logo is purplish). The palette is tokenised so swapping it is a token edit                                                                                                        |
| 2026-12-02 | Font: SF Pro via the system font stack on Apple devices (its licence forbids self-hosting); **Inter** elsewhere (already self-hosted in this repo)                                                                                                     |
| 2026-12-02 | Iteration 1 builds only what the homepage needs: Button, expanding container, text field. The other components are specified as rules in the guideline and built later                                                                                 |
| 2026-12-02 | Tuning: a live panel in the Design Lab with "Copy values"; approved values go into `tokens.ts`                                                                                                                                                         |
| 2026-12-02 | Homepage layout: studio backdrop with silk (drifts slowly and reacts to the cursor), placeholder logo, placeholder headline, Start Now button at bottom-centre                                                                                         |
| 2026-12-02 | Start flow: clicking Start Now grows a container out of the button with an "Enter your name" field. Submitting shows "Nice to meet you, {name}". Nothing is stored or sent                                                                             |
| 2026-12-02 | The dossier lives in the repo (this file), linked from `CLAUDE.md`                                                                                                                                                                                     |

## Iteration log

### Iteration 1 (2026-12-02)

Built:

- Glass theme engine in `resources/js/design-lab/glass-theme/` (plain WebGL2, no 3D library):
    - **Tokens:** `tokens.ts`, the one source of truth for every value.
    - **Physics:** `physics/softBody.ts`.
    - **WebGL renderer:** `renderer/`.
    - **React components and tuning panel:** `react/`.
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

## Open items (waiting on you or the team)

- [ ] New brand guide: colours, logo (purplish), fonts. Then replace the placeholder palette in
      `tokens.ts` and the logo on the homepage.
- [ ] Headline copy for the homepage.
- [ ] What happens after the name step (the next step of the Start flow).
- [ ] Designer review of the material and physics. Feedback goes into the next iteration.
- [ ] Confirm the provisional choices above.

## To-do (next iterations)

- [ ] Tune the material against reference image 1. Idle glass should be clearer, with thicker
      rim refraction.
- [ ] Liquid shape on hover: image 2 shows a taller crest under the cursor.
- [ ] Adaptive ink: text and labels switch between light and dark depending on what's behind
      the glass (a principle from the reference video; not implemented yet).
- [ ] Metaball merging (two bodies joining with a liquid neck), needed for menus and toggles.
- [ ] Drag interactions (slider and toggle thumbs that become magnifying lenses).
- [ ] The remaining components: nav bar, sidebar, cards, modal, dropdown, toggle, slider,
      floating action controls, image containers and animated navigation. Their rules are in
      `theme/components.md`.
- [ ] Images and video in the WebGL scene, so glass can refract them.
- [ ] Performance pass on a real mid-range laptop and phone.
- [ ] Accessibility pass: contrast in both modes, focus, reduced motion and screen readers.

## Points to remember

- **The React Compiler memoises on object identity.** The theme store therefore replaces the
  theme object on every change (`tokens.ts`). Never mutate it in place, or React will miss the
  change.
- **React StrictMode mounts twice in dev.** The engine and bodies must survive
  mount → unmount → mount. For example, label-atlas slots are reclaimed on every mount.
- **Draw order:** raised bodies draw first, inset bodies (fields) last, because children
  register before parents.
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
| Homepage demo               | `resources/js/design-lab/glass-home/HomeDemo.tsx`         |
| Designer's briefs (summary) | `theme/README.md`, "Sources"                              |
