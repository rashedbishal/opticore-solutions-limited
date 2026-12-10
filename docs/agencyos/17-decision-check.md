# AgencyOS decision check: all 456 decisions

**Checked:** 2026-12-11. Every decision in the four answer sheets (`12` to `15`) was marked against the code.

## Result

| Status | Count | Meaning |
| --- | --- | --- |
| Built | 326 | The decision is in the code. |
| Partly built | 27 | Built, but something named below is missing. |
| Not built | 8 | Nothing in the code yet. |
| Waiting on others | 9 | Needs your accountant, a first deploy, or a deferred job. |
| No code needed | 86 | A process answer, an answer to keep things as they are, or "not needed". |
| **Total** | **456** | |

Of the **370** decisions that ask for something to be built, **326 are built (88%)** and 27 are partly built. Counting a partly built decision as half, that is **91.8%**. The module estimate in `16-progress-report.md` is 92.5%, so the two methods agree.

## How this was checked

- For each decision I checked the code, the screens or the earlier work that built it. About 30 uncertain ones were searched for in the code this time (for example feature flags, a versioned API, queue priorities, data anonymisation, a billing contact).
- **Built means written and, at most, tried with a temporary check.** It does not mean tried in a browser, against the real services, or covered by the full test suite. Most of it has not been.
- Decisions marked "No code needed" are not counted as built or missing.

## Not built (8)

- **ARC-03** Releasing unfinished modules
- **ARC-05** Ready for a future mobile app
- **ARC-06** Actions that change two databases at once
- **ARC-21** Background job priorities
- **AUD-12** Client requests to delete their data
- **CLI-20** 'Remove Ads' meaning
- **COM-03** Calls in the project room
- **EXI-02** Converting a won lead

## Partly built (27)

- **AI-13** Risk detection approach: AI writes no explanations yet; the risk rules are built
- **ARC-11** File backups: Backup and restore built; off-server copy and rehearsal deferred
- **ARC-18** Where configurable rules are stored: Settings are stored centrally but changes have no history screen
- **ATT-05** Weekly off days: Weekly off days are global only, not per employee
- **ATT-13** Working on an off day: Recorded for information; the pay rule is the admin's
- **AUD-03** What is audited: Key records are audited, not every record
- **AUD-07** What goes to the recycle bin: Recycle bin covers main records, not all
- **AUD-09** Permanent deletion: Permanent deletion needs the Super Admin; a written reason is optional (switch it on)
- **AUD-11** Version history screens: History screens exist for some records only
- **CAT-02** Where instant-checkout plans live: Plans are moved into the catalogue only in effect (instant orders now follow the same pipeline)
- **CLI-03** Primary contact: One primary contact; no separate billing contact
- **EXI-04** Existing Orders and Transactions screens: Orders and Transactions screens still exist beside billing
- **EXI-05** Existing 'Client Workflow' module: Client Workflow still exists and still runs beside projects
- **FIN-02** Where the books live (if full accounting): Payroll is not posted to the books as one entry per department
- **INT-04** Internal calls: Calls are built but never tried on real devices
- **NOT-03** Editable templates: Client emails and staff order emails are editable; other staff emails are fixed
- **ORG-20** Rules that vary by employment type: Notice period and leave vary by type; salary, joining letter and overtime do not
- **POR-05** Content of the credentials area: No extra credentials items managed in the CMS
- **QUO-22** Payment term types: Fixed number of percentage terms; not all of the blueprint's term types
- **SA-04** What counts as 'modifying someone's work': Previous-editor approval covers sensitive types only, as decided
- **SEC-01** Who must use two-factor sign-in: Two-step sign-in is built but optional until the mother admin requires it
- **SEC-13** Downloading files securely: Links expire only for some downloads
- **SEC-14** Virus scanning of uploads: Built, but needs the scanner installed on the server
- **SEC-15** Allowed file types: Allow-lists exist on most upload areas, not all
- **UX-08** Mobile priority: Light-theme and a11y code pass done; not verified on devices
- **UX-09** Accessibility standard: Code pass and contrast measured; not tested with a screen reader or keyboard
- **UX-12** 'Who acts next' display: Only on some screens

## Waiting on others (9)

