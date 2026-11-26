# 3. Gap matrix: all 21 modules

**Only M17 (Public Website & CMS) is substantially built.** Six modules have nothing at all (M7, M8, M9, M10, M19, M21). Nothing existing is thrown away: the work is mostly *extending* Category, Offer, Task, Admin, Conversation and the payment pipeline, then adding the missing operations half.

Labels: **Done** = works today, no change. **Modify** = exists but must change to meet the PDF. **New** = nothing exists. Effort is a rough T-shirt size (S ≈ 1–2 weeks, M ≈ 3–5, L ≈ 6–10, XL ≈ 10+ for one developer) and will be firmed up after the open questions in [06-decisions-and-risks.md](06-decisions-and-risks.md).

| # | Module | PDF § | Coverage today | Mix | Effort | PDF phase |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Client Management & Registration | 5 | Low | Modify + New | L | 6 |
| M2 | Portfolio & Agency Credentials | 5 | Medium | Modify | S | 6 |
| M3 | Client Communication & AI Support | 6 | Medium | Modify + New | L | 6 |
| M4 | Dynamic Service Catalogue & Order Creation | 7 | Low | Modify + New | XL | 3 |
| M5 | Quotation, Pricing & Order Management | 8 | Low | Modify + New | XL | 3 |
| M6 | Project & Task Management | 9 | Low | Replace + New | XL | 4 |
| M7 | Project Templates & Intelligent Assignment | 10 | None | New | XL | 4 |
| M8 | Employee Management & HR | 11 | None | New | XL | 2, 5 |
| M9 | Attendance, Capacity & Overtime | 12 | None | New | L | 5 |
| M10 | Employee Performance & Evaluation | 13 | None | New | L | 5 |
| M11 | Super Admin Control Center | 14 | Medium | Modify + New | XL | 2 |
| M12 | Finance, Budget & Expense Management | 15 | Low | New | XL | 7 |
| M13 | Communication, Notifications & Meetings | 16 | Low | Modify + New | L | 2–7 |
| M14 | AI & Automation Governance | 17 | Low | Modify + New | XL | 7 |
| M15 | Data Security, Audit, Deletion & Recovery | 18 | Low | Modify + New | L | 1 |
| M16 | UI/UX & Navigation | 19 | Medium | Modify + New | L | all |
| M17 | Public Website & CMS | 3 | High | Done, minor Modify | S | 6 |
| M18 | Internal Communication & Presence | 6, 16 | Low | New (reuses Reverb) | L | 5 |
| M19 | Employee Compensation & Payroll | 15 | None | New | XL | 5 |
| M20 | Client Billing, Payment Terms & Collections | 15 | Low | Modify + New | L | 7 |
| M21 | Approval & Workflow Engine | 20 | None | New | L | 1 |

## 3.1 Section 1: Client-facing (M1–M5, M17)

| Module | Feature (PDF) | Status | What exists → what changes |
| --- | --- | --- | --- |
| M1 | Registration with company details, trade licence, industry | Modify | `Auth/RegisterController` collects name/email/password only → add company profile and licence upload |
| M1 | Email OTP verification | Modify | Link-based `MustVerifyEmail` today → 6-digit OTP flow (PDF forbids phone OTP here) |
| M1 | Pending-approval state, admin approve/reject | New | No approval state → status on company, review queue in `Admin/ClientController`, locked features until approved |
| M1 | Company account with multiple client users | New | `User` has no company → `Company` + membership; **the tenant boundary for the whole system** |
| M1 | Per-user permissions, feature toggles (tracking, files, billing, Remove Ads) | New | None; Remove Ads meaning is an open question |
| M1 | Social login, profile, notification prefs, self-delete | Done | `SocialController`, `ProfileController`; must be re-scoped to company membership |
| M2 | Portfolio items, categories, sub-categories, video | Done | `Portfolio` (title, category, media, YouTube) with admin CRUD |
| M2 | Client name, keywords, search, multi-select filters, preview | Modify | No keywords or client-name column; no search → add fields, search endpoint, filter UI inside the client dashboard |
| M2 | Agency credentials page ("Who Are We?") | Modify | About, MD message exist publicly → expose inside portal |
| M3 | Live client↔staff chat, attachments, read receipts | Done | `Conversation`/`Message` over Reverb; limited to one conversation per user |
| M3 | Project communication room (roles, threads, internal-only hidden) | New | Conversations are per user, not per project → new room model keyed to project, with `visibility = internal / client` per message |
| M3 | Voice messages, calls, search, threads | New | Attachments only |
| M3 | AI chatbot with approved knowledge | Modify | Gemini widget with hard-coded `WEBSITE_KNOWLEDGE` → admin-managed knowledge base, confidence + handover, shared context with human chat |
| M3 | Phone OTP before human chat; counselor assignment and intro message | New | None |
| M3 | Bengali / English | New | English only, no i18n layer |
| M4 | Service categories and sub-services as editable data | Modify | `Category` + `PortfolioSubCategory` hold marketing content and fixed plans → need typed fields, options, preview media, conditional rules |
| M4 | Dynamic conditional brief form, multi-category order | New | Checkout takes one sub-category and a plan → form-definition engine + order-draft model |
| M4 | Draft auto-save, 30-day expiry | New | `CheckoutMetadata` only holds notes and upload paths; add scheduled expiry job |
| M4 | Files, reference links, voice-to-text | Modify | File upload via `CheckoutController::uploadAttachments` exists; no links or transcription |
| M4 | Quick Response option | New | None |
| M5 | Quotation by counselor with price, milestones, validity | Modify | `Offer` + `OfferMilestone` inside chat → becomes the first quotation path; add scope, exclusions, tax, payment terms, revision rules |
| M5 | Client accept/decline via signed link | Done | `OfferController` token flow |
| M5 | Quotation version history | New | Offer is edited in place → add `QuotationVersion` (append-only) |
| M5 | Pricing engine and separate delivery-estimate engine | New | Prices are hand-typed or fixed plans; no capacity data until M9 exists |
| M5 | AI-assisted quotation | New | None |
| M5 | Approved quote creates official order + draft master project (one transaction) | Modify | `Order` is a *payment* record from SSLCommerz, not a business order → introduce a true `Order` and relate payments to it |
| M17 | All public pages, blogs, FAQ, careers, contact, SEO, sitemap | Done | Keep as is |
| M17 | Public entry points for new registration and Bengali toggle | Modify | Small additions once M1 and M16 land |

