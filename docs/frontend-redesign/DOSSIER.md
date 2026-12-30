# Frontend redesign: dossier

**Read this first in every session.** Where the redesign stands, what has been decided, what's open and what to
remember. Update it at the end of every iteration.

Last updated: 2026-12-26 (CMS label, breadcrumb, favicon and ring-logo pass).

## Where we are

| Item         | Status                                                                                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base         | Rashed's work (2026-12-10 to 2026-12-26): the new home at `/` and the glass CMS. Incomplete; we continue from it.                                                      |
| Theme source | Ported from `OSL_demo/index.html`, now **outdated**. The ported code is the source of truth.                                                                           |
| Public site  | `/` = new home (`resources/js/new-home/`). `/services` and the company pages in the new look; `/old-web` removed 2026-12-30 (redirects only).                                                                                  |
| CMS          | Glass theme on every admin, employee portal and client portal page (`resources/js/cms-glass/`). Many UI bugs, to be discussed.                                         |
| Refactor     | Phases 0–2 done (new home and CMS split into modules, verified identical).                                                                                             |
| Docs         | CMS and new home documented (this folder).                                                                                                                             |
| Earlier work | The Design Lab glass (WebGL2 soft-body "jelly") and its docs are archived in [`archive/`](archive/README.md). The code is kept at `/design-lab`; no live page uses it. |
| Next step    | Continue the remaining CMS, employee-portals and client-portal UI/UX traversal. Start from "Tomorrow handoff" below and `Left to do`.                                  |

## How we work

**These rules bind every session and every AI working on the redesign.** They are the project lead's standing
instructions (2026-12-26); follow them in every interaction.

1. **Plans first.** Every plan is approved before building.
2. **Ask, don't assume.** Open questions go to the lead as multiple-choice options. Development decisions are the
   lead's.
3. **Minimal change.** Only what a task needs is changed.
4. **The theme definitions are fixed.** Do not change the glass theme: not the engine's mechanics, the shaders, the
   springs, the material, the colours, the type or the class vocabulary (`resources/js/cms-glass/`,
   `resources/css/cms-glass/`, `resources/js/new-home/`). Fix the _mistakes_: pages that misuse the theme, a bug
   in how a rule applies. A theme-level bug fix is a one-line, explained fix, never a retune.
5. **Design only.** No functionality change: same data, same steps, same checks, same actions, same texts' meaning.
   **No backend change** of any kind (PHP, routes, migrations, config, database).
6. **Act as an expert UI/UX designer and researcher.** See every screen from its user's side: what is unclear,
   hard to reach, hard to read, inconsistent, surprising, slow to understand or easy to get wrong, including what a
   developer's eye passes over (contrast, focus order, empty and loading states, long names, small screens, error
   messages, touch targets, alignment, rhythm). Fix the obvious problems too. The aim is a website and a CMS with
   no UI/UX fault at all.
