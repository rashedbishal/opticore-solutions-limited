# Blueprint vs. code (AgencyOS Complete Developer Blueprint, 24 sections)

Compared 2026-12-13. Method: read the whole PDF, then checked models, migrations, support classes, routes and pages, and your recorded decisions (`12…15-*-answers.md`). "Built" means code exists and automated tests pass; nothing has been run on real hardware, real providers or production.

Where the blueprint and a later decision of yours differ, the decision wins (the blueprint itself says answers made after 23 Nov override it). Those items are listed as **Changed by decision**, not as missing.

## Developed (built)
- Foundation (§20/§21 phase 1): auth, 2FA, sessions, server-side permissions, roles and scoped permissions, audit log, versioning, recycle bin, file storage, tenant isolation by company.
- Super Admin centre (§14): last-admin protection, sensitive-action reasons, previous-editor approval, View As (read-only), emergency controls, announcements, personal dashboard layout, grouped navigation.
- Organisation and HR (§11): departments, hierarchy, designations, employment types, profile fields, documents/templates with e-signature image, policy acknowledgment, renewal reminders (60/30/15), probation, offboarding checklist.
- Attendance and leave (§12): login/break/logout, capacity, leave types and balances, approval chain, half-day leave, overtime recorded.
- Performance (§13): criteria, TL/DM weighting, department ranking, evaluations, appeals.
- Catalogue and orders (§7): services, dynamic forms with conditional logic and versions, drafts with expiry reminders, Quick Response path, delivery-time estimate on quotations.
- Quotations (§8): versions, validity, revision allowance, client approval, order creation gate.
- Projects (§9/§10): master project, sub-projects with separate approval, tasks, four dependency types, templates with versions and validation, auto-assignment rules, task flags, extension requests, holds, client-wait tracking, risk detection, project room, deliverables.
- Finance (§15): budgets, expenses with duplicate warning and receipts, ledger, statements, bank reconciliation, invoices, instalments, credit notes, online payment, overdue enforcement, closure rules, payroll and payslips, accountant sign-off and year-close gate.
- Communication (§16/§17): notifications, meetings, presence, staff chat and calls, automation rules, AI switch and knowledge base.

## Built after this report (2026-12-14)
- **Project milestones (§9).** On the whole project and on each sub-project. Added from the project page or copied from a template (templates carry milestones; later template edits never touch existing projects). Each has a due date, an owner and an internal / client-facing flag, and can be renamed, reordered and removed. Moving a date needs a reason; the first date and every move are kept; the owner is emailed. Holds and client waits move open milestones by the days lost. Only the department's Team Leader (sub-project) or the Project Manager (whole project), or a Super Admin, can mark one done, never automatically. Clients see only client-facing milestones (name, date, done). Checked: full suite 1258 passing, PHPStan, types, Prettier; a throw-away test of the date and permission rules passed and was removed (no new test files, per your rule).
- Not done on purpose: client approval when a client-facing date moves (PRJ-14 is "configurable per project", so it needs your rule); milestone-to-milestone dependencies and task links (not chosen).

- **Original-deadline history (§9, §10).** Projects and tasks keep their first due date for good. Every move (by hand, by an approved extension request or a Team Leader's counter-date, or by a hold or a wait on the client ending) is logged with the old and new date, the reason, who and where it came from. Moving a date by hand needs a reason. Shown on the admin project page (project and each task) and on the staff task list. Clients are not shown it. Not done: client approval when a client-facing date moves (needs your rule, PRJ-14).

- **Recovery plans (§17).** On a project page a Team Leader of one of its departments (or a Super Admin) writes a plan: cause, actions with owner and date, new target date, extra cost, extra hours. A new date or extra cost goes to a Super Admin; a plan that only moves work goes to another Team Leader on the project (Super Admins if there is none). Approving changes nothing by itself: the Project Manager (or a Super Admin) then applies the new date, which is logged in the date history with the first date kept. Action owners tick actions off. Extra cost and hours are recorded only; they do not change the budget (financial changes keep their own approval). Not limited to medium/high-risk projects, since you did not choose that condition.

- **Hourly leave (§12).** Off by default. An admin turns it on (steps of 1 hour or 30 minutes) and sets how many hours make one leave day. Staff (portal and mobile API) enter a number of hours for one day, shorter than a whole leave day; the balance goes down by hours ÷ hours-per-day (kept to 4 decimals) and it follows the normal leave approval. It does not change attendance for that day. One request per day, so hourly leave cannot sit beside other leave on the same date.

- **Wider announcement audiences (§14), staff side.** Besides everyone and one department, a Super Admin can send to several departments, to named people, or to all Team Leaders. HR keeps "all staff" and a Team Leader keeps their own department (SA-12 unchanged); only Super Admins use the new targets. Staff see them on their announcements page and by email like any other.
- **Announcements to clients (§14).** A Super Admin can send to all clients or chosen clients (verified accounts). Each gets an email and a notice on their dashboard that they can close; notices expire from the dashboard after 30 days. Nobody else can target clients.

- **Mobile JSON API (ARC-05).** Staff API v1 now also covers: attendance (today and last month, start day, break on/off, end day), task statuses and moving a task (same rule as the portal), announcements, leave requests (list, cancel), expenses (list, submit with a receipt), meetings. Client API v1 adds the delivered-project review. They call the same services as the screens, so the rules match. Also added: staff chat (rooms, messages, send with a file) and own documents (list, download); client ordering (services, drafts: list, create, read, autosave, submit with Quick Response, delete). Not in the API on purpose: payments (SSLCommerz is not touched) and calls (WebRTC needs the native app). Native push stays with the "later" mobile app.

## Not developed or only partly developed (as first reported; most are now built, see the list above)
| Blueprint item | State |
|---|---|
| Staging site (ARC-02), off-server backup copy (NFR-03) | **Waiting on you** (server / storage account). |

## Correction (2026-12-14)
The first version of this report listed the client price estimate and delivery estimate as missing. They are built as you decided: each service has a price range and a days range (BDT), shown to signed-in clients on the order draft as estimates (QUO-02, CAT-16, CAT-17). The blueprint's formula-based pricing and capacity-based delivery engine were replaced by those decisions (fixed packages and counselor-typed custom prices, no automatic formulas), so they are not gaps.

## Changed by decision (blueprint item deliberately not built as written)
- Salary cycles: one monthly payroll for everyone, nobody paid per project (PAY-04, PAY-07).
- Phone OTP before human chat: no verification, details collected only (COM-01).
- Employee reference code and self-registration: replaced by admin-created accounts (HR-05).
- Bengali and other languages: English only for now (AI-07, UX-01..03).
- AI voice and transcription: deferred; voice messages are recording and upload with no transcript (COM-04/05).
- AI template recommendation: later phase (TPL-11).
- Overtime pay and rates: nobody is paid overtime; hours recorded only (ATT-26/27).
- Training stays outside the platform; discipline was brought in (HR-24).

## Still open in the blueprint (§22), not code
Task-extension rejection outcome (kept configurable), Remove Ads meaning, hosting, OTP/payment/AI vendors, retention schedule, pricing catalogue, final visual design.

## Status (2026-12-14, end of session)
Everything in this report that could be built without an outside account or a decision from you is built (see `19-blueprint-audit.md` for the 13 further gaps found by the line-by-line audit, all built since). What is left is not code I can write: the staging site and off-server backup (ARC-02, NFR-03), a native mobile app, the open decisions above, and a real click-through, owner acceptance test and security review before deployment.
