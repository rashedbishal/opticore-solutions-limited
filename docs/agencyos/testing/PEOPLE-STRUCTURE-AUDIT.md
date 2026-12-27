# People & Structure: full audit

Audit date: 27 Dec 2026. Scope: the seven modules in the **People & structure** section of the CMS, which are
Employees (with Departments & titles, Warnings, Letters & change requests, Documents & policies, Leaving), Attendance
(with Holidays and Leave), Evaluations (with Ranking), Payroll, Job Listings, Job Applications and Meal Management.
The staff-portal screens that use the same code (attendance, leave, payslips, evaluations) were read where they share
logic with the CMS side.

**Verdict: the section is not bug-free yet.** The core is sound: access control, encryption, audit trail and unique
indexes are mostly right. But the audit found **8 high-severity problems** (money, security or availability),
**about 20 medium ones**, and a set of performance, index and test gaps. Everything marked *reproduced* was
triggered on purpose in a throwaway test and then removed; the rest comes from reading the code and is marked
*by reading*.

**Update, same day: fixes were made.** The tables below keep the original findings as written. What was done, and
how sure each part is:

| How it was checked | Items |
| --- | --- |
| **Fixed and re-tried with a throwaway test** (the same case that found the bug now behaves correctly; the test was then deleted) | PS-01, 02, 03, 04, 06, 07, 08, 09, 10, 11, 17, 19. PS-05: the form now refuses all seven days (the safety limit in the holiday loop was added but not run). The advance instalment limit (PS-21). Query counts after the fix: Employees 63 to 19, Meal Management 26 to 4, Payroll 16 to 5. |
| **Fixed in code, covered only by the existing tests still passing** (not tried one by one) | PS-12, 13, 14, 15, 16, 18, 20, 22, 23, 24, 25, 27, the audit-history entries for manual attendance changes and remote days (PS-29), the password check on more payroll actions (PS-31), and in PS-28 the file path is no longer sent to the browser. Also the 16 new indexes, the one-open-leaving-process index, the `RESTRICT` delete rules, the cached attendance settings and the faster approver and counselor lookups (those also run on every CMS page). |
| **Also changed** | Payslip "unpaid days" now keeps four decimals (a quarter day showed as 0.2 or 0.8; the money was always right). Overlapping seasonal hours are refused. Off days are limited to six, for the company and per person. A "New gross" hint on the Payroll salary row, and the Attendance "Day" label no longer overlaps its date field. |
| **Decided and built afterwards** | PS-26 (the owner of an account made by HR must choose their own password at the first sign-in), PS-30 (the Employees permission is split: records, letters and documents stay with `employees`; creating, suspending and switching on accounts is `employees.accounts`; warnings and leaving is `employees.discipline`; everyone who held Employees was given both new ones, so nobody lost anything), PS-32 (job applications and their résumé files are deleted after 12 months, by a daily task at 04:30; change it with `CAREER_RETENTION_MONTHS`, `0` switches it off), and the missing features: job-application status and notes with search, Employees search and paging (25 at a time), and holiday editing (a holiday that has passed keeps its date and kind; only its name can change). |

**Follow-up, same day: tests and a real walk-through.** About 95 permanent tests were added (`tests/Feature/Hr/PeopleStructureRegressionTest.php`
for every fix, and `HrAdminScreensTest`, `AttendanceAdminTest`, `PayrollAdminTest`, `EvaluationAdminTest` for the screens and actions that had none),
and the two new migrations were run down, up and up again on a database with data. Then the whole section was used in a browser as real people
would (throwaway accounts, deleted afterwards): hiring, attendance sign-in, a payroll month from HR through a Super Admin's approval to the
employee's payslip, a leave request approved by the manager, an evaluation from scoring to publishing, the employee's appeal, and a leaving
process through to the final settlement and a blocked sign-in. All of it worked. It found three things:

