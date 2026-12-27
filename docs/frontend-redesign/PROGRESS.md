# Frontend progress

Updated 2026-12-27. Order of work: finish the fixes, then automated frontend tests, then manual testing by hand.
Backend bugs are only documented, in [BUGS.md](../agencyos/testing/BUGS.md).

**This file is the working memory of the job.** A new session (or another AI or developer) starts here, not from an old
chat: read this page, then "How we work" in [DOSSIER.md](DOSSIER.md), then carry on at the first unticked page in
[PAGE-CHECKS.md](PAGE-CHECKS.md). Write findings and decisions here or in the dossier as they happen.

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

| #   | Stage                             | Pages | Measured | Faults found by measuring | Checked by eye |
| --- | --------------------------------- | ----- | -------- | ------------------------- | -------------- |
| 1   | Logo, favicon, outdated docs      | –     | –        | –                         | done           |
| 2   | CMS                               | 141   | 141      | fixed                     | done           |
| 3   | Staff portal                      | 19    | 19       | fixed                     | done           |
| 3   | Client portal                     | 14    | 14       | fixed                     | 0              |
| 4   | Public pages (`/` and `/old-web`) | 28    | 28       | fixed                     | 3              |
| 5   | All 25 sizes, including foldables | 202   | 8 sizes  | –                         | –              |
| 6   | Automated frontend tests          | –     | –        | –                         | not started    |
| 7   | Manual testing by hand            | –     | –        | –                         | not started    |

"Measured" means opened by `e2e/audit` at 320, 375, 568×320, 768, 844×390, 1024, 1440 and 3840 px.

## Next

1. The client portal and public pages by eye (PAGE-CHECKS.md). The CMS and the staff portal are done at 1440 and 375.
   Already seen in the client portal: it uses another font than the CMS, its Yes / No buttons on My meetings are small,
   and its tabs sit close under the header on desktop.
2. One pass at all 25 sizes.
3. Look at the other public forms: one sent before the page is ready is sent by the browser itself (see below).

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

## Decided on 2026-12-27

- Tag and status colours (known issue C14) wait for the designer's updated brand guideline. Do not change them.

- Pushing to `main` is allowed for the first batch; the order of work stays fixes, automated tests, manual tests.
- The smallest CMS text (9–10 px) may be raised and small tap areas enlarged.
- PDF invoices use the new logo. Invoices already made are cached files and keep the old one.
- The user's own fake data lives in a separate database, `opticoresolutions_saadman`.

## Open backend bug found by this work

BUG-052 (blank credential cards on the About page).
