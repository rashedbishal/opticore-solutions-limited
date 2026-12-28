# Bugs found in manual testing

Severity: S1 blocker, S2 major, S3 minor, S4 cosmetic (see section A2 of the test plan). Environment unless said otherwise: local dev (`composer dev`), Chrome desktop.

## Fix status (27 Dec 2026)

Every bug below was dealt with in one pass. **Fixed in code:** 001-008, 009, 010, 011, 012, 013, 014, 015, 016, 017, 018, 019, 020, 021, 022, 023, 024, 025, 026, 027, 028, 030, 031, 033, 034, 035, 037, 038, 039, 040, 041, 042, 043, 044, 045, 046, 047, 048, 049, 050, 051.
**Left as it is, by decision:** 029 (counselors may work on each other's requests: intended), 036 (a refused extra-time request moves the task date at once: kept).
**032 fixed too (27 Dec, after a sandbox test):** it was only the *invoice* online payment (the website checkout already signed the client back in). The return from the gateway is a cross-site POST that carries no session cookie, so the client landed on sign-in. The invoice payment now sends a one-time token with the payment and signs the client back in from it on return (success, fail, cancel). Tested with the SSLCommerz sandbox: paying, and a failed payment, both land on the invoice signed in.
Rules chosen with the owner: off days count as leave only between leave days, never at the start or end, and a request of off days alone is refused (018); an approver on leave sends the request to their own manager, then to a Super Admin (020); an order-form file question takes a real upload (028); a claim above the project budget needs "Approve above budget" (041); a custom offer needs a category (051); the emergency switches ask for a reason (009).
**Open:** 052 (found afterwards by the frontend audit).
The old text of each bug follows.

## BUG-001 (S3) Workload page shows only a person's main department
- Test: HRM-B03. Logged in as: mother admin.
- Steps: 1. Add D2 to E1's departments (main D1). 2. Open `/admin/projects/workload`.
- Expected: E1 is counted in both departments.
- Actual: the row shows only "Design (D1)". `WorkloadController@index` reads only `employee->department`.

## BUG-002 (S2) Any staff account can open the CMS dashboard and see revenue
- Tests: PRM-S01, PRM-B09, AUT-S10. Logged in as: an employee with no permissions (NOPERM).
- Steps: 1. Sign in as NOPERM. 2. Type `/admin/dashboard`.
- Expected: refused (403), like every other module.
- Actual: the dashboard opens (200) with "monthly payment received", job application, blog, portfolio and client workflow counts. `EnsureAdminHasPermission` skips the `dashboard` key and `DashboardController@index` only redirects meal-only admins.

## BUG-003 (S3) The written reason for an access change is not shown anywhere
- Tests: PRM-B01, SEC-20 (access change). Logged in as: mother admin.
- Steps: 1. Admins > edit a person, change a role, write a reason, save. 2. Open `/admin/change-history`, choose the staff area.
- Expected: the entry shows the reason and before/after.
- Actual: only `access_changed_by` is shown. The reason is stored in `audit_logs.reason`, but `AuditLogController@index` does not pass it to the page, the old and new roles are not recorded, and `/admin/history/{type}/{id}` has no `admin` type.

## BUG-004 (S3) An unverified client can open /dashboard
- Test: AUT-C01. Logged in as: a client who has not entered the email code.
- Steps: 1. Register. 2. On the verify screen, type `/dashboard`.
- Expected: sent back to the verify screen.
- Actual: the dashboard opens (empty; tasks are matched by user id, so no other data is exposed). `/dashboard` and `/profile` are in the `auth` group without `verified` (`routes/web.php`).

## BUG-005 (S3) Lock, unlock, suspend and reinstate leave no history
- Tests: AUT-B11, AUT-B24, SEC-20. Logged in as: mother admin.
- Steps: 1. Enter a wrong password 5 times for a staff account. 2. Unlock it from `/admin/locked-accounts`. 3. Look in the change history.
- Expected: entries for the lock and for who unlocked it.
- Actual: none. `AccountLock` writes with a query-builder update (`toBase()->update`), which the audit logging does not see. Suspending and reinstating (Employees page) write no history row either: the suspension reason is kept only on the account.

## BUG-006 (S2) The staff portal's screen lock is invisible: the page stays readable
- Test: AUT-B21. Logged in as: an employee with a PIN, on `/staff/profile`.
- Steps: 1. Set a lock time and PIN. 2. Let the screen lock (or lock it) and reload any staff page.
- Expected: a lock card over a dimmed, blurred page.
- Actual: the whole page is shown normally, personal details readable. The lock dialog is in the page but at opacity 0. `LockModal` uses framer-motion `m.*` elements, and `StaffLayout` has no `LazyMotion` around them (`AdminLayout` does), so they never fade in. The server still refuses changes while locked.

## BUG-007 (S4) There is no "Lock" button
- Test: AUT-B21. The test plan says "click Lock". The screen only locks after the chosen idle time; `/screen/lock` is called by `IdleLock` alone.

## BUG-008 (S2) "Switch off the client portal" does not cover the client API
- Test: SAD-B01. Logged in as: mother admin (switch) and a client with an API token.
- Steps: 1. Switch the client portal off on `/admin/emergency`. 2. Call `GET /api/v1/projects`, `/quotations`, `/invoices`, `/order-drafts`, `/me` with the client's token.
- Expected: 503 "The client portal is switched off for the moment".
- Actual: all answer 200 with data. `EnforceEmergencyControls` matches web paths only (`projects/*`, not `api/v1/projects/*`). On the web, `/profile` also stays open.

## BUG-009 (S4) Emergency switches record no reason
- Test: SAD-F01. Settings history has who and when, but the switches never ask for, or store, why.

## BUG-010 (S4) Settings history records changes that did not happen
- Test: CFG-C01. The first save on `/admin/configuration/agency` adds three rows "set to 0" for the privacy switches, which were not changed.

## BUG-011 (S4) Stopping "View as" is not recorded
- Test: PRM-S08. History has `viewed_as` when it starts, nothing when it stops.

## BUG-012 (S4) A change of manager is not added to the job history
- Test: HRM-C11. Department and job-title changes add a dated line on the employee page; a manager change does not (it is only in the change history).

## BUG-013 (S3) HR documents are checked by file name only
- Test: HRM-S03 (R7). Logged in as: HR.
- Steps: Employee page > add document. Upload PHP code renamed to `x.png`, `photo.php.jpg`, or an empty 0-byte `.pdf`.
- Expected: refused.
- Actual: all accepted (stored as `text/x-php`). Files are private and only ever sent as a download, so they do not run on the server, but the employee can download them. The rule uses `extensions:` without `mimetypes`/`min` (`EmployeeDocumentController@store`). Profile photo and signature refuse the same files correctly.

## BUG-014 (S4) "Switched back on" shown although nothing was switched on
- Test: HRM-B17. Employees page, reinstate on a person who has left: the message says "Switched back on." but the login correctly stays off.

## BUG-015 (S1) A forged `X-Forwarded-For` header sets the visitor's IP address
- Tests: ATT-S03, also affects SEC rate limits and audit/attendance IPs. Logged in as: an employee outside the office.
- Steps: 1. Set the office address list to `10.9.9.9`. 2. Sign in at `/staff/login` normally: refused. 3. Sign in again sending the header `X-Forwarded-For: 10.9.9.9`.
- Expected: still refused; the real address is used.
- Actual: signed in, attendance recorded as "office" with start IP `10.9.9.9`.
- Cause: `bootstrap/app.php` (trustProxies) deliberately leaves out `HEADER_X_FORWARDED_FOR`, but keeps `HEADER_X_FORWARDED_AWS_ELB`, which is `0b0011010` and **includes** the For bit (also Proto and Port). With `at: '*'`, any client's header is believed, so IP-based rate limits, login throttles by IP and recorded IP addresses can be forged too.
- Note: seen on the local server. A production proxy that overwrites the header would hide it; please check.

## BUG-016 (S3) Attendance starts at the password step, before the two-step code
- Test: ATT-B01/SEC. Signing in with only the password records the day's start time, although the two-step challenge has not been passed.

## BUG-017 (S4) "Today" is refused for extra hours between midnight and 06:00 Dhaka time
- Test: ATT-B07. At 01:30 on 27 Dec (Dhaka), `/staff/attendance/extra-hours` with 27 Dec answers "must be a date before or equal to today": the rule uses the UTC date.

## BUG-018 (S3) Leave made only of an off day is accepted and charged
- Test: ATT-B13. E1 (off day Friday) asks for leave on Friday 8 Jan 2027 only. Expected: refused or counted as 0. Actual: accepted, 1 day. (Off days inside a longer period counting is stated policy; a request with no working day is not.)

## BUG-019 (S2) No email or alert for leave requests and decisions
- Tests: ATT-F01, ATT-B11. E1 asks for leave; TL1 approves, refuses, or E1 cancels.
- Expected: email and in-portal alert to the approver, then to the employee.
- Actual: none. `/staff/alerts` of TL1 and E1 has nothing and no mail is sent; only "tasks while away" is ever sent (`Leaves` / `ApprovalEngine`).

## BUG-020 (S3) No fallback when the approver is on leave
- Test: ATT-B18. TL1 has approved leave today; E1's new request still waits for TL1 alone. The mother admin can override.

## BUG-021 (S3) A "team" leave approver sees everyone's requests
- Test: PRM-B04. TL2 holds "approve leave: own team" plus Attendance. `/admin/attendance/leave` lists E1's and TL1's requests too. Deciding them is correctly refused.

## BUG-022 (S2) Merging companies leaves the people behind, locked out
- Test: CLI-C04. Logged in as: mother admin.
- Steps: merge Company X (with a client user) into Company A.
- Expected: its people, orders and projects are now in Company A.
- Actual: "Merged. 0 record(s) moved." The user still belongs to Company X, which is now suspended, so they are refused at sign-in. `CompanyMerge` excludes the `users` table (`table_name <> 'users'`) and nothing else moves them.

## BUG-023 (S2) Any staff member with the Clients module can refuse a data-deletion request
- Test: CLI-B03. Logged in as: a counselor (not a Super Admin).
- Steps: a client asks for deletion; the counselor posts Refuse with a note.
- Expected: "Only a Super Admin can decide this".
- Actual: "Refused.", recorded under their name. `DataDeletion::anonymise()` checks for Super Admin, `refuse()` does not.

## BUG-024 (S3) A refused deletion request is not told to the client
- Test: CLI-B03. No email or notice is sent on refusal.

## BUG-025 (S4) An industry in use can be deleted
- Test: CLI-C03. Expected refusal; the industry is removed although a company has it.

## BUG-026 (S3) A switched-off client feature stays in the client's menu
- Test: CLI-B02. The address answers 403, but the client pages get no list of switched-off features (only `hidePromotions`), so the menu entries are not removed.

## BUG-027 (S1) After 10 drafts a company can never order again
- Test: ORD-C09. Logged in as: a client.
- Steps: 1. Create drafts until the limit. 2. Delete some (or submit some). 3. Start a new one.
- Expected: deleting or submitting a draft frees a place.
- Actual: still "You have reached the limit of open drafts" with only 6 open. `OrderDrafts::create()` counts with `withoutGlobalScopes()`, which also removes the soft-delete filter, so every draft ever made counts.
- Companion drafts and the API use the same method, so they are blocked too.

## BUG-028 (S3) A "file" question cannot be answered
- Tests: ORD-C01, ORD-B02, ORD-S02. Staff can add a file question to a service form; the client sees "File uploads will be available here soon". There is nothing to upload.

## BUG-029 (S3) Any counselor can open and edit another counselor's request and quotation
- Test: QUO-S05. ACC2 opened the request assigned to ACC and saved over its draft quotation (total became 1.15 BDT). The plan expects a refusal where scope is "assigned"; there is no such scope for Order Requests. Please confirm whether this is intended.

## BUG-030 (S3) The same payment can be recorded twice by sending the form twice
- Test: FIN-B03. Two identical requests to record 25 BDT made two payments and two receipts. The button is disabled while saving, so a normal double-click is mostly blocked, but the server has no protection (replay, two tabs, slow network retry).

## BUG-031 (S4) Invoices issued between midnight and 06:00 Dhaka time carry yesterday's date
- Test: FIN-C02. Issued on 27 Dec 02:00 (Dhaka), the PDF says "issued 26 Dec 2026" (UTC date).

## BUG-032 (S2) Client lands on the sign-in page (signed out) after paying or cancelling online
- Test: FIN-B09 / FIN-B10, in Chrome with the SSLCommerz sandbox. After a successful payment, and also after cancel, the browser showed the Sign In page instead of the invoice, and the client had to sign in again. The money was recorded correctly.
- Likely cause (not changed): the gateway returns with a cross-site POST, the session cookie is SameSite=lax so it is not sent, and a new guest session replaces it. Please check the live SESSION_SAME_SITE value and try one payment on live/staging.

## BUG-033 (S1) Payment callbacks are blocked (503) while the site is in maintenance mode, which every deploy uses
- Test: FIN-B13. With `php artisan down`, `/success`, `/ipn`, `/invoice-pay/ipn` and `/invoice-pay/success` all returned 503 (site brought back up afterwards).
- Effect: a client who pays during a deploy can be charged while nothing is recorded (no order, invoice or payment), unless the gateway retries.
- Likely cause (not changed): `app/Http/Middleware/PreventRequestsDuringMaintenance.php` holds the exception list, but nothing registers it; Laravel's default class is the one in the global middleware.

## BUG-034 (S3) Erasing or clearing website payments asks no reason and is not recorded
- Test: FIN-S03. "Erase" and "Clear all" on `/admin/transactions` ask for the mother admin password (good) but take no reason and write nothing to the history (checked in code: the controller deletes in bulk with no audit entry). Any admin with the Transactions permission who knows that password can run them.

## BUG-035 (S2) Choosing an owner on a milestone or recovery-plan action gives an error page (500)
- Test: PRJ-C07 / PRJ-B11. Saving with an owner: `SQLSTATE[42P01] relation "employees" does not exist`.
- Likely cause (not changed): `exists:employees,id` in `ProjectMilestoneController` (lines 22, 37) and `ProjectRecoveryController` (line 28) checks the client database; employees live in the admin database (other controllers use `exists:admin.employees,id`).
- Workaround: leave the owner empty.

## BUG-036 (S3) "Refuse and suggest another date" moves the task date immediately
- Test: PRJ-B07. The Team Leader refused extra time with another date; the task date changed at once and the employee was only informed. The plan expects the date to stay until accepted. Please confirm which behaviour is wanted.

## BUG-037 (S2) "Waiting for the client" reminders reach nobody unless the client was added to the project room by hand
- Test: PRJ-B12 / C08. A project created from an order has no room members, so the client cannot post ("404") and `projects:remind-clients` sends nothing while still recording the client as reminded. After adding the client to the room, the reminder reached the client (in the daily summary, as chosen by that client).
- Also: project file and room uploads accept empty files and fake PDFs (same as BUG-013).

## BUG-038 (S3) A project can be marked delivered while a final file is still waiting for review
- Test: PRJ-B16. A deliverable with an uploaded but never reviewed/released version counted as "uploaded": the project was marked delivered and the client was asked to rate it, although they cannot see that file.

## BUG-039 (S4) A second project rating shows "Thank you for your review" instead of refusing
- Test: PRJ-B18. Only the first rating is stored.

## BUG-040 (S3) The employee is not told about a published evaluation or an appeal decision
- Test: EVL-B03. HR answered the appeal; no email and no portal alert. The code only notifies extra markers.

## BUG-041 (S3) A claim far above the project budget can be approved and paid with no warning
- Test: EXP-B02. Budget 1,500; a 9,000 claim was submitted, approved twice and reimbursed. No warning at claim or approval; only the project page shows "over budget" afterwards. The plan expects a warning and an approved extra budget first.

## BUG-042 (S3) Profit reports leave out foreign-currency orders and count VAT as income
- Test: ACC-C05. The books show service income 13,002.17 BDT (USD invoices posted at their frozen rate, VAT kept separately). `/admin/accounting/profit` for the same year shows 2,317.50: USD payments are left out (`ProfitBreakdown` keeps BDT invoices only) and the BDT amounts include VAT.

## BUG-043 (S4) Small staff-portal gaps
- STF-C03: the sender never sees whether a chat message was read (no read mark).
- STF-C05: an action item can be assigned to someone who was not invited; that person cannot open the meeting or tick it (404).

## BUG-044 (S3) Every blog post shows the same built-in filler section
CMS-C03. `resources/js/pages/Blogs/Show.tsx` (around line 192) always appends "A Strategic Perspective" with fixed paragraphs and bullets under the article, whatever the editor wrote.

## BUG-045 (S4) Sitemap lists switched-off categories
CMS-C03. Create a category that is not active: `/{slug}` gives 404 but the sitemap lists `/{slug}`.
Also: `POST /admin/sub-categories` without a `slug` field gives a 500 (only reachable outside the form).

## BUG-046 (S3) The API answers 403/404 with a web page instead of JSON
API-B03, API-S06. With `Accept: application/json`, e.g. `GET /api/v1/projects/zzz`, `GET /api/v1/quotations/zzz`, or a 403 on `POST /api/v1/projects/{id}/messages`, the body is the full Inertia HTML error page (content-type text/html). 401, 422 and 405 are JSON. Cause: the Inertia error-page handler in `bootstrap/app.php` does not skip API requests.

## BUG-047 (S3) "Client messaging off" does not stop project-room messages
SAD-B02 / API-B02. With the client messaging switch on, a client can still post in a project (`POST /projects/{id}/messages` on the web, and `POST /api/v1/projects/{id}/messages`). Only the support conversation routes are blocked (`EnforceEmergencyControls`, line 47).

## BUG-048 (S2) Company feature switches do not apply to the API
API-B02 / CLI-B02. Switch "New orders" and "Messaging" off for a company: the web screens answer 403, but `GET /api/v1/order-drafts` still answers 200 and `POST /api/v1/projects/{id}/messages` still posts (201). Cause: the paths in `app/Support/Clients/ClientFeatures.php` have no `api/v1/` entries.

## BUG-049 (S3) Payroll bank list CSV does not escape spreadsheet formulas
SEC-03. A bank name (or employee name) starting with `=` is written as is to `/admin/payroll/runs/{run}/bank-list` (checked: `=HYPERLINK(1)`), so a spreadsheet would run it. `PayrollController` line 124. The lead and journal exports escape it; the chart-of-accounts CSV and the meal Excel also do not (names there are set by admins only).

## BUG-050 (S3) Website checkout can hang on "Opening payment…" for ever
FIN-B14. With `SSLCZ_TESTMODE=true` the checkout loads `https://sandbox.sslcommerz.com/embed.min.js`, which answered 404 on 27 Dec 2026 (the live address answers 200). `resources/js/pages/Checkout.tsx` (`handlePay`) has no `onerror` for that script, so the button spins and the buyer sees no message. Check the address with SSLCommerz, and show an error when the script cannot load. (The payment itself was tested by calling the same `/pay-via-ajax` route and opening the gateway page.)

## BUG-051 (S3) Paying an offer that has no category creates no task, order, project or invoice
FIN-B14. Custom offer without a category (the category field is optional): BDT 62,467 paid successfully, transaction saved, but nothing else was created, so the team gets no work item. With a category the task, order, project, paid invoice and (after `books:post`) journal entry are all created.

## BUG-052 (S3) About page: company credentials turn into blank cards
Found by the frontend audit, 2026-12-27. With at least one active "Who Are We?" item, open `/old-web/about-us` twice. The first visit shows the item; later visits (for up to 60 minutes) show an empty card. Cause: `PageController::aboutUs()` (line 66) caches the `AgencyCredential` models, but `serializable_classes` in `config/cache.php` does not allow that class, so they come back as `__PHP_Incomplete_Class`. Caching plain arrays (`->toArray()`) would fix it.

## BUG-053 (S4) CMS sign-in does not lead to the page that was asked for
Found by the frontend tests (1.5.5), 2026-12-27. Signed out, open `/admin/expenses`, sign in, press Proceed: the section cards open instead of Expenses. `Admin/LoginController::store()` answers with the sign-in page itself (for the welcome window) and `resources/js/pages/Admin/Auth/Login.tsx` then opens `/admin`; the address kept in the session (`url.intended`) is never used. The page cannot read it, and `GET /admin/login` is caught by the `guest:admin` middleware. Fix: pass it along, e.g. `'next' => $request->session()->pull('url.intended', '/admin')`, and open that. Then remove `test.fail()` from test 1.5.5.

## BUG-054 (S2) Saving an order draft fails when a question has no `show_if`
Found by the frontend audit, 2026-12-28. Open the client's draft `/order-drafts/{id}` (fake data: the "Wedding & event film editing (long form)" draft): saving answers 500 and the page shows "Not saved — fix the highlighted answer". Log: `Undefined array key "show_if"` at `app/Support/Catalogue/FormSchema.php:105`, which reads `$field['show_if']` as if every question had the key. Questions saved without it (older forms, or the catalogue editor leaving it out) break the whole form. Fix: read it as `$field['show_if'] ?? null`, and check the other `show_if` reads in that class.
