# 2. What Opticore already has

Opticore today is a **marketing site + customer-support/checkout portal + admin CMS**, plus two large internal tools the blueprint never mentions (a Leads CRM and Meal Management). It has almost none of the agency-operations half (employees, departments, projects, HR, payroll, finance). Audit date 2026-11-24, from the repo at commit `aa8d7ea`.

**Stack decision first.** The PDF's Next.js/Prisma stack is labelled *proposed, not final* (§2, §1 baseline table). Opticore runs Laravel 13 + Inertia + React 19 on three Postgres databases with Redis, Reverb, Horizon and a working CI/CD pipeline. This plan builds AgencyOS **inside the existing Laravel app**, not a second system.

| Area | What exists (verified in code) | Where |
| --- | --- | --- |
| Public website + CMS | Home, About, Careers, Contact, FAQ, Blog, Portfolio, per-service marketing pages, sitemap, SEO fields, newsletter double opt-in. Admin CRUD for categories, sub-categories, portfolios, blogs, FAQs, brands, testimonials, site settings. | `HomeController`, `Category`, `Portfolio`, `Admin/*Controller` |
| Client accounts | Individual `User` (no company): email + password, link-based email verification, Google/Facebook login, profile, notification preferences, soft-delete self-removal. | `User`, `Auth/*` |
| Staff accounts | `Admin` in a separate DB: mother admin, `full_access` flag, 21 permission keys, forced logout when access changes. Plus `lead_role` (Agent/Manager). | `Admin`, `AdminPermissions` |
| Customer chat | One `Conversation` per user (unique `user_id`), live over Reverb, attachments, read receipts, admin online ping. | `Conversation`, `Message` |
| AI chatbot | Anonymous Gemini FAQ widget with hard-coded knowledge; separate from customer chat; no handover. | `ChatController`, `ChatSession` |
| Quotes (partial) | Admin builds an `Offer` with line price and milestones inside a conversation; client accepts/declines by signed token. Single version, no pricing engine. | `Offer`, `OfferMilestone` |
| Checkout & payments | Fixed-plan checkout on sub-categories, SSLCommerz + Google Pay, pending-order resolver, `Order` + `Transaction`, invoice PDF with QR, race-safe callbacks. | `CheckoutController`, `SslCommerz*`, `InvoicePdfBuilder` |
| Work tracking (flat) | `Task` per paid order: client, category, name, date, state (pending / in progress / delivered), notes, attachments; client review after delivery. | `Task`, `TaskGenerator`, `ClientReview` |
| Leads CRM (not in blueprint) | Leads from Facebook, Instagram, WhatsApp, email, contact form; pipeline board, deals, lead tasks with due times, tags, custom fields, scoring, duplicates/merge, import, reports, consent, WhatsApp calling in browser and Android app, alert bell, web push + FCM. 35 models under `app/Leads`. | `app/Leads/*`, `Admin/Leads/*` |
| Meal Management (not in blueprint) | Internal lunch program in its own `meal` DB: daily accept/decline window, holidays, Excel report, live roster. Only staff-facing feature today. | `Meal*`, `MealScheduleService` |
| Careers | Public job listings and applications with résumé upload; staff download. Recruiting only, no hiring-to-employee flow. | `JobListing`, `JobApplication` |
| Real-time & notifications | Reverb private channels per admin section; `notifications` table and web-push for lead alerts; `UserPresenceUpdated` (customer online dot). | `routes/channels.php`, `app/Leads/Notifications` |
| Platform & ops | Redis cache/session/queue, Horizon, Pulse, Health, Sentry, argon2id-only hashing, strict CSP, named rate limiters, 3-DB backup, atomic deploy with rollback, 106 PHP test files plus Vitest and Playwright. | `bootstrap/app.php`, `scripts/deploy` |

## Confirmed absent (searched the code)

No company/tenant model · no email or phone OTP · no 2FA or session management · no departments, designations or employee records · no project/sub-project/milestone hierarchy · no task assignee, deadline or dependency · no templates · no attendance, leave, overtime, payroll · no performance evaluation · no expense/budget/revenue allocation · no general audit log, versioning or recycle bin (only `LeadDeletionAudit` and per-feature status logs; soft delete exists on `User` only) · no Bengali/i18n · no voice recording or transcription · no meetings/calendar for clients or staff · no approval engine · no automation-rule engine.