1. **A mistake in my own fix (corrected):** PS-10 had also blocked the final settlement after a leaving process is completed, which is the
   only place the screen offers it. It is now refused only for a **cancelled** process.
2. **Usability (fixed afterwards):** after the "confirm your password" step the page reloaded and **what the person typed was lost** (for example a salary
   amount). The password is now asked in a box on the same page and the same change is sent again once it is right, so nothing is lost.
   (The "reason" prompt for a few actions still uses its own page.)
3. **Console noise, not fixed:** an HR user with limited permissions makes repeated `403` calls to `/broadcasting/auth`, because every CMS page asks to
   listen to channels the person may not use. It does no harm but it is wasteful and fills the browser console.

Whole check set after the fixes: Pint, PHPStan, ESLint, Prettier, TypeScript, 149 front-end tests, the server-side
build, the bundle budget and all 1,934 PHP tests pass.

Original note: Nothing was changed in the product when the audit was written. This is a report only.

---

## 1. How the audit was done

| Check | Result |
| --- | --- |
| Read every controller, service, model and migration of the seven modules | About 4,400 lines of backend, plus the staff-side controllers that share the logic |
| Existing automated tests for the area (Hr, MealManagement, EmployeeAdmin, JobListing/JobApplication, YearWinners, Staff, Career) | **312 tests pass** |
| Route coverage | 110 routes in the section; **71 are never named in any test** (see section 8) |
| HTTP probes with a throwaway test | 19 probes, results below (test file deleted afterwards) |
| Every screen opened in a real browser at desktop (1366 px) and phone (390 px) width | 19 screens: **no console errors, no failed requests, no sideways overflow** |
| Database: indexes and foreign keys of 34 tables | Section 6 |
| Live site | Not touched. All probing was on the local copy with throwaway accounts, now deleted |

**Not checked** (needs a person, a device or an outside account): real e-mail delivery of payslip PDFs (`qpdf`),
two-tab editing, a screen reader, and the Meal Management screens as the mother admin (the browser sweep used a
Super Admin, who sees the staff view there). Meal logic was covered by code reading and the existing tests.

---

## 2. Confirmed bugs, high severity (fix first)

| ID | Where | What goes wrong | Evidence | Suggested fix |
| --- | --- | --- | --- | --- |
| **PS-01** | Payroll: `adjust()` and `generate()` | While a payroll run is **waiting for a Super Admin's approval**, anyone with the payroll permission can still add an adjustment, and the whole run is recalculated. The approver then approves figures they never saw. In the probe a 30,000 salary became a net of **104,837** after one adjustment, and the approval was still "pending". | *Reproduced* | Refuse `adjust` and `generate` while an approval is pending (or cancel the pending approval automatically and tell the approver). Also lock the run row when approving. |
| **PS-02** | Employees: `suspend()` / `reinstate()` | (a) Anyone with only the `employees` permission can **suspend a Super Admin** (`full_access`) account. (b) `reinstate()` only checks that the account is switched off, so HR can **undo a suspension the mother admin made from the Emergency page**. | (a) *Reproduced*, (b) *by reading* | Only the mother admin or a Super Admin may suspend a Super Admin. Mark emergency suspensions (a flag or a reason prefix) and let only the mother admin lift them. |
| **PS-03** | Payroll: unpaid-day maths (`unpaidDays`) | An **hourly leave** (for example 2 hours) on a day with no attendance excuses the **whole day**, so the person is paid a full day for 2 hours. | *Reproduced*: 20 absent days with the 2-hour leave, 21 without | Hourly leave should excuse only its fraction of the day. A day with no attendance and only hourly leave should still count as the remaining fraction absent. |
| **PS-04** | Approvals: `eligibleApprovers()` | A **suspended or former person is still treated as an approver**. A leave request sent to a suspended manager is "eligible" only for that dead account, so the fallback to Super Admins never happens and the request is stuck. The reminder e-mails also go to the dead account. | *Reproduced* | Drop accounts with `disabled_at` set (and employees with status `former`) before deciding who is eligible, so the existing fallback works. Same fix helps expenses and payroll. |
| **PS-05** | Attendance settings and Holidays | `weekly_off_days` accepts **all seven days**. Adding any non-optional holiday then runs a `while` loop that looks for the next working day and **never ends** (the web request hangs until it is killed, the holiday row is already saved). | Validation accepts 7 days: *reproduced*. Loop never ends: *reproduced* | Validate `weekly_off_days` as at most 6 distinct days, and put a safety limit (for example 14 steps) in the loop. |
| **PS-06** | Attendance settings: `office_ips` | The office address list is saved **without checking its format**. One typo (`192.168.1`, a word) makes the check fail and **every employee is refused sign-in** unless HR has marked them as remote that day. | *Reproduced* (`source()` returns null) | Validate each line as an IP or CIDR range on save, and show which line is wrong. Consider a "test my address" button. |
| **PS-07** | Attendance index: `?date=` | Any date that is not exactly `YYYY-MM-DD` (`27-12-2026`, `12/27/2026`, `2026-12-27 10:00`) causes a **500 error**. | *Reproduced* (3 formats) | Validate with `date_format:Y-m-d`. |
| **PS-08** | Employees: `store()` | The login and the employee record are created first and the managers are checked afterwards. If that check fails (for example the same person as direct and secondary manager), the page shows an error but **the new employee already exists**, and retrying fails with "already used". | *Reproduced* | Do the whole create (hire, manager, secondary managers) in one transaction, or validate the manager rules before hiring. |

