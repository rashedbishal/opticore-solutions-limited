# Responsive audit

Opens every screen (public site, client portal, staff portal, CMS) at 25 sizes from a 320 px phone to 4K, portrait,
landscape and foldable, and lists layout faults: sideways scrolling, controls off the screen or cut off, clipped or
squeezed text, tiny text, overlapping controls, small touch targets, missing labels, broken images and console errors.

It uses **throwaway local databases** whose names contain `uiaudit`; `seed.php` refuses any other database. Requests to
other websites are blocked, so no analytics or payment calls are made.

| File          | What it does                                                                  |
| ------------- | ----------------------------------------------------------------------------- |
| `sizes.mjs`   | The screen sizes                                                              |
| `seed.php`    | Fills the databases with long names, large amounts and every state            |
| `pages.php`   | Lists every screen with a real id from those databases                        |
| `measure.mjs` | The checks, run inside the page                                               |
| `crawl.mjs`   | `login`, `measure` or `shots` for one area; `AUDIT_SHARD=1/3` splits the work |
| `report.mjs`  | Groups the results: the same fault on many pages is listed once               |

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
