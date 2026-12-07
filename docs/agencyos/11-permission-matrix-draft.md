# 11. Permission matrix draft (who may do what)

> **Outdated (2026-12-07):** the workbook answers were reset so they can be answered again with management. This draft, including the answers recorded in it, is based on the old proposals. Do not treat it as current.

- **Status: DRAFT for review. Nothing here is decided.** Built on the Tier 0 answers in [09-phase0-decision-workbook.xlsx](09-phase0-decision-workbook.xlsx), which are **proposals by Rashed, pending management confirmation** (2026-12-01).
- **Approval:** tech leads and management (GOV-06 proposal).
- **Coverage:** foundations and existing access in full detail (11.3–11.6); other modules outlined (11.7).
- Design choices made while drafting are tagged **[DP-n]** and listed in [11.9](#119-draft-design-choices-needing-review). Questions this draft raised, with their draft answers, are in [11.10](#1110-questions-this-draft-raised-draft-answers-2026-12-01).
- Companion document: [10-erd-draft.md](10-erd-draft.md).

## 11.1 How it works (from Tier 0 proposals)

| Rule | Source |
| --- | --- |
| Permissions use the **spatie/laravel-permission** package on the staff (`admin`) accounts. | PRM-01 |
| Admins give people **roles** (named bundles) plus **extra individual permissions**. | PRM-03 |
| A designation (job title) only **pre-ticks suggested permissions**; the admin confirms or changes them per person. | PRM-02 |
| A per-person **denied list** is checked first and beats every role. | PRM-04 |
| **Scope is part of the permission name**: `leave.approve.team`, `leave.approve.department`, `leave.approve.all`. | PRM-05 |
| Only **Super Admins and the mother admin** create roles and give or remove permissions. | PRM-06 |
| Nobody can give a permission they do not hold themselves. | PRM-07 |
| Being appointed Team Leader or Department Manager **does not** grant approval powers; an admin grants them separately. | PRM-08 |
| Sensitive **fields** (salary, costs, margins, personal data, evaluations) have their own permissions, even inside a page you may open. | PRM-13 |
| **Nobody approves their own request**; it goes up a level, or to another Super Admin. | PRM-17 |
| The **mother admin** sits above Super Admins: never a normal approver, only overrides and recovery. | ORG-02 |
| Only the **mother admin** creates Super Admins. | SA-01 |
| Every check happens on the server, not only by hiding buttons. | Blueprint §11, §18 |

**Permission names** follow `module.action.scope`, for example `leave.approve.team`. Today's 21 CMS keys keep their exact current names (`blogs`, `orders`, …) so the existing route middleware keeps working [DP-1].

## 11.2 Who the columns are

| Column | Who | How they get powers |
| --- | --- | --- |
| **MA** | Mother admin (one break-glass account) | Built in. Not an employee, not a normal approver (ORG-02, ORG-04) |
| **SA** | Super Admin (blueprint meaning, ORG-01), including the owner's everyday account (ORG-05) | Built-in role `super-admin`: everything, including all salaries (PRM-16) |
| **HR** | Members of a starter role bundle "HR" | Role bundle [DP-2] |
| **FIN** | Members of a starter role bundle "Finance" | Role bundle [DP-2] |
| **DM** | A Department Manager (a position, ORG-07) | Powers granted separately on appointment (PRM-08) |
| **TL** | A Team Leader (a position; optional per department, ORG-13) | Powers granted separately on appointment (PRM-08) |
| **PM** | Project Manager of a given project (an assignment, ORG-17) | Comes with the assignment on that project only [DP-3] |
| **EMP** | Every employee, for their own data | Starter bundle "Employee", pre-ticked for every designation [DP-4] |
| **CL** | A client (one login per client, PRM-14 proposal) | Built in, limited to their own company |

**Legend:** ● built in · ◐ in the starter bundle (Super Admins can change it) · ○ usually granted on appointment, not automatic (PRM-08) · ✕ never · blank = no access. Scope in brackets: *own, team, dept, project, assigned, all*.

## 11.3 Organisation and people

| Action | Permission | MA | SA | HR | FIN | DM | TL | PM | EMP | CL |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Create a Super Admin | (built in) | ● | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ |
| Create roles, give or remove permissions | `permissions.manage` | ● | ● | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ |
| Add a person to someone's denied list | `permissions.deny` | ● | ● | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ |
| Create, edit, archive departments and designations | `org.structure.manage` | ● | ● | | | | | | | |
| Appoint or remove Team Leaders and Department Managers | `org.positions.manage` | ● | ● | ✕ | | | | | | |
| Set which department(s) an employee belongs to | `org.membership.manage` | ● | ● | ◐ | | | | | | |
| Set reporting lines (primary, secondary) | `org.reporting.manage` | ● | ● | ◐ | | | | | | |
| View the organisation chart | `org.view.all` | ● | ● | ◐ | ◐ | ◐ | ◐ | | ◐ | |
| Create an employee reference code | `employees.reference.create` | ● | ● | ◐ | | | | | | |
| Approve a reference code | `employees.reference.approve` | ● | ● | | | | | | | |
| Verify and activate a new employee | `employees.activate` | ● | ● | ◐ | | | | | | |
| View employee profiles | `employees.view.{team,dept,all}` | ● | ● (all) | ◐ (all) | | ○ (dept) | ○ (team) | | ● (own) | |
| Edit employment details | `employees.edit.all` | ● | ● | ◐ | | | | | | |
| See salary fields | `field.salary.view.{own,all}` | ● | ● (all) | ✕ by default (Q-P3) | ✕ by default (Q-P3) | | | | ● (own) | |
| See personal fields (NID, birth date, bank) | `field.personal.view.{own,all}` | ● | ● (all) | ◐ (all) | | | | | ● (own) | |
| See evaluation details | `field.evaluation.view.{own,team,dept,all}` | ● | ● (all) | ◐ (all) | | ○ (dept) | ○ (team) | | ● (own) | |

## 11.4 Governance (audit, approvals, recycle bin, settings)

| Action | Permission | MA | SA | HR | FIN | DM | TL | PM | EMP | CL |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Search the activity history | `audit.view.all` | ● | ● (all) | ✕ (Q-P4) | ✕ (Q-P4) | ✕ (Q-P4) | ✕ | ✕ | ✕ | ✕ |
| See Super Admins' own activity | (built in) | ● | ● | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ |
| Restore from the recycle bin | `recycle.restore` | ● | ● | | | | | | | |
| Permanently delete (not protected records) | `recycle.purge` | ● | ● | | | | | | | |
| Permanently delete protected financial or legal records | (built in, after retention) | ● | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ | ✕ |
| Change a setting (with reason, kept in history) | `settings.manage.{module}` | ● | ● | ◐ (hr, attendance) | ◐ (finance) | | | | | |
| Override a stuck approval or another Super Admin's edit lock | `approvals.override` | ● | ● (other SA's lock only, decision #3) | | | | | | | |
| Act as substitute approver for a PM | (assigned by a SA, decision #7) | | ● | | | | | | | |
| View As (read-only preview of a user) | `view-as.use` | ● | ● | | | | | | | |
| Emergency switches (pause registration, orders, AI…) | `emergency.manage` | ● | ● | | | | | | | |

Rules that always apply: the person being audited cannot edit audit records (nobody can); no self-approval (PRM-17); every override is logged with a reason (risk R12).

## 11.5 Approval chains

From the blueprint (confirmed by the owner there) and the Tier 0 proposals. Every chain runs on the shared engine (ERD 10.3.3). A missing Team Leader layer is skipped (ORG-13). The mother admin is never a step (ORG-02). If the next person is the requester, the step moves up (PRM-17).

| Request | Chain | Source |
| --- | --- | --- |
| Leave | Employee → TL recommends → DM approves → HR records. After leave starts, cancelling needs HR | Blueprint §12 |
| Overtime | TL approves → DM approves → payroll | Blueprint §12 |
| Task deadline extension | TL recommends → DM reviews → PM decides. What happens after a rejection is owner decision #1 (open) | Blueprint §10 |
| Task reassignment | Routine: immediate. Cross-department, high priority, deadline impact or big workload change: the relevant manager approves | Blueprint §10 |
| Master project | A Super Admin or an authorised employee approves | Blueprint §9 |
| Sub-project | Management of the responsible department approves each one | Blueprint §9 |
| Template publication | Creator tests and submits → **Super Admin** publishes | Blueprint §10 |
| Salary and payroll | DM verifies → HR approves → Super Admin final | Blueprint §15 |
| Final settlement | DM verifies → HR approves → Super Admin final | Blueprint §15 |
| Contract renewal | Performance review → DM recommends → HR proposes → Super Admin approves → employee signs | Blueprint §11 |
| Resignation and offboarding | TL review → DM recommends → HR processes → Super Admin authorises → handover steps | Blueprint §11 |
| Evaluation appeal | HR investigates → DM reviews → Super Admin decides | Blueprint §13 |
| Expense | Configurable by amount, department, project, category, budget, designation, urgency | Blueprint §15 |
| Edit after another Super Admin's edit | The previous editor approves; if unavailable, another Super Admin, or the mother admin overrides | Blueprint §14, owner decision #3 |
| New Super Admin | Mother admin only | SA-01 |

When a department has **several managers or a deputy** (ORG-11), which one a "DM" step goes to is **TBD (ORG-11 follow-up)**. When an employee has a **secondary manager** (ORG-15) or **several departments** (ORG-08), whose chain applies is **TBD**.

## 11.6 Today's access, moved into the new system

PRM-11 and PRM-12 propose moving everything into the new system in Phase 1 **with identical behaviour**. This table is the checklist the migration tests must prove.

| Today | Becomes | Behaviour that must stay identical |
| --- | --- | --- |
| 21 CMS keys (`customer-conversations`, `portfolios`, `categories`, `sub-categories`, `blogs`, `faqs`, `job-listings`, `job-applications`, `chats`, `contacts`, `brands`, `users`, `clients`, `tasks`, `client-reviews`, `testimonials`, `orders`, `transactions`, `configuration`, `subscriptions`, `meal-management`) | 21 permissions with the **same names**, given to the same people [DP-1] | `admin.permission` middleware, sidebar, section pages and Reverb channel checks keep working unchanged |
| Section roles (`client-facing`, `agency-operations`, `management-administration`) | Three role bundles `section:client-facing` and so on, holding that section's keys [DP-5] | An admin with a section role sees the same modules |
| `full_access` flag | The role **`super-admin`** (Q-P1) | **Changes behaviour:** they gain all salaries and permission management. Mother-only tools stay closed to them. Because only the mother admin creates Super Admins (SA-01), the mother admin confirms the list before the switch |
| Lead role `agent` | Permission `leads.work.assigned` | Sees assigned leads plus unowned leads from sources opened to them (`LeadAccess`) |
| Lead role `manager` | Permission `leads.manage.all` | Sees all leads, can delete, gets manager alerts and fallback calls |
| Meal-only admins (only `meal-management`) | Same permission; no special redirect | **Changes behaviour** (Q-P2): they land on their personal employee portal like everyone else (ORG-03) instead of going straight to Meal self-service |
| Mother-only tools: Storage clean-up, Application Log, Pulse, Health, Horizon, Lead settings | **Stay built in for the mother admin**, not permissions [DP-6] | Super Admins and `full_access` admins still cannot open them |
| `users` key (Admins screen) | Keeps the screen, but giving or removing permissions needs `permissions.manage` (SA and MA only) | **Changes behaviour** (PRM-06): holders of `users` lose permission management |
| Session security stamp | Must include roles, extra permissions and denied permissions | A permission change still logs the person out mid-session |

## 11.7 Modules, outlined

Main actions only. Scopes follow 11.1. Details come with Tier 1–3 answers.

| Module | Main permissions | Typical holders |
| --- | --- | --- |
| **M1 Clients** | `clients.view.{assigned,all}`, `clients.approve`, `clients.suspend` | Staff see **assigned clients only** by default (CLI-24); approving registrations is ◐ for a counselling/sales bundle [DP-2] |
| **M3 Project room** | `rooms.internal.read.project`, `rooms.client.post.project` | Project members; **clients never read the internal channel** (COM-14), built in |
| **M4 Catalogue** | `catalogue.manage`, `catalogue.forms.publish` | SA; a CMS/catalogue bundle |
| **M5 Quotations** | `quotations.create`, `quotations.send`, `quotations.discount.{limit}` | Counsellors; discount limits **TBD (Tier 1, owner decision #8)** |
| **M6 Projects** | `projects.approve.master`, `subprojects.approve.dept`, `projects.assign-pm`, `tasks.assign.{team,dept}`, `tasks.reassign.{team,dept}` | SA/authorised for master; DM for sub-projects; TL/DM for tasks (○) |
| **M7 Templates** | `templates.manage`, `templates.publish` | `templates.manage` by permission; **publish: SA only** |
| **M9 Attendance** | `attendance.view.{team,dept,all}`, `attendance.correct.{team,dept}` | TL/DM (○), HR (◐) |
| **M10 Performance** | `evaluations.score.{team,dept}`, `evaluations.appeal.decide` | TL scores (60 %), DM scores (40 %), SA decides appeals |
| **M12 Finance** | `finance.ledger.post`, `finance.reports.view`, `expenses.approve.{limit}` | FIN (◐); expense limits configurable |
| **M19 Payroll** | `payroll.prepare`, `payroll.approve`, `payslips.view.own` | HR prepares and approves (needs a granted `field.salary.view.all`, Q-P3); SA final; everyone sees **own** payslips only |
| **M20 Billing** | `invoices.manage`, `collections.suspend-project` | FIN; suspension needs a reason |
| **M14 Automation** | `automation.manage`, `ai.settings.manage` | SA |
| **Client (CL)** | Own company only: orders, quotations (approve or reject), projects (approved client milestones only), files, invoices, payments, feature switches, chat | Built in. Before approval: communication only, but **instant checkout is allowed** (CLI-13) |

## 11.8 Sensitive fields

| Field group | Who sees it (draft) |
| --- | --- |
| Salary, payslips, salary history | The employee (own), SA (all, PRM-16), MA. HR and Finance: **not by default**; a Super Admin may grant it to a specific person (Q-P3). The HR person who approves payroll needs this grant |
| NID, date of birth, bank/bKash | The employee (own), SA, MA, HR (◐) |
| Project costs and profit margins | SA, MA, FIN (◐); a PM sees **the budget and spending against it only**, not revenue or margin (Q-P5); never clients |
| Evaluation details | The employee (own), their evaluators (team/dept), HR (◐), SA, MA; other employees never |
| Internal project channel, internal notes | Project members; never clients |

## 11.9 Draft design choices needing review

Reviewed one by one by Rashed on 2026-12-01; the answers are **proposals pending management and tech-lead confirmation**.

| # | Choice | Why | Alternative | Draft answer (2026-12-01) |
| --- | --- | --- | --- | --- |
| DP-1 | Today's 21 keys keep their exact names as permissions | Route middleware, sidebar and channel checks keep working | Rename into `module.action.scope` form (touches many files) | Kept as drafted |
| DP-2 | Starter role bundles: Employee, HR, Finance, Counselling/Sales, plus the three section bundles | Gives Super Admins a starting point | Start with no bundles | Kept as drafted |
| DP-3 | PM powers come with the project assignment, limited to that project | ORG-17: PM is an assignment | A separate `pm` permission granted per person | Kept as drafted |
| DP-4 | A baseline "Employee" bundle (own profile, own attendance, own leave, own payslips, own tasks) pre-ticked for every designation | ORG-03: every staff member lands on a personal portal | Grant per person | Kept as drafted |
| DP-5 | Section roles become three role bundles | PRM-03 roles; identical behaviour | Keep `section_roles` as a separate column | Kept as drafted |
| DP-6 | Mother-only tools stay hard-coded to the mother admin | They are break-glass and ops tools, not delegable today | Make them permissions only the mother admin holds | Kept as drafted |

## 11.10 Questions this draft raised (draft answers, 2026-12-01)

Answered by Rashed as **proposals, pending management confirmation**, like the Tier 0 answers.

| # | Question | Draft answer | Effect |
| --- | --- | --- | --- |
| Q-P1 | What do today's **`full_access`** admins become? | **Super Admins** | They gain salaries and permission management; the mother admin confirms the list first (SA-01) |
| Q-P2 | ORG-03 (everyone lands on the employee portal) vs PRM-11 (meal-only admins go straight to Meal) | **Employee portal wins** | The one deliberate exception to PRM-11's "identical behaviour" |
| Q-P3 | May **HR** and **Finance** see salaries? | **Neither by default**; a Super Admin may grant it per person | The HR person who approves payroll needs the grant |
| Q-P4 | Who besides Super Admins may search the **activity history**? | **Super Admins (and the mother admin) only** | HR and managers cannot search it |
| Q-P5 | May a **Project Manager** see the project's money figures? | **Budget and spending only**, not revenue or margin | Margin stays with Finance and Super Admins |