## 3.2 Section 2: Agency Operations (M6–M10, M18)

| Module | Feature (PDF) | Status | What exists → what changes |
| --- | --- | --- | --- |
| M6 | Master project, sub-projects, milestones | New | Only a flat `Task` per paid order → new hierarchy; existing `Task` rows migrate to master projects |
| M6 | Statuses (Draft → Delivered), configurable transitions | New | `Task.state` has 3 values → explicit state machine with admin-configurable transitions |
| M6 | Two approval gates (master, then each sub-project) | New | None; depends on M21 |
| M6 | Task assignee, deadline, progress, revisions, extension requests | New | `Task` has none of these |
| M6 | PM assignment history, deadline change log with reason | New | None |
| M6 | Client review and final delivery | Modify | `ClientReview` + `TaskStatusMail` delivery message exist → hook to milestone approval and revision limits |
| M6 | Role-based timeline visibility (client sees only approved milestones) | New | None; high leak risk, needs tests |
| M7 | Templates, versions, publish by Super Admin, validation report | New | None |
| M7 | Task dependencies, auto task generation | New | `TaskGenerator` only creates one task per payment → rewrite as template-driven |
| M7 | Skill/capacity-based assignment, escalation chain | New | Needs employee skills (M8) and capacity (M9) first |
| M7 | AI template recommendation | New | Needs M14 |
| M8 | Employee record, departments, designations, reporting lines | New | `Admin` is a CMS login only, in a separate database → see [04-architecture.md](04-architecture.md), decision D1 |
| M8 | Reference-code onboarding, joining letter PDF | New | `spatie/laravel-pdf` already installed and used for invoices → reuse for letters |
| M8 | Contracts, renewals, e-signature, NDAs, versioning | New | None |
| M8 | Resignation and offboarding workflow | New | None; depends on M21 |
| M8 | Recruiting (job listings, applications) | Done | `JobListing`, `JobApplication`; add "convert to employee" later |
| M9 | Login / break / logout, duty hours, productive hours | New | None; `MealClock` gives a timezone helper only |
| M9 | Capacity calculation, workload | New | None |
| M9 | Overtime request and rates, leave types and balances | New | None; both feed M19 |
| M9 | Holidays and weekly off days | Modify | `MealHoliday` exists in the meal DB → promote to a company-wide calendar |
| M10 | Stage 1 productivity (value ÷ actual hours), stage 2 evaluation, 60/40 weights | New | None; stage-2 formula is undefined by the owner |
| M10 | Monthly/quarterly/annual cycles, appeals, rankings | New | None |
| M18 | Private messages, department and company groups, announcements | New | Reverb, channel auth patterns and chat UI components can be reused |
| M18 | Presence (online, on break, in meeting, DND) | Modify | `UserPresenceUpdated` and the admin ping only cover customer online dots |
| M18 | Internal-only discussion hidden from clients | New | Belongs to the project room in M3 |

## 3.3 Section 3: Management & Administration (M11–M16, M19–M21)

