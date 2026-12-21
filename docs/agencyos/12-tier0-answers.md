# 12. Tier 0 answers

Relayed by Rashed (tech lead) on 2026-12-08. **The decision workbook is not filled in yet.**

- Management answers: decided by Tufan and Bulbul, 2026-12-08.
- Technical: decided by Rashed.

## Open points

1. Where the nightly backup copy is stored (to be chosen).

## Management batch 1

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| GOV-01 | Who makes the final call | **B.** The owner decides business questions; the tech lead decides purely technical ones | Owners Tufan and Bulbul decide business questions; tech lead Rashed decides technical ones. |
| GOV-02 | Product owner per area | **A.** One person for the whole system | Product owner: Rashed. |
| GOV-06 | Who approves the ERD and permission matrix | **A.** Tech leads only (they are technical documents) |  |
| GOV-08 | Maintaining the current website during the build | **B.** All four on AgencyOS; whoever is free fixes urgent bugs | Actual team: 1 backend, 1 frontend, 2 testers (not four developers). |
| ARC-02 | Staging environment | **A.** Yes: a staging site deployed from a 'staging' branch; changes go there first |  |
| ARC-08 | Largest single file | **C.** Large deliverables shared as external links (Google Drive, WeTransfer); the platform stores the link | Anything over 100 MB is shared as a link. |
| ARC-09 | Where raw working files live | **A.** Only briefs, references and deliverables in the platform; raw files stay on office storage (NAS) or drives |  |
| ARC-11 | File backups | **C.** Database backup plus a zip backup of uploaded files; an admin can upload a backup to restore | Replaces the first answer (database only). Both automatic nightly (copied to another place) and a manual download button. Only the mother admin can restore. |