---

## 3. Confirmed bugs, medium severity

| ID | Where | What goes wrong | How found | Suggested fix |
| --- | --- | --- | --- | --- |
| PS-09 | Meal Management: `eligibleAdmins()` | The lunch roster, counts and the every-minute auto-decline include **suspended and former staff** (they show as "pending", get auto-declined, and inflate the totals). | *Reproduced* (both cases) | Exclude `disabled_at` accounts and employees whose status is `former`. |
| PS-10 | Offboarding: `settlement()` | The final settlement can still be **edited after the leaving process was cancelled** (only a paid one is locked). It is meant to be entered while open or after completion, which is where the screen offers it. | *Reproduced* | Refuse it for a cancelled process. |
| PS-11 | Evaluations: `mayScore()` | A full-access employee can **score themselves** (the "not yourself" rule is checked only for Team Leaders). | *Reproduced* | Apply the self check before the full-access shortcut. |
| PS-12 | Letters and change requests: `decideChange()` | Approving a **name change** updates the employee but not the login name, so the two drift apart (the normal edit does update both). It also lets a change be applied to someone who has already left. The approval screen shows **NID and bank numbers in plain text** without an access record. | *By reading* | Update `admins.name` in the same transaction, refuse changes for former employees, mask sensitive values and record the view. |
| PS-13 | Payroll: `markPaid()` | The status is checked **before** the transaction and the run is not locked. Two quick clicks (or two admins) can both pass and **take each advance instalment twice**. | *By reading* | `lockForUpdate()` the run inside the transaction and re-check its status. |
| PS-14 | Meal: `select()` | The "already chosen" check and the insert are separate. A double click raises the unique-index error and the person sees a **500 page** instead of a friendly message. The every-minute auto-decline has the same race and stops for that minute. | *By reading* (the unique index exists) | Use `firstOrCreate` or catch the duplicate and answer "already chosen". |
| PS-15 | Payslip e-mail job (`SendPayslipPdf`) | The job allows **120 s** but the Horizon worker timeout is **60 s** and the queue retry window is 90 s. A slow PDF can be killed at 60 s and retried while the first copy is still running, so an employee could get **two e-mails**. | *By reading* (config) | Set the job timeout below the worker timeout (for example 50 s), and make the retry window longer than the timeout. |
| PS-16 | Employees: manager rules | The direct and secondary manager only need to **exist**, so a **former or suspended employee** can be chosen as someone's manager. | *By reading* | Require `status = active` (and not suspended). |
| PS-17 | Warnings: `withdraw()` | A record can be withdrawn **twice**, and the second time **overwrites the reason and date** of the first. | *Reproduced* | Refuse if already withdrawn. |
| PS-18 | Documents screen | A document of an employee who is **working out their notice** shows the owner as **"Former employee"**. | *Reproduced* | Look names up for all non-deleted employees, not only `active`. |
| PS-19 | Career form: `portfolio_url` | The `url` rule also accepts **`ftp://` and `data://`** links, which HR then sees as clickable links. | *Reproduced* (the rule passes both) | `url:http,https`. |
| PS-20 | Meal report export | The export is logged only if the route name matches `admin.meal-management.export*`, but the real name is `admin.meal-management.report.export`, so **it is never logged**. | *By reading* | Fix the pattern in `config/security.php`. |
| PS-21 | Payroll: net pay | A net pay below zero is **silently shown as 0**, yet advance instalments are still counted as taken. The employee is not told, and the books and the advance balance disagree. | *By reading* | Show a warning on the run, and do not reduce an advance by more than was really paid. |
| PS-22 | Attendance corrections: `apply()` | A correction on a weekly off day or a holiday creates the record with `is_off_day = false`, so **pay for work on an off day** is not given. | *By reading* | Work the flag out from the calendar, as the clock does. |
| PS-23 | Departments: delete and leader | Delete checks only people whose **main** department it is (not extra departments), and there is **no way to clear a Team Leader** once set (the field is ignored when empty). | *By reading* | Also check `employee_departments`, and accept an explicit "no leader". |
| PS-24 | Leave: balance and overlap | The balance and overlap checks run without locking, so two requests sent at once can **overdraw** the allowance or overlap. | *By reading* | Lock the employee row inside the transaction and move the overlap check in. |
| PS-25 | Staff overtime entry | Extra hours can be recorded for **any past date** (no lower limit, no check that the person worked that day). | *By reading* | Limit to the last 30 days and require an attendance record. |
| PS-26 | Employees: first password | HR chooses the first password and nothing forces a change at first sign-in (two-step setup is required, which helps). | *By reading* | Add a "must change at first sign-in" flag. |
| PS-27 | Payroll screen text | The label says "Festival bonus (half a salary, after 1 year)" but the real percentage and months come from **each employment type**. It can be wrong. | *Reproduced* (seen on screen) | Show the real rule, or say "per employment type". |
| PS-28 | Job Applications screen | The list sends the **server file path** (`resume_path`) to the browser, and there is **no status, no notes, no search, no link to the vacancy** (the role is free text). No e-mail goes to the applicant or to HR. | *By reading* | Send only needed columns; see section 7 for the missing features. |

