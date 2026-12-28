# Responsive audit

Opens every screen (public site, client portal, staff portal, CMS) at 37 sizes from a 320 px phone to 4K and 5K ultra-wide,
portrait, landscape and foldable, and lists layout faults: sideways scrolling, controls off the screen or cut off, clipped or
squeezed text, tiny text, overlapping controls, small touch targets, missing labels, broken images and console errors.

It uses **throwaway local databases** whose names contain `uiaudit`; `seed.php` refuses any other database except a
developer's own (`_saadman`). Requests to
other websites are blocked, so no analytics or payment calls are made.

| File                | What it does                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `sizes.mjs`         | The screen sizes                                                                          |
| `seed.php`          | Fills the databases with long names, large amounts and every state                        |
| `demo.php`          | Adds plenty of fake data on top of `seed.php`: a year of business, with images            |
| `pages.php`         | Lists every screen with a real id from those databases                                    |
| `measure.mjs`       | The checks, run inside the page                                                           |
| `crawl.mjs`         | `login`, `measure` or `shots` for one area; `AUDIT_SHARD=1/3` splits the work             |
| `open.mjs`          | Presses everything on every page, blocks saving and deleting, judges what opens           |
| `deletes.mjs`       | Presses every delete and checks that it asks first and names the item; nothing is deleted |
| `calls.mjs`         | Shows the lock screen and both call windows in every state, without a real call           |
| `scroll.mjs`        | Measures how smoothly pages scroll, with the glass on                                     |
| `test-progress.mjs` | Counts the marks in `docs/frontend-redesign/testing`                                      |
| `eye.mjs`           | Screenshots with the glass effects on, for looking at pages by hand                       |
| `report.mjs`        | Groups the results: the same fault on many pages is listed once                           |

**Every UI change is checked at every screen size** (the project lead's standing order, 2026-12-27; it binds every
session, every AI and every developer). Phones 320, 350, 375 and 425 px (and 390, 430), foldables and tablets, **each
in portrait and in landscape**, then laptops, desktops, ultra-wide and 4K. The full list is `e2e/audit/sizes.mjs`
(37 sizes); never skip or remove one. A page is done only when it was measured at all of them (`e2e/audit/crawl.mjs`)
and looked at, with the glass on, at a phone, a phone on its side, a tablet, a laptop and an ultra-wide or 4K size.

## Running it

1. Create `opticore_uiaudit`, `opticore_uiaudit_admin` and `opticore_uiaudit_meal` on the local Postgres, and export
   the `DB_*`, `DB_ADMIN_*` and `DB_MEAL_*` variables for them, `MAIL_MAILER=log`, `BROADCAST_CONNECTION=log`,
   `AUDIT_PASSWORD` (any strong password) and `AUDIT_OUT` (a folder outside the repository).
2. `php artisan migrate --force && php artisan db:seed --force`, then
   `php artisan tinker --execute "require base_path('e2e/audit/seed.php');"`.
3. Save the JSON that `pages.php` prints (after the word `JSON`) as `$AUDIT_OUT/pages.json`.
4. With the same variables, serve the app on port 8010 and run `npm run dev`.
5. `node e2e/audit/crawl.mjs login admin` (also `staff`, `client`), then
   `node e2e/audit/crawl.mjs measure admin`, then `node e2e/audit/report.mjs`.
   A third argument limits it to matching pages: `measure admin '^/admin/invoices$'`.

## A database full of fake data, for looking at the app by hand

`opticoresolutions_saadman`, `_saadman_admin` and `_saadman_meal` on the shared Postgres server hold it. To rebuild:
export the `DB_*` names as above with an empty set of databases, then run step 2 followed by
`php artisan tinker --execute "require base_path('e2e/audit/demo.php');"`. All people and companies are invented and
every address ends in `example.test`. The accounts are `audit-admin@example.test` (CMS), `audit-staff@example.test`
(staff portal) and `audit-client@example.test` (client); their shared password is `AUDIT_PASSWORD`.
