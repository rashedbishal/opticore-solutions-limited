# 13. Tier 1 answers

Relayed by Rashed (tech lead). **The decision workbook is not filled in yet.** Tier 1 has 169 questions.

Management answers were decided by Tufan and Bulbul on 2026-12-08. Rows marked "Decided by Rashed" are technical.

| ID | Topic | Answer | Notes |
| --- | --- | --- | --- |
| GOV-03 | Changing a requirement after approval | **A.** Written change request with time impact; the decision-maker approves or defers it | |
| GOV-04 | User acceptance testing | **C.** A few daily users of each department plus the product owner | |
| GOV-05 | Progress rhythm | **C.** Only at the end of each phase | |
| GOV-07 | Documentation language and place | **A.** English, in docs/agencyos, with the workbook for decisions | |
| GOV-10 | Target dates | **A.** A target date per phase after its specification | |
| ARC-13 | Timezone | **B.** Asia/Dhaka everywhere, shown as Dhaka time | |
| ARC-14 | Document numbers | **B.** Fixed formats in code | |
| GOV-09 | How the developers split work | **B.** By skill (backend, frontend) | Decided by Rashed. Team: 1 backend, 1 frontend, 2 testers. |
| GOV-11 | Quality bar for tests | **A.** Feature tests plus authorisation tests for every route and broadcast channel | Decided by Rashed. |
| GOV-12 | Code review | **C.** No mandatory review | Decided by Rashed. Settled with ARC-01: pull request and passing tests required, no reviewer. |
| GOV-13 | Adding outside packages | **B.** Any developer, explained in the pull request | Decided by Rashed. |
| ARC-03 | Releasing unfinished modules | **A.** Feature flags per module | Decided by Rashed. |
| ARC-05 | Ready for a future mobile app | **B.** Versioned JSON API next to every screen | Decided by Rashed. |
| ARC-12 | Search technology | **A.** Postgres built-in search | Decided by Rashed. |
| SEC-01 | Who must use two-factor sign-in | **A.** Mandatory for all staff; optional for clients | |
| SEC-04 | Inactivity | **D.** No automatic logout. A temporary screen lock (like WhatsApp's), with staff/employees choosing the setting | Unlocked with a short PIN the user sets; staff can turn the lock off. Staff only; clients do not get it. |
| SEC-07 | Signed in on several devices | **A.** Unlimited | |
| SEC-08 | Forgotten password for staff | **A.** Self-service email reset for all staff | |
| SEC-11 | Repeated wrong passwords | **B.** Lock after N failures; unlock by email link or a Super Admin | Lock after 5 failures. |
| SEC-16 | Exporting data | **A.** Separate export permission; every export logged | |
| SEC-17 | Who sees the mother admin's actions | **A.** All Super Admins see Super Admin and mother admin activity | |
| SA-02 | Removing a Super Admin | **B.** Only the mother admin | |
| ORG-19 | Employee ID format | **B.** HR enters them manually | |
| ORG-21 | Freelancers and contractors | **A.** Not users; recorded only as costs | |
| PRM-09 | Permission changes need a second person | **A.** Immediate, with reason, audit and notification | |
| PRM-10 | Temporary permissions | **B.** No; added and removed manually | |
| PRM-18 | Missing approver | **B.** Send to Super Admins | |
| SA-03 | Actions that need a written reason | **B.** A list Super Admins can edit | |
| SA-05 | Records needing the previous editor's approval | **A.** Only sensitive types | |
| SA-06 | How long 'previously edited' lasts | **B.** Always, no time limit | If the previous editor is unavailable, another Super Admin or the mother admin may act (recorded decision #3). |
| SA-07 | Unanswered edit approval | **B.** Stays pending until someone acts, with reminders | |
| SA-08 | 'View As' writes | **A.** Strictly read-only; session logged | |
| SA-09 | View As other Super Admins | **A.** No | |
| SA-13 | Who can use emergency controls | **B.** Mother admin only | |
| SA-10 | Telling the user they were viewed | **A.** No notification, but always logged | |
| SA-14 | Maintenance mode | **B.** Client portal off; staff portal keeps working | |
| SA-15 | Disabling client communication | **A.** Read-only history with a banner | |
| SA-16 | Suspending employee accounts | **A.** Individual or bulk, with reason | |
| SA-17 | Emergency controls ending | **A.** Stay on until turned off | |
| SA-21 | Navigation structure | **B.** Replace the three sections with the blueprint's groups | Confirmed after being told the three sections and sidebar are already built (implemented/07 and 08): rework needed. |
| SA-22 | Naming of staff account pages | **A.** 'Employees' | |
| CLI-04 | Required registration fields | **B.** Trade licence always optional | |
| CLI-05 | Trade licence expiry | **B.** Just store the file | |
| CLI-06 | Username or email | **B.** Email or username | |
| CLI-07 | Email verification method | **A.** Code replaces the link | |
| CLI-09 | Google and Facebook sign-in | **D.** Social sign-in creates the account; the company profile is filled in later | |
| CLI-10 | What a pending client can do | **A.** Chat, view portfolio, edit profile | Not needed: no approval, so a client can order right after verifying their email. |
| CLI-11 | Who approves registrations | **C.** No approval; anyone can register | Blueprint change. A client can order right after verifying their email. |
| CLI-12 | Rejected registrations | **C.** No restriction on registration, so no rejection | |
| CLI-16 | Adding colleagues | **C.** No colleagues: one account per client | Blueprint change. Tier 0 PRM-14 and PRM-15 are no longer needed. |
| CLI-17 | A client user leaves their company | **A.** Deactivated; history stays under the company | One account per client: staff change the account email to the new person; history stays. |
| CLI-18 | Feature switches | **C.** Company-wide, changed by agency staff only | |
| CLI-25 | Staff creating companies | **A.** Yes, staff create and invite; clients can also register themselves | |
| CLI-26 | Existing support chat | **A.** One account, one company, one support conversation | |
| CLI-08 | Email code rules | **A.** 6 digits, 10 minutes, 5 tries, resend after 60 seconds; editable settings | |
| CLI-15 | Duplicate companies | **A.** Staff can merge companies | |
| CLI-22 | Clients deleting their own account | **A.** No self-delete; they ask staff | |
| CLI-23 | Industry list | **A.** Admin-managed list | |
| POR-02 | Client names on portfolio items | **C.** An admin decides whether the name is shown | |
| COM-01 | Phone verification before human chat | **A.** No verification; collect name, phone, role and industry | Blueprint change. |
| COM-02 | Details collected before human chat | Not needed | One account per client (CLI-16), so per user and per company are the same. |
| COM-03 | Calls in the project room | **A.** No in-app calls; the button opens WhatsApp | |
| COM-04 | Voice messages | **A.** Recording and audio upload, no transcript | |
| COM-05 | AI voice | **B.** Deferred to a later phase | |
| POR-03 | Public vs clients-only portfolio | **C.** An admin decides; the portfolio section is separate from the workflow | Confirmed: public only, no clients-only items. |
| COM-06 | Who counselors are | **A.** A permission anyone can hold | |
| COM-07 | AI and human in the same conversation | **A.** One client conversation; AI answers until a human takes over; website widget stays separate | |
| COM-16 | Staff messaging clients privately | **A.** Only in project or support rooms | |
| INT-01 | Internal chat timing | **A.** Build in Phase 5 as planned | |
| INT-02 | Privacy of private messages | **B.** Super Admins can read all | |
| CAT-05 | Who edits the catalogue | **A.** Staff with permission edit directly | |
| CAT-09 | Common requirements | **B.** Once per sub-service | |
| CAT-07 | Field types | **B.** First version: text, number, choice, file upload, date; others later | Voice note field comes later; COM-04 voice recording still applies to chats. |
| CAT-08 | Conditional question logic | **A.** One condition per question | |
| ARC-15 | Web addresses of the portals | **A.** Main domain under paths | Decided by Rashed. |
| ARC-21 | Background job priorities | **A.** Separate queues by priority | Decided by Rashed. |
| SEC-02 | 2FA method | **A.** Authenticator app and recovery codes; email code fallback | Decided by Rashed. |
| SEC-09 | Password expiry | **B.** Staff must change every 90 days | Decided by Rashed. |
| SEC-10 | Restricting where staff sign in from | **A.** No restriction | Decided by Rashed. |
| SEC-13 | Downloading files securely | **A.** Every download checks permission; shared links expire quickly | Decided by Rashed. |
| SEC-14 | Virus scanning of uploads | **A.** Scan every upload and quarantine infected files | Decided by Rashed. The server (11 GiB RAM, about 10 GiB available) has room for a scanner. |
| SEC-03 | Re-confirming identity for sensitive actions | **A.** Fixed list: salary, permissions, bank details, payroll approval, permanent deletion, emergency controls | Decided by Rashed. |
| SEC-05 | New-device login alerts | **A.** The user only | Decided by Rashed. |
| SEC-06 | Active sessions | **A.** Each user their own; Super Admins anyone's | Decided by Rashed. |
| CAT-13 | Who owns a draft | Not needed | One account per client (CLI-16), so there is nobody to share with. |
| SEC-15 | Allowed file types | **A.** Allow-list per upload area | |
| ORG-18 | Headcount | **B.** Information only | |
| ORG-20 | Rules that vary by employment type | **E.** Leave, salary, joining letter, leaving steps and overtime may vary by type | An admin / Super Admin sets the rules per type. Replaces the first answer (C). |
| CAT-10 | Preview media for choices | **C.** Both CMS uploads and YouTube/Vimeo links | |
| CAT-14 | Draft expiry details | **B.** Reminders on days 23 and 29; recycle bin first | |
| CAT-15 | Number of drafts | **B.** A configurable maximum | |
| CAT-16 | Who sees price estimates | **A.** Signed-in clients only | |
| CAT-17 | Delivery estimate before quotation | **A.** A range, labelled as an estimate | |
| CAT-19 | After an order request is submitted | **C.** Always a counselor first | |
| CAT-12 | Draft auto-save | **A.** Automatic save on every change | |
| QUO-11 | Which client users can approve | Not needed | One account per client (CLI-16). |
| CAT-18 | Quick Response | **D.** An admin decides each time whether to charge extra | |
| QUO-01 | Real price list | **A.** Owner / sales head provides it before Phase 3 | |
| QUO-02 | How prices are calculated | **D.** No automatic formulas: fixed packages, plus a custom price typed by a counselor | Confirmed. |
| QUO-03 | VAT and tax | **D.** An admin sets the VAT percentage and whether prices include or exclude it | |
| QUO-04 | Government invoice format | **D.** An admin chooses whether to use the Mushak format | Both formats must be built. Confirm the legal requirement with the accountant. |
| QUO-05 | Discount limits | **A.** Maximum % per role; above it needs approval | |
| QUO-08 | Exchange rates on documents | **B.** Finance enters the rate; frozen at issue | |
| QUO-09 | Order on approval or on payment | **A.** On approval | Anyone can register without approval, so unpaid work is possible. |
| QUO-10 | How the client approves | **A.** Approve button with full logging | |
| QUO-12 | Internal approval before sending | **A.** Only above set discount or amount limits | |
| QUO-13 | AI-prepared quotations | **C.** Disabled until a later phase | Blueprint change. |
| QUO-14 | Editing a sent quotation | **B.** Minor edits allowed in place | Minor means wording only. A change to price, services or delivery date makes a new version that the client approves again. |
| QUO-15 | Quotation validity | **A.** Default validity setting; client can request renewal | |
| QUO-16 | Partial approval | **A.** Approve or reject the whole quotation | |
| QUO-17 | Negotiation in the system | **B.** Negotiation happens in chat | |
| QUO-18 | Quotation PDF | **A.** Yes | |
| QUO-19 | Terms and conditions | **A.** Global versioned terms plus special terms | |
| QUO-20 | Who confirms delivery dates | **A.** Counselor proposes; Team Leader or PM confirms | There is no Department Manager (ORG-11). |
| QUO-21 | Line breakdown shown to clients | **A.** Full breakdown | |
| QUO-22 | Payment term types | **A.** All of the blueprint's types | |
| PRJ-07 | Gates for instant-checkout projects | **B.** Same approval gates as quoted orders | |
| TPL-07 | Skills list | **B.** Free-text skills | |
| HR-01 | Employee login email | **B.** Company email issued by HR | |
| HR-02 | What employees can edit themselves | **A.** Contact, emergency contact, photo freely; name, NID and bank details need HR approval | |
| HR-04 | Required personal information | **B.** NID optional; others mandatory | |
| HR-06 | Document templates | **A.** Templates with placeholders, turned into PDFs | |
| HR-07 | E-signature | **D.** The employee uploads an image of their signature | |
| HR-12 | Who sees salaries | **A.** HR and Super Admins only | |
| ATT-01 | What 'Login' means for attendance | **C.** Signing in starts working hours; a separate end-work button, which asks for the password, ends them | If the button is forgotten, the system sets the end time to the office end hour chosen by an admin. Ending work, by button or automatically, also signs the person out. |
| ATT-02 | Where people can clock in from | **C.** Office IPs plus approved remote days | An admin defines the office IP addresses. |
| HR-03 | Who adds custom profile fields | **A.** HR and Super Admins | |
| ATT-03 | Attendance machines | **A.** No, web only | |
| ATT-04 | Work schedules | **B.** One shift for everyone | No night shift. Replaces the first answer (A). The automatic end-of-work time is the one office end time an admin sets. |
| ATT-05 | Weekly off days | **A.** Global default, overridable per employee | |
| ATT-17 | Leave year | **A.** January to December | |
| ATT-28 | Holiday calendar and Meal Management | **B.** Meal Management reads the company calendar | |
| PAY-14 | Salary currency | **A.** BDT only | |
| FIN-05 | Financial year | **C.** An admin chooses it once in settings | Replaces the first answer (January to December). Confirm with the accountant. |
| FIN-12 | Vendors and bills | **A.** Vendor list with bills and payments | |
| BIL-01 | How clients pay order invoices | **C.** Online, bank transfer or cash | Accounts records bank transfer and cash payments. |
| FIN-03 | Chart of accounts | **A.** Standard template the accountant reviews | |
| FIN-04 | Statements, standards and closing | **A.** Answer with the accountant | Still needs the accountant's input. |
| BIL-03 | Client tax IDs | **B.** No | QUO-04 lets an admin use the Mushak format, which may need the buyer's BIN. Confirm with the accountant. |
| NOT-01 | Email sending | **A.** Keep the current mail setup | |
| NOT-02 | Mandatory notifications | **A.** We draft the list; management approves | |
| NOT-03 | Editable templates | **A.** Editable with placeholders | English only (UX-01). |
| AI-02 | Client data and AI | **D.** Chat messages only may be sent to the AI; never files or briefs | The terms must tell clients. Replaces the first answer (no). |
| AUD-04 | Auditing views | **A.** Yes, for sensitive records | |
| AUD-06 | Who reads audit logs | **B.** Super Admins only | |
| BIL-02 | Invoice numbering series | **A.** One gap-free series for all | |
| UX-02 | Bengali digits and dates | Not needed | English only for now (Tier 0 UX-01). |
| UX-03 | Default language | Not needed | English only for now (Tier 0 UX-01). |
| UX-04 | Translation tooling | Not needed | English only for now (Tier 0 UX-01). |
| UX-07 | Bengali font | Not needed | English only for now (Tier 0 UX-01). |
| AUD-08 | Emptying the recycle bin | **B.** Only manual permanent deletion | |
| AUD-09 | Permanent deletion | **A.** Super Admins with confirmation and reason; financial/legal records locked by retention | |
| AUD-10 | Retention schedule | **C.** Keep all records forever | Replaces the first answer (management supplies a schedule). |
| UX-06 | Visual design direction | **A.** Extend the current Opticore look | |
| UX-08 | Mobile priority | **B.** Everything mobile-first | |
| UX-10 | Light and dark theme | **A.** Both | |
| EXI-01 | Leads CRM and Meal Management (Q6) | **B.** Keep both; a won lead can flow into registration and quotation | Answers Q6, which Tier 0 PRM-11 was waiting for. |
| NFR-02 | Availability | **B.** Best effort | Replaces the first answer (99.5%), to match NFR-06. |
| NFR-06 | Out-of-hours incidents | **B.** Best effort next working day | |
| RM-05 | Placing full accounting | **B.** A separate later phase | Launch does not wait for accounting (narrows Tier 0 RM-03). |
| AI-01 | AI provider | **A.** Provider-neutral design, Gemini first | Decided by Rashed. |
| AUD-05 | Tamper protection | **B.** Application-level only | Decided by Rashed. |
| UX-09 | Accessibility standard | **A.** WCAG 2.1 AA for client and employee portals | Decided by Rashed. |
| UX-11 | Browser support | **A.** Latest two versions of the major browsers | Decided by Rashed. |
| EXI-02 | Converting a won lead | **A.** Create company, invite and quotation draft | |
| EXI-06 | Existing client dashboard | **A.** Evolve into the portal | Decided by Rashed. |
| EXI-08 | Storage clean-up tool | **A.** Every file-storing module registers its references | Decided by Rashed. |
| DATA-01 | When fake data is wiped | **C.** Rashed will say when | Do not wipe until Rashed says so. |
| NFR-04 | Speed | **A.** Normal pages within 2 seconds; heavy reports within 10 | Decided by Rashed. |