---

## 4. Security review

**Good (checked):**
- Every route in the section sits behind the permission whose key matches its route name (`employees`, `attendance`, `payroll`, `evaluations`, `job-listings`, `job-applications`, `meal-management`). Mother-admin-only actions (meal settings, holidays, override, export) check it inside the controller.
- NID, date of birth, bank account and payslip password are **encrypted at rest** and hidden from API output. NID is shown only as its last four digits. The privacy switches (`hide_birth`, `hide_home`, `hide_personal`) are applied on read **and** on save.
- "View as employee" is limited to the mother admin or a Super Admin, never another Super Admin or the mother admin, and is logged at start and end.
- Staff payslip PDFs and statements check that the payslip belongs to the signed-in person and that the month is paid. Résumés and HR documents are on the private disk and downloaded through a permission-checked route. HR document downloads and the bank list are logged as exports.
- Uploads: HR documents use `GenuineUpload` and an extension list; the career form accepts only PDF, 5 MB, and is throttled to 3 a minute. CSV and spreadsheet exports run through `SpreadsheetSafe` (no formula injection).
- A person cannot approve their own profile change, write up themselves, or have their own evaluation scored by themselves (except PS-11).
- Audit trail: every model in the section is audited **except `AttendanceRecord` and `RemoteWorkDay`** (see PS-29).

