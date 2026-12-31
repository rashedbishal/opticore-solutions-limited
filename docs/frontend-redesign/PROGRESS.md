# Frontend progress

Updated 2026-12-27. Order of work: finish the fixes, then automated frontend tests, then manual testing by hand.
Backend bugs are only documented, in [BUGS.md](../agencyos/testing/BUGS.md).

**This file is the working memory of the job.** A new session (or another AI or developer) starts here, not from an old
chat: read this page, then "How we work" in [DOSSIER.md](DOSSIER.md), then carry on at the first unticked page in
[PAGE-CHECKS.md](PAGE-CHECKS.md). Write findings and decisions here or in the dossier as they happen.

**Every UI change is checked at every screen size** (the project lead's standing order, 2026-12-27; it binds every
session, every AI and every developer). Phones 320, 350, 375 and 425 px (and 390, 430), foldables and tablets, **each
in portrait and in landscape**, then laptops, desktops, ultra-wide and 4K. The full list is `e2e/audit/sizes.mjs`
(37 sizes); never skip or remove one. A page is done only when it was measured at all of them (`e2e/audit/crawl.mjs`)
and looked at, with the glass on, at a phone, a phone on its side, a tablet, a laptop and an ultra-wide or 4K size.

## Header blur on the website pages (2026-12-31)