- **ARC-02** Staging environment: Needs a staging site and deploy (not set up)
- **FIN-03** Chart of accounts: Needs the accountant to review
- **FIN-04** Statements, standards and closing: Needs the accountant to review
- **NFR-03** Backups and recovery: Needs a backup rehearsal and an off-server copy (deferred)
- **PRM-01** Permission engine: Needs a first deploy and the roles package
- **PRM-03** How permissions are given: Needs a first deploy and the roles package
- **PRM-04** Removing one permission from one person: Needs a first deploy and the roles package
- **PRM-05** Permission scope: Needs a first deploy and the roles package
- **PRM-12** Existing permission keys and section roles: Needs a first deploy and the roles package

## All 456

| ID | Decision | Status | Note |
| --- | --- | --- | --- |
| AI-01 | AI provider | Built |  |
| AI-02 | Client data and AI | Built |  |
| AI-03 | AI cost control | Built |  |
| AI-04 | Approved knowledge | Built |  |
| AI-05 | Website chatbot | No code needed | No code: an answer to keep as is, or not needed |
| AI-06 | Prices from AI | Built |  |
| AI-07 | AI languages | No code needed | No code: an answer to keep as is, or not needed |
| AI-08 | Reviewing AI conversations | Built |  |
| AI-09 | AI unavailable | Built |  |
| AI-10 | Automation engine scope | Built |  |
| AI-11 | Who writes automation rules | Built |  |
| AI-12 | Emergency stop | Built |  |
| AI-13 | Risk detection approach | Partly built | AI writes no explanations yet; the risk rules are built |
| AI-14 | Later AI features | No code needed | No code: an answer to keep as is, or not needed |
| AI-15 | Training AI on agency data | No code needed | No code: an answer to keep as is, or not needed |
| ARC-01 | How code reaches the main branch | No code needed | No code: an answer to keep as is, or not needed |
| ARC-02 | Staging environment | Waiting on others | Needs a staging site and deploy (not set up) |
| ARC-03 | Releasing unfinished modules | Not built | Not built |
| ARC-04 | Code organisation | Built |  |
| ARC-05 | Ready for a future mobile app | Not built | Not built |
| ARC-06 | Actions that change two databases at once | Not built | Not built |
| ARC-07 | Hosting | No code needed | No code: an answer to keep as is, or not needed |
| ARC-08 | Largest single file | Built |  |
| ARC-09 | Where raw working files live | No code needed | No code: an answer to keep as is, or not needed |
| ARC-10 | Physical location of uploaded files | No code needed | No code: an answer to keep as is, or not needed |
| ARC-11 | File backups | Partly built | Backup and restore built; off-server copy and rehearsal deferred |
| ARC-12 | Search technology | Built |  |
| ARC-13 | Timezone | Built |  |
| ARC-14 | Document numbers | Built |  |
| ARC-15 | Web addresses of the portals | Built |  |
| ARC-16 | Order record name | Built |  |
| ARC-17 | Foundation first | No code needed | No code: an answer to keep as is, or not needed |
| ARC-18 | Where configurable rules are stored | Partly built | Settings are stored centrally but changes have no history screen |
| ARC-19 | How money amounts are stored | Built |  |
| ARC-20 | Record IDs visible in web addresses | Built |  |
| ARC-21 | Background job priorities | Not built | Not built |
| ARC-22 | Client data isolation method | Built |  |
| ATT-01 | What 'Login' means for attendance | Built |  |
| ATT-02 | Where people can clock in from | Built |  |
| ATT-03 | Attendance machines | No code needed | No code: an answer to keep as is, or not needed |
| ATT-04 | Work schedules | Built |  |
| ATT-05 | Weekly off days | Partly built | Weekly off days are global only, not per employee |
| ATT-06 | Ramadan and seasonal hours | Built |  |
| ATT-07 | Breaks | Built |  |
| ATT-08 | Lateness grace | Built |  |
| ATT-09 | Effect of lateness | Built |  |
| ATT-10 | Forgot to clock out | Built |  |
| ATT-11 | Correcting attendance | Built |  |
| ATT-12 | Overnight shifts | No code needed | No code: an answer to keep as is, or not needed |
| ATT-13 | Working on an off day | Partly built | Recorded for information; the pay rule is the admin's |
| ATT-14 | Half days | Built |  |
| ATT-15 | Field work | Built |  |
| ATT-16 | Monitoring | No code needed | No code: an answer to keep as is, or not needed |
| ATT-17 | Leave year | Built |  |
| ATT-18 | Leave entitlements | Built |  |
| ATT-19 | Leave accrual | Built |  |
| ATT-20 | Unused leave at year end | Built |  |
| ATT-21 | Smallest leave unit | Built |  |
| ATT-22 | Holidays inside a leave period | Built |  |
| ATT-23 | Leave and tasks | Built |  |
| ATT-24 | Cancelling leave | Built |  |
| ATT-25 | Overtime submission window | Built |  |
| ATT-26 | Overtime rates | No code needed | No code: an answer to keep as is, or not needed |
| ATT-27 | Overtime eligibility | Built |  |
| ATT-28 | Holiday calendar and Meal Management | Built |  |
| ATT-29 | Optional holidays | Built |  |
| ATT-30 | Holiday dates that change | Built |  |
| ATT-31 | Absence and pay | Built |  |
| ATT-32 | Employee targets | Built |  |
| AUD-01 | Where audit records live | Built |  |
| AUD-02 | Where approvals, versions and recycle-bin entries live | Built |  |
| AUD-03 | What is audited | Partly built | Key records are audited, not every record |
| AUD-04 | Auditing views | Built |  |
| AUD-05 | Tamper protection | Built |  |
| AUD-06 | Who reads audit logs | Built |  |
| AUD-07 | What goes to the recycle bin | Partly built | Recycle bin covers main records, not all |
| AUD-08 | Emptying the recycle bin | Built |  |
| AUD-09 | Permanent deletion | Partly built | Permanent deletion needs the Super Admin; a written reason is optional (switch it on) |
| AUD-10 | Retention schedule | Built |  |
| AUD-11 | Version history screens | Partly built | History screens exist for some records only |
| AUD-12 | Client requests to delete their data | Not built | Not built |
| BIL-01 | How clients pay order invoices | Built |  |
| BIL-02 | Invoice numbering series | Built |  |
| BIL-03 | Client tax IDs | Built |  |
| BIL-04 | Tax deducted by clients | Built |  |
| BIL-05 | When invoices are created | Built |  |
| BIL-06 | Reminders and grace period | Built |  |
| BIL-07 | Production restriction | Built |  |
| BIL-08 | Who suspends projects | Built |  |
| BIL-09 | Restoring after payment | Built |  |
| BIL-10 | Disputed invoices | Built |  |
| BIL-11 | Refunds | Built |  |
| BIL-12 | Credit notes | Built |  |
| BIL-13 | Overpayments | Built |  |
| BIL-14 | Late fees | No code needed | No code: an answer to keep as is, or not needed |
| BIL-15 | Payment receipts | Built |  |
| BIL-16 | Partial online payments | Built |  |
| BIL-17 | Gateway fees | No code needed | No code: an answer to keep as is, or not needed |
| BIL-18 | Financial closure | Built |  |
| BIL-19 | Reopening closed projects | Built |  |
| CAT-01 | Separate catalogue tables | Built |  |
| CAT-02 | Where instant-checkout plans live | Partly built | Plans are moved into the catalogue only in effect (instant orders now follow the same pipeline) |
| CAT-03 | Levels in the catalogue | Built |  |
| CAT-04 | Which department handles a sub-service | Built |  |
| CAT-05 | Who edits the catalogue | Built |  |
| CAT-06 | Form changes vs drafts in progress | Built |  |
| CAT-07 | Field types | Built |  |
| CAT-08 | Conditional question logic | Built |  |
| CAT-09 | Common requirements | Built |  |
| CAT-10 | Preview media for choices | Built |  |
| CAT-11 | Catalogue in two languages | No code needed | No code: an answer to keep as is, or not needed |
| CAT-12 | Draft auto-save | Built |  |
| CAT-13 | Who owns a draft | No code needed | No code: an answer to keep as is, or not needed |
| CAT-14 | Draft expiry details | Built |  |
| CAT-15 | Number of drafts | Built |  |
| CAT-16 | Who sees price estimates | Built |  |
| CAT-17 | Delivery estimate before quotation | Built |  |
| CAT-18 | Quick Response | Built |  |
| CAT-19 | After an order request is submitted | Built |  |
| CLI-01 | Must every client be a company? | Built |  |
| CLI-02 | One login in several companies | Built |  |
| CLI-03 | Primary contact | Partly built | One primary contact; no separate billing contact |
| CLI-04 | Required registration fields | Built |  |
| CLI-05 | Trade licence expiry | Built |  |
| CLI-06 | Username or email | Built |  |
| CLI-07 | Email verification method | Built |  |
| CLI-08 | Email code rules | Built |  |
| CLI-09 | Google and Facebook sign-in | Built |  |
| CLI-10 | What a pending client can do | No code needed | No code: an answer to keep as is, or not needed |
| CLI-11 | Who approves registrations | Built |  |
| CLI-12 | Rejected registrations | No code needed | No code: an answer to keep as is, or not needed |
| CLI-13 | Who can use instant checkout | Built |  |
| CLI-14 | What an instant purchase becomes | Built |  |
| CLI-15 | Duplicate companies | Built |  |
| CLI-16 | Adding colleagues | Built |  |
| CLI-17 | A client user leaves their company | Built |  |
| CLI-18 | Feature switches | Built |  |
| CLI-19 | Effect of switching a feature off | Built |  |
| CLI-20 | 'Remove Ads' meaning | Not built | Not built |
| CLI-21 | Suspending a whole company | Built |  |
| CLI-22 | Clients deleting their own account | Built |  |
| CLI-23 | Industry list | Built |  |
| CLI-24 | Which clients staff can see | Built |  |
| CLI-25 | Staff creating companies | Built |  |
| CLI-26 | Existing support chat | Built |  |
| CLI-27 | Switching off 'Reviews and approvals' | Built |  |
| COM-01 | Phone verification before human chat | Built |  |
| COM-02 | Details collected before human chat | No code needed | No code: an answer to keep as is, or not needed |
| COM-03 | Calls in the project room | Not built | Not built |
| COM-04 | Voice messages | Built |  |
| COM-05 | AI voice | No code needed | No code: an answer to keep as is, or not needed |
| COM-06 | Who counselors are | Built |  |
| COM-07 | AI and human in the same conversation | Built |  |
| COM-08 | When staff count as 'offline' | Built |  |
| COM-09 | When AI hands over to a human | Built |  |
| COM-10 | Assigning a counselor | Built |  |
| COM-11 | Counselor introduction message | Built |  |
| COM-12 | Human support hours shown to clients | Built |  |
| COM-13 | One project room or several | Built |  |
| COM-14 | Keeping internal talk hidden from clients | Built |  |
| COM-15 | Who joins project rooms | Built |  |
| COM-16 | Staff messaging clients privately | Built |  |
| COM-17 | Editing and deleting messages | Built |  |
| COM-18 | Read receipts | Built |  |
| COM-19 | AI translation and summaries in rooms | Built |  |
| COM-20 | Pre-sales chat after an order | Built |  |
| DATA-01 | When fake data is wiped | No code needed |  |
| DATA-02 | Bringing in real employees | No code needed |  |
| DATA-03 | Opening balances for HR | No code needed |  |
| DATA-04 | Opening accounting balances | No code needed |  |
| DATA-05 | Ongoing work at go-live | No code needed |  |
| DATA-06 | Enriching portfolio data | No code needed |  |
| EXI-01 | Leads CRM and Meal Management (Q6) | Built |  |
| EXI-02 | Converting a won lead | Not built | Not built |
| EXI-03 | Existing chat offers | No code needed | No code: an answer to keep as is, or not needed |
| EXI-04 | Existing Orders and Transactions screens | Partly built | Orders and Transactions screens still exist beside billing |
| EXI-05 | Existing 'Client Workflow' module | Partly built | Client Workflow still exists and still runs beside projects |
| EXI-06 | Existing client dashboard | Built |  |
| EXI-07 | Client reviews | Built |  |
| EXI-08 | Storage clean-up tool | Built |  |
| EXI-09 | WhatsApp calling app | No code needed | No code: an answer to keep as is, or not needed |
| FIN-01 | How far finance goes | Built |  |
| FIN-02 | Where the books live (if full accounting) | Partly built | Payroll is not posted to the books as one entry per department |
| FIN-03 | Chart of accounts | Waiting on others | Needs the accountant to review |
| FIN-04 | Statements, standards and closing | Waiting on others | Needs the accountant to review |
| FIN-05 | Financial year | Built |  |
| FIN-06 | When revenue counts | Built |  |
| FIN-07 | Employee cost on projects | Built |  |
| FIN-08 | Who submits expenses | Built |  |
| FIN-09 | Expense approval | Built |  |
| FIN-10 | Duplicate expenses | Built |  |
| FIN-11 | Budget overruns | Built |  |
| FIN-12 | Vendors and bills | Built |  |
| FIN-13 | Petty cash | Built |  |
| FIN-14 | Bank reconciliation | Built |  |
| FIN-15 | Default revenue split | Built |  |
| FIN-16 | Profit report breakdowns | Built |  |
| GOV-01 | Who makes the final call | No code needed |  |
| GOV-02 | Product owner per area | No code needed |  |
| GOV-03 | Changing a requirement after approval | No code needed |  |
| GOV-04 | User acceptance testing | No code needed |  |
| GOV-05 | Progress rhythm | No code needed |  |
| GOV-06 | Who approves the ERD and permission matrix | No code needed |  |
| GOV-07 | Documentation language and place | No code needed |  |
| GOV-08 | Maintaining the current website during the build | No code needed |  |
| GOV-09 | How the developers split work | No code needed |  |
| GOV-10 | Target dates | No code needed |  |
| GOV-11 | Quality bar for tests | No code needed |  |
| GOV-12 | Code review | No code needed |  |
| GOV-13 | Adding outside packages | No code needed |  |
| HR-01 | Employee login email | Built |  |
| HR-02 | What employees can edit themselves | Built |  |
| HR-03 | Who adds custom profile fields | Built |  |
| HR-04 | Required personal information | Built |  |
| HR-05 | Reference code delivery and expiry | Built |  |
| HR-06 | Document templates | Built |  |
| HR-07 | E-signature | Built |  |
| HR-08 | Company-side signature | No code needed | No code: an answer to keep as is, or not needed |
| HR-09 | Documents in the first version | Built |  |
| HR-10 | Policy acknowledgment | Built |  |
| HR-11 | Contract renewal reminders | Built |  |
| HR-12 | Who sees salaries | Built |  |
| HR-13 | Probation | Built |  |
| HR-14 | Re-hiring former employees | Built |  |
| HR-15 | Employment history | Built |  |
| HR-16 | Termination | Built |  |
| HR-17 | Notice period | Built |  |
| HR-18 | Offboarding steps | Built |  |
| HR-19 | Asset return clearance | Built |  |
| HR-20 | After deactivation | Built |  |
| HR-21 | Careers to employee | No code needed | No code: an answer to keep as is, or not needed |
| HR-22 | Employees uploading documents | Built |  |
| HR-23 | Organisation chart | Built |  |
| HR-24 | Training and discipline | Built |  |
| HR-25 | Employees seeing their own activity log | Built |  |
| INT-01 | Internal chat timing | Built |  |
| INT-02 | Privacy of private messages | Built |  |
| INT-03 | Creating groups | Built |  |
| INT-04 | Internal calls | Partly built | Calls are built but never tried on real devices |
| INT-05 | Who sees presence | Built |  |
| INT-06 | Automatic presence | Built |  |
| INT-07 | Clients seeing staff presence | Built |  |
| NFR-01 | Expected scale | No code needed |  |
| NFR-02 | Availability | No code needed |  |
| NFR-03 | Backups and recovery | Waiting on others | Needs a backup rehearsal and an off-server copy (deferred) |
| NFR-04 | Speed | No code needed |  |
| NFR-05 | Legal review | No code needed |  |
| NFR-06 | Out-of-hours incidents | No code needed |  |
| NFR-07 | Training and manuals | No code needed |  |
| NFR-08 | Reporting problems | Built | In-app report button |
| NFR-09 | Disaster recovery test | No code needed |  |
| NOT-01 | Email sending | Built |  |
| NOT-02 | Mandatory notifications | No code needed | No code: an answer to keep as is, or not needed |
| NOT-03 | Editable templates | Partly built | Client emails and staff order emails are editable; other staff emails are fixed |
| NOT-04 | Browser push for clients | Built |  |
| NOT-05 | Digests | Built |  |
| NOT-06 | WhatsApp notifications | No code needed | No code: an answer to keep as is, or not needed |
| NOT-07 | Quiet hours | No code needed | No code: an answer to keep as is, or not needed |
| NOT-08 | Meetings scope | Built |  |
| NOT-09 | Meeting links | Built |  |
| NOT-10 | Calendar sync | No code needed | No code: an answer to keep as is, or not needed |
| NOT-11 | Clients in meetings | Built |  |
| NOT-12 | Meeting rooms | No code needed | No code: an answer to keep as is, or not needed |
| NOT-13 | Action items | Built |  |
| ORG-01 | What a 'Super Admin' is | Built |  |
| ORG-02 | Mother admin vs Super Admins | Built |  |
| ORG-03 | Where employees sign in and work | Built |  |
| ORG-04 | Every staff login is an employee | Built |  |
| ORG-05 | Is the mother admin's owner also an employee? | No code needed | No code: an answer to keep as is, or not needed |
| ORG-06 | Super Admins as employees | Built |  |
| ORG-07 | Team Leader and Department Manager: title or position? | Built |  |
| ORG-08 | Departments per employee | Built |  |
| ORG-09 | Teams as records | Built |  |
| ORG-10 | Who appoints leaders | Built |  |
| ORG-11 | Number of managers per department | Built |  |
| ORG-12 | Managing several departments | Built |  |
| ORG-13 | Departments without Team Leaders | Built |  |
| ORG-14 | Sub-departments | Built |  |
| ORG-15 | Reporting lines | Built |  |
| ORG-16 | Support departments | Built |  |
| ORG-17 | What a Project Manager is | Built |  |
| ORG-18 | Headcount | Built |  |
| ORG-19 | Employee ID format | Built |  |
| ORG-20 | Rules that vary by employment type | Partly built | Notice period and leave vary by type; salary, joining letter and overtime do not |
| ORG-21 | Freelancers and contractors | Built |  |
| PAY-01 | Salary structure | Built |  |
| PAY-02 | Festival bonuses | Built |  |
| PAY-03 | Statutory items | Built |  |
| PAY-04 | Project-based pay | No code needed | No code: an answer to keep as is, or not needed |
| PAY-05 | Project incentive | No code needed | No code: an answer to keep as is, or not needed |
| PAY-06 | Department incentive | No code needed | No code: an answer to keep as is, or not needed |
| PAY-07 | Payroll period and cut-off | Built |  |
| PAY-08 | Joining or leaving mid-month | Built |  |
| PAY-09 | Salary advances and loans | Built |  |
| PAY-10 | Bank transfer file | Built |  |
| PAY-11 | Payslip delivery | Built |  |
| PAY-12 | Corrections after payment | Built |  |
| PAY-13 | Final settlement contents | Built |  |
| PAY-14 | Salary currency | Built |  |
| PAY-15 | Annual salary statements | Built |  |
| PERF-01 | Crediting value to individuals | Built |  |
| PERF-02 | Shortlist size | Built |  |
| PERF-03 | Staff without revenue | Built |  |
| PERF-04 | Stage 2 criteria and weights | Built |  |
| PERF-05 | Measured vs scored criteria | Built |  |
| PERF-06 | Revisions caused by the client | Built |  |
| PERF-07 | Missing evaluator | Built |  |
| PERF-08 | Evaluating leaders | Built |  |
| PERF-09 | Monthly, quarterly, annual | Built |  |
| PERF-10 | What employees see in rankings | Built |  |
| PERF-11 | Appeal window | Built |  |
| PERF-12 | Scores and bonuses | No code needed | No code: an answer to keep as is, or not needed |
| PERF-13 | Ties | Built |  |
| POR-01 | Name of the credentials area | Built |  |
| POR-02 | Client names on portfolio items | Built |  |
| POR-03 | Public vs clients-only portfolio | Built |  |
| POR-04 | What search covers | Built |  |
| POR-05 | Content of the credentials area | Partly built | No extra credentials items managed in the CMS |
| PRJ-01 | One sub-project per category or per sub-service | Built |  |
| PRJ-02 | How configurable statuses are | Built |  |
| PRJ-03 | Internal projects | No code needed | No code: an answer to keep as is, or not needed |
| PRJ-04 | People per task | Built |  |
| PRJ-05 | Sub-tasks and checklists | No code needed | No code: an answer to keep as is, or not needed |
| PRJ-06 | Recording hours worked on tasks | No code needed | No code: an answer to keep as is, or not needed |
| PRJ-07 | Gates for instant-checkout projects | Built |  |
| PRJ-08 | Who approves sub-projects | Built |  |
| PRJ-09 | Starting before all sub-projects are approved | Built |  |
| PRJ-10 | Client approval of work | Built |  |
| PRJ-11 | Client not responding | Built |  |
| PRJ-12 | Time spent waiting for the client | Built |  |
| PRJ-13 | On Hold and deadlines | Built |  |
| PRJ-14 | Changing external deadlines | Built |  |
| PRJ-15 | What 'Delivered' requires | Built |  |
| PRJ-16 | Deliverable versions | Built |  |
| PRJ-17 | Internal review before the client | Built |  |
| PRJ-18 | Task dependencies | Built |  |
| PRJ-19 | Progress percentage | Built |  |
| PRJ-20 | Rejected extension request | Built |  |
| PRJ-21 | Escalation timings | Built |  |
| PRJ-22 | Who sees staff names | Built |  |
| PRJ-23 | Outsourced tasks | No code needed | No code: an answer to keep as is, or not needed |
| PRJ-24 | Project file folders | Built |  |
| PRJ-25 | PM capacity warnings | Built |  |
| PRM-01 | Permission engine | Waiting on others | Needs a first deploy and the roles package |
| PRM-02 | Do job titles carry permissions? | Built |  |
| PRM-03 | How permissions are given | Waiting on others | Needs a first deploy and the roles package |
| PRM-04 | Removing one permission from one person | Waiting on others | Needs a first deploy and the roles package |
| PRM-05 | Permission scope | Waiting on others | Needs a first deploy and the roles package |
| PRM-06 | Who sets permissions | Built |  |
| PRM-07 | Granting what you don't have | Built |  |
| PRM-08 | Leader positions and approval powers | Built |  |
| PRM-09 | Permission changes need a second person | Built |  |
| PRM-10 | Temporary permissions | Built |  |
| PRM-11 | Existing Leads role and meal-only access | Built |  |
| PRM-12 | Existing permission keys and section roles | Waiting on others | Needs a first deploy and the roles package |
| PRM-13 | Hiding sensitive fields | Built |  |
| PRM-14 | Client user permissions | Built |  |
| PRM-15 | Who manages client users | Built |  |
| PRM-16 | Super Admin access to top salaries | Built |  |
| PRM-17 | Approving your own request | Built |  |
| PRM-18 | Missing approver | Built |  |
| QUO-01 | Real price list | No code needed | No code: an answer to keep as is, or not needed |
| QUO-02 | How prices are calculated | Built |  |
| QUO-03 | VAT and tax | Built |  |
| QUO-04 | Government invoice format | Built |  |
| QUO-05 | Discount limits | Built |  |
| QUO-06 | Currency | Built |  |
| QUO-07 | Reporting currency | Built |  |
| QUO-08 | Exchange rates on documents | Built |  |
| QUO-09 | Order on approval or on payment | Built |  |
| QUO-10 | How the client approves | Built |  |
| QUO-11 | Which client users can approve | No code needed | No code: an answer to keep as is, or not needed |
| QUO-12 | Internal approval before sending | Built |  |
| QUO-13 | AI-prepared quotations | No code needed | No code: an answer to keep as is, or not needed |
| QUO-14 | Editing a sent quotation | Built |  |
| QUO-15 | Quotation validity | Built |  |
| QUO-16 | Partial approval | Built |  |
| QUO-17 | Negotiation in the system | No code needed | No code: an answer to keep as is, or not needed |
| QUO-18 | Quotation PDF | Built |  |
| QUO-19 | Terms and conditions | Built |  |
| QUO-20 | Who confirms delivery dates | Built |  |
| QUO-21 | Line breakdown shown to clients | Built |  |
| QUO-22 | Payment term types | Partly built | Fixed number of percentage terms; not all of the blueprint's term types |
| QUO-23 | Monthly retainer services | Built |  |
| QUO-24 | Scope changes after an order | Built |  |
| QUO-25 | Cancellations and refunds | Built |  |
| QUO-26 | What counts as a revision | Built |  |
| RM-01 | Fixing the phase order | No code needed |  |
| RM-02 | What to cut first if time runs short | No code needed |  |
| RM-03 | What 'launch' means | No code needed |  |
| RM-04 | First useful release | No code needed |  |
| RM-05 | Placing full accounting | No code needed |  |
| SA-01 | Who creates Super Admins | Built |  |
| SA-02 | Removing a Super Admin | Built |  |
| SA-03 | Actions that need a written reason | Built |  |
| SA-04 | What counts as 'modifying someone's work' | Partly built | Previous-editor approval covers sensitive types only, as decided |
| SA-05 | Records needing the previous editor's approval | Built |  |
| SA-06 | How long 'previously edited' lasts | Built |  |
| SA-07 | Unanswered edit approval | Built |  |
| SA-08 | 'View As' writes | Built |  |
| SA-09 | View As other Super Admins | Built |  |
| SA-10 | Telling the user they were viewed | Built |  |
| SA-11 | Announcement delivery and read receipts | Built |  |
| SA-12 | Who can send announcements | Built |  |
| SA-13 | Who can use emergency controls | Built |  |
| SA-14 | Maintenance mode | Built |  |
| SA-15 | Disabling client communication | Built |  |
| SA-16 | Suspending employee accounts | Built |  |
| SA-17 | Emergency controls ending | Built |  |
| SA-18 | One company or several legal entities | No code needed | No code: an answer to keep as is, or not needed |
| SA-19 | First dashboard widgets | Built |  |
| SA-20 | Personal dashboard layouts | Built |  |
| SA-21 | Navigation structure | Built |  |
| SA-22 | Naming of staff account pages | Built |  |
| SA-23 | Section dashboards | Built |  |
| SEC-01 | Who must use two-factor sign-in | Partly built | Two-step sign-in is built but optional until the mother admin requires it |
| SEC-02 | 2FA method | Built |  |
| SEC-03 | Re-confirming identity for sensitive actions | Built |  |
| SEC-04 | Inactivity | Built |  |
| SEC-05 | New-device login alerts | Built |  |
| SEC-06 | Active sessions | Built |  |
| SEC-07 | Signed in on several devices | Built |  |
| SEC-08 | Forgotten password for staff | Built |  |
| SEC-09 | Password expiry | Built |  |
| SEC-10 | Restricting where staff sign in from | No code needed | No code: an answer to keep as is, or not needed |
| SEC-11 | Repeated wrong passwords | Built |  |
| SEC-12 | Encrypting sensitive personal data | Built |  |
| SEC-13 | Downloading files securely | Partly built | Links expire only for some downloads |
| SEC-14 | Virus scanning of uploads | Partly built | Built, but needs the scanner installed on the server |
| SEC-15 | Allowed file types | Partly built | Allow-lists exist on most upload areas, not all |
| SEC-16 | Exporting data | Built |  |
| SEC-17 | Who sees the mother admin's actions | Built |  |
| SEC-18 | External security test | No code needed | No code: an answer to keep as is, or not needed |
| TPL-01 | Template scope | Built |  |
| TPL-02 | First version of templates | Built |  |
| TPL-03 | Template testing | Built |  |
| TPL-04 | Template analytics | No code needed | No code: an answer to keep as is, or not needed |
| TPL-05 | No template for a service | Built |  |
| TPL-06 | Automatic task assignment | Built |  |
| TPL-07 | Skills list | Built |  |
| TPL-08 | What 'experience' means | Built |  |
| TPL-09 | When an employee flags a problem | Built |  |
| TPL-10 | 'Sensitive' reassignments | Built |  |
| TPL-11 | AI template recommendation | No code needed | No code: an answer to keep as is, or not needed |
| UX-01 | Which parts are bilingual | No code needed | No code: an answer to keep as is, or not needed |
| UX-02 | Bengali digits and dates | No code needed | No code: an answer to keep as is, or not needed |
| UX-03 | Default language | No code needed | No code: an answer to keep as is, or not needed |
| UX-04 | Translation tooling | No code needed | No code: an answer to keep as is, or not needed |
| UX-05 | Who designs the screens | No code needed | No code: an answer to keep as is, or not needed |
| UX-06 | Visual design direction | Built |  |
| UX-07 | Bengali font | No code needed | No code: an answer to keep as is, or not needed |
| UX-08 | Mobile priority | Partly built | Light-theme and a11y code pass done; not verified on devices |
| UX-09 | Accessibility standard | Partly built | Code pass and contrast measured; not tested with a screen reader or keyboard |
| UX-10 | Light and dark theme | Built |  |
| UX-11 | Browser support | No code needed | No code: an answer to keep as is, or not needed |
| UX-12 | 'Who acts next' display | Partly built | Only on some screens |
