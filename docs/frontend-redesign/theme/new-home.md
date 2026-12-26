# Glass theme: the new home (`/`)

The public home page, written from the code on 2026-12-26. It is the OSL demo carried over unchanged, plus small
fixes (CSP for the video, one part failing can't stop the rest, lower resolution on phones, diagnostics).

## How it is served

|           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route     | `GET /` → `view('new-home')` (`routes/web.php`). Not an Inertia page: no shared props, no SSR, no site layout.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Shell     | [`resources/views/new-home.blade.php`](../../../resources/views/new-home.blade.php): title, favicon, `@vite('resources/js/new-home/main.tsx')`, `<div id="new-home-root">`. Also the SEO tags (description, canonical, Open Graph, Twitter, organisation JSON-LD) and the same Google Tag Manager loader as the old site (deferred to the first interaction or 8 s).                                                                                                                                                                          |
| Entry     | [`main.tsx`](../../../resources/js/new-home/main.tsx) mounts [`NewHome.tsx`](../../../resources/js/new-home/NewHome.tsx). It sets the markup once (`dangerouslySetInnerHTML` of `markup.html`) and calls `startNewHome()` in an effect. React never touches the markup again.                                                                                                                                                                                                                                                                 |
| Markup    | [`markup.html`](../../../resources/js/new-home/markup.html) (172 lines): the wave canvas, the logo SVG (with its gradients and masks), the name, Start Now, and the service modal. Other sections are created by the script.                                                                                                                                                                                                                                                                                                                  |
| Behaviour | [`engine.js`](../../../resources/js/new-home/engine.js) (about 150 lines) starts the thirteen parts in order. Each part is its own module in [`parts/`](../../../resources/js/new-home/parts/) (moved there unchanged on 2026-12-26). [`shared.js`](../../../resources/js/new-home/shared.js) holds `PHONE` and the cleanup list, and [`clipPool.js`](../../../resources/js/new-home/clipPool.js) the shared video clips; all three are made fresh on every start. The part files are Prettier-formatted but keep `@ts-nocheck` and lint off. |
| Styles    | [`home.css`](../../../resources/js/new-home/home.css) (568 lines). Isolated: this page loads nothing else.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Assets    | `public/new-home/sprout.mp4` (re-encoded with frequent keyframes for smooth scrubbing), `public/new-home/name.webp` (the name artwork). Lenis comes from npm as `lenis-osl-demo` (1.0.32).                                                                                                                                                                                                                                                                                                                                                    |
| Bundle    | Left out of the CI bundle budgets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## The parts

Each part is an `init…()` function in `parts/<name>.js` that returns a cleanup. `run(name, …)` starts each one in a `try`, so one
failing doesn't stop the others.

| #   | Name (`?off=`) | Function             | What it does                                                                                                                                                                                                                                                                                                          |
| --- | -------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `intro`        | `initLogoIntro`      | The logo forms: ring and crescent turn into place, the core pops, a window uncovers the cone, light streaks lead its edges, a shimmer runs into the core and lights it. Each piece is its own layer animating only position and opacity (Web Animations); at the end the layers are swapped for the finished drawing. |
| 2   | `scroll`       | `initLogoScroll`     | **The timeline** (below). There is no real scrolling and no scrollbar: wheel, touchpad, touch and keyboard move a progress value.                                                                                                                                                                                     |
| 3   | `wave`         | `initWaveBackground` | The silk waves (the same artwork the CMS uses).                                                                                                                                                                                                                                                                       |
| 4   | `button`       | `initLiquidButton`   | **Start Now**: the water-droplet glass button. The CMS button physics were taken from this.                                                                                                                                                                                                                           |
| 5   | `cone`         | `initConeGlass`      | As the logo zooms in, the coloured cone turns into clear glass (Start Now's look, no shadow or interaction), drawn on its own canvas and bending the rings behind it.                                                                                                                                                 |
| 6   | `reels`        | `initLogoReels`      | A band of video panels inside the sky-blue part of the logo's ring, with glowing edges and dividers, turning once a minute. Slides in at frame 48, fades out between 145 and 205. Stock sample clips.                                                                                                                 |
| 7   | `icons`        | `initServiceIcons`   | Six round glass service buttons on an arc on the purple ring (Start Now's glass, round, with icons). They form one by one, left to right, at frame 205. A click fires `opticore:service`.                                                                                                                             |
| 8   | `swarm`        | `initVideoSwarm`     | An endless mosaic of rounded video tiles behind the logo, drifting right to left at about 40 px/s. It arrives and leaves with the service buttons.                                                                                                                                                                    |
| 9   | `glow`         | `initLogoGlow`       | Once the logo is in its final place (frame 205): a still, soft glow about 12 px wide along the logo's outer edge and hole, in the colour at each spot. Fades in over 0.6 s.                                                                                                                                           |
| 10  | `story`        | `initBrandStory`     | After the purple circle covers the screen: the headline "Writing the Best Chapter of your / Brand Story" rises word by word out of a blur; a large curve rises and opens onto the waves; "friends" rides up inside it; a grid of client logos; the curve clears.                                                      |
| 11  | `sprout`       | `initSproutReveal`   | A circle grows from the centre; inside it the sprout video is scrubbed by the scroll (the plant grows as you scroll). "Make your" and "sales grow" slide in from the sides (dark blue on the background, white over the video).                                                                                       |
| 12  | `clients`      | `initClientsSection` | "Clients Success": a white section rises with a row of looping cards, a counter and round arrows. Hovering a card fills it deep blue from the bottom. On phones: one card at a time, swiped.                                                                                                                          |
| 13  | `modal`        | `initServiceModal`   | Start Now shrinks to a bead and blooms into a clear glass lens panel: a service dropdown that buds out as liquid (goo filter), three pills (Company, Individual, Other's) and Continue. The panel behaves like the button: hover ripples, press, drag, jelly release. Continue fires `opticore:continue`.             |

## The scroll timeline

`initLogoScroll` ([`parts/logoScroll.js`](../../../resources/js/new-home/parts/logoScroll.js#L17)) turns input into a progress value
(0–1), mapped onto **725 frames** (30 fps; frames 0–205 follow a reference video frame by frame). Every other part
reads the frame and plays its piece. It starts once the intro has finished and is ignored while the modal is open.

| Frames  | What happens                                                                                |
| ------- | ------------------------------------------------------------------------------------------- |
| 0–48    | The name fades (gone by 45); the mark zooms toward the lower right                          |
| 48–145  | Hold; only the cone creeps round                                                            |
| 145–205 | Final move to bottom centre; ball and crescent turn round the ring, the cone round the ball |
| 205     | Rest (about 3 notches). Service buttons, video swarm and glow appear                        |
| 205–245 | The ball grows until purple covers the screen                                               |
| 245–265 | Headline builds                                                                             |
| 265–295 | Headline shrinks into place                                                                 |
| 295–375 | The curve rises                                                                             |
| 375–425 | "friends"                                                                                   |
| 425–525 | Client logos rise                                                                           |
| 525–545 | The curve clears the screen                                                                 |
| 545–605 | Sprout view grows from a dot; video scrubbed                                                |
| 605–665 | Clients Success rises                                                                       |
| 665     | Rest (about 3 notches)                                                                      |
| 665–725 | It leaves upwards; then **everything restarts** (the intro replays)                         |

Input: about **102 wheel notches** end to end (`WHEEL_TOTAL` 10200); a finger travels **7.24 screen heights**.
Progress eases toward its target, covering 10% of the remaining way per 60 fps frame (`LERP` 0.1). Touch follows the
finger while down and keeps the swipe's speed after it lifts. The share of scroll each stretch gets is set in
`PARTS` ([`parts/logoScroll.js:75`](../../../resources/js/new-home/parts/logoScroll.js#L75)).

## How the parts talk to each other

There are no imports between parts. They share state through:

| Channel                                     | Examples                                                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Properties on the logo element (`.oc-icon`) | `icon.logoState` (the frame `f`), `icon.coneGlass`, `icon.coneGlassReady`                                                                                                                                             |
| Globals on `window`                         | `window.initLogoIntro` (the restart replays the intro), `window.ocCurve`, `window.ocReveal`, `window.ocDrawReveal`, `window.ocDrawClients` (sections that Start Now's and the modal's glass redraw inside their lens) |
| DOM events                                  | `opticore:logomove`, `opticore:service` (`{ service, label }`), `opticore:continue` (`{ service }`)                                                                                                                   |
| Shared canvases                             | Parts copy the wave canvas (`#waveCanvas`) each frame, so **start order matters** (the wave part runs before those that copy it)                                                                                      |

Nothing in the app listens for `opticore:service` or `opticore:continue` yet.

## Glass on the home

The home's glass is the original that the CMS copied:

- **Start Now** (`.lg-btn`, `initLiquidButton`): its own WebGL canvas. Lens magnification and rim bending, frosted
  view, rim light and gloss, shadow, a water-ripple surface, letters that float on the water. Hover light and squash,
  press, rubber-band drag, droplet stretch toward the pointer, jelly release. The CMS's button numbers (follow
  2.0 × / 1.4 × height, 260 ms minimum press, 3 s jelly) come from here.
- **Service modal** (`.om-layer`, `data-style="lens"`): a clear lens on its own canvas that redraws what is behind
  it, including the sections (`ocDrawReveal`, `ocDrawClients`). The CMS's sheet shader is a port of it.
- **Dropdown pills** bud out as liquid through an SVG goo filter (`#omGoo`). The CMS replaced this with one panel.
- **Cone glass** and the **service buttons** reuse the same look.

## Brand and type

- Logo: an inline SVG with blue-to-purple gradients (`#0ba2e8` → `#0c47be`, lower `#002497` → `#04bbfc`, an edge
  sweep through `#d8b9ff` to `#fffff6`). The name is a picture (`name.webp`).
- Fonts: the system stack `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", Roboto, Arial`
  (no font files are loaded, so Inter appears only if installed).
- Headline colour: pink-magenta, thin then bold.

## Diagnostics

Add to the address:

| Parameter          | Effect                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `?off=swarm,reels` | Leave those parts out (names in the table above)                                                          |
| `?lite=1`          | Same as `?off=swarm,cone,reels,glow`                                                                      |
| `?debug=1`         | On-screen log: device and WebGL facts, which parts started, errors, lost WebGL contexts, memory every 3 s |

On phones (coarse pointer, short side ≤ 820 px) the full-screen layers draw at pixel ratio 1.5 instead of up to 2.

## Placeholder content

| What                       | Source                                                          | Note                                                                                                             |
| -------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Video clips (reels, swarm) | `public/new-home/clips/<id>.mp4` (copies of Mixkit stock clips) | Free stock clips, self-hosted since 2026-12-26                                                                   |
| Client logos (brand story) | `public/new-home/logos/<slug>.svg` (copies of Simple Icons)     | **Famous brands as placeholders** (Google, Apple, Netflix, Spotify, Meta, Samsung, Intel, Nvidia, Airbnb, Uber…) |
| Service buttons            | `SERVICES` in `parts/serviceIcons.js:33`                        | Video & Motion, Creative Design, Digital Marketing, Web & App, 3D Visualization, Real Estate Media               |
| Modal services             | `markup.html:144`                                               | Graphic Design, Video Production, Web Development (differs from the six above)                                   |
| Client cards               | `initClientsSection`                                            | The sample's four, looping                                                                                       |

None of it comes from the CMS yet. Nothing is loaded from third parties (see `public/new-home/PLACEHOLDERS.md`).

## Reduce Motion

Only for visitors with the system setting on (`prefers-reduced-motion: reduce`, read once at start as `REDUCE` in
[`shared.js`](../../../resources/js/new-home/shared.js), and an `@media` block at the end of `home.css`). Everyone
else gets exactly the page above. The rule is the CMS's: nothing floats, springs, grows or squashes; light, colour
and fades still answer; things that open or arrive are simply there. The scroll story itself is kept, because the
visitor drives it.

| Part                                            | With Reduce Motion                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Logo intro                                      | Skipped: the finished logo at once (the intro's existing no-animation path). The restart at the end does the same.                              |
| Logo float, aura, breathing glow, landing rings | Off                                                                                                                                             |
| Name and Start Now arrival                      | Simply there                                                                                                                                    |
| Waves                                           | Slow drift, 0.35 instead of 1.8 (the CMS's Reduce Motion speed); the pointer still bends them                                                   |
| Start Now and the service buttons               | No squash, stretch, wobble, drag or growth (springs held at rest each frame); hover and press light still answer; no hover lift or press squash |
| Service buttons forming                         | Appear at full size; only their light fades                                                                                                     |
| Reels                                           | The band is there whole and does not turn; it still fades with the scroll                                                                       |
| Video swarm                                     | No drift; tiles still fade in and out                                                                                                           |
| Service modal                                   | Opens and closes in place at full size (no bead, bloom or fall back into Start Now); contents still fade in; no sheet drag or jelly             |
| Dropdown, pills, field                          | The drop takes its shape at once; the pills are out (or in) at once with no budding or wobble; the field and pills don't follow a drag          |
| Clients cards                                   | The blue fill appears at once (no wipe)                                                                                                         |
| Headline, curve, sprout, Clients Success        | Unchanged (driven by the scroll)                                                                                                                |

Checked 2026-12-26: without the setting, the 15 timeline captures match the baselines (with Tag Manager blocked,
whose script shifts the seeded randomness); with it, no errors, the logo is complete at 300 ms, and the modal and
dropdown are fully open within 150 ms.