7. **Verify on screen.** A UI change is not done until it has been seen in a browser (the dev server at
   `localhost:8000`; the CMS screen lock PIN is the lead's to give).
8. **Git.** Commit and push only when asked, to both remotes (`origin` = GitLab, `github`).
9. **Few, efficient iterations.** Each ends with a review; feedback and decisions are logged below.
10. **Every UI change is checked at every screen size** (the project lead's standing order, 2026-12-27; it binds every
    session, every AI and every developer). Phones 320, 350, 375 and 425 px (and 390, 430), foldables and tablets, **each
    in portrait and in landscape**, then laptops, desktops, ultra-wide and 4K. The full list is `e2e/audit/sizes.mjs`
    (37 sizes); never skip or remove one. A page is done only when it was measured at all of them (`e2e/audit/crawl.mjs`)
    and looked at, with the glass on, at a phone, a phone on its side, a tablet, a laptop and an ultra-wide or 4K size.

11. **Everything in the interface counts, not only pages at rest** (the project lead's standing order, 2026-12-27). Every
    component, element, menu, panel, dialog, dropdown, notice, form, state, interaction and animation that a person can
    see or use is checked and has to be right: its glass, its place, its behaviour with mouse, touch and keyboard, its
    accessibility and its ease of use. [`UI-CHECKLIST.md`](UI-CHECKLIST.md) is the list; go through it for every page.
    Work as an expert UI/UX researcher, with today's principles of accessibility and usability, not as a programmer who
    only makes it run. Rules 4 and 5 still hold: no backend change, no functionality change, and the core theme is
    not changed; only what misbehaves is corrected.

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
| [`testing/`](testing/README.md)                | The frontend tests: manual and automated, same numbers, with progress and faults                                     |
| [`UI-CHECKLIST.md`](UI-CHECKLIST.md)           | **Binding.** What has to be right on every page, in every part and state of it                                       |
| [`brand.md`](brand.md)                         | The final brand guideline of December 2026: colours, typeface, logo rules                                            |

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

### CMS UI/UX pass, part 1 (2026-12-26), and the handoff

**Done in this pass** (all frontend, design only; verified on screen at `localhost:8000` unless noted):

- **Home reels showed captions over empty panels.** Cause: the local app reads a shared database (`192.168.0.111`) that
  holds 5 reel videos Rashed uploaded on another machine; their files are not on this machine (403), so the panels
  were empty while his new hover captions (title / description, top left) still showed. Fix in
  `new-home/clipPool.js`: a CMS video that cannot load falls back to a built-in clip in that player and its caption
  stays hidden. With working files nothing changes. Verified (Playwright screenshot of the reels playing).
- **Table rows, every table** (`cms-glass/18-fixes.css`): cells 6 px top/bottom (a text row with its round actions
  is 44 px); thumbnails in table cells 32 px (Brands, Home videos); glass dropdowns in a table cell are compact
  (2 rem, 13 px); bare `<th>`/`<td>` get a side inset in `@layer base` (page classes still win); an empty `<tbody>`
  says "Nothing to show yet." Rows with two lines of text are 48 px.
- **Glass dropdowns never narrower than their text** on desktop (`.gs-field { min-width: max-content }`); the fixed
  `w-28` / `w-32` filter wrappers in Tasks, Orders and Transactions became content-sized / `w-40`.
- **Intro strip aligned with the page column** (`:has()` rules in 18-fixes; 63 pages centre a narrower column).
- **Engine fix** (`GlassEngine.ts`): no glass for pieces inside a closed `<details>` (it stood as a ghost under
  "Industry list" on Client companies and refracted the heading); the observer also watches `open`.
- **Missing page titles added** (`text-2xl font-bold`, named as in the sidebar): Dashboard, Admins, Meal Management,
  Configuration (its card now left-aligned with its links), Contacts, Subscriptions, Review Control. Chat archive:
  "Inbox Archive" → "Chat Archive" (and the "Inbox Archieve" typo in its tab title).
- **Breadcrumb for the security screens** (Recycle bin, Signed-in devices, …): AdminLayout falls back to the name in
  `lib/cmsExtraLinks.ts` (`extraLinkName`).
- **27 empty states** in faint monospace capitals (`text-violet-400/30`, failing contrast) → `text-sm text-zinc-500`.
- **Customer Support page crashed** (blank black page) on conversations whose client account is gone (`user` null).
  The list now shows them as "Deleted client" (`withUser` in `CustomerChat/Index.tsx`; display only).
- **Home videos:** broken posters no longer spill their alt text (alt was a duplicate of the title beside it, now
  empty); the page got its intro strip (`PageIntro.tsx`). _Not yet seen on screen (the session was stopped)._
- **Offer builder** (`components/Offer/CreateOfferModal.tsx`): on `CmsModalFrame` inside `.cms-glass`, slate colours
  → the theme's zinc ink, fields lose their own dark fills, steps fade instead of sliding, footer buttons are the
  house glass buttons. _Not yet seen on screen: open Customer Support → a conversation → Create offer, walk the 3
  steps, check the category cards and inputs._
- Rules written into "How we work" above and into `CLAUDE.md` (they bind every session).

**Pages seen and fine or fixed:** sections, section pages, dashboard, agency overview, orders, projects, tasks,
transactions, companies, order requests, employees, attendance, leave, payroll, evaluations, job listings, meal
management, admins, roles, configuration, emergency, storage clean-up, application log, locked accounts, recycle bin,
signed-in devices, customer support, leads, announcements, chat archive, contacts, subscriptions, review control,
categories, portfolios, sub-categories, FAQs, testimonials, brands, clients, home videos (before the last fix).

### Full CMS UI/UX pass, continued (2026-12-26)

- Sections: fixed the phone card grid to one readable column at the narrow layout.
- Operations: checked the section page, Invoices, Expenses and Accounting on screen; the existing layouts read cleanly
  and preserve their content and actions.
- Orders / Transactions: separated destructive actions into their own full-width right-aligned row on narrow layouts
  and a divided action group on wider layouts; kept date controls aligned.
- Transactions: removed the 2,550 px fixed table width, prioritised the essential columns at laptop widths, and hid
  the gateway-detail columns until the wider layout has room. Verified no page-level horizontal overflow.
- Leave: delete actions now use the destructive red tone; number spinners are removed from visible number controls.
- Payroll: added explicit empty states for payroll runs and staff salaries.
- Projects: replaced the lone icon-only create action with a labelled "Create project" button.
- Attendance: rule fields now align to the bottom of their row when a two-line label makes one column taller.
- Customer Support: replaced the leftover terminal labels with plain "Customer conversations" and
  "Select a customer conversation" copy.
- Removed the known inline violet glow overrides from the Client and Subscription icon tiles.
- Validation: `npm run lint:check` and `npm run types:check` pass.

### Field label letter-spacing pass (2026-12-26)

- Field labels now use normal letter spacing across the CMS and public site.
- The add-employee and offboarding employee forms no longer use the technical monospace/tracked label constants.
- Verified the add-employee form in the browser at desktop and 375 px widths: every sampled label reports
  `letter-spacing: normal`, with no horizontal overflow.
- Validation: `npm run lint:check` and `npm run types:check` pass.

### CMS breadcrumb and brand pass (2026-12-26)

- Breadcrumb entries are now links: "CMS" goes to `/admin`, and the page/section crumb goes to the active
  CMS section.
- The breadcrumb separator uses a vertically aligned Lucide chevron instead of a text `›`.
- The CMS sidebar, admin sign-in mark and loading mark used a static ring mark. _Replaced on 2026-12-27 by the
  corrected logo (`opticore-icon.webp`), see that day's entry._
- The browser favicon, Apple touch icon and CMS manifest icon use the current OSL brand mark.
- Verified the Employees page in browser: the CMS and section links are separate and clickable, and the chevron
  is one aligned 14 px icon.

### Tomorrow handoff (2026-12-26)

**Where this session ended**

- The CMS UI/UX pass is continuing, not complete. The remaining work is the full traversal in `Left to do`.
- The current branch is clean and the ring-logo work is committed.
- Recent commits:
    - `2660adab` — clickable/aligned breadcrumbs, CMS logo and favicon refresh.
    - `5b190a7f` — replacement of that brand mark with the static ring mark from the live front-end.
- The ring mark and the icons made from it were replaced on 2026-12-27 (see that day's entry).

**Verified this session**

- Employees add page: labels report `letter-spacing: normal` in Chrome at desktop and 375 px widths.
- Employees page: no horizontal page overflow, breadcrumb CMS and People & Structure links are clickable, and the
  separator is a single Lucide chevron vertically aligned with the breadcrumb text.
- Sections page: 375 px phone layout uses a one-column card grid.
- Operations, Invoices, Expenses and Accounting: checked in browser.
- Orders and Transactions: desktop and 375 px filter/action layouts checked; destructive actions are separated.
- Transactions: at the laptop-width 1568 px screenshot, the table fits the card and no page-level sideways overflow
  remains.
- Frontend checks pass: `npm run lint:check`, `npm run types:check`.

**Start here tomorrow**

1. Use this dossier and `known-issues.md` first.
2. Continue with the remaining CMS traversal listed below. Work page by page in a signed-in browser.
3. Check desktop and 375 px widths.
4. Keep field labels at normal letter spacing; preserve letter spacing only for real eyebrows, statuses and display
   headings.
5. The brand source is the logo set in `public/images/logo/` built by `scripts/brand/build_logos.py`.
6. Before changing a shared theme rule, decide whether it is a misuse in markup or a real theme bug. Do not retune
   the glass engine, shaders or fixed theme colours.
7. Do not add backend, route or migration changes. Do not add functionality.

### Logo, layout and accessibility pass (2026-12-27)

**Decided:** keep SF Pro; keep the current sign-in page; backend bugs are documented only. Order of work: finish the
frontend fixes, then automated frontend tests, then manual testing. Counts are in [PROGRESS.md](PROGRESS.md).

- **Logo:** the corrected logo, dark logo, icon and favicons are used on the website and in the CMS. Built by
  `scripts/brand/build_logos.py`. PDF invoices use it too (approved the same day).
- **Measuring tool:** `e2e/audit/` opens every page at up to 25 sizes (320 px to 4K, landscape, foldables) and lists
  cut-off content, overlaps, unnamed fields and small targets. See its README. It cannot see everything: the Projects
  headings below were found by looking at a screenshot.
- **Tables:** 13 tables ran off their card on tablets; each now scrolls sideways inside it. The Projects and Attendance
  headings did not line up with their columns (a `block` class on the heading row).
- **Phones:** Payroll, client page, client reviews, templates, documents, project hold form, staff rooms, staff header,
  client project page, dashboard tabs and portfolio search no longer cut or squeeze content. The three erase buttons on
  Orders and Transactions show their names (they were three identical bins).
- **Titles:** the CMS pages that had none now have one, named as in their breadcrumb. It is for screen readers only on
  Sections, the two chat screens, Evaluate and a single lead, which already show their subject.
- **Fields and buttons:** field labels are tied to their fields; fields and icon buttons without a name got one.
- **Without WebGL** the main and delete buttons were white on white (rule order in `15-tint.css`); fixed in
  `18-fixes.css` with the documented colours.
- **Client sign-in** opened the home page inside a pop-up over the form; it now goes to the home page (`app.tsx`).
- **Removed:** a stock sample video injected into the Hire Us reviews. The Google icon is now a local file.
- **Documented bugs that were frontend code:** BUG-006, BUG-044 and BUG-050 fixed; BUG-052 (backend) added.
- **Left alone:** the blog post hydration notice (its HTML is cleaned in the browser on purpose).

**Left to do (continue here; the page-by-page list is [PAGE-CHECKS.md](PAGE-CHECKS.md), the state of the job is
[PROGRESS.md](PROGRESS.md)):**

1. Check on screen: Home videos (after the poster fix), the Offer builder, Configuration and the new titles.
2. Tour the remaining pages (not yet seen): website-settings (seen earlier, fine), invoices, expenses (+ petty-cash,
   vendors), accounting (+ bank, journal, profit, review), retainers, service-orders, ai-assistant, automation,
   change-history, evaluations/ranking, employees/discipline, /documents, /paperwork, employee-setup,
   clients/deletion-requests, job-applications, portfolio-details, portfolio-credentials, leads/_ (reports, imports,
   calling, calling-app, custom-fields, notifications, scoring-rules, sources, tags, templates), lead-settings/_,
   projects/templates, /workload, /closure-rules, configuration/\* (agency, messages, modules, terms, restore),
   screen/reasons, screen/edit-approvals, two-factor/setup, attendance/holidays, subscriptions offer/custom email,
   every Create / Edit / Show page (Task/Show, Client/Show, …), the employee portal (StaffLayout) and the client
   portal, and phone widths (375 px) for all of them.
3. Known, not yet fixed:
    - ~~Orders / Transactions filter bars~~ Fixed 2026-12-26: destructive actions now have their own separated row/group.
    - ~~Filter labels~~ Fixed 2026-12-26: date controls use the same 44 px height as glass dropdowns.
    - ~~Transactions table~~ Fixed 2026-12-26: responsive column priority removes the 2,550 px fixed desktop table.
    - ~~Leave page~~ Fixed 2026-12-26: destructive Delete tone added; number spinners hidden.
    - ~~Payroll~~ Fixed 2026-12-26: empty payroll and salary states added.
    - ~~Projects~~ Fixed 2026-12-26: create-project action has visible text.
    - ~~Attendance~~ Fixed 2026-12-26: rule fields align to the bottom of the row.
    - ~~Customer Support~~ Fixed 2026-12-26: terminal copy replaced with plain labels.
    - `pages/Admin/Auth/Login.tsx` (the sign-in page) is still the dark "terminal" design (inline styles); it sits
      outside the CMS frame, so decide with the lead before redesigning it.
    - Small inline violet glows (`boxShadow`) on icon tiles in Client/Show, Subscription, Task Create/Edit.
4. How to audit fast: an in-page crawler (hidden same-origin iframes, metrics: row heights, dark panels, light text,
   unlabelled buttons, broken images, overflow) found little; the theme converts most classes. Visual review page by
   page found the real issues. The CMS idle lock fires every few minutes (the lead gives the PIN; type it only on
   `localhost`). Editing any page file makes Vite reload open tabs.
5. Local note: if the CMS looks like the old dark design, `public/hot` is missing (a `vite build` removes it): write
   `http://192.168.0.113:5173` into it while `npm run dev` runs.

## Open items

- [x] Document the new home (`theme/new-home.md`).
- [x] Architecture/refactor proposal: phases 0–2 approved, new home first (2026-12-26).
- [x] Phase 0 for the CMS, phase 2 (CMS engine and CSS split).
- [ ] Optional: split the `GlassEngine` class's methods (needs code changes, your decision).
- [ ] Screenshots for `theme/components.md` (needs you to sign in in a Chrome tab).
- [x] CMS bug list: first batch, modal rewrite and the closing glitch.
- [~] `components/Offer/CreateOfferModal.tsx`: converted, to be checked on screen.
- [~] Full CMS UI/UX pass: part 1 done; continue from "Left to do" in the latest iteration log.
- [ ] Decisions in `known-issues.md` marked "decide" (the SF Pro licence).

### Dashboard Processing animation retest (2026-12-28)

Manual tests 1.1.1 through 1.1.4 passed in Chrome at 1440x900. The Processing card's hard-coded spin animation
was removed after 1.1.1; the live workflow count remains unchanged, and F-031 is closed. The background waves in
1.1.2 drifted smoothly without a jump. In 1.1.3 the pointer light followed the pointer and the glass pieces leaned
and settled as expected. In 1.1.4 the held button compressed and sprang back smoothly.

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
