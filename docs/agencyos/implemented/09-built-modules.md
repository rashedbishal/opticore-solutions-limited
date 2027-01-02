# 9. What has been built (December 2026)

A map for whoever maintains this next. Almost all of it was written quickly, without new tests and
without being run end to end: check it before deploying. Progress by module is in
[../16-progress-report.md](../16-progress-report.md).

## Where things are

| Area | Admin panel | Staff portal / client | Main code |
| --- | --- | --- | --- |
| Client companies | `/admin/companies` | registration | `Support/Clients` |
| Orders, quotations | order requests, quotations, `/admin/service-orders` | `/order-drafts`, `/quotations` | `Support/Orders`, `Support/Quotations` |
| Billing, online invoice payment | `/admin/invoices` | `/invoices`, `/invoice-pay/*` | `Support/Invoicing` (never touches the SSLCommerz library) |
| Projects, files, rooms, templates | `/admin/projects` | `/projects`, `/staff/tasks`, `/staff/rooms` | `Support/Projects` |
| Employees, leaving, HR letters | `/admin/employees` | `/staff` | `Support/Staff` |
| Attendance, leave, holidays | `/admin/attendance` | `/staff/attendance`, `/staff/leave` | `Support/Attendance`, `Support/Leave` |
| Evaluations | `/admin/evaluations` | `/staff/evaluations` | `Support/Performance` |
| Payroll | `/admin/payroll` | `/staff/payslips` | `Support/Payroll` |
| Expenses, vendors, petty cash, books, bank | `/admin/expenses`, `/admin/accounting` | `/staff/expenses` | `Support/Finance` |
| Meetings, chat, alerts, announcements | `/admin/announcements`, `/admin/staff-chat` | `/staff/meetings`, `/staff/chat`, `/staff/alerts` | `Support/Meetings`, `Support/Chat` |
| AI assistant, automation | `/admin/ai-assistant`, `/admin/automation` | client chat | `Support/Ai`, `Support/Automation` |
| Oversight | `/admin/agency-overview`, `/admin/change-history`, `/admin/emergency` | | `Support/Management` |

## Rules worth knowing

- Staff data lives in the `admin` database, business data in the main one. Approval requests are stored
  beside their subject, so read admin-side ones with `ApprovalRequest::on('admin')`.
- Defaults live in `config/*.php`; the numbers an admin may change are listed in
  `Support/AgencySettings::FIELDS`.
- The AI assistant is off until a Super Admin switches it on, after the terms tell clients that chat text
  goes to the AI provider.
- Internal project room messages are filtered in `Support/Projects/ProjectRoom`; client queries must go
  through it.

## Scheduled jobs (Asia/Dhaka)

`bootstrap/app.php` registers them; production needs the one-minute `schedule:run` cron entry.
Order and quotation expiry, invoice reminders, attendance closing, project, HR, meeting and approval
reminders, staff digests, book posting and automation rules. (The nightly backup was removed in December 2026 at the owner's request.)

## Settings needed before use

| Setting | For |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | the AI assistant |
| SSLCommerz credentials (existing) | paying invoices online; try success, fail and cancel in the sandbox |

## Locked out by two-step sign-in

`php artisan admin:reset-two-factor someone@example.com` (add `--stop-requiring` if it was being demanded of everyone).

## Added 2026-12-13 to 2026-12-14

| Module | Screens | Code |
| --- | --- | --- |
| Roles and permissions | `/admin/roles` (mother admin) | `spatie/laravel-permission` on the admin database; `Permissions/PermissionCatalogue`, `AdminPermissions::scoped()` |
| Accountant sign-off | Accounting → Review | `Finance/AccountantSignOff`, year-close gate (`accounting.require_signoff`) |
| Project milestones | Project page, template editor, client project page | `Projects/Milestones`, `project_milestones`, `project_template_milestones` |
| Date history | Project page, staff task list | `Projects/Deadlines`, `deadline_changes` (every move of a project or task date) |
| Reassignment history | Project page | `Projects/Assignments`, `assignment_changes` (tasks and Project Manager) |
| Recovery plans | Project page | `Projects/RecoveryPlans`, approval type `project_recovery` |
| Task priority | Project page, staff tasks | `project_tasks.priority`; extra timings in `config/projects.php` and Agency settings |
| Revenue shares | Project page (accounting access) | `Finance/RevenueAllocations`, versioned; used by `ProfitBreakdown` |
| Leave in whole days | Admin leave settings, staff leave | Half-day and hourly leave were removed on 2027-01-02: allowances, requests and balances are whole days (`leave_entitlements.days`, `leave_requests.days` integers); migration `make_leave_days_whole` |
| Announcements | Admin announcements, staff page, client dashboard | `Announcements`: all, department, several departments, people, Team Leaders, clients |
| Several services per order | Client draft page; Agency settings → Ordering | `orders.multi_service`, `order_drafts.parent_draft_id`, `order_request_items` |
| Quotation sections | Quotation editor, client page, PDF | scope, assumptions, exclusions, deliverables, revisions on `quotation_versions` |
| Pauses | Emergency controls | `EmergencyControls::REGISTRATION_PAUSED`, `ORDERS_PAUSED` (web and API) |
| Year-end winners | Evaluations page | `department_year_winners` |
| Automation triggers | Automation | four more in `Automation::TRIGGERS` |
| Message search | Project room, staff chat, chat archive | `room_q` and `chat_q` query strings |
| Trade licence | Registration, client profile, companies list | `Company::trade_licence_path`, private disk |
| HR profile sections | Staff profile, employee form | qualifications, software skills, portfolio links (changes approved by HR) |
| Letter versions | HR paperwork | `employee_documents.version`, `document_template_id` |
| Mobile JSON API v1 | `routes/api.php` | staff: attendance, tasks, announcements, leave, expenses, meetings, chat, documents; client: ordering drafts, project review |

