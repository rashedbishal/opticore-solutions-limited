# AgencyOS progress report

**Last updated:** 2026-12-27 (manual test run recorded; the percentages below are from 2026-12-14)
**Overall progress: about 97%** of the full plan is built in code (every item of the blueprint that needs no outside account or decision, plus the 456 planning decisions).
**Deployed:** yes, to the production server on 2026-12-14 (release `01ed9cad`; 238 migrations run, none pending; backup taken first). **Used by real staff and clients: not yet**: no workflow has been clicked through with real people, departments and employees are still empty, `qpdf` is not installed, there is no off-server backup copy and the SSLCommerz keys are not set.

(When this project began on 2026-12-07 the figure was about 4%: the existing website and a few
existing pieces.)

## In one minute

- All 456 planning questions are answered (the four answer sheets, 12 to 15, record them).
- The **client side of the sales flow works end to end in code**: register with a company, fill in and
  save an order form, send it as a request, a counselor writes a quotation, a Super Admin approves big
  discounts, the client approves, a confirmed order and invoices follow, accounts record payments and
  send receipts, and clients get payment reminders.
- The **staff side is largely built**: HR, the staff portal, attendance and leave, evaluations, payroll
  (with payslip PDFs and one-off adjustments), expenses and full double-entry accounting with profit
  reports, projects with files, holds, closure and client-wait tracking, staff chat with voice and
  video calls (up to four people), meetings, announcements, warnings and discipline records, and the
  Super Admin controls (approvals, written reasons, emergency stop, restore from backup).
- Clients can pay invoices online, and an optional AI assistant answers client chat (off by default).
- **It is deployed (2026-12-14) but not in real use yet.** The manual test run of 2026-12-27 found 51
  bugs (3 S1, 10 S2 still open): see `testing/BUGS.md` and `testing/STATUS.md`.

- **Project milestones** (blueprint §9) are built: on the whole project and each sub-project, from templates or by hand, with kept date history, Team Leader / Project Manager sign-off and a client-visible list. See `18-blueprint-comparison.md`.

- **Original-deadline history** is built: projects and tasks keep their first due date, and every move is logged with a reason, who and why (manual, extension request, hold, client wait).

- **Recovery plans** are built: a Team Leader writes one for a slipping project, approval by impact, and the Project Manager applies the new date afterwards (logged, first date kept).

- **Hourly leave** is built (off until an admin switches it on and sets the hours in a leave day).

- **Announcements** can now go to several departments, chosen people or all Team Leaders (Super Admins only); client announcements are not built.

- **Mobile API** now covers staff attendance, tasks, announcements, leave, expenses and meetings, and client project reviews. Everything the blueprint asked that can be built without outside accounts is now built; what remains is ARC-02 (staging site), NFR-03 (off-server backup copy) and the open decisions.

- **Client announcements** (email plus a closable dashboard notice) and the **rest of the mobile API** (staff chat, documents, client ordering drafts) are built.

- **Blueprint audit gaps** (13 items: several services per order behind a Super Admin switch, trade licence, task priority, reassignment history, template duplicate, quotation sections, year-end winner, pause switches, revenue allocation versions, more automation triggers, message search, always-instant alerts and "on break" presence, HR profile sections and letter versions) are built. See `19-blueprint-audit.md`.

## Cross-check against all 456 decisions

Every decision was marked against the code in `17-decision-check.md`: 358 built, 3 partly built, none not built, 9 waiting on others and 86 needing no code. Of the 370 that ask for something to be built, 97% are built and the score with partly built counted as half is 97.2%.

## How the percentage is worked out

Each of the plan's 21 modules gets a size weight from the gap analysis (03-gap-matrix.md): small 1.5,
large 8, extra large 12. Each module gets an estimate of how much is built. Weight times percent done,
added up and divided by the total weight, gives the overall figure. The per-module percentages are
estimates by the developer, not measurements, so treat the total as accurate to about plus or minus 3
points.

Total weight: 191. Points done: 177.4. Overall: 177.4 / 191 = **93%**.