Plan approved by the project lead. Every website page except Home: no header bar; content blurs more the higher it is
(no tint of its own, the lead's correction), and the logo, back, search and account controls turn white over dark
content (`start-services/useHeaderGlass.ts`, `header-glass.css`; replaces the phone-only fade). Weak phones keep the
fade and no switching. Measured at the 37 sizes: 0 layout faults. Not yet seen on a real phone or in Safari.

## Where we stopped (2026-12-28, midday): start here

**Pushed:** round ten, the side panel retune and Rashed's `fd9612db` and `19183143` are on both remotes at `091e630c`
(checks before the push: `tsc`, ESLint, Prettier, Pint, Vitest 247 of 247, `build:ssr`, `perf:bundle-check`; Wayfinder
had to be regenerated for Rashed's payroll `stop` route). The project lead approved the side panel by eye. Still open
from the list below: step 2 (the look at a phone, phone on its side, tablet, laptop and 4K, and Add Task's "Choose
file" button), then chapter 2 of the automated tests.

**In progress (2026-12-28): the staff portal gets a shell of its own.** The project lead asked for a side panel and a
header like the CMS, in a staff style. Decided: the theme's light frosted glass for the panel (not the CMS's navy), the
Electric Blue pill; three groups (My day: Home, Attendance, Leave, Tasks; Together: Chat, Rooms, Meetings, News,
Alerts; My records: Payslips, Expenses, Documents, Evaluations; My profile, Lock and Sign out in the footer); header
with menu button, "Staff > page" and an alerts bell; and wider pages (about 1100 px instead of 768), so every staff
page gets its own design pass after the shell. Same mechanics as the CMS panel (`morphPanel`, `useSelectionPill`),
`localStorage` key `staff-sidebar`. Design only: no page loses or gains a function.

State: the shell is built, not committed (`StaffLayout.tsx`, `css/staff-shell.css`, shared `cms-glass/useGlassSidebar.ts`
which the CMS now uses too; CMS fold re-probed, unchanged). Escape on a phone had been blocked by the staff call
window's hidden `role="dialog"`: the hook now ignores hidden dialogs. Tests 1.4.1 and 1.4.2 rewritten for the panel
and pass. Pushed separately (`ebe3de3a`): a card took the pointer on every press, so clicks on lead rows never arrived.
Then each staff page was laid out for the wide column (plan approved): Home's boxes in two columns in the person's
order, Leave's form beside its requests, Tasks in two columns, Chat and Rooms as list beside conversation (with an
empty-state card), Meetings / Expenses / News with the form on the left (`staff-lead`, phone order kept), Evaluations
and Profile side by side, Payslips three across. All 19 staff pages measured at all 37 sizes: 0 faults (the header's
"Staff" link was made larger to press). Looked at with the glass on at 375, 844x390, 768, 1280 and 3840.
Pushed as `e62f2837`. Then (project lead): every staff section that sat loose on the background is a card now
(Home's tasks and team, Leave and Attendance requests, Attendance's table, Evaluations, My claims, Meetings' lists and
the meeting page's People / Notes / Action items, Profile's forms, Chat's list, Rooms' list, Alerts' settings, Org
chart, My activity, Call check); sections whose items are already cards stay open, so no glass inside glass. The
CMS panel also scrolls as one on short screens (rule moved to `cms-glass/11-shell.css`, shared with the staff panel).
Flaky under load, passes alone: Vitest `Dialogs.test.tsx` CmsModal focus test (once, 2026-12-28).
Next: the client portal has two navigations (website header plus a dashboard menu or order tabs) and a narrow column:
a client shell with a side panel is proposed to the project lead.
Decided (2026-12-28): side panel shell for the client portal (the website header goes inside the portal, a 'Back
to website' group keeps Home, Portfolio and Hire us); frosted glass with the full logo and the brand's blue-to-violet
accent, deep navy in the portal's dark theme; wider pages (about 1100 px) with a per-page layout pass, every loose
section in a card, all 37 sizes.
Built: `ClientShell` (see components.md); `OrderTabs` and the dashboard's own menu removed (the panel holds them);
Messages now really opens the support chat (the old `#chat` link did nothing); list pages two across, Start an order's
form beside its drafts, detail pages at a reading width, the project's milestones in a card. Tests 1.4.3 to 1.4.7
rewritten for the panel (1.4.6 checks the website footer on `/old-web`). All 14 client pages at 37 sizes: no layout
faults. Found: BUG-054 (an order draft cannot be saved: `show_if` in `FormSchema.php`). The client's invoice and
quotation detail in the fake data answer 404 (data).
Step 2 of the old list done (2026-12-28): the main CMS pages looked at with the glass on at 375, 844x390, 768, 1440
and 3840, Add Task's "Choose file" included: nothing to mend, no page errors. Departments and job titles
(`/admin/employee-setup`) reorganised at the project lead's request, alignment only: aligned rows under column
headings (container queries in `css/admin/employee-setup.css`, loaded by that page only), "after months" beside the
festival bonus, job titles beside the leaving checklist; one labelled block per item on phones. 37 sizes: 0 faults.

**Automated tests, faster approach (decided 2026-12-28):** the automated tests must cover every manual test that can
be automated; each chapter first challenges its manual-only tests (148 in all) and keeps a test manual only with a
concrete reason. Table-driven tests, risk first. Chapter 2's button/field, dropdown/control and dialog/table specs are
in `e2e/frontend/02-*.spec.ts`; agent-reported focused runs passed, and progress now records 27 passing tests and 22
partial. Chapter 3's size, keyboard, screen-reader and preference specs are in `e2e/frontend/03-*.spec.ts`, with
component checks in Vitest: 19 passing, 3 documented failures and 3 partial. Its 37-size layout checks passed; keyboard
focus/reorder and contrast findings are tracked as F-024 to F-027 in [FAULTS.md](testing/FAULTS.md). Chapter 4 is now in progress.
Dev-only: on `/order-drafts` (client) SF Pro is asked from the Vite address and fails (test 1.2.3); check on a build.

**Chapter 4 automated work continued (2026-12-28):** added Playwright coverage for the new home page, SEO endpoints,
legacy pages and public chat. The focused run passed 58 tests (exit 0); seven cases are explicitly annotated as
expected failures, with no unexpected failures. The tracked chapter rows now stand at 10 passing, 16 partial and
3 failing. Partial rows describe remaining visual, application-flow, CMS, email or server-behavior checks. Open
findings remain the missing social preview image (F-028), blank home without JavaScript (F-029), and chat conversation
not restored after reload (F-030). Chapter 4 remains in progress.
F-031, the Processing card's unintended spin, was removed and passed its manual retest in 1.1.1; the fault is closed. The live count behavior is unchanged. Manual tests 1.1.2 through 1.1.4 also passed; the next manual test is 1.1.5. Do not rerun chapters 2 or 3 for this work.

**Afternoon, four reports from the project lead (approved plan, pushed):**

- Cards' text can be selected and copied: pressing on a letter no longer drags the card (`GlassEngine.isOnText`, every
  glass panel, not only `data-gl-sheet`); a drag that starts beside the text still moves the card and selects nothing.
- The spinner's bars could stay on the glass after the veil had gone (a picture of the page taken while it faded). The
  engine now leaves `.cms-spinner-veil` out of every picture. Not reproduced by automation, with or without the fix:
  ask the project lead to watch for it.
- The new-admin and edit-admin forms were filled by the browser's password manager with the mother admin's sign-in
  (edit could silently give an admin her password). Both are marked `new-password` / email `off`.
- Delete on Departments, job titles and employment types is switched off with the reason while employees (or a Team
  Leader) use the item (`BlockedButton`). People in a department only as an extra department are not sent to the page:
  then the server's refusal shows as the page's notice.
- Measured at all 37 sizes: employee-setup, users, users create and edit, attendance, dashboard. 0 faults.

## Earlier: evening of 2026-12-27

**Morning of 2026-12-28:** the tenth round was committed locally (not pushed) and Rashed's `fd9612db` (People &
Structure fixes, 15 of the same files) was merged into it without conflicts. Checked after the merge: no `PageIntro`
came back, every date field still uses `GlassDate` (also through the leads' `TextInput`), the phone menu fold is
still in `AdminLayout.tsx`. `tsc`, ESLint, Prettier, Pint, `build:ssr` and `perf:bundle-check` pass (CSS 49.85 of
50 KiB). Step 1 done: all 174 pages at all 37 sizes, 0 failures, no sideways scrolling, nothing cut off (client pages open
again). Only noise: the live-chat socket (Reverb not running here), a 404 on the fake lead source and one meeting, two
evaluation pages that redirect (server side). The dev server came on at 11:19, so part of the run came from Vite: same
code, so the layout result holds. The side panel fold was then retuned (R1 below); frontend tests 1.x: 37 of 38 on the
dev server, the one failure (1.3.3, slow page) passes alone.

**The tenth round (R1 to R10 below) is written but not yet pushed.** It was about 150 changed files on top of
`8f396a8a`.

Last things done:

- The loading veil covers only the page part in the CMS, the staff portal and the client portal (F-023). In the client
  portal's dark theme the page itself is blurred under it (`18-fixes.css`), because a backdrop blur left the words sharp.
- On phones the CMS menu folds as soon as a page is chosen (`AdminLayout.tsx`, `router.on('start')`), not on arrival.
- Tests 1.5.10 and 1.5.11 passed, before the phone menu and dark veil changes.
- The side panel's closing was traced and folds in every path tried. The project lead reported it as sudden and has not
  confirmed it since: ask.

Left before the push, in this order:

1. [ ] Measure again at all 37 sizes. The run on the build with the new veil was stopped after a few minutes, so it counts
       for nothing: all client pages, all staff pages, and at least the main CMS pages (home, dashboard, faqs, blogs,
       portfolios, a category's edit page, attendance, agency overview, a section page, invoices, leads, customer
       conversations, projects, new task, quotations). The full run before the veil change had no failures, no sideways
       scrolling and nothing cut off.
2. [ ] Look at the changed pages with the glass on at a phone, a phone on its side, a tablet, a laptop and 4K, and at the
       restyled "Choose file" button in Add Task. The veil was looked at on a phone (CMS) and at 1280 px (client, dark).
3. [ ] All checks: ESLint, Prettier (`resources/ e2e/frontend e2e/audit`), `tsc`, Vitest in full, `build:ssr`,
       `perf:bundle-check`, Pint, `npm run test:frontend`. The full Vitest run is still owed since the date picker was added.
4. [ ] Put `public/hot` back after the build, commit, push to both remotes, and ask the project lead to refresh the tab
       and to check the deployment on GitHub (Actions).

Small findings, not mended: small tap targets on 14 pages, mostly in the client portal (footer e-mail address, "View on
map", a tick box, and text links such as "View", "Continue" and "Download PDF"); no main heading on
`/admin/leads/notifications`; one lead source of the fake data answers 404 and its permissions page 422. In the last
full run 14 client pages also landed on `/login`, probably an expired session: step 1 has to show they open.

## Resume in five minutes

1. Data: the local `.env` uses the user's own databases (`opticoresolutions_saadman`, `_admin`, `_meal`), full of fake
   data. The sign-ins and how to rebuild them are in [e2e/audit/README.md](../../e2e/audit/README.md).
2. Pictures of any page: `node e2e/audit/eye.mjs signin`, then `node e2e/audit/eye.mjs shots <folder> <area:path>`.
3. A build or a Vitest run deletes `public/hot`; without it the pages load without the dev server. Write the Vite
   address back into it (`http://<this computer's address>:5173`) while `npm run dev` runs.
4. Before a push: ESLint, Prettier on `resources/`, `tsc`, Vitest, `npm run build:ssr`, `npm run perf:bundle-check`
   (the CSS budget is nearly used up; Tailwind no longer scans `docs`, `e2e` or `tests`), Pint, and the PHP tests if PHP changed. A push to GitHub `main` deploys.
5. `EmailLeadsTest` "only checks inboxes that are due" fails on a computer without PHP's IMAP extension. CI has it.

## Stages

| #   | Stage                             | Pages | Measured | Faults found by measuring | Checked by eye       |
| --- | --------------------------------- | ----- | -------- | ------------------------- | -------------------- |
| 1   | Logo, favicon, outdated docs      | –     | –        | –                         | done                 |
| 2   | CMS                               | 141   | 141      | fixed                     | done                 |
| 3   | Staff portal                      | 19    | 19       | fixed                     | done                 |
| 3   | Client portal                     | 14    | 14       | fixed                     | done                 |
| 4   | Public pages outside `/old-web`   | 17    | 17       | fixed                     | done                 |
| 5   | All 37 sizes, including foldables | 191   | 191      | fixed                     | done                 |
| 5   | Everything that opens             | 174   | 174      | fixed                     | done                 |
| 6   | Automated frontend tests          | –     | –        | –                         | chapter 1 of 14 done |
| 7   | Manual testing by hand            | –     | –        | –                         | list written         |

"Measured" means opened by `e2e/audit` at 320, 375, 568×320, 768, 844×390, 1024, 1440 and 3840 px.

## Fix list from the project lead (2026-12-27, tenth round)

The pages named were examples: every instance in the whole app was looked for. **Override by the project lead:** the CMS
does not copy the home page's glass; it learns the laws from it and has a version of its own that suits the CMS
([motion.md](theme/motion.md), `cms-glass/engine/physics.ts`).

| #   | What                                                                                             | Mended with                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | CMS side panel opens too fast and suddenly; then (2026-12-28) folding into the button not smooth | `morphPanel.ts`: one spring, 0.8 s, one round drop that meets the button where it is, no grey stage, no freeze at the press, opening mirrors closing; measured frame by frame at 1440, 375 and 844×390 |
| R2  | Scrolling is laggy                                                                               | the glass lies on the page and scrolls with it; the page is not read during a scroll; measured with `e2e/audit/scroll.mjs`                                                                             |
| R3  | A held table makes the header see-through                                                        | held pieces stay under the header                                                                                                                                                                      |
| R4  | CMS glass misbehaves                                                                             | `engine/physics.ts`: weight, constant volume, growth in pixels; the rim bends and reflects again; no hairline, no stripes, no dirt at the rims                                                         |
| R5  | Closing a dropdown splashes                                                                      | `useGlassDrop.ts`: straight home, no flash and no tail                                                                                                                                                 |
| R6  | Buttons that are not in the theme                                                                | `buttons.ts`: capsule shapes on about 170 actions in about 90 files                                                                                                                                    |
| R7  | The browser's own calendar                                                                       | `GlassDate.tsx`: date, month, time, date with time, everywhere in the CMS and the portals                                                                                                              |
| R8  | Side panel entries reload the whole page                                                         | every page hands its layout over unwrapped (also `securityLayout.tsx`), plain links became in-app links, and the loading veil covers only the page part; tests 1.5.10 and 1.5.11                       |
| R9  | Labels and colours mirrored in the glass                                                         | the mirror picture is gone from the engine; a rim is lit by the waves only, as on the home page, and a lens shows only what is under it                                                                |
| R10 | Icon and sentence at the top of every page                                                       | `PageIntro` removed                                                                                                                                                                                    |

Waiting after this list: Rashed's new People & Structure screens at all 37 sizes (password box, application review,
holidays, employees), then chapter 2 of the automated tests.

## Next

1. Done: every delete asks first and names the item (decided 2026-12-27; C15 and C16 in [known-issues.md](known-issues.md)).
2. Stage 6 (chapter 1 done 2026-12-27: 37 of 38 pass, 1.5.5 waits for BUG-053; next is chapter 2): write the automated tests, chapter by chapter, from [testing/README.md](testing/README.md). Its tables hold
   the progress of stages 6 and 7.

The pages under `/old-web` get no more work, and the new home page stays as it is (project lead, 2026-12-27).

## Found and fixed by simulation (2026-12-27, ninth round: calls and the lock screen)

`e2e/audit/calls.mjs` shows both call windows and the lock screen in 16 states, with a pretended server and line.

- The incoming WhatsApp call box was see-through: its text lay on the page's text and Answer and Decline could not be
  seen. It, the outgoing call, the running call and the error now use the theme's floating window.
- The ringing box no longer grows and shrinks, which made its buttons move under the pointer.
- The staff call window: 44 px buttons, Decline before Answer as in the CMS, framed videos, a readable error.
- With a dialog open when the screen locked, Tab went to the hidden dialog. The lock window now keeps the keyboard.
- Not simulated, left to manual testing: real sound, a real WhatsApp call, a real phone ringing.

## Found and fixed by eye (2026-12-27, second round)

- Client sign-in, registration and password reset: pressing Enter before the page was ready put the password in the
  address. The button now waits for the page (`hooks/useHydrated.ts`) and the forms are `method="post"`.
- Sidebar highlight shrank to a small bar: it was measured while the sidebar was still opening.
- The glass showed text that is not on the page: screen-reader titles, and the hidden end of names cut with "…".
- Links shaped like buttons had their text at the top; text buttons in tables had no side padding.
- Smallest CMS text is now 11 px; section names and breadcrumbs are taller to press.
- Invoice, order and staff numbers no longer break over two lines; accounting's header is in three clear rows.

## Found and fixed by eye (2026-12-27, third round: the rest of the CMS at 1440)

- Chat details and the Customer Support list were squeezed and centred: the theme's page-title rule also matched
  headings that only screen readers see. It now skips `.sr-only`.
- White text on solid blue (chat bubble, unread counts, "View Offer Details") was drawn in dark ink.
- The colour swatches for lead tags and lead statuses had no colour, because they were drawn as glass buttons
  (`data-plain` keeps a button out of the glass).
- Client Workflow's table was wider than its card and hid the actions.
- The delete button in Customer Support was invisible until hovered, but its glass circle showed. It is now visible.
- Search icons sat on the text (Leads, Application Log); title links were spread across the page; forms that sat at
  the left are centred; "Hide" was red and "Delete" was not (Leave); text buttons have side padding everywhere.

- The new page-change spinner (Rashed's `9a785aad`) had been lost in merge `ce0a83be`; its component is restored.
- The generated admin route list is a file of its own, so public pages no longer load it (about 40 KiB less).

## Found and fixed by eye (2026-12-27, fourth round: the whole CMS at 375)

- Checkboxes, radio buttons and icons sat on a line of their own above their words, and a round Add button dropped
  under its title. Phones wrap every `.flex` row (11-shell.css); 18-fixes.css now keeps these rows together. A row the
  page itself marks `flex-wrap` still wraps.
- Card tables: blog titles were missing, and FAQs, Testimonials and Contacts were cut off at the right, because of the
  cells' desktop `max-w-*`. Contacts showed an empty card between messages (`data-expand` marks the row to hide).
- The glass showed the hidden table headings as small marks beside the cards; the engine now skips them.
- The closed menu's shadow showed along the left edge of every page.
- Date icons were white on white; fields now use the light browser controls.
- Chat details shows one column with a back link; journal, bank, petty cash and overview rows are readable; amounts no
  longer break in the middle; log messages wrap; initials on coloured circles are white.

## Found and fixed by eye (2026-12-27, fifth round: the staff portal at 1440 and 375)

- The phone menu took six rows. It is now one button that names the page and opens the list (`StaffLayout.tsx`).
- The current page, the chosen tab and the main button looked like every other button: these pages mark them with
  `bg-foreground`, which the glass did not know. 18-fixes.css gives it the theme's blue, also in the client portal and
  on the security pages. A disabled button stays plain.
- The glass showed text that had been scrolled out of its box (old chat messages) as dark marks under other buttons,
  even in the header. The engine now skips it.
- An open chat ran off the right edge on phones; phones now show the list or the conversation, with a link back.
- Attendance is a small table on phones instead of 31 tall cards (`data-cards="off"`).
- Labels stand 8 px above their fields, as in the CMS. At 4 px the glass edge showed them as dark marks; at 8 px a
  faint trace is left, which is how the fixed theme bends what is next to it.
- Unread counts are white on blue; "3.0000 days" reads "3 days"; amounts have thousands separators; My activity says
  when it is empty.

## Found and fixed by eye (2026-12-27, sixth round: the client portal at all 37 sizes)

- From 768 to 1023 px (tablets, phones on their side) the website header crushed the logo to a sliver. The menu button
  now stays until 1024 px. This is the shared header, so the old public pages gain it too.
- On a tall screen (4K) a short page ended early and left a coloured strip under the footer. The page now fills the
  screen. The footer's last line keeps the width of the rest of the footer.
- The order pages' tabs took four rows on phones; they are now one button that names the page (`OrderTabs.tsx`).
- The portal uses SF Pro like the CMS. Pages start clear of the header.
- The chosen tab and the main button are blue, also in the dark theme, where nothing showed which tab was chosen.
- Quotation lines are readable on phones (quantity and price under the item). Amounts have separators and cents
  everywhere (`lib/money.ts`).
- The offer page sits in the glass like the rest of the portal.
- Notification switches show on and off by colour and sit beside their text; they had been long empty boxes.

Measure on a fresh build (`npm run build:ssr`, no `public/hot`): it is what goes live. A Vitest run deletes `public/hot`,
and the pages then quietly come from the last build, however old it is.

## Found and fixed by eye (2026-12-27, seventh round: sign-in, error and security pages at all 37 sizes)

- The CMS sign-in could not scroll on a phone on its side: its button was below the edge of the screen, out of reach.
- The website's error page (black and orange) and the CMS one are now one glass card, `cms-glass/GlassErrorPage.tsx`,
  with the logo. "Go home" opens `/` instead of `/old-web`. "The route x could not be found" is no longer shown.
- "Write down why" was a solid white sheet over the CMS glass.
- Staff sign-in, password and two-factor cards slid under the header on small phones on their side.
- Pale green and light blue text is readable; 8-10 px text is 11 px; small links and the show-password eye are larger to
  press.
- Checkout keeps its look: Google Pay draws its own button there and the glass would repaint it. Its text faults and
  the empty step in its breadcrumb are fixed.

## Found and fixed (2026-12-27, eighth round: everything that opens, CMS and staff at all 37 sizes)

The rule and the checklist are in [UI-CHECKLIST.md](UI-CHECKLIST.md); `e2e/audit/open.mjs` presses every button on every
page, up to three levels deep, and judges what opens.

- The call-alert and notification panels were see-through and out of line. They sat inside the header, which is glass
  itself, so their blur had nothing to work on. They are now drawn above the page (`HeaderPanel.tsx`), in line with each
  other and with the page's edge.
- Dialogs, everywhere: the keyboard moves into them and stays there, Escape closes them, focus returns to the button.
  Ten hand-made dialogs moved onto `CmsModal`; all are named for screen readers and scroll on short screens.
- The browser's own grey question boxes (24 of them) are now glass dialogs (`lib/ask.ts`).
- "Done" and "That did not work" messages are one stack (`Notices.tsx`), announced to screen readers, with a button to
  close them.
- The chosen tab and main button in dialogs were white on white. Forms end with Cancel, then Save, at the right.
- Dark client portal: the highlighted option in a dropdown was dark on dark, and the open list was too see-through.
- Both chat windows close with Escape; their text is at least 11 px and their buttons are large enough to press.
- Labels nearer than 8 px to their field left dark dashes on its glass edge (Orders, Tasks, Transactions and others).
- A tablet turned upright kept the menu lying over the page. Add Lead's currency field pushed the amount out of view.
- Text links and checkboxes have a larger area to press.
- A client's profile opened scrolled down to its chat. Search fields are as tall as the fields beside them, so their
  labels line up.

Pages were measured at all 37 sizes. What opens was pressed at 1440x900, 375x667 and 844x390, not at all 37
(`AUDIT_EVERY_SIZE=1` does that). Incoming-call windows need a real call, so they are left for manual testing.

## Decided on 2026-12-27

- The brand guideline's colours are applied: Electric Blue for the main button and accents, and four distinct tag
  colours (known issue C14 closed). See [brand.md](brand.md).

- Pushing to `main` is allowed for the first batch; the order of work stays fixes, automated tests, manual tests.
- The smallest CMS text (9–10 px) may be raised and small tap areas enlarged.
- PDF invoices use the new logo. Invoices already made are cached files and keep the old one.
- The user's own fake data lives in a separate database, `opticoresolutions_saadman`.

## Open backend bug found by this work

BUG-052 (blank credential cards on the About page).
