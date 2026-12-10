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
reminders, staff digests, book posting, automation rules and the nightly backup.

## Settings needed before use

| Setting | For |
| --- | --- |
| `BACKUP_COPY_DISK` | a second copy of the nightly backup, off this server |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | the AI assistant |
| SSLCommerz credentials (existing) | paying invoices online; try success, fail and cancel in the sandbox |

## Locked out by two-step sign-in

`php artisan admin:reset-two-factor someone@example.com` (add `--stop-requiring` if it was being demanded of everyone).