| Module | Feature (PDF) | Status | What exists → what changes |
| --- | --- | --- | --- |
| M11 | Admin dashboard with counts and charts | Modify | `Admin/DashboardController` shows content, transaction and task counts → widgets for projects, capacity, finance, risk; per-admin saved layouts |
| M11 | Per-section permissions, session invalidation on change | Done | `AdminPermissions`, `admin.permission`, `EnsureAdminSessionIsCurrent`; permission keys must grow with each new module |
| M11 | Multiple equal Super Admins, last one protected | Modify | Today exactly **one** mother admin is enforced (`admin:reset-mother-admin-credentials`) → conflicts with the PDF; decision D2 |
| M11 | Designation defaults + per-person overrides, departments | New | Flat list of 21 keys per admin → role/designation layer on top |
| M11 | Client and employee management screens | Modify | `Admin/ClientController` exists; employee side is new |
| M11 | Service and order management, project oversight | Modify | `Admin/CategoryController`, `OrderController`, `TaskController` → replaced or extended by M4/M5/M6 |
| M11 | Master activity history (before/after, reason) | New | None, see M15 |
| M11 | View As / preview user | New | None; must be read-only and logged |
| M11 | Emergency Control Center (pause registration, orders, AI, maintenance) | New | Laravel maintenance mode exists via deploy script only; build feature flags in `SiteSetting` |
| M11 | Announcements to segments | New | None; shares infrastructure with M18 |
| M11 | 2FA, new-device alerts, session list and remote logout, inactivity logout | New | None; sessions are in Redis, so listing and revoking is feasible |
| M11 | Concurrent-edit approval by previous editor | New | None; needs row versioning from M15 |
| M11 | Global configuration (company, currency, hours, holidays, notification templates) | Modify | `SiteSetting` and `ConfigurationController` cover contact info and backup only |
| M11 | Database backup, health, queue and request dashboards | Done | `DatabaseBackupService`, Pulse, Health, Horizon |
| M12 | Revenue and cost per project, margin, department budgets | New | `Transaction` records payments only; leads module has `Deal` values and `LeadSourceCost` but for sales, not delivery |
| M12 | Expense records, receipts, duplicate detection, approval chain | New | None; depends on M21 |
| M12 | Revenue allocation across sub-projects, versioned | New | None |
| M13 | In-app notifications | Modify | `notifications` table and live alert bell exist for lead staff only → generalise to all roles |
| M13 | Email notifications | Modify | Mail classes exist for orders, tasks, subscriptions → centralised templates and user preferences |
| M13 | Browser / mobile push | Modify | `laravel-notification-channels/webpush` and FCM already wired for lead calls → reuse; mobile app decision is open |
| M13 | Meetings, calendar, attendance, notes, action items | New | Lead tasks have due times and meeting alerts, but no calendar or meeting model |
| M14 | Client-facing AI with limits | Modify | Gemini widget, see M3 |
| M14 | AI quotation, task recommendation, delivery estimate, risk detection | New | None |
| M14 | Configurable rule engine with approval gates and emergency stop | New | `LeadScoringRule` is rule-shaped but lead-only; build one generic engine |
| M14 | Log of AI drafts and decisions | New | None |
| M15 | Server-side RBAC for admin sections | Done | Strong test coverage in `AdminAuthorizationTest`, `AuthorizationGapsTest`, channel tests |
| M15 | Client-company data isolation | New | Needs `company_id` on every client-owned table and a global query scope |
| M15 | General audit trail, append-only, searchable | New | Only `LeadDeletionAudit` and status logs |
| M15 | Version history for quotes, templates, contracts, deadlines | New | None |
| M15 | Recycle Bin with restore / permanent delete | New | `SoftDeletes` only on `User`; extend to every critical model |
| M15 | Security headers, hashing, rate limits, private files | Done | CSP, argon2id-only, named limiters, local-disk résumés and attachments |
| M16 | Admin layout and navigation | Modify | `AdminLayout.tsx` `NAV_ITEMS` → grouped navigation from PDF §14 |
| M16 | Employee portal shell and role-based dashboards | New | No staff-facing portal besides Meal self-service |
| M16 | Client portal navigation | Modify | `Dashboard/Index.tsx` and `Profile.tsx` → full portal menu |
| M16 | Responsive layouts, light/dark theme | Done | Tailwind v4 theme tokens in `app.css` |
| M16 | Bengali / English interface | New | No i18n; adopt one library project-wide before more screens are built |
| M19 | Salary structures, history, cycles, bonuses, incentives | New | None |
| M19 | Payroll run, 3-step approval, payslip PDF, bKash/Nagad/bank | New | Reuse PDF and mail stack; SSLCommerz is inbound only |
| M19 | Final settlement | New | Depends on offboarding in M8 |
| M20 | Invoice PDF with QR and verification | Done | `InvoicePdfBuilder`, signed verify link; extend to partial and milestone invoices |
| M20 | Online payment (cards, Google Pay) | Done | SSLCommerz pipeline with callback-race hardening |
| M20 | Payment terms, instalments, due dates, partial payments, refunds, credit notes | New | One payment per checkout today |
| M20 | Overdue reminders, grace period, production restrictions, project suspension | New | None; needs scheduler rules from M14 |
| M20 | Financial closure and reopening | New | None |
| M21 | Generic approval request, steps, decisions, delegation | New | Offers and meal selection use their own ad hoc status fields; most modules in this section and in M6, M8, M9 need this |
| M21 | State-transition rules, idempotent triggers | New | Pattern already proven in `claimOrderForProcessing()`; generalise it |
