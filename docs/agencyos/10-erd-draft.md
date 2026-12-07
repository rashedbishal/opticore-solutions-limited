# 10. ERD draft (data model)

> **Outdated (2026-12-07):** the workbook answers were reset so they can be answered again with management. This draft, including the answers recorded in it, is based on the old proposals. Do not treat it as current.

- **Status: DRAFT for review. Nothing here is decided.** It is built on the Tier 0 answers in [09-phase0-decision-workbook.xlsx](09-phase0-decision-workbook.xlsx), which are themselves **proposals by Rashed, pending management confirmation** (2026-12-01). If management changes an answer, the affected part of this diagram changes too.
- **Approval:** tech leads and management (GOV-06 proposal).
- **Detail level:** every table, its relationships and the key fields Tier 0 settles. Shared foundations (Phase 1) are drawn in full; other modules are outlined. Anything that depends on a later question is marked **TBD (question ID)**.
- **Design choices made while drafting** are tagged **[DC-n]**. They are technical suggestions, not decisions, and are listed in [10.7](#107-draft-design-choices-needing-review) for review.
- Companion document: [11-permission-matrix-draft.md](11-permission-matrix-draft.md).

## 10.1 Ground rules (from Tier 0 proposals)

| Rule | Source |
| --- | --- |
| Three databases stay: **main** (`pgsql`), **admin** (staff, HR, salary) and **meal** (unchanged). No table moves between them. | Q1, Q2 (D1), D5 |
| Staff identity is the existing `admins` table in the admin database. Every staff account except the mother admin has one employee record. | ORG-03, ORG-04 |
| Main-database tables point at staff with `*_staff_id` **plus a name snapshot** (`*_staff_name`), never a foreign key, because Postgres cannot link across databases. | D1, risk R3 |
| An action that changes both databases saves in one database together with an **outbox** row; a background job applies the other side, retries and alerts. | ARC-06 |
| New records shown in web addresses use **ULID** ids. Existing tables keep their ids. | ARC-20 |
| Money is a **fixed-precision decimal** plus a `currency_code`, never a floating-point number. Currencies come from the existing `currencies` table. | ARC-19, QUO-06 |
| Every client-owned table carries `client_company_id`, filtered automatically, with an isolation test suite. | ARC-22 (D3) |
| NID, date of birth, bank/bKash numbers and salary amounts are **encrypted** columns. | SEC-12 |
| Every create/update/delete on AgencyOS business records is audited (before/after). Audit tables live **in each database**. | AUD-01, AUD-03 |
| Approvals, version history and recycle-bin entries live **next to the record** (same database), using one shared engine. | AUD-02 |
| All AgencyOS business records are soft-deleted into the recycle bin first. | AUD-07 |
| Configurable rules live in **one settings store** with history. | ARC-18 |
| Existing payment tables (`orders`, `transactions`) are **not changed**. The new business order is `ServiceOrder`. | ARC-16 (D4), risk R5 |
| **One login per client** (proposal, a blueprint change). | PRM-14, CLI-01–03 |

## 10.2 What exists today (kept, untouched unless noted)

| Database | Existing tables relevant to AgencyOS | AgencyOS use |
| --- | --- | --- |
| main | `users` | Client login (one per client, PRM-14 proposal) |
| main | `categories`, `portfolio_sub_categories` | Marketing pages and instant-checkout plans stay here (CAT-01, CAT-02) |
| main | `orders`, `transactions` | Payment layer, unchanged; linked to `service_orders` through a new link table (no column added) |
| main | `tasks`, `task_attachments` | Today's simple post-payment work item. Replaced over time by projects (CLI-14); **the name `tasks` is taken**, so new project tasks are `project_tasks` [DC-1] |
| main | `offers`, `offer_milestones`, `conversations`, `messages` | Kept: Offers stay for quick deals (EXI-03); customer chat stays for pre-sales support |
| main | `currencies` | Currency list for QUO-06 (already ULID-keyed) |
| main | `notifications` | Laravel database notifications, reused for all roles (M13) |
| main | `storage_recycle_items` | Recycle bin for **files** of Storage clean-up; unrelated to the new record recycle bin |
| main | `leads` and 30+ `lead_*` tables, `deals` | Leads CRM, unchanged until Q6 is answered |
| admin | `admins` | Becomes the staff identity. `is_super_admin` here means **the mother admin** (see 10.6) |
| meal | 5 `meal_*` tables | Unchanged, isolated |

## 10.3 Shared foundations (Phase 1), drawn in full

### 10.3.1 Admin database: staff, organisation, permissions

```mermaid
erDiagram
    admins ||--o| employees : "has (except mother admin)"
    employees ||--o{ employee_departments : "belongs to"
    departments ||--o{ employee_departments : "has members"
    designations ||--o{ employees : "job title of"
    admins ||--o{ org_positions : "appointed as"
    departments ||--o{ org_positions : "has leaders"
    employees ||--o{ reporting_lines : "reports via"
    admins ||--o{ reporting_lines : "is manager in"
    employees ||--o{ employment_history : "timeline"
    designations ||--o{ designation_permission_presets : "suggests"
    permissions ||--o{ designation_permission_presets : "suggested"
    roles ||--o{ role_has_permissions : ""
    permissions ||--o{ role_has_permissions : ""
    admins ||--o{ model_has_roles : "holds"
    admins ||--o{ model_has_permissions : "extra"
    admins ||--o{ denied_permissions : "blocked from"
    permissions ||--o{ denied_permissions : ""

    admins {
        bigint id PK "existing"
        string name
        string email UK
        bool is_super_admin "existing: means MOTHER admin"
        bool full_access "existing, see 10.6"
        json permissions "existing keys, migrated (PRM-12)"
        string lead_role "existing, migrated (PRM-11)"
        json section_roles "existing, see 10.6"
    }
    employees {
        ulid id PK
        bigint admin_id FK "one employee per staff login"
        string employee_code UK
        ulid designation_id FK
        string employment_type "TBD (Tier 1 HR)"
        date joined_on
        date left_on "null while employed"
        string status "active, on_leave, left"
        text nid "encrypted"
        text date_of_birth "encrypted"
        text bank_details "encrypted"
    }
    departments {
        ulid id PK
        string name UK
        string kind "production or support (ORG-16)"
        bool has_team_leaders "ORG-13: TL layer optional"
        bool is_active
    }
    designations {
        ulid id PK
        string name UK "e.g. Senior Video Editor"
    }
    employee_departments {
        ulid id PK
        ulid employee_id FK
        ulid department_id FK
        bool is_home "TBD (ORG-08 follow-up)"
        date from_date
        date to_date
    }
    org_positions {
        ulid id PK
        bigint admin_id FK
        ulid department_id FK
        string position "department_manager, deputy, team_leader"
        date from_date
        date to_date
        bigint appointed_by "Super Admin or mother (ORG-10)"
    }
    reporting_lines {
        ulid id PK
        ulid employee_id FK
        bigint manager_admin_id FK
        string kind "primary or secondary (ORG-15)"
        date from_date
        date to_date
    }
    employment_history {
        ulid id PK
        ulid employee_id FK
        date effective_from
        ulid designation_id
        ulid department_id
        text salary "encrypted (HR-15)"
        string reason
    }
    roles {
        bigint id PK "spatie (PRM-01)"
        string name "e.g. super-admin, hr, finance"
        string guard_name "admin"
    }
    permissions {
        bigint id PK "spatie"
        string name "scope in name (PRM-05)"
        string guard_name "admin"
    }
    role_has_permissions {
        bigint role_id FK
        bigint permission_id FK
    }
    model_has_roles {
        bigint role_id FK
        bigint model_id FK "admins.id"
    }
    model_has_permissions {
        bigint permission_id FK
        bigint model_id FK "admins.id (individual extras)"
    }
    denied_permissions {
        ulid id PK
        bigint admin_id FK
        bigint permission_id FK
        string reason "PRM-04: checked first"
    }
    designation_permission_presets {
        ulid designation_id FK
        bigint permission_id FK "PRM-02: pre-ticked only"
    }
```

Notes:

- **Departments are flat** (ORG-14). There are **no team records** (ORG-09): "my team" means the people whose `reporting_lines` point at me.
- **Team Leader and Department Manager are positions, not designations** (ORG-07). How many managers a department has is set per department (ORG-11), so `org_positions` allows several rows, including a `deputy`. How approvals pick between several managers is **TBD (ORG-11 follow-up)**.
- **One person can manage several departments** (ORG-12): several `org_positions` rows.
- **Project Manager is not here**: it is an assignment on a project (ORG-17), stored in the main database.
- **Rehiring creates a new employee record** (HR-14). Whether it also creates a new login is **TBD**. A link from the new record to the old one is not drawn (see the note on HR-14 in the workbook).
- `employment_history` keeps the dated timeline of position, department and salary (HR-15).
- `roles`, `permissions` and the `model_has_*` tables are the standard spatie/laravel-permission tables, placed on the **admin** connection with the `admin` guard. That this works on a non-default connection must be proven in a short spike first (PRM-01 note) [DC-2].

### 10.3.2 Main database: clients, settings, files, numbering

```mermaid
erDiagram
    users ||--|| client_companies : "one login per client"
    industries ||--o{ client_companies : "classifies"
    client_companies ||--o{ files : "owns (client files)"
    settings ||--o{ setting_changes : "history"

    users {
        bigint id PK "existing client login"
        string email UK
    }
    client_companies {
        ulid id PK
        bigint user_id FK "unique: one login per client (PRM-14)"
        string type "individual or company (CLI-01)"
        string name
        string establishment_year
        string phone
        text address
        ulid industry_id FK
        ulid trade_license_file_id FK "nullable"
        text description
        string status "pending, approved, rejected, suspended"
        bigint approved_by_staff_id "admin DB, no FK"
        string approved_by_staff_name "snapshot"
        string billing_email "optional (CLI-03)"
        json feature_switches "blueprint 5: tracking, files, billing, Remove Ads"
    }
    industries {
        ulid id PK
        string name UK "admin-managed list"
    }
    settings {
        ulid id PK
        string key UK "e.g. attendance.lateness_grace_minutes"
        json value
        string module
        string value_type
    }
    setting_changes {
        ulid id PK
        ulid setting_id FK
        json old_value
        json new_value
        bigint changed_by_staff_id
        string reason
        timestamp changed_at
    }
    files {
        ulid id PK
        ulid client_company_id "null for internal files"
        string disk "local (ARC-10)"
        string path
        string original_name
        bigint size_bytes "up to ~2 GB (ARC-08)"
        string checksum
        string purpose "brief, reference, deliverable, document"
    }
    upload_sessions {
        ulid id PK "resumable chunked uploads (ARC-08)"
        bigint expected_bytes
        bigint received_bytes
        string status
    }
    number_sequences {
        string key PK "e.g. service_order, invoice, quotation"
        string prefix
        bigint next_value
    }
```

Notes:

- **One login per client** is drawn as `client_companies.user_id` **unique**. If management keeps the blueprint's several logins per company, the unique rule is removed and a `client_company_members` table is added; nothing else moves [DC-3].
- `client_companies.status` drives the blueprint's pending-approval state. Instant checkout does **not** require approval (CLI-13).
- Settings live in the **main** database only; admin-database modules read them through one service [DC-4].
- Today's checkout uploads (`checkout_metadata.attachment_paths`) are left as they are; new modules use `files` [DC-5]. Raw working files are **TBD (ARC-09)**.

### 10.3.3 Governance engine, one copy per database

The same five tables exist **in the main database and in the admin database** (AUD-01, AUD-02), so a record and its history, approvals, versions and bin entry never cross a database boundary. One search screen reads both audit tables.

```mermaid
erDiagram
    approval_requests ||--o{ approval_steps : "has steps"
    approval_steps ||--o{ approval_decisions : "decided by"

    audit_events {
        ulid id PK
        string actor_type "staff, client, system, ai"
        bigint actor_id
        string actor_name "snapshot"
        bigint acting_for_staff_id "substitute approver (decision #7)"
        string action "created, updated, deleted, restored, approved, overridden"
        string record_type
        string record_id
        json before
        json after
        string reason "required for sensitive changes"
        timestamp occurred_at
    }
    approval_requests {
        ulid id PK
        string subject_type "leave, overtime, expense, extension..."
        string subject_id
        string workflow_key "chain definition in settings"
        bigint requested_by_staff_id
        string status "pending, approved, rejected, cancelled"
        int current_step
    }
    approval_steps {
        ulid id PK
        ulid approval_request_id FK
        int position
        string approver_rule "e.g. team_leader_of_requester"
        bigint resolved_approver_staff_id
        string status "pending, skipped, approved, rejected"
    }
    approval_decisions {
        ulid id PK
        ulid approval_step_id FK
        bigint decided_by_staff_id
        string decision "approve, reject, recommend"
        bigint acting_for_staff_id
        bool is_override "mother admin or another Super Admin (decision #3)"
        string reason
    }
    record_versions {
        ulid id PK
        string record_type
        string record_id
        int version
        json snapshot
        bigint created_by_staff_id
    }
    recycle_bin_items {
        ulid id PK
        string record_type
        string record_id
        string label
        bigint deleted_by_staff_id
        timestamp deleted_at
        timestamp purge_after "retention rule (decision #6)"
        bool protected "financial and legal records (risk R11)"
    }
    outbox_messages {
        ulid id PK "ARC-06"
        string target_database "main or admin"
        string kind
        json payload
        int attempts
        string status "pending, done, failed"
        timestamp next_attempt_at
    }
```

Notes:

- **No self-approval** (PRM-17): when a step resolves to the requester, it moves up a level. **The mother admin is never a normal approver** (ORG-02); the account only appears as an override in `approval_decisions.is_override`.
- A missing Team Leader layer is skipped (ORG-13): the step is recorded as `skipped`.
- Every soft-deleted business record keeps its own `deleted_at` (Laravel soft deletes); `recycle_bin_items` is the list the admin sees and restores from.

## 10.4 Modules, outlined

Each line is a table. Unless noted, tables are in the **main** database, use ULID ids, are audited, soft-deleted and carry `client_company_id` when client-owned.

### Client-facing (Section 1)

| Module | Tables | Key links and rules |
| --- | --- | --- |
| **M4 Catalogue** | `catalogue_services`, `service_forms`, `service_form_versions`, `form_fields`, `form_field_options`, `form_field_rules`, `category_departments`, `service_order_drafts` | Two levels: `categories` → `catalogue_services` (CAT-03). Forms are versioned; a draft or order keeps its `service_form_version_id` (CAT-06). Department per category in a **new link table**, so `categories` is not altered (CAT-04) [DC-6]. Drafts expire after 30 days. English only (CAT-11) [DC-7]. Instant-checkout plans stay on `portfolio_sub_categories` (CAT-02) |
| **M5 Quotations and orders** | `quotations`, `quotation_versions`, `quotation_lines`, `service_orders`, `service_order_items`, `service_order_payments` | A quotation version is append-only. Approval creates a `service_order` in one transaction. `service_orders.source` = quotation, instant_checkout (CLI-14) or offer (**TBD EXI-03 follow-up**). `service_order_payments` links to existing `transactions` without changing them [DC-8]. Money as decimal + `currency_code` (QUO-06) |
| **M5 Recurring work** | `service_contracts`, `contract_cycles` | For services an admin marks as recurring (QUO-23); each cycle creates the month's work and invoice |
| **M3 Project room** | `project_rooms`, `room_channels`, `room_threads`, `room_messages`, `room_message_reads` | One room per master project (COM-13); channels `client` and `internal`, and clients can never read `internal` (COM-14); threads per sub-project |
| **M1, M2** | covered by `client_companies`, `industries` (10.3.2); portfolio search adds keywords and client-name fields to portfolios, **TBD (Tier 1 POR)** | |

### Agency Operations (Section 2)

| Module | Tables | Key links and rules |
| --- | --- | --- |
| **M6 Projects** | `projects`, `sub_projects`, `milestones`, `project_tasks`, `task_assignees`, `task_checklist_items`, `task_dependencies`, `assignment_history`, `deadline_changes`, `extension_requests`, `time_entries`, `project_statuses` | `projects.client_company_id` and `service_order_id` are **nullable** for internal projects (PRJ-03). One sub-project per sub-service (PRJ-01), routed to a department (admin DB id + snapshot). PM is `projects.pm_staff_id` (ORG-17). Several assignees per task (PRJ-04). Checklists, not sub-tasks (PRJ-05). `time_entries.method` = timer, timesheet or corrected (PRJ-06). `project_statuses` maps each admin-defined status to an optional system meaning such as `delivered` (PRJ-02) |
| **M7 Templates** | `service_templates`, `project_templates`, `project_template_items`, `template_versions`, `template_tasks`, `template_milestones` | Service templates combine into project templates (TPL-01). Projects keep the template version they started from |
| **M8 HR documents** (admin DB) | `reference_codes`, `joining_letters`, `joining_letter_versions`, `employment_documents`, `offboarding_cases`, `offboarding_steps` | Letters are versioned; offboarding uses the approval engine |
| **M9 Attendance and leave** (admin DB) | `work_calendars`, `holidays`, `shifts`, `attendance_days`, `attendance_events`, `leave_types`, `leave_balances`, `leave_requests`, `overtime_requests` | Login, break and logout events. Meal Management keeps its own `meal_holidays` (problem P9, **TBD ATT-28**) |
| **M10 Performance** (admin DB) | `evaluation_cycles`, `evaluation_criteria`, `evaluations`, `evaluation_scores`, `evaluation_appeals`, `ranking_snapshots` | Criteria and weights are admin settings (owner decision #5); TL 60 % / DM 40 % |
| **M18 Internal chat** | `staff_conversations`, `staff_conversation_members`, `staff_messages`, `announcements`, `announcement_targets` | Main database, next to the other chat tables [DC-9] |

### Management & Administration (Section 3)

| Module | Tables | Key links and rules |
| --- | --- | --- |
| **M12 Finance, full accounting** | `ledger_accounts`, `journal_entries`, `journal_lines`, `fiscal_periods`, `budgets`, `budget_lines`, `expenses`, `expense_receipts`, `revenue_allocations` | Full double-entry books in the **main** database (FIN-01, FIN-02). Payroll posts **one summary entry per department**, so individual salaries never leave the admin database. Reporting currency is a locked setting (QUO-07) |
| **M19 Payroll** (admin DB) | `salary_structures`, `salary_components`, `payroll_runs`, `payslips`, `payslip_lines`, `payout_records`, `final_settlements` | Salary values encrypted (SEC-12). Payouts entered by hand (Q9) |
| **M20 Billing** | `invoices`, `invoice_lines`, `payment_schedules`, `payment_schedule_items`, `credit_notes`, `refunds`, `collection_actions` | Invoices link to `service_orders`; online payments still arrive through existing `transactions` |
| **M13 Meetings** | `meetings`, `meeting_participants`, `meeting_notes`, `action_items` | Participants can be staff (id + snapshot) or the client |
| **M14 Automation and AI** | `automation_rules`, `automation_runs`, `ai_interactions` | Every AI draft and recommendation is logged; high-impact actions wait for approval |
| **M11 Control center** | `announcements` (shared with M18), `dashboard_layouts`, `emergency_switches` (as settings), `staff_sessions` view over Redis sessions | View As is logged as `audit_events` |
| **M15, M21** | the governance engine in 10.3.3 | |

## 10.5 Cross-database references

| From (main) | To (admin) | Stored as |
| --- | --- | --- |
| `projects.pm_staff_id`, `task_assignees.staff_id`, `*_by_staff_id` everywhere | `admins.id` | id + name snapshot; nightly integrity check (risk R3) |
| `sub_projects.department_id`, `category_departments.department_id` | `departments.id` | id + name snapshot |
| Payroll summary in `journal_entries` | `payroll_runs.id` | id only; posted through the outbox (ARC-06) |
| `time_entries` (main) feed capacity and performance (admin) | | Read by services, never joined in SQL |

## 10.6 Effects on existing code (no change yet)

These are what the drawing implies for today's code once building starts. Each one will be raised before it is done.

1. **Two meanings of "Super Admin".** In code, `admins.is_super_admin` means **the mother admin**, and `isMotherAdmin()` checks it. The new blueprint **Super Admin** (ORG-01) becomes a spatie role named `super-admin`. The column keeps its meaning, but its name will confuse developers; renaming it is a separate, later decision [DC-10].
2. **Today's `full_access` admins become Super Admins** (draft answer Q-P1, so they gain access), and section roles become role bundles with identical access (see [11-permission-matrix-draft.md](11-permission-matrix-draft.md), 11.6).
3. **The session security stamp** (`EnsureAdminSessionIsCurrent`) must include roles, extra permissions and denied permissions, or permission changes stop logging people out.
4. **`TaskGenerator`** after a payment would create a `service_order` and project instead of a `tasks` row (CLI-14). The SSLCommerz handlers stay untouched.
5. **The Admins screen** (`users` key) loses the ability to manage permissions for anyone except Super Admins and the mother admin (PRM-06).

## 10.7 Draft design choices needing review

Reviewed one by one by Rashed on 2026-12-01; the answers are **proposals pending management and tech-lead confirmation**, like the Tier 0 answers.

| # | Choice made while drawing | Why | Alternative | Draft answer (2026-12-01) |
| --- | --- | --- | --- | --- |
| DC-1 | New project tasks table is `project_tasks` | `tasks` already exists (today's post-payment item) | Rename the old table instead (touches existing code) | Kept as drafted |
| DC-2 | spatie tables on the admin connection | Staff live there (D1) | Put them in the main database and reference staff ids | Kept as drafted |
| DC-3 | `client_companies` is separate from `users`, linked one-to-one | If the owner keeps several logins per company, only a members table is added | Put company fields directly on `users` | Kept as drafted |
| DC-4 | Settings only in the main database | One store, one history (ARC-18) | A settings table in each database | Kept as drafted |
| DC-5 | New `files` table; existing checkout uploads untouched | No change to the checkout pipeline | Migrate existing uploads into `files` | Kept as drafted |
| DC-6 | Department per category in a new `category_departments` table | Leaves `categories` (marketing pages, caches) untouched | Add a column to `categories` | Kept as drafted |
| DC-7 | Text columns are plain strings (English only) | UX-01, CAT-11 | Translatable JSON columns now, to avoid rework later | English only for now; **storage format left to the tech leads** (plain text vs translatable) |
| DC-8 | `service_order_payments` link table | No change to `orders`/`transactions` (risk R5) | Add `service_order_id` to `transactions` | Kept as drafted |
| DC-9 | Internal chat in the main database | Reuses Reverb and chat patterns; not salary data | Admin database | Kept as drafted |
| DC-10 | Keep the `is_super_admin` column name for now | Avoids touching Pulse/Health/Horizon gates now | Rename to `is_mother_admin` in Phase 1 | Kept as drafted |
| DC-11 | Decimal precision: `decimal(15,2)` for amounts, `decimal(18,6)` for exchange rates | Enough for BDT and USD; exact | Other precision | Kept as drafted |