**Needs fixing:**
- **PS-02** (HR can suspend Super Admins and can lift an emergency suspension) is the main security issue.
- **PS-12** and the plain-text NID and bank view on the approval screen.
- **PS-19** (`ftp://`, `data://` links).
- **PS-29** Attendance records and remote days are not in the audit log, so a manual correction by HR or a remote-day toggle leaves no history of who did it (the approval of a correction is logged elsewhere, a direct toggle is not).
- **PS-30** `employees` is a very wide permission: whoever holds it can create logins, suspend people, read or delete any employee document, write warnings and start leaving processes. Consider splitting it (documents and warnings; accounts and suspension; leaving). At the least, add the missing checks from PS-02.
- **PS-31** Several payroll actions are not in the "ask for the password again" list (`admin.payroll.generate`, `adjust`, `approval`, `reopen`, `advances.store`, `items.store`, `cash`). Setting a salary, bank details, approving, marking paid and approving a reopen are already covered.
- **PS-32** Job applications are personal data with **no retention rule** (résumés stay forever) and no "delete on request" flow tied to an e-mail address.

---

## 5. Performance (measured with 13 employees)

| Screen | Queries | Cause |
| --- | --- | --- |
| **Employees list** | **63** (about 5 per person) | `account` and the Team Leader check are loaded one person at a time. No paging. |
| **Meal Management (mother admin)** | **26** | `eligibleAdmins()` loads every admin and checks the permission for each. |
| Payroll | 16 | Salary lookup per employee. |
| Evaluations | 10 for a Super Admin, **more for a normal HR user** | `mayScore()` runs a query for every row unless the person is a Super Admin. |
| Attendance | 7, **plus one per recorded day** | `breaks()` runs a query for each attendance row; extra-hours names are looked up one by one; every pending request runs 2 to 3 approval queries. |

More points (all *by reading*):
- **Approvals:** `resolveRule('permission:…')` loads **all admins** and calls `canAccess` on each. The same happens in `SendApprovalReminders` and the pending-request lists, and gets slower with every admin added.
- **The every-minute meal auto-decline** recomputes the full eligible list each minute for the rest of the day, even when everyone has chosen. Stop early when nobody is missing.
- **Payroll generation** does about six queries per employee inside one long transaction, and loads each employment type separately.
- **Unbounded lists:** Employees, Documents (every acknowledgement row is loaded and compared for each policy: slow as staff and policies grow), Payroll runs, Evaluations (all employee names).
- **Repeated settings reads:** `AttendanceSetting::current()` is **not cached** and is called inside loops (once per person for `offDays()`, once per day in the holiday loop).

---

## 6. Database

**Good:** unique indexes exist where they matter (employee code, one attendance record per person per day, one evaluation per person per month, one payslip per person per run, one run per month, one holiday per date, one meal choice per person per day, appeals, markers, scores). Department, job-title and employment-type names are unique only among non-deleted rows, which is correct.

**Missing indexes (Postgres does not add them for foreign keys):**
- `attendance_breaks(attendance_record_id)`, `attendance_records(work_date)` (the day view filters by date for everybody, and `whereDate()` also stops any index from being used)
- `payslips(employee_id)` (staff payslip list), `pay_items(employee_id)`, `salary_advances(employee_id, status)`, `payroll_adjustments(payroll_run_id, employee_id)`
- `employees(reports_to_employee_id)`, `employees(status)`, `employee_departments(department_id)`, `employee_secondary_managers` (by manager)
- `leave_requests(status)`, `leave_requests(leave_type_id)`, `attendance_requests(status)`
- `evaluation_scores(evaluation_id)`, `offboarding_items(offboarding_id)`, `employee_documents(employee_id)`
- A **partial unique index** so a person can have only one *open* leaving process (today only the status check in code prevents two).

