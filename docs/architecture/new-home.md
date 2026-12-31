# New home page (`/`) and its CMS-managed videos

`/` is the new home page: the OSL demo carried over as its own React entry (`resources/js/new-home`, Blade shell `resources/views/new-home.blade.php`, own Vite input, no site CSS). The demo's markup, CSS and scripts are kept as written (`engine.js`, not linted/formatted); the old website (once under `/old-web`) was removed on 2026-12-30 and its addresses redirect. The demo's own notes are in `/home/rashed/Desktop/OSL_demo/CLAUDE.md`.

- **Videos are CMS-managed** (Website > Home videos, permission key `home-videos`, `Admin/HomeVideoController`, `HomeVideo` model, table `home_videos`). Two lists, `reels` (the circling ring: always 8 panels of 45°, the videos repeat in order to fill them) and `swarm` (the tile mosaic), any number per list, the graphics play 8 at a time and roll the others in (reels: a panel gets the next video once it is off screen; swarm: a player no tile uses any more gets the next video). The home route passes `HomeVideo::forHomePage()` (ready + active, in order) to the page as `data-videos`; an empty list makes that part use the demo's built-in Mixkit clips, so an empty CMS looks exactly like before.
- **Conversion:** an upload of any format is stored on the private disk and converted by the queued `ConvertHomeVideo` job (queue `low`, 58 s limit to fit Horizon's 60 s worker limit) through `HomeVideoConverter`: ffmpeg + ffprobe must be installed on the server (`FFMPEG_BINARY`/`FFPROBE_BINARY`); output is a silent VP9 WebM, first 15 s, longest side at most 640 px, plus a JPEG still for the CMS. The original is deleted afterwards; a failure is shown in the CMS row (status `failed` + reason). Limits and settings live in `config/home-videos.php`.
- **Phones:** the page stays under a phone's WebGL context limit (about 9): service buttons use CSS glass and the modal's WebGL is created on first open (`PHONE` in `engine.js`). Do not add WebGL layers casually.

- **Service buttons and category icons:** the six round buttons on the home page's arc are the active categories that have an icon (`Category::homeServiceButtons()`, CMS sort order, label = category name; the demo's built-in six are the fallback when none). A category's `icon` is any Lucide icon name from `public/data/lucide-icons.json` (every icon incl. aliases, as inner SVG; built by `npm run icons:build`, read by `App\Support\IconCatalogue` for validation and by the CMS `IconPicker` in the browser). The home page draws each in the gradient measured from the original six PNG icons (stroke 1.5 on the 24 grid). The old site's pages only know ~40 of the icons (`categoryVisuals.ts`) and show a default for the rest.

- **Swarm items belong to categories, and can be images:** a `swarm` item in `home_videos` has a `kind` (`video`/`image`) and a required `category_id` (active categories; reels stay category-free and videos only). An image of any format is converted by the same queued job to a WebP (longest side 1000 px, quality 80, max upload 20 MB, `config/home-videos.php`) through ffmpeg; its file path is kept in `video_path`. A category with swarm items cannot be deleted (`CategoryController::destroy`, plus a restricting FK). On the home page the first category in CMS order that has swarm content is selected at the start (its name bold); a click on a category button (not a drag) selects it (`selectCategory()` in `new-home/shared.js`, event `opticore:category`). `new-home/swarmPool.js` holds the swarm's 8 player slots: a slot is only given another item while no tile uses it, tiles pick only from the selected category's slots, and one slot stays in reserve so a switch loads at once. Tiles already on screen never change; with no content in the chosen category nothing changes; with the built-in buttons all swarm content shows.

## Where the buttons lead

