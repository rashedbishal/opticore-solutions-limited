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
   (the CSS budget is nearly used up), Pint, and the PHP tests if PHP changed. A push to GitHub `main` deploys.
5. `EmailLeadsTest` "only checks inboxes that are due" fails on a computer without PHP's IMAP extension. CI has it.

## Stages

| #   | Stage                             | Pages | Measured | Faults found by measuring | Checked by eye |
| --- | --------------------------------- | ----- | -------- | ------------------------- | -------------- |
| 1   | Logo, favicon, outdated docs      | –     | –        | –                         | done           |
| 2   | CMS                               | 141   | 141      | fixed                     | 41 at 1440     |
| 3   | Staff portal                      | 19    | 19       | fixed                     | 2              |
| 3   | Client portal                     | 14    | 14       | fixed                     | 0              |
| 4   | Public pages (`/` and `/old-web`) | 28    | 28       | fixed                     | 3              |
| 5   | All 25 sizes, including foldables | 202   | 8 sizes  | –                         | –              |
| 6   | Automated frontend tests          | –     | –        | –                         | not started    |
| 7   | Manual testing by hand            | –     | –        | –                         | not started    |

"Measured" means opened by `e2e/audit` at 320, 375, 568×320, 768, 844×390, 1024, 1440 and 3840 px.

## Next

1. The remaining CMS pages at 1440, then all of them at 375 (PAGE-CHECKS.md).
2. The staff portal, client portal and public pages by eye.
3. One pass at all 25 sizes.
4. Look at the other public forms: one sent before the page is ready is sent by the browser itself (see below).

## Found and fixed by eye (2026-12-27, second round)

- Client sign-in, registration and password reset: pressing Enter before the page was ready put the password in the
  address. The button now waits for the page (`hooks/useHydrated.ts`) and the forms are `method="post"`.
- Sidebar highlight shrank to a small bar: it was measured while the sidebar was still opening.
- The glass showed text that is not on the page: screen-reader titles, and the hidden end of names cut with "…".
- Links shaped like buttons had their text at the top; text buttons in tables had no side padding.
- Smallest CMS text is now 11 px; section names and breadcrumbs are taller to press.
- Invoice, order and staff numbers no longer break over two lines; accounting's header is in three clear rows.

## Decided on 2026-12-27

- Pushing to `main` is allowed for the first batch; the order of work stays fixes, automated tests, manual tests.
- The smallest CMS text (9–10 px) may be raised and small tap areas enlarged.
- PDF invoices use the new logo. Invoices already made are cached files and keep the old one.
- The user's own fake data lives in a separate database, `opticoresolutions_saadman`.

## Open backend bug found by this work

BUG-052 (blank credential cards on the About page).