| Code | Module | Weight | Done | Points |
| --- | --- | --- | --- | --- |
| M1 | Client accounts and companies | 8 | 100% | 8.0 |
| M2 | Portfolio and credentials | 1.5 | 90% | 1.4 |
| M3 | Client chat and AI support | 8 | 96% | 7.7 |
| M4 | Service list, order forms, drafts | 12 | 95% | 11.4 |
| M5 | Quotations and orders | 12 | 100% | 12.0 |
| M6 | Projects and tasks | 12 | 96% | 11.5 |
| M7 | Templates and task assignment | 12 | 90% | 10.8 |
| M8 | Employees and HR | 12 | 95% | 11.4 |
| M9 | Attendance, leave, overtime | 8 | 100% | 8.0 |
| M10 | Performance evaluation | 8 | 80% | 6.4 |
| M11 | Super Admin control centre | 12 | 98% | 11.8 |
| M12 | Finance and accounting | 12 | 95% | 11.4 |
| M13 | Notifications and meetings | 8 | 100% | 8.0 |
| M14 | AI and automation | 12 | 85% | 10.2 |
| M15 | Security, change history, recovery | 8 | 100% | 8.0 |
| M16 | Screens and navigation | 8 | 65% | 5.2 |
| M17 | Public website | 1.5 | 90% | 1.4 |
| M18 | Staff chat | 8 | 95% | 7.6 |
| M19 | Payroll | 12 | 80% | 9.6 |
| M20 | Client billing and payments | 8 | 100% | 8.0 |
| M21 | Approval engine | 8 | 95% | 7.6 |

## What is built

**Foundations**
- A change history that records who changed what, and when, in the same database as the record.
- Client companies, with a rule that one company can never see another company's data.
- An approval engine: chains of approvers, no self-approval, fallback to Super Admins and the mother admin.
- Staff permission column renamed so a roles package can be added later (needs one deploy first).
- Security updates to Laravel and two other packages. The security audit is clean.

**Client accounts**
- Registration as a business or an individual, with company details.
- 6-digit email code instead of a link (10 minutes, 5 tries, 60-second resend).
- Sign in with email or username. Suspended companies are blocked at sign-in and while signed in.

**Ordering**
- A service list under categories, with order forms (text, number, choice, file, date) and one "show only if" rule.
- Staff screens to build services and questions, and to publish numbered form versions.
- Client order drafts that save automatically, with reminders on days 23 and 29 and removal after 30 days.
- Sending a draft as a numbered request. Staff assign a counselor.

**Quotations and orders**
- Counselors write quotations (lines, discount, VAT, payment schedule), in BDT or USD.
- A Super Admin must approve a discount over 10% or a total over 500,000 BDT.
- Any price change after sending is a new version. The client approves or declines the whole quotation.
- Approval records who, when, from where, and which version, and creates a confirmed order.
- Quotation PDF, expiry after 14 days, and renewal requests.

**Billing**
- Draft invoices follow the payment schedule. Staff issue them with a gap-free number.
- Accounts record cash, bank or online payments, with receipts, and the tax certificate when a client withholds tax.
- Clients see invoices, payments, receipts and PDFs.
- Clients can pay an invoice (or part of it) online in BDT through SSLCommerz. It uses its own separate
  path, checks every payment with the gateway, and records it only once. Not yet tried in the sandbox.
- Reminders 3 days before the due date, on it, and 3 and 7 days after.
- Emails for every step of the flow.

**Staff and HR**
- Departments (each with one Team Leader), job titles and employment types, kept in the staff database.
- Employee records: HR adds an employee and their sign-in account together, with personal details,
  manager and extra managers. NID and birth date are encrypted and never copied into the change history.