"Grow with us" (`#startNow`, `parts/startLink.js`) opens the services page in place; there is no popup any more. As soon as the button shows, the real
`/services` page is loaded out of sight in an iframe (`preload()`); pressing the button uncovers that page through a window that starts as the button's own shape and
grows to the whole screen (650 ms, clip-path). The frame then **stays as the page**: the address changes to `/services` with `pushState` and nothing is reloaded (a
reload painted a blank page for a moment, a visible blink). The page inside reports where it goes (`start-services/frame.ts`, `postMessage`), so the address bar and
the title follow it; its plain links that leave (logo, contact, the footer's links) open in the whole window (`target=_top`), so give any new one `target={leaves()}`.
Back goes through the frame's own steps and then removes the frame, to the home page underneath (kept alive, inert meanwhile); Forward again reloads the page itself.
The frame is drawn without the page's arrival animation (class `osl-instant`). With reduced motion there is no growing: the page opens by a normal load. The frame is
same-origin, which the site's `X-Frame-Options: SAMEORIGIN` and CSP allow.

A service button on the film reel opens `/services/{category}`, with that container open, by a normal load. `parts/scrollCue.js` shows the scroll indicator while the
page is at its start.

Its tiles are the active categories in CMS order (`Category::startServices()`); each category's animated scene and tile colour are chosen on its edit page, or
automatically. A tile's sub services are the category's **Sub Categories** in the CMS (`PortfolioSubCategory`, matched by `category_slug`, in their order): the same records the older
Hire Us page and checkout use. Opening a service (`/services/{category}`, no `#`) lists them; Back closes it.

A sub category's page is `/services/{category}/{sub-category}` (`pages/StartServiceDetail.tsx`, `Category::startServiceDetail()`): its description, the six description points as
"what is included", its **services** as the packages, its FAQs, and the category's Process list as "How it works". The services are the CMS **Services** records of that sub category
(`services.sub_category_id`, edited in the Services module): any number, any names (typically Basic, Advanced, Premium, Custom), each with its own price, delivery time, features and
a **Custom** switch; a Custom service has everything the others have but no price (it shows "Custom quote"). Only active services are shown, in their sort order. The order form questions and
estimates the Services module already had stay on each service. The sub category's older fixed `plans` (Basic, Standard, Premium) are untouched: the Hire Us checkout that paid from them was removed with `/old-web` (2026-12-30). The migration that added the sub category to services copied each sub category's plans once into Basic, Advanced, Premium and Custom services. A service's address
is the sub category's slug plus its name (`logo-basic`). Empty fields are left out. The sub category's page address comes from its slug.
(The category form's own "Sub services" list showed only on the old service pages, removed with `/old-web`.)

The services page (`pages/StartServices.tsx`, code in `resources/js/start-services/`, client-rendered) has one tile per active category in CMS order
(`Category::startServices()`); each category's animated scene and tile colour are chosen on its edit page, or automatically. Opening a category
(`/services/{category}`, no `#`) shows its sub categories; Back closes it. The old `/services/company...`, `/services/individual...` and `/start-services...` addresses redirect.

A sub category's page is `/services/{category}/{sub-category}` (`pages/StartServiceDetail.tsx`, `Category::startServiceDetail()`): search in the header, a **gallery**, the
description points as "what is included", the category's Process ("How it works"), the sub category's services as the packages, its FAQs, and a footer (contact
details from the website settings, policy links, the SSLCommerz payment channels). The gallery is the pictures, uploaded videos and YouTube links added under **Sub Categories**
in the CMS (the Gallery section of a sub category's edit page; they are stored as `portfolios` rows with `sub_category_id`, the table the older site also reads). There is no separate
Portfolios section in the CMS any more (removed, with its Details and Credentials pages); without gallery items the category's animated graphic shows.

A page listing every price at once (`Category::startPriceList()`) is stashed in the Design Lab (`/design-lab/all-services`); `/services/all` leads to `/services`.

**Weak phones** (`new-home/lite.js`): a touch screen that asks to save data, has 4 GB of memory or less, or has a small graphics chip gets a light version with the same scroll and timing, drawn from pictures prepared once:

- **Logo and reel band** (`parts/lightLogo.js`, `lightReels.js`): from the first scroll step the SVG is hidden and each of its parts, baked once, is put together on one canvas that is only moved. The cone turns see-through over the zoom instead of the glass cone. A change to the mark in `markup.html` or to the scroll's motion in `logoScroll.js` must be checked in both versions.
- **End section** (`parts/lightReveal.js`): the plant video is not used; 40 stills in `public/new-home/sprout-frames/` (640x360 WebP, 00 is the start, 01-39 run from 1.0 s to the end) are blended on one canvas. Cut them again with ffmpeg if `sprout.mp4` changes. The story, friends and logos are moved rather than laid out again, and drawn only when the scroll moves.
- **No video plays** (`parts/stills.js`): after the opening, one still of each clip is taken, one at a time, and the video let go of; the reel band and mosaic are built from those before the scroll reaches them. Starting several videos at a transition stalled the scroll. Layers that cannot be seen are not drawn (`underCover()`).
- **Ball** (`parts/growBall.js`): a plain circle on top. **Mosaic** (`parts/stillSwarm.js`): one picture looped by CSS.
- **Waves** are drawn once (`preserveDrawingBuffer`, because the brand story copies them); plain CSS glass, no edge glow, no reel captions, fewer story particles, no Overlay blending, no hidden preload of `/services`, and the scroll follows the finger sooner.

**Lighter loading on phones** (2026-12-31): a phone (`PHONE`) is given `/new-home/sprout-m.mp4` (960 px wide, 0.7 MB) in place of `sprout.mp4` (2.9 MB); cut it again from `sprout.mp4` with `ffmpeg -vf scale=960:-2 -c:v libx264 -preset slow -crf 27 -g 4 -keyint_min 4 -sc_threshold 0 -pix_fmt yuv420p -movflags +faststart -an` (keep the dense keyframes: the clip is scrubbed by the scroll). Google Tag Manager (`new-home.blade.php`) loads on a phone about 4 s after the page loads, in an idle moment, not at the first touch; on a computer it loads as before (first interaction, or 8 s). The hidden `/services` frame (`startLink.js`) is created in an idle moment, and not at all on data saver or a 2G/3G connection (pressing the button then loads it as usual).

**Invisible work is skipped:** the glass "Grow with us" button (`liquidButton.js`) copies the waves, swarm and logo behind it every frame, which is its biggest cost (profiled 2026-12-31: `drawImage` + `texImage2D`, a quarter of the main thread while scrolling). It is not drawn while the page hides it with the class `oc-start-off` (before the category buttons are out, and after they have gone), except for the 600 ms after it forms, so its first visible frame is still the drop. A new part that draws every frame should do the same: skip the frame when nothing of it can be seen.

**Automatic switch** (`watchFrameRate()` in `lite.js`, started from `engine.js` for touch screens that did not get the light version): a phone the checks above miss (an iPhone, or an Android phone with plenty of memory and a slow chip) is timed for 4 s, 3 s after the page starts; if 60% or more of the frames take over 33 ms, `localStorage['osl-lite']` is set and the page reloads once, in the light version, which that phone then starts in for 30 days. Never on computers, never with `?lite=` in the address. To try the full version again on such a phone, open `/?lite=0` (it does not clear the flag) or clear the site's data.

Nothing inside the logo's SVG may animate there: any change repaints all of it. `?lite=1` / `?lite=0` forces the version either way, and `?fps=1` shows frames a second, the scroll frame and the version on screen. A new home part that draws every frame should check `LITE` (`shared.js`).
