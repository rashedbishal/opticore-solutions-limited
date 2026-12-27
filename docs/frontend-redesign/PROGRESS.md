# Frontend progress

Updated 2026-12-27. Order of work: finish the fixes, then automated frontend tests, then manual testing by hand.
Backend bugs are only documented, in [BUGS.md](../agencyos/testing/BUGS.md).

| #   | Stage                             | Pages | Measured | Faults found by measuring | Checked by eye |
| --- | --------------------------------- | ----- | -------- | ------------------------- | -------------- |
| 1   | Logo, favicon, outdated docs      | –     | –        | –                         | done           |
| 2   | CMS                               | 141   | 141      | fixed                     | about 10       |
| 3   | Staff portal                      | 19    | 19       | fixed                     | 2              |
| 3   | Client portal                     | 14    | 14       | fixed                     | 0              |
| 4   | Public pages (`/` and `/old-web`) | 28    | 28       | fixed                     | 3              |
| 5   | All 25 sizes, including foldables | 202   | 8 sizes  | –                         | –              |
| 6   | Automated frontend tests          | –     | –        | –                         | not started    |
| 7   | Manual testing by hand            | –     | –        | –                         | not started    |

"Measured" means opened by `e2e/audit` at 320, 375, 568×320, 768, 844×390, 1024, 1440 and 3840 px.

## Next

1. Check the CMS pages by eye, starting with the list under "Left to do" in [DOSSIER.md](DOSSIER.md).
2. The staff portal, client portal and public pages by eye.
3. One pass at all 25 sizes.

## Waiting for a decision

- Pushing to `main` (it deploys to the live site).
- Small text: 9–10 px on 122 CMS pages. The type scale belongs to the fixed theme.
- Small touch targets: sidebar section names and breadcrumbs are 15 px tall, text links 20 px.
- The old logo on PDF invoices (a backend template).

## Documented bugs that were in frontend code

BUG-006 (staff lock screen invisible), BUG-044 (filler text under every blog post) and BUG-050 (payment button spins
for ever) are fixed on 2026-12-27, not yet released.