**Non-sargable filters** (`whereDate()` and `whereYear()` wrap the column, so no index can be used): attendance, remote days, holidays, leave balance (`whereYear('from_date')`), evaluations. Use plain range filters (`>= start AND < end`).

**Risky delete rules:** `employees.admin_id` and most HR tables use `ON DELETE CASCADE`. If an `admins` row or an `employees` row is ever **hard-deleted**, that person's **payslips, attendance, leave and evaluations disappear with it**. No screen does that today (employees are never deleted in the UI), but one stray `forceDelete` or manual SQL would wipe payroll history. Prefer `RESTRICT` for payroll, attendance and evaluation tables.

**Consistency:** two `admins` suspension columns were merged earlier today (commit `b4cbc369`), which removed one source of drift.

---

## 7. Caching

| Item | State |
| --- | --- |
| Meal settings (`MealSetting::current()`) | Cached forever and cleared on save. Correct. |
| Career page job list | Cached 60 minutes and cleared on create, update and delete. Correct. |
| Dashboard applications count | Cached and cleared on save and delete. Correct. |
| Attendance settings, company holidays, departments, titles, employment types | **Not cached.** Read many times per request. Add a per-request memo, or cache with clearing on save. |
| Permission-based approver lists | **Not cached** (see section 5). |
| HR list screens | Uncached, which is right for live data, but they need paging. |

No stale-cache bug was found; the gaps are missing caching, not wrong caching.

---

## 8. Missing or unfinished

**Missing features**
- Job applications: **status** (new, shortlisted, rejected), notes, search and filters, link to the job listing, duplicate detection, an acknowledgement e-mail to the applicant and an alert to HR, a retention rule.
- Employees list: search, status filter and paging.
- Holidays: no edit (delete and add again); deleting a holiday that is already in the past changes old pay and attendance results silently.
- Attendance seasons: no check for overlapping seasons.
- Payroll: no warning for negative net pay, and no separation of duties (the same person can generate, request approval and mark paid, unless a Super Admin approves in between).
- Leave: no carry-over option (by decision, the allowance expires, so this is only a note).
- Evaluations: criteria cannot be deleted, only hidden; there is no check that the weights of a department add up to 100.
- Phone layout: the Payroll salary row has no visible labels (the screen-reader labels exist), and the Attendance date picker overlaps its "Day" label.

**Test coverage:** the 312 tests pass, but **71 of 110 routes are never named in a test**. Unexercised at HTTP level: all of Holidays, Leave types and allowances, Attendance settings, Remote days, Seasons, Departments and titles (setup), Documents and policies, Warnings, Letters and change requests, Suspend and reinstate, Offboarding steps, Evaluation criteria, markers, ranking and tie, and nearly every Payroll action. Every high-severity bug above lives in one of these areas, which is why none was caught.

**Inconsistencies in the docs:** `docs/agencyos/16-progress-report.md` rates Evaluations 80% and Payroll 80%. The gaps above (criteria weights, payroll safeguards) are probably part of the missing 20%.

---

## 9. What I recommend, in order

1. **Money and security (PS-01, 02, 03, 04, 13, 21).** These can pay someone wrongly or let the wrong person act.
2. **Availability (PS-05, 06, 07, 08).** One bad entry can lock staff out or hang a page.
3. **Data correctness (PS-09 to PS-12, 16 to 18, 22 to 24).**
4. **Performance and indexes (section 5 and 6)**, then caching (section 7).
5. **Tests:** add HTTP-level tests for the 71 untested routes, starting with Payroll, Attendance settings, Leave and Suspend.
6. **Missing features (section 8)**, in the order HR wants them; job-application status first.

Each fix would be small. If you want, I can start with group 1 and 2 (twelve fixes), add the tests as I go, run the whole check set, and report back before moving on.