- Rules: no reporting loops, a Team Leader must work in their department, leave is routed to the
  direct manager (a Team Leader's goes to a Super Admin).
- HR screens with a new Employees permission.
- Employee portal at /staff: own sign-in, home page (job, manager, team) and a profile where employees
  edit only their contact and emergency details.
- Leaving the company: notice period per employment type, an HR-set checklist, and a finish step that
  refuses while the person still leads a department or manages others. Finishing marks them as left
  and switches off their login and tokens at once.

**Projects and tasks**
- A project per confirmed order, split into one sub-project per department. The department's Team Leader
  approves each, and work only starts after that.
- Tasks with estimated hours, due dates, several assignees and free-form statuses (an admin ticks which
  mean finished). Progress is the finished share of estimated hours.
- Task dependencies of all four kinds, with loops refused.
- Files for the client: numbered versions, Team Leader review before release, then the client approves or
  asks for changes per file (each request counts as a revision). A "My projects" tab for clients.
- Emails when a file is released and when the client decides.
- Putting a project on hold needs Super Admin approval; ending it moves deadlines by the hold length.

**Templates and alerts**
- Work templates per department (tasks, hours, due dates, order, default person), linkable to a service so
  a new project fills itself in. Warnings when a project manager has too many projects.
- Daily alert emails for tasks due or late, sub-projects waiting for approval, and overdue projects, with
  escalation to the project manager and Super Admins.

**Attendance and leave**
- Signing in starts the working day; an end-work button (asks for the password) ends it and signs out;
  a forgotten end is set to the office closing time automatically.
- Sign-in only from office internet addresses, or on a remote day HR approved.
- HR screens: the day's attendance, rules (hours, grace, weekly off days, office addresses), remote days.
- Leave: yearly allowance per employment type, requests approved by the direct manager (a Super Admin for
  Team Leaders), cancelling approved leave needs HR, the Team Leader is told about open tasks.
- Company holiday calendar, also used by Meal Management.
- Attendance corrections (Team Leader, then HR) and field-work days (Team Leader).
- Employees see their own attendance and leave in the portal.

**Evaluations, payroll and announcements**
- Monthly evaluations: criteria and weights per department, the Team Leader scores (a Super Admin scores
  Team Leaders), HR publishes, employees see only their own result and may appeal once in a set window.
  Quarterly and yearly figures are averages of the published months.
- Payroll: salary history per person (BDT), allowances and deductions, advances repaid by instalment,
  monthly payslips by calendar days with unpaid absence cut, Super Admin approval, mark paid, a bank
  transfer list (CSV), and payslips in the employee portal.
- Announcements to everyone or one department by email and in the portal, with optional read tracking.
  Super Admins write to anyone, HR to all, Team Leaders to their own department.
- A Super Admin settings screen for alert timings, the project manager limit and the appeal window.

**Staff records and spending**
- HR documents per employee, company policies each employee acknowledges, contract and probation reminders,
  and an optional festival bonus on a payroll run.
- Staff expense claims (Team Leader, then accounts), vendors, their bills and payments. Full double-entry
  accounting is not built.

**Money controls and emergencies**
- Petty cash, project budgets with an overrun warning and approved extra budget, and reopening a paid
  payroll with Super Admin approval.
- Mother admin only: switch off the client portal, pause client messaging, suspend staff logins.

**Meetings and staff chat**
- Meetings with email invitations and reminders, client attendees for their own project, RSVP, notes and
  action items that can become project tasks. Meetings can repeat weekly, fortnightly or monthly.
- Staff chat: one-to-one and Team Leader groups, unread counts, Super Admin read-only archive. File
  attachments and online status. One-to-one voice and video calls
  with screen sharing and history including group calls of up to four (never tried on real devices).
- Public portfolio search; client names appear only where an admin allows.
- Payslip PDF download in the employee portal.

**Accounting**
- Double-entry books in BDT with a starting chart of accounts, automatic posting from invoice payments,
  expenses, vendor bills, petty cash, advances and payroll (nightly or on demand), manual entries and
  reversals, profit and loss, balance sheet and trial balance. Needs the accountant's review. Website shop
  orders and foreign-currency payments are not posted. Bank reconciliation by CSV
  import. Financial year starts in January (changeable in agency settings). No year closing yet.
- Seasonal office hours and break tracking.

**Staff alerts**
- Workflow emails to staff also appear in the portal with an unread count; each person can choose one
  daily summary instead.

**Tasks and project rooms**
- Employees see their own tasks in the portal and can report a problem; Team Leaders approve sub-projects,
  assign within their department and answer problems there.
- A room per project for the client and the team, with an internal tab the client never sees, threads per
  sub-project and file attachments.
- The project manager can mark a project delivered once the final files are uploaded.

**History**
- A change history screen for Super Admins, an organisation chart in the portal, and a dated job history on
  each employee.

**Management overview**
- One screen with everything waiting for a decision and the day's main figures.
- Yearly salary statements for employees, and the final settlement recorded when someone leaves.

**Cancellations**
- Accounts can cancel an order (unpaid invoices are voided with it), record refunds up to what was paid,
  and pause a project whose payment is overdue. A change of scope is priced as a further quotation, shown as a change to the original order.

**Template assignment**
- Team Leaders set each person's level and skills; a template step can pick the least busy qualified person,
  skipping anyone on leave. A trial run shows the dates, people and warnings before applying.

**Client company management**
- Staff can add and invite a client, say who looks after them, and suspend or reinstate a company.

**AI assistant**
- Optional automatic answers in client chat, off by default, from Super Admin approved knowledge only, with
  no prices, a monthly cap, a review list, and a person taking over. Needs a Gemini key, a live trial and a
  terms update before use.

**Backups**
- Nightly backup of the three databases and uploaded files, seven sets kept, with an email if it fails. The
  copy to another place needs a storage account to be set up.
- Backups are signed by the site. The mother admin can restore one from the screen (or with
  `php artisan backup:restore`): a safety backup is taken first and each database is replaced all or
  nothing. Tried only on a scratch database. The backup work as a whole is deferred to the end.

**Lateness and extra hours**
- Admin-set half-day time and number of late days that cost a day's pay (both off until set), and extra
  hours recorded for information.

**Risk, automation and HR paperwork**
- Rule-based project risk warnings, and alert rules from a fixed list that a Super Admin switches on, with
  an emergency stop.
- Letter templates turned into PDFs in the employee's documents, HR approval for name, NID and bank changes,
  and employee photo and signature uploads.

**Sign-in security**
- Two-step sign-in for staff with an authenticator app, recovery codes and an emailed code. Off until set up;
  the mother admin can require it for everyone. Email alert on sign-in from a new browser.
- Account lock after five wrong passwords, staff password reset by email, password change every 90 days,
  and virus scanning of uploads once a scanner is installed.
- Password asked again before salary, bank, payroll, emergency and account changes; optional screen lock
  with a PIN; a report-a-problem box.
- A list of signed-in devices that can be ended, a recycle bin to restore deleted records, a log of data
  exports, and portal features switched off per client company.

**Added in the later rounds**
- Disputed invoices, credit notes (approval above a limit), and a paused project restarting by itself
  once its invoices are paid; a payroll reminder on the 9th.
- Price and delivery estimates for services, and examples (uploads, YouTube, Vimeo) under form choices.
- Editable wording for client emails and the staff order emails, with placeholders.
- Group staff calls, written reasons for chosen actions, previous-editor approval between Super Admins,
  browser notifications for staff, and the seven navigation groups with figures on each.
- Password-locked payslip emails (needs `qpdf`), revision causes that feed a quality score, extra markers
  in evaluations, and an arrangeable staff home page.
- The last partly built decisions finished: two-step sign-in required for all staff by default, infected uploads quarantined with a scanner health check, a weekly restore rehearsal (tried for real), a call check page, writes in the client and staff APIs, a change history for client logins, website payments and the meal database, pay for work on off days, the joining letter and extra-hours rule per employment type, and a switch to retire the older Client Workflow. Phone-size and keyboard browser checks (`e2e/12`) pass on the public pages.
- Another round of partly built decisions finished: a 30-minute shared link for deliverable files, "whose turn is it" on the client project list, a view-only change history for invoices, projects and employees, extra "Who Are We?" items in the CMS, the festival bonus rule per employment type, AI explanations of project risk warnings (Super Admin switch), a read-only staff API, a command that copies the old checkout plans into the catalogue, and the older Orders, Payments and Client Workflow screens relabelled "older".
- Four more partly built decisions finished: every upload area has its own file-type list, the remaining staff order emails are editable, a payment step can carry its own days to pay, and more records keep a change history. Recording an access change had a crash (found by the full test suite) and is fixed.
- Four partly built decisions finished: per-employee weekly off days, a history of every settings change, erasing a few kinds of deleted record for good with a written reason, and an optional billing contact who also gets invoice emails.
- The last eight unbuilt decisions are now built: module release switches, a read-only client API (version 1), a to-do-note-and-retry job for work across the two databases (used when staff leave), three job priority queues, client data-deletion requests with anonymising, a "Remove Ads" company switch, a WhatsApp button in the project room, and converting a won lead into a client with a draft quotation. All are untried in a browser.
- Accessibility: the theme's main, muted and subtle text colours were measured against the page background and all pass the AA contrast level (4.5:1): light 17.6, 7.2 and 6.3; dark 5.1 or better. Text on coloured panels and the hard-coded dark screens were not measured.
- Accessibility: ten shared dialogs and modals announce themselves as dialogs and close with the Escape key, about 47 icon-only buttons (close, delete, send and so on) now have a name, and about 160 form fields on the admin and public screens now carry their label name for screen readers (a code pass; nothing was tried with assistive software).
- Clients can choose one daily summary email instead of one for each update (a switch in their profile); security codes still arrive at once.
- An instant website purchase also creates an order and a project (no quotation), so it follows the same delivery steps, and (in BDT) gets an invoice that is already paid, so website sales reach the books and profit reports. The payment code was not touched; this is done afterwards and a failure there is logged, never blocking the payment. Not tried against a real payment.
- After final delivery the client is emailed and can rate the project once, with a comment; staff see it on the project page.
- Changing someone's access needs a written reason, which goes into the change history, and the person is told by email and in the portal.
- Super Admins can keep date of birth, phone and home addresses, or personal email and emergency contacts back from HR (three switches in the agency settings).
- Very large deliverables can be shared as a link (Drive, WeTransfer); the client's download opens the link.
- Service cards, testimonials and the lightbox now read properly in the light theme.
- Year-end closing: a Super Admin locks the books through a date, only the mother admin can reopen; late automatic entries for a closed period go into the first open day. No closing entries are made, since the balance sheet already adds up earnings.
- Mushak 6.3 invoice layout, switched on in agency settings (seller BIN in `INVOICE_SELLER_BIN`); the legal fields need the accountant's check.
- Work templates keep a frozen copy at each publish, and sub-projects record the version used.
- The client portal tabs now include the portfolio and the "Who are we" page.
- Optional holidays: HR marks them, each employee may take a set number a year (default 2, changeable in settings), and they are not counted as absence in pay.
- A delivery time on a quotation has to be confirmed by a Team Leader, a project manager or a Super Admin before the quotation can be sent. Changing the time on a draft asks for confirmation again and alerts the Super Admins.
- Foreign-currency invoices and refunds: finance enters the exchange rate when issuing; it is frozen and the payments are posted to the books in BDT at that rate. Invoices issued before this have no rate and are still entered by hand.
- General terms kept as numbered versions; each quotation carries the version it was sent with, plus any special terms.
- Monthly retainers: each month a draft invoice is made for review, and a work template can be added to the project.
- Super Admins can suspend and reinstate staff accounts, one or many, with a reason.
- The client chat window says whether a counselor is online right now.
- A Team Leader can refuse extra time and offer another date; the person asking is told.
- Project closure with checklists, waiting-for-client tracking with reminders, a per-project due-date
  rule, template budgets and Super Admin publishing, an AI translation switch, read receipts for staff,
  profit by service, client, manager, month and department, and several departments per person with a
  workload page.

**Navigation**
- A "My Orders" menu entry and tabs: Start an order, My requests, My quotations, My invoices.

## What is not built yet

- **Screens:** a full accessibility check (WCAG 2.1 AA: contrast, focus and keyboard use, tried with a screen reader) and a polish pass on the client portal.
- **Staging site (ARC-02) and an off-server backup copy (NFR-03):** both need a server or storage account.
- **A native mobile app and its push notifications:** the JSON API is ready; the app is not started.
- **Calls in the mobile API, payments in the mobile API:** left out on purpose (calls need the native app; the
  payment code is not touched).
- **Open decisions:** client-portal font, hosting and vendors (email/SMS, payments, AI), the real price list,
  and the lawyer check on overtime and leave expiry.
- **Smaller items:** editable wording for the remaining staff emails (client emails and staff order emails are done).

## Quality checks

- **1,913 server tests pass** (one is skipped), plus **116 screen tests** (`npm run test`). PHPStan, Pint, ESLint,
  Prettier and the type check are clean.
- Since the roles package, tests were written for the new work (milestones, date history, recovery plans,
  hourly leave, announcements, the mobile API, the 13 audit gaps, quotation sections, revenue shares, roles,
  accountant sign-off) and for older modules that had none (two-factor and sign-in security, project core and
  deliverables, attendance, leave, payroll, evaluations, offboarding, expenses and budgets, ledger and
  statements, bank reconciliation, credit notes and refunds, retainers, client features, data deletion, staff
  chat, calls, meetings). Meals already had their own tests. The shared builders are at the bottom of
  `tests/Pest.php`.
- The tests found real bugs, now fixed: a leave request changed the caller's date; a forgotten end of day was
  stored six hours late; the bank import accepted impossible dates; deleting a client's personal data failed
  (it used `bcrypt()`, which the argon2-only setting refuses); a draft with extra services could not be deleted;
  the profile payment pop-up forgot it was closed.
- **Not tried for real:** screens in a browser or on a phone (the newest ones have never been seen rendered),
  voice and video calls on real networks, online payment, the AI assistant, the nightly backup, emailed
  payslips with a real `qpdf`, and the glass look on a real graphics card. Not covered by tests either:
  letters made with the real PDF engine (a fake is used), and the browser end-to-end specs.
- No change has been made to the SSLCommerz library or its payment controller.

## Risks and decisions waiting

1. **Deployed on 2026-12-14, not yet in real use.** The deploy carried about 345 commits and 134 new migration files
   It still needs a click-through of the main screens with real staff.
2. **Check first:** project room internal notes (clients must never see them), staff alert emails,
   payroll, accounting, refunds and credit notes, and the sign-in changes.
3. **Lawyer:** overtime pay (none), unused leave expiring, and the data deletion rules.
4. **Accountant:** counting income only when cash arrives, opening balances, VAT and Mushak format,
   the chart of accounts and the financial reports.
5. **Before use:** an off-server place for backups, `qpdf` installed and `QPDF_PATH` set for emailed payslips, an AI key and a read-through of the new privacy paragraph before the
   assistant is switched on, and an SSLCommerz sandbox run for success, fail and cancel.
6. **Server:** 6 CPUs, 11 GB memory, no swap, 82 GB of free disk. Files are kept forever and nightly
   backups copy them all, so watch the disk. Calls have no relay server, so some networks will not
   connect.
7. **External security test:** management chose not to have one. With open sign-up, online payments
   and salary data, it is worth reconsidering before real clients arrive.

## What comes next

1. A real click-through in a browser and on a phone: milestones, recovery plans, date history, announcements,
   revenue shares, several-service orders and the 13 audit-gap screens have only been tested by code.
2. Answer the open decisions above, and provide a server for the staging site and the off-server backup.
3. Fix the open S1 and S2 bugs in `testing/BUGS.md` before real clients arrive. (The first deploy is done; the roles package is already installed; it cannot be rolled back
   once the old permission column is dropped; staff whose access changed are signed out once; 2FA is required
   for all staff by default).

## How this report is kept up to date

The developer's assistant updates this file after each finished piece of work: it changes the module
percentages in the table, recalculates the total, and adds a line to the history below. The web page
version is rebuilt from this file with `python3 scripts/progress/build_progress_page.py <output.html>`
and republished to the same link, so the link never changes.

## History

| Date | Overall | What changed |
| --- | --- | --- |
| 2026-12-07 | 4% | Starting point: existing website, chat, offers, payments, leads. |
| 2026-12-14 | 97% | Deployed to the production server (CI green, backup taken first). Still to do: first-day set-up, a real click-through, `qpdf`, an off-server backup copy, SSLCommerz keys. |
| 2026-12-10 | 22% | Foundations, client accounts, ordering, quotations, invoices, reminders built and merged. Not deployed. |
| 2026-12-10 | 23% | HR basics: departments, Team Leaders, job titles, employee records and HR screens. |
| 2026-12-10 | 24% | Employee portal, leaving the company with login block, online invoice payment. Not deployed, not tested in sandbox. |
| 2026-12-10 | 26% | Projects and tasks: sub-projects, approvals, dependencies, client files, emails, holds. Merged locally, not deployed. |
| 2026-12-10 | 31% | Templates, project alerts, attendance clock, leave, holiday calendar, corrections. Merged locally, not deployed. |
| 2026-12-10 | 35% | Evaluations, payroll (with advances and bank list), announcements, settings screen. Merged locally, not deployed. |
| 2026-12-10 | 37% | Staff documents and policies, HR reminders, festival bonus, expenses, vendor bills. Merged locally, not deployed. |
| 2026-12-10 | 39% | Petty cash, budgets, payroll reopen, emergency controls. Merged locally, not deployed. |
| 2026-12-10 | 42% | Meetings, staff chat, payslip PDF. Merged locally, not deployed. Formatting, analysis and tests not run on these three. |
| 2026-12-10 | 44% | Accounting core. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 45% | Bank reconciliation, seasonal hours, breaks. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 46% | Department ranking, repeating meetings, chat attachments. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 47% | Staff alerts and daily summary. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 49% | Portal tasks, project rooms, delivery marking. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 51% | Change history, organisation chart, job history. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 53% | Agency overview, salary statements, final settlement. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 54% | Order cancellation, refunds, pause for non-payment. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 56% | Skill levels, automatic assignment, template trial run. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 57% | Client company management. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 60% | AI assistant (off by default). Merged locally, not deployed, never run against the AI service. |
| 2026-12-10 | 61% | Nightly backup. Merged locally, not deployed, not yet run. |
| 2026-12-10 | 62% | Staff online status, portfolio search. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 63% | Half days, lateness rule, extra hours. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 67% | Project risk, automation rules, HR letters and change requests. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 68% | Counselor introduction and support hours in client chat. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 69% | Approval reminders, cash salary ticks, finished placeholders removed. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 69% | Scope-change quotations, and a map of what is built. |
| 2026-12-10 | 71% | Requests for more time, project team files, own activity. Merged locally, not deployed, not yet tested. |
| 2026-12-10 | 71% | Two-step sign-in and new-device alerts. The security module percentage is unchanged: several security answers are still unbuilt. |
| 2026-12-10 | 71% | Account lock, password reset, password expiry, upload scanning. Merged locally, not deployed. |
| 2026-12-10 | 72% | Password re-confirmation, screen lock, problem reports. Merged locally, not deployed. |
| 2026-12-10 | 72% | Signed-in devices, recycle bin, export log, company feature switches. All 1,256 existing server tests pass. |
| 2026-12-10 | 73% | Payslip notices, delivery shown to clients, chat group members, journal export. |
| 2026-12-10 | 74% | Extra profile fields, industry list, view logging, holiday deadline warnings. |
| 2026-12-10 | 74% | Company merge, self-delete switch (still allowed by default), measured evaluation criteria. |
| 2026-12-10 | 76% | Task transfer between departments, extra revisions, voice messages. All screens type-check. |
| 2026-12-10 | 77% | View As (read-only) and choosing overview figures. |
| 2026-12-10 | 78% | Disputed invoices, credit notes, automatic restore, payroll reminder. Existing tests pass. |
| 2026-12-10 | 79% | Service estimates, one-off payroll adjustments. |
| 2026-12-10 | 80% | Staff one-to-one calls. Not yet tried between real devices. |
| 2026-12-10 | 81% | Written reasons for chosen actions, staff browser notifications, quick-response reminder. |
| 2026-12-10 | 83% | Seven navigation groups, figures on each group page, arrangeable staff home. Existing tests pass. |
| 2026-12-10 | 84% | Password-locked payslips by email (needs qpdf on the server; never run with it). |
| 2026-12-10 | 84% | Revision causes, and a quality measure that counts only our own errors. |
| 2026-12-10 | 85% | Examples under form choices (uploads, YouTube, Vimeo). |
| 2026-12-10 | 85% | Editable wording for client emails. |
| 2026-12-10 | 85% | Previous-editor approval between Super Admins on sensitive changes. |
| 2026-12-10 | 86% | Financial closure of projects with checklists, and reopening. |
| 2026-12-10 | 86% | Template budgets and Super Admin publishing. |
| 2026-12-10 | 87% | HR can add other markers to an evaluation, each with a share. |
| 2026-12-10 | 87% | Privacy notice for AI replies, editable handover words, two missing alerts. |
| 2026-12-10 | 87% | Staff read receipts in project rooms, link to the chat from before the order. |
| 2026-12-10 | 88% | Group staff calls (up to four). |
| 2026-12-10 | 88% | Restore from the screen; backups signed. Tried only on a scratch database. |
| 2026-12-10 | 89% | Warnings and discipline, several departments per person, workload page. |
| 2026-12-10 | 89% | Profit breakdowns with a department split. |
| 2026-12-10 | 89% | Editable staff order emails, AI translation switch, waiting-for-client tracking, per-project due-date rule. |
| 2026-12-10 | 89% | Refused extensions can carry another date, and the requester is told. |
| 2026-12-10 | 89% | Chat window shows whether a counselor is online. |
| 2026-12-10 | 90% | Suspend and reinstate staff accounts, singly or in bulk, with a reason. |
| 2026-12-10 | 90% | Monthly retainers (draft invoice and work cycle each month). |
| 2026-12-10 | 90% | Versioned general terms on quotations. |
| 2026-12-10 | 90% | Exchange rate frozen at issue for foreign invoices; payments post in BDT. |
| 2026-12-10 | 90% | Delivery time confirmed by delivery staff before a quotation is sent. |
| 2026-12-10 | 90% | Optional holidays employees can take. |
| 2026-12-10 | 91% | Portfolio and credentials reachable inside the client portal. |
| 2026-12-11 | 92% | Year-end lock, Mushak layout, template versions. |
| 2026-12-11 | 92% | Deliverables as links, light-theme fixes. |
| 2026-12-11 | 92% | Foreign refunds post in BDT; a changed delivery time needs confirming again. |
| 2026-12-11 | 92% | Personal details can be kept back from HR. |
| 2026-12-11 | 92% | Access changes need a reason and notify the person. |
| 2026-12-11 | 92% | Client review asked after final delivery. |
| 2026-12-11 | 92% | Instant purchases become an order and a project. |
| 2026-12-11 | 92% | Daily summary email choice for clients. |
| 2026-12-11 | 92% | Instant purchases get a settled invoice and reach the books. Decisions recorded: no call relay server, project reviews stay private. |
| 2026-12-11 | 92% | Accessibility labels added across the forms. |
| 2026-12-11 | 92% | Icon-only buttons named for screen readers. |
| 2026-12-11 | 92% | Shared dialogs marked up as dialogs for screen readers. |
| 2026-12-11 | 92% | Shared dialogs close with Escape. |
| 2026-12-11 | 92% | Theme text contrast measured (passes AA on plain backgrounds). |
| 2026-12-11 | 92% | All 456 decisions checked one by one (see 17-decision-check.md): 8 not built, 27 partly built. |
| 2026-12-11 | 93% | The eight decisions found unbuilt are built. Decision check: 333 built, 28 partly built, 0 not built. |
| 2026-12-11 | 93% | Four partly built decisions finished. Decision check: 337 built, 24 partly built. |
| 2026-12-11 | 93% | More partly built decisions finished. Decision check: 340 built, 21 partly built. Full suite passes again (1,256). |
| 2026-12-11 | 93% | More partly built decisions finished. Decision check: 347 built, 14 partly built. Full suite passes (1,256). |
| 2026-12-12 | 94% | The 14 partly built decisions worked through. Decision check: 358 built, 3 partly built. Full suite passes (1,256). |
| 2026-12-12 | 95% | The last three partly built decisions finished: real two-browser voice, video, screen-share and three-person calls (a bug that stopped every call connecting was found and fixed), and accessibility, phone-size and keyboard checks on the employee and client portals (contrast and list fixes). Full suite passes (1,256). |
| 2026-12-13 | 95% | A separate Website section was added to the CMS: blogs, FAQs, brands, testimonials, review control, services, categories, sub categories and portfolios moved into it, with a new Website settings screen (contact details, addresses, social links) taken out of Configuration. Existing people keep their access through a migration. |
| 2026-12-13 | 96% | Roles and permissions package adopted (roles, extra permissions, scoped permissions, old keys moved over) and the accountant review screen with the year-close gate built. Waiting on others: only the staging site and the off-server backup copy. |
| 2026-12-14 | 97% | Blueprint comparison and a section-by-section audit against the PDF. Built: project milestones, original-deadline history, recovery plans, hourly leave, wider announcement audiences (staff and clients), the fuller mobile API, and the 13 audit gaps (several services per order behind a Super Admin switch, trade licence, task priority, reassignment history, template duplicate, quotation sections and prefilled lines, year-end winner, registration and order pauses, revenue shares by version, automation triggers, message search, always-instant alerts and on-break presence, HR profile sections and letter versions). 11 failing screen tests fixed. About 650 server tests added for new and older modules; six real bugs fixed. Server tests 1,913, screen tests 116. |
| 2026-12-27 | 97% | Manual test run finished: 443 cases, 349 pass, 44 fail, 41 partial, 7 blocked, 2 not run. 51 bugs recorded, none fixed yet. |
