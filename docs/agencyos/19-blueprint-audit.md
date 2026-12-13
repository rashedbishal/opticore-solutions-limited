# Blueprint audit, section by section (2026-12-14)

Method: each requirement in sections 3 to 22 of the PDF was checked against the code (models, migrations, support classes, controllers, pages) and against your recorded decisions (`12…15-*-answers.md`). "Built" means the code exists and the automated suite passes; nothing has been run on real hardware or live services. This is a feature-level audit (about 120 checks), not a test of every sentence or every notification event.

Legend: **Built**, **By decision** (your answer replaced the blueprint), **Partial**, **Missing**.

## Corrections to what I told you earlier
- **"Remove Ads"** is decided (CLI-20: hides Opticore's own promotional content) and built as a per-company switch. It is not an open decision.
- **Data retention** is decided (AUD-10: keep all records forever; financial/legal records locked, AUD-09). Not open.
- **Rejected task extension** is decided (PRJ-20: a mix, chosen per case) and works that way.
- Still genuinely open: the client-portal font, vendor choices, the real price list (data from you), the lawyer check, and the two items needing a server (staging site, off-server backup).

## §3 Architecture, §4 journey
- Four environments over one core, company isolation, one record per order/project/invoice: **Built**.
- Journey stages 1 to 13: **Built**, with changes by decision (no registration approval CLI-11, order right after email verification; counselor always first CAT-19; AI quotations off QUO-13).
- Quote approval is the gate for an official order; project and sub-project approvals are separate gates: **Built**.

## §5 Client portal
| Item | State |
|---|---|
| Registration: company name, year, address, description, industry list, login | **Built** |
| Company contact number and trade licence upload at registration | **Missing.** Columns exist on the company; no field or upload screen. (Optional per CLI-04; storing the file per CLI-05.) |
| Voice-recorded description with transcript | **By decision** (no transcript, COM-04) |
| Email code (6 digits, 10 min, 5 tries) | **Built** |
| Pending approval, limited dashboard, staff approve/reject | **By decision** (no approval, CLI-10/11/12) |
| Company-level multiple users and per-user permissions | **By decision** (one account per client, CLI-16) |
| Feature switches by staff; reviews cannot be switched off; "Remove Ads" | **Built** |
| "Who Are We?" with search | **Built** (About credentials plus portfolio search; public only POR-03) |

## §6 Communication
| Item | State |
|---|---|
| AI answers, handover words, human takeover, one conversation | **Built** (AI optional, off by default) |
| Phone OTP before human chat; Bengali; AI voice | **By decision** |
| Project room: files, internal tab hidden from clients, read receipts (staff only) | **Built** |
| Project room: threads per sub-project | **Built** |
| Project room calls | **By decision** (WhatsApp button, COM-03) |
| Search inside the project room or staff chat history | **Missing** |
| Staff chat: private, groups (Team Leaders/Super Admins create), files, presence | **Built** |
| Staff calls: 1:1 and group voice/video, screen share, history | **Built** |
| Super Admins can read all private messages (INT-02) | **Built** (chat archive) |

## §7 Service catalogue and ordering
| Item | State |
|---|---|
| Categories, sub-services, conditional fields (one condition per question), previews (upload or video link), versions | **Built** |
| Drafts auto-save, 30-day expiry, reminders on days 23 and 29 | **Built** |
| Price and delivery estimate shown as ranges to signed-in clients | **Built** |
| Quick Response | **Built** |
| **One order with several categories or sub-services (the "plus" control)** | **Missing.** One draft is one service; several services need several orders. Not covered by any decision. |
| Voice-note and audio fields | **By decision** (later) |

## §8 Quotations and orders
| Item | State |
|---|---|
| Versions kept, VAT, discount, price lines, payment terms, validity, delivery days, PDF, client approval with logging | **Built** |
| Counselor path; AI path | **Built** / **By decision** (AI off) |
| Explicit sections for scope, assumptions, exclusions, deliverables | **Partial.** Free-text notes and terms only. |
| Revision allowance on the quotation | **Partial.** Set per deliverable, not part of the quote. |
| Order creation creates a draft master project | **Built** |

## §9 Projects and tasks
| Item | State |
|---|---|
| Master project, sub-project per sub-service, tasks, separate approvals, statuses (free-form) | **Built** |
| Milestones at project and sub-project level, template milestones, client-facing flag | **Built** (this session) |
| Original deadline kept, reason for every move | **Built** (this session) |
| Hold and client-wait shift deadlines | **Built** |
| PM capacity warning | **Built** |
| **History of task reassignments and Project Manager changes (old/new, who, when, reason, notify)** | **Missing.** Assignees and the PM are overwritten; only the generic audit log sees the PM change, with no reason or notice. |
| Completion needs review, approval, delivery, closure | **Built** |

## §10 Templates and assignment
| Item | State |
|---|---|
| Templates with tasks, hours, offsets, dependencies, budget, versions, simulation, validation, publish by Super Admin | **Built** |
| Auto-assign by rules/skills/level; flags; transfers; extension chain | **Built** |
| **Task priority (Critical, High, Medium, Low)** | **Missing.** No priority field on tasks. |
| **Duplicate a template** | **Missing** (archive is the active switch) |
| Template analytics; AI recommendation | **By decision** (later, TPL-04/11) |
| Per-task actual hours | **By decision** (PRJ-06) |
| Escalation by timing | **Built** (alerts and escalation days set by a Super Admin) |

## §11 HR
| Item | State |
|---|---|
| Employee profile, custom fields, hierarchy, department(s), designations by title only | **Built** |
| Standard sections for qualifications, software proficiency, portfolio | **Partial.** Only through custom fields HR adds. |
| Reference-code self-registration | **By decision** (HR-05) |
| Joining letters, templates, e-signature image, policy acknowledgement, renewal reminders 60/30/15, probation | **Built** |
| Letter versioning (revised letters keep the old) | **Partial.** A revised letter is a new document; no version chain. |
| Offboarding workflow | **Built** |

## §12 Attendance, leave
| Item | State |
|---|---|
| Login/break/logout, 8-hour baseline, break allowance, forgot-to-clock-out, corrections, late rules, off days, holidays | **Built** |
| Capacity entered by admin | **Built** |
| Overtime requests | **By decision** (recorded, unpaid) |
| Leave types, balances, approval chain, half-day, hourly, cancel with HR | **Built** |
| Year-end carry-forward / encashment | **By decision** (expires, ATT-20) |

## §13 Performance
| Item | State |
|---|---|
| Stage 1 departments ranked; Stage 2 criteria per department; monthly evaluations; quarterly/annual calculated; appeals; own result only | **Built** |
| TL 60 / DM 40 | **By decision** (HR decides weights, PERF-07) |
| **Year-end winner per department, monthly best-employee records preserved** | **Missing** |

## §14 Super Admin centre
| Item | State |
|---|---|
| Two-factor, new-device alert, sessions list and remote sign-out, screen lock, written reasons, previous-editor approval, audit log (append-only), View As (read-only), recycle bin, personal dashboard layouts, grouped navigation | **Built** |
| Announcements (all, department, several departments, people, Team Leaders, clients) | **Built** |
| Emergency: client portal off, client chat off, suspend staff | **Built** |
| **Emergency: pause client registration, pause new orders** | **Missing** (an individual service can be switched off in the catalogue) |
| Stop AI quotations | **By decision** (AI quotes are off, and AI has a master switch) |
| Global configuration: holidays, hours, break, company info, security | **Built** |

## §15 Finance
| Item | State |
|---|---|
| Budgets, expenses with receipts and duplicate warning, approvals, vendor bills, ledger, statements, bank reconciliation, invoices, instalments, credit notes, overdue enforcement, closure, accountant sign-off | **Built** |
| Payroll, payslips (password PDF), advances, final settlement entered by HR | **Built** |
| Project incentive, department incentive, project-based pay | **By decision** (none) |
| **Revenue allocated across sub-projects with versions** | **Missing.** Profit is reported by order, service, department and other breakdowns (FIN-16), without a per-sub-project allocation. |

## §16 Notifications and meetings
| Item | State |
|---|---|
| Email, dashboard alerts, staff browser push, client digests | **Built** |
| Staff choice of instant vs daily digest; mandatory alerts that cannot be turned off | **Not found** in code |
| Meetings: one-off and repeating, calendar, attendees, minutes, action items to tasks | **Built** |
| Presence: online, busy, away, offline | **Partial.** No inferred "on break" or "in meeting" states. |

## §17 AI and automation
| Item | State |
|---|---|
| Risk score with reasons and optional AI explanation, recovery plans, human approval | **Built** |
| Automation rules with pause/stop | **Partial.** Four triggers (invoice overdue, request unassigned, expense waiting, project risk); the blueprint's other examples (quotation approved, project approved, task completed, absence, client approval delay) are not triggers. |
| AI logging; AI cannot change dates, assignments or money | **Built** |

## §18, §19 Security, audit, UI
- Server-side permissions, company isolation, secure files, argon2id, 2FA, sessions, append-only audit log, soft delete and recycle bin, versioning for quotations, templates and dates: **Built**.
- WCAG 2.1 AA target and mobile-first: **Built** to the extent the tests and axe checks cover; **not verified** on real devices.

## §20 to §22 Technical structure and phases
- Transactions, idempotent payment callbacks, explicit state transitions, queued jobs, background jobs: **Built**.
- Phase 8 (QA, performance, backups, monitoring, security review, deployment, training): backups nightly on the server **Built**; **off-server copy, staging site, penetration test, owner acceptance, deployment: not done**.

## Not examined line by line
The full list of notification events (§16), every field of every form, and the AI wording rules were checked only at feature level.

## Gaps that are real and not covered by any decision of yours
1. Several services in one order.
2. Trade licence upload and company phone at registration.
3. Task priority levels.
4. Reassignment and Project Manager change history with reason and notice.
5. Duplicate a template.
6. Scope/assumptions/exclusions sections and revision allowance on the quotation.
7. Year-end winner per department.
8. Emergency switches for pausing registration and new orders.
9. Revenue allocation across sub-projects, versioned.
10. More automation triggers.
11. Search in the project room and staff chat.
12. Mandatory alerts, staff digest choice, richer presence states.
13. Standard HR profile sections and a version chain for letters.


## Fixed after this audit (2026-12-14)
All 13 gaps were built after you answered the design questions; where an item turned out to exist already, only the missing part was added.

1. **Several services in one order.** A Super Admin switches "Let clients put several services in one order" on (Agency settings, group Ordering; off by default). When on, the client adds services from the draft page; each keeps its own form and autosave; the main draft sends them all together. The request keeps the extra services; staff see them on the request; the project gets the templates of every service. A new quotation now starts with one line per requested service (named after the service, quantity 1, price 0 for the counselor to type). Several-service orders are not yet in the mobile API drafts.
2. **Trade licence**: optional upload at registration and on the client's profile (with company phone and address); staff can download it from the companies screen. (Company phone was already copied from the account phone at registration.)
3. **Task priority** Critical, High, Medium (usual), Low: shown and editable on the project page, shown to staff, sorts staff task lists, and Critical and High tasks use their own earlier reminder and escalation days (settings under Project alerts).
4. **Reassignment and Project Manager history**: old and new people, who, when and why are kept; a reason is required once someone already had it; the old person, new person and Team Leader (or the departments' Team Leaders for a Project Manager change) are told.
5. **Duplicate a template** as a draft copy ("Copy of ...") with tasks, milestones and budget, not linked to a service.
6. **Quotation sections**: Scope, Deliverables, Assumptions, Exclusions and "revisions included" on every quotation version (client page, PDF, API); changing them is a new version. Revisions included becomes the default for new deliverables.
7. **Year-end winner**: HR picks one winner per department per year (anyone in the department, with a note); earlier years stay on record. No automatic proposal.
8. **Emergency**: two more mother-admin switches, pause client registration (form and social sign-in) and pause new orders (starting and sending a draft; web and API). Saved drafts stay.
9. **Revenue allocation** per sub-project (percent or fixed amount), must add up to the order total, every change a new version with a reason; profit by department uses the latest allocation, falling back to the older department percentages. (The older per-department percentage split already existed; the audit missed it.)
10. **Automation triggers** added: quotation approved, sub-project approved, task finished, file waiting for the client's decision.
11. **Search** inside the project room (staff and client), staff chat, and the Super Admin chat archive.
12. **Alerts and presence**: the staff daily-digest choice already existed (the audit missed it). Added: security, approvals waiting for the person, and payroll alerts always come straight away. Presence now shows "on break" from the attendance clock.
13. **HR profile**: qualifications and experience, software proficiency, portfolio links (employee asks, HR approves; HR can edit directly). Letters made again from a template become v2, v3, with the earlier ones kept.

### Not covered
- Master-project approval as its own trigger (only sub-project approvals are timestamped).
- Several-service orders are not in the mobile API.
- The JavaScript unit tests (`npm run test`) had 11 failures from before this work; all are fixed (116 pass). Most tests still looked for native dropdowns after the glass redesign; they now use `__tests__/helpers/glassSelect.ts`. One was a real bug: the profile payment-success modal no longer remembered being closed, so it could reopen after a page change. That is fixed in the page.
