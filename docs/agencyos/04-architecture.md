# 4. Architecture decisions and integration points

Seven decisions shape everything else and must be settled before Phase 1 coding. Each has a recommendation; none is final until confirmed.

| ID | Decision | Recommendation | Why |
| --- | --- | --- | --- |
| D1 | Where do employees live? `Admin` is a separate database; Postgres cannot join across databases. | Extend `Admin` (admin DB) into the staff identity and keep HR, salary and evaluations there. Project, task and order tables in the main DB reference staff by id plus a name snapshot, with no foreign key. | Already the pattern in `LeadTask.assigned_to`. Keeps salary data isolated, which the PDF requires. Merging the databases would be a risky migration for no functional gain. |
| D2 | One mother admin vs multiple equal Super Admins (PDF §14). | Add a `super_admin` role that many people can hold. Keep the mother admin as the non-removable break-glass owner. | `CLAUDE.md` and Horizon, Pulse, Health gates depend on `isMotherAdmin()`. Replacing it outright would break those. |
| D3 | Client tenancy. | New `Company` model; `User` becomes a member of a company; every client-owned table gets `company_id` and a global scope; a dedicated isolation test suite runs in CI. | PDF §3 and §18 make this a hard rule. Retrofitting later is far costlier. |
| D4 | Name clash: today's `Order` is a payment record. | Keep `Order` / `Transaction` as the payment layer. Name the new business entity `ServiceOrder` (created from an approved quotation) and link payments to it. | Avoids touching the SSLCommerz pipeline, events, admin Orders screen and their tests. |
| D5 | Build order for shared foundations. | Phase 1 delivers company tenancy (D3), generic audit trail, versioning, soft-delete/recycle bin, approval engine and role layer **before** any workflow module. | Every later module needs these; retrofitting audit and approvals into finished modules is the main schedule risk. |
| D6 | Dynamic catalogue and forms. | New `Service`, `ServiceField`, `FieldRule` tables that reference `Category`; `Category` stays the marketing/SEO record. | `CLAUDE.md` records that a separate `services` table was already merged into `categories`; keep marketing and ordering concerns apart now to avoid a second merge. |
| D7 | Language and AI/voice stack. | Add i18n now (Bengali + English) before more screens exist. Stay on the existing Gemini client for AI and transcription unless another vendor is chosen. | Retrofitting translation into finished screens is expensive. Gemini is already integrated. |

## Where the new modules plug into what exists

| Existing piece | Connects to | How |
| --- | --- | --- |
| `Offer` / `OfferMilestone` | M5 Quotation | Becomes the counselor path; `QuotationVersion` added; accepted version creates `ServiceOrder` |
| `Order` / `Transaction` / SSLCommerz | M20 Billing | Payments attach to `ServiceOrder` invoices; callbacks, events and race guard unchanged |
| `Task` / `TaskGenerator` | M6 Projects | Existing rows backfill into master projects; generator is replaced by template-driven creation |
| `Conversation` / `Message` | M3 Project room | Conversation stays for pre-sales support; each project gets a room with internal/client visibility |
| Leads CRM (`Lead`, `Deal`) | M1 Registration, M5 Quotation | Lead converts to a registered company; won deal can start a quotation. Not in the PDF, so a decision is needed (question Q6) |
| `Admin`, `AdminPermissions`, `lead_role` | M8, M11 | Merge the three access systems (permission keys, lead role, meal-only flag) under one role + override model |
| `JobApplication` | M8 Onboarding | "Hire" action creates an employee reference code |
| `Meal*` models, `MealClock`, `MealHoliday` | M9 Attendance | Holiday calendar and timezone helper promoted to shared services; meal DB stays isolated |
| `SiteSetting`, `ConfigurationController` | M11 Emergency / global config | Add feature flags (pause registration, orders, AI) and work-week settings |
| Reverb channels, `notifications`, webpush, FCM | M13, M18 | One notification service over existing channels; add presence and internal chat channels |
| `DatabaseBackupService`, Horizon, Pulse, Health, deploy scripts | M15, Phase 8 | Kept; backup extends automatically through `pg_dump` |