## Management batch 2

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| ORG-01 | What a 'Super Admin' is | **A.** Blueprint meaning: Super Admin is a distinct full-power role; everyone else gets specific permissions |  |
| ORG-02 | Mother admin vs Super Admins | **A.** Above them: never in normal approval chains; only overrides (decision #3) and recovery; not counted as 'last Super Admin' | Tufan and Bulbul currently manage the admin accounts; no names are to be fixed in the app. |
| ORG-03 | Where employees sign in and work | **B.** A separate /staff portal with its own login page, same staff accounts |  |
| ORG-04 | Every staff login is an employee | **A.** Yes, every staff account except the mother admin | Super Admin accounts are also an exception (no HR profile). |
| ORG-05 | Is the mother admin's owner also an employee? | **A.** The owner gets a separate everyday account (e.g. a Super Admin with an employee record) | Admin accounts and personal staff/employee accounts are separate and never mixed. |
| ORG-06 | Super Admins as employees | **C.** Not employees in the system |  |
| ORG-07 | Team Leader and Department Manager: title or position? | **A.** Positions: someone is appointed TL or DM; their designation (job title) stays | Later narrowed: only Team Leader is an appointment. "Manager" is just a designation. |
| ORG-08 | Departments per employee | **B.** Several departments at once |  |
| ORG-09 | Teams as records | **B.** No team records; Team Leaders simply have people reporting to them |  |
| ORG-10 | Who appoints leaders | **A.** Super Admins and the mother admin |  |

## Management batch 3

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| ORG-11 | Number of managers per department | **D.** Other | No department head. Exactly one Team Leader per department, chosen by a Super Admin or the mother admin. Blueprint change. |
| ORG-12 | Managing several departments | **A.** Yes |  |
| ORG-13 | Departments without Team Leaders | **C.** Other | Every department must have exactly one Team Leader. |
| ORG-14 | Sub-departments | **A.** Flat departments only |  |
| ORG-15 | Reporting lines | **B.** One direct manager plus optional secondary managers | Leave goes to the direct "reports to" person; a Team Leader's own leave goes to a Super Admin. |
| ORG-16 | Support departments | **A.** Yes, every function is a department; cross-company powers come from permissions |  |
| ORG-17 | What a Project Manager is | **B.** A dedicated PM department or designation |  |
| PRM-02 | Do job titles carry permissions? | **B.** No: a designation is only a title; an admin assigns roles/permissions separately |  |
| PRM-06 | Who sets permissions | **A.** Super Admins and the mother admin only |  |
| PRM-08 | Leader positions and approval powers | **A.** Granted separately by an admin |  |

## Management batch 4

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| PRM-03 | How permissions are given | **A.** Roles (named bundles) assigned to people, plus extra individual permissions |  |
| PRM-04 | Removing one permission from one person | **B.** No: give that person a different role instead |  |
| PRM-13 | Hiding sensitive fields | **C.** Other | An admin decides which sensitive information is shown to whom. |
| PRM-16 | Super Admin access to top salaries | **A.** Yes, everything, as the blueprint says |  |
| PRM-17 | Approving your own request | **B.** Allowed only when nobody is above them | A Super Admin's own request is approved by the mother admin (an exception to ORG-02). |
| SA-01 | Who creates Super Admins | **A.** Mother admin only |  |
| SA-18 | One company or several legal entities | **A.** One legal entity |  |
| CLI-01 | Must every client be a company? | **A.** Always a company; individuals register as an 'Individual' company type with fewer fields |  |
| CLI-02 | One login in several companies | **A.** No, one company per login |  |
| PRM-15 | Who manages client users | **A.** Authorised agency staff only | Not needed: superseded by Tier 1 CLI-16 (one account per client). |

## Management batch 5

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| CLI-03 | Primary contact | **A.** Yes, one primary contact (changeable by staff), plus an optional billing contact |  |
| CLI-13 | Who can use instant checkout | **A.** Any signed-in, email-verified user, as today | Blueprint change: it locks ordering until a company is approved. |
| CLI-14 | What an instant purchase becomes | **A.** It also creates a ServiceOrder and master project (one pipeline) |  |
| CLI-24 | Which clients staff can see | **A.** By permission scope: assigned clients only by default; wider access by permission |  |
| COM-13 | One project room or several | **A.** One room per master project, with threads per sub-project |  |
| COM-14 | Keeping internal talk hidden from clients | **A.** A separate internal channel/tab per project that clients never see |  |
| CAT-03 | Levels in the catalogue | **A.** Two levels (category → sub-service), variations as form options |  |
| CAT-04 | Which department handles a sub-service | **A.** Department set per category only |  |
| CAT-11 | Catalogue in two languages | **B.** English only for now |  |
| QUO-06 | Currency | **C.** Any configured currency |  |

## Management batch 6

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| CAT-02 | Where instant-checkout plans live | **A.** Move the plans into the new catalogue (one place) |  |
| QUO-07 | Reporting currency | **A.** BDT | First answered B, changed: all internal accounting in BDT; foreign clients may be priced and invoiced in USD. |
| QUO-23 | Monthly retainer services | **A.** A recurring contract that creates a monthly work cycle and invoice |  |
| PRJ-01 | One sub-project per category or per sub-service | **B.** Per sub-service |  |
| PRJ-02 | How configurable statuses are | **B.** Fully free-form statuses | Free statuses; an admin ticks which ones mean "finished". |
| PRJ-03 | Internal projects | **B.** No |  |
| PRJ-04 | People per task | **B.** Several assignees |  |
| PRJ-05 | Sub-tasks and checklists | **C.** Neither |  |
| PRJ-06 | Recording hours worked on tasks | **D.** From attendance only (no per-task hours) | Blueprint change: no per-task hours. |
| FIN-01 | How far finance goes | **B.** Full double-entry accounting inside the platform | Re-confirmed. |

## Management batch 7

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| CAT-06 | Form changes vs drafts in progress | **B.** Drafts update to the new form; missing answers must be refilled | Applies to unsent drafts only. Submitted orders keep their old questions and answers. |
| TPL-01 | Template scope | **A.** Both: service templates combined into project templates |  |
| HR-14 | Re-hiring former employees | **B.** A new record |  |
| HR-15 | Employment history | **A.** Yes, a dated timeline of position, department and salary |  |
| AUD-03 | What is audited | **A.** Every create/update/delete on AgencyOS business records |  |
| AUD-07 | What goes to the recycle bin | **A.** All business records |  |
| UX-01 | Which parts are bilingual | **C.** English only for now |  |
| UX-05 | Who designs the screens | **B.** Developers build from simple wireframes; owner reviews |  |
| EXI-03 | Existing chat offers | **B.** Offers stay for quick deals; Quotations for everything else |  |
| PRM-14 | Client user permissions | **A.** A fixed list: create orders, approve quotations, view projects, approve deliverables, view/pay invoices, manage files, chat | Not needed: superseded by Tier 1 CLI-16 (one account per client). |

## Management batch 8

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| NFR-01 | Expected scale | **B.** Unknown; plan for the example numbers | Really unknown; plan for the example numbers. |
| NFR-03 | Backups and recovery | **B.** Recovery on the next working day | Replaces the first answer (restored within 4 hours). Backups run nightly and on demand (ARC-11). |
| RM-01 | Fixing the phase order | **A.** Re-sequence: move the shared basics (notifications, files, settings, numbering, holidays/shifts/manual capacity, company approval, basic invoices) earlier |  |
| RM-02 | What to cut first if time runs short | **C.** Template testing and analytics (M7) |  |
| RM-03 | What 'launch' means | **A.** Only after Phase 8 | Narrowed by Tier 1 RM-05: launch does not wait for accounting. |
| RM-04 | First useful release | **C.** Both in parallel streams |  |

## Technical (tech lead)

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| ARC-01 | How code reaches the main branch | **A.** Each feature on its own branch, merged by pull request after review and passing tests; direct pushes to main blocked | Updated: pull request and passing tests are required; no reviewer (see GOV-12). |
| ARC-04 | Code organisation | **A.** One folder per module, like app/Leads |  |
| ARC-06 | Actions that change two databases at once | **A.** Save in one database plus a 'to-do' note; a background job applies the other side, retries automatically and alerts staff if it keeps failing |  |
| ARC-07 | Hosting | **D.** Other (write current server specs in the details column) | Single server, single disk, off-site backup, no separate file disk. Server: 6 CPU, 11 GiB RAM, no swap, 96 GB disk with 82 GB free. |
| ARC-10 | Physical location of uploaded files | **B.** The same disk as the application (as today) | Risk: a full disk stops the whole system. |
| ARC-16 | Order record name | **A.** Confirm D4 (new ServiceOrder; payment records untouched) |  |
| ARC-17 | Foundation first | **A.** Confirm D5 | Delegated to Claude's recommendation. |
| ARC-18 | Where configurable rules are stored | **A.** A central settings store with history and audit, edited from admin screens |  |
| ARC-19 | How money amounts are stored | **B.** Decimal numbers with fixed precision |  |
| ARC-20 | Record IDs visible in web addresses | **A.** Random-looking IDs (ULID/UUID) for anything shown in URLs |  |
| ARC-22 | Client data isolation method | **A.** Company ID + automatic filter + permission checks + isolation tests (D3 as written) |  |
| SEC-12 | Encrypting sensitive personal data | **A.** Encrypted in the database plus permission checks |  |
| PRM-01 | Permission engine | **B.** Adopt the widely used spatie/laravel-permission package |  |
| PRM-05 | Permission scope | **A.** Scope built into each permission name (e.g. 'approve leave – team' vs '– all') |  |
| PRM-07 | Granting what you don't have | **A.** No, only permissions they hold themselves |  |
| PRM-11 | Existing Leads role and meal-only access | **A.** Leave both untouched until Q6 is answered | Q6 is answered by Tier 1 EXI-01 (keep both; a won lead can flow into registration). |
| PRM-12 | Existing permission keys and section roles | **A.** Move them into the new system as permissions; section access is derived from them |  |
| CAT-01 | Separate catalogue tables | **A.** Confirm D6: new tables |  |
| FIN-02 | Where the books live (if full accounting) | **A.** Main database; payroll posts one summary entry per department |  |
| AUD-01 | Where audit records live | **A.** An audit table in each database; one search screen reads both |  |
| AUD-02 | Where approvals, versions and recycle-bin entries live | **A.** With the record they belong to, using one shared engine |  |
