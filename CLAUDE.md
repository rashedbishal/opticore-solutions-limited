# CLAUDE.md

**Start of every session (binding):** read `docs/frontend-redesign/SESSION.md` first. It holds the current status with
estimates, and says to open the session by asking the project lead, as a multiple-choice question, which work this
session is for (manual testing, automated testing, bug fixing, development), and, in testing mode, to end every
response with the progress (how many tests of how many are done).

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Laravel 13 + Inertia v3 + React 19 marketing site and client portal for Opticore Solutions, with an admin CMS (grouped into eight sections), a Lead Management CRM (Meta/WhatsApp/email intake, WhatsApp calling), a real-time customer support chat (Reverb broadcasting), an offer/checkout flow with SSLCommerz (incl. Google Pay), and a public FAQ chat widget. It also has a staff (employee) portal and agency operations: projects, orders, quotations, invoicing, payroll, HR and finance.

## Commands

### Backend (PHP)
- `composer setup` — first-time bootstrap: `composer install`, copy `.env.example` → `.env`, `key:generate`, `migrate --force`, `npm install`, `npm run build`.
- `composer dev` — runs together: `php artisan serve` (on `0.0.0.0:8000`), `npm run dev` (Vite), `reverb:start`, `queue:work --queue=high,default,low`, `schedule:work` (needed for any `withSchedule()` entry to fire locally) and `pail`. It uses a plain queue worker, not Horizon; the worker does not reload code, so restart it after changing a job.
- `php artisan test --compact` — run the Pest/PHPUnit suite. Filter with `--filter=testName`.
- `composer test` — clears config cache, runs `pint --test`, then the full test suite (used in CI-like checks).
- `composer lint` / `composer lint:check` — Pint formatting (fix / check-only).
- `vendor/bin/pint --dirty --format agent` — format only changed PHP files; run this after any PHP edit before finishing.
- `composer analyse` (`vendor/bin/phpstan analyse --no-progress`) — Larastan static analysis, config in `phpstan.neon` (level 5, paths `app`/`bootstrap`/`config`/`database`/`routes`, pre-existing findings suppressed via `phpstan-baseline.neon`). Level 5 is deliberate — see the comment in `phpstan.neon` before raising it.
- `composer audit` — Composer dependency vulnerability scan; blocking in CI.
- `php artisan test --compact -c phpunit.pgsql.xml` — run tests against the alternate local-environment config (different DB names/`APP_ENV`) instead of the default `phpunit.xml`. GitHub Actions CI uses the default `phpunit.xml`, not this one.
- `BROADCAST_CONNECTION` is `log` in `.env.example`; for real-time chat and notifications locally, set it to `reverb` and fill in the `REVERB_*`/`VITE_REVERB_*` vars.

### Frontend (JS/TS)
- `npm run dev` — Vite dev server. `npm run build` / `npm run build:ssr` — production build.
- `npm run lint` / `npm run lint:check` — ESLint (fix / check-only).
- `npm run format` / `npm run format:check` — Prettier.
- `npm run types:check` — TypeScript, no emit.
- `npm run test` — Vitest unit tests (jsdom, config lives in the `test` block of `vite.config.ts`, setup in `resources/js/test-setup.js`; watch mode by default — use `npx vitest run <path>` for a single one-shot file). `npm run test:frontend` — the numbered frontend tests in `e2e/frontend/` (see `docs/frontend-redesign/testing/README.md`). `npm run test:e2e` — the older Playwright specs in `e2e/` (single spec: `npx playwright test e2e/01-admin-login.spec.ts`).
- `npm run perf:bundle-check` — fails the build if JS bundle size regresses (see `scripts/perf/check-bundle-size.mjs`).
- `php artisan wayfinder:generate` — regenerate typed route/controller helpers in `resources/js/actions` and `resources/js/routes` after changing controllers or `routes/web.php`.

### Load testing (k6)
`load-testing/` (see its `README.md`) has k6 scripts run manually/out-of-band, not part of `composer ci:check` or GitHub Actions CI: `checkout-browse.js`, `order-creation.js`, and `callback-race.js` (specifically exercises the SSLCommerz `success()`/`ipn()` race in `docs/architecture/payments.md`), with shared auth helpers in `load-testing/lib/auth.js`.

### Combined CI check
- `composer ci:check` — regenerates Wayfinder, then runs `npm run lint:check` (ESLint), `npm run format:check`, `npm run types:check`, `analyse` (Larastan), and `composer test` (which is where Pint's check runs). Run this (or the equivalent individual commands) before considering backend+frontend work done.
- GitHub Actions CI (`ci.yml`) additionally runs `npm run build:ssr`, `npm run perf:bundle-check`, `composer audit` (blocking), and `npm audit --audit-level=high` (advisory, `continue-on-error`) — make sure the blocking ones pass locally before pushing to `main`.
- A Husky pre-commit hook runs Prettier on staged JS/TS files.

## Architecture

### Dual-database auth: `web` vs `admin`
There are two completely separate user systems backed by two separate Postgres databases:
- **`User`** (`app/Models/User.php`) — site customers/clients, default `pgsql` connection, `auth:web` guard, soft-deletes.
- **`Admin`** (`app/Models/Admin.php`) — CMS staff, **separate `admin` DB connection** (`config/database.php` `'admin'` connection, env `DB_ADMIN_*`), `auth:admin` guard.

Several routes intentionally accept either guard (`auth:web,admin`) — e.g. offer viewing and chat attachment downloads — because both customers and staff can legitimately hit them.

### Social login (Laravel Socialite)
`Auth/SocialController` (`GET /auth/{provider}/redirect` and `/auth/{provider}/callback`, both `guest`-only) supports `google` and `facebook` against a hard-coded allowlist in `supportedProviders()`. On callback it links to `User` (`web` guard) by provider-specific column first (`google_id`/`facebook_id`), then falls back to a lowercased email match; new users get an unusable random password (`Hash::make(Str::random(24))`) and are auto-verified. **Account-takeover guard**: if the email-match fallback finds an account with an *unverified* email, the login is rejected outright rather than silently linking the social identity — an attacker could otherwise pre-register an unverified account with a victim's email and hijack it via social login. Soft-deleted users (self-deleted via `ProfileController::deleteAccount`, which mangles the live `email` column) are restored on a successful match, including their `original_email`.

### Staff portal (`/staff`)
The employee portal is a second front door for the same `Admin` accounts (`admin` guard): its own sign-in (which also records attendance), controllers in `Controllers/Staff/`, pages in `pages/Staff/`. Routes sit under `auth:admin` + `admin.session` but **not** `admin.permission`, so each controller must enforce its own access. `ViewAsEmployee` lets a Super Admin view someone's portal read-only, limited to the pages listed in it; `screen/*` (password re-confirm, screen lock, sessions, recycle bin) and `two-factor/*` serve both front doors.

### Business modules (`app/Support/<Area>/`)
Domain logic for projects, finance, invoicing, quotations, orders, leave, attendance, payroll, performance, approvals, meetings, clients/tenancy, security and similar lives in services under `app/Support/<Area>/`. Controllers (admin, staff, client, `/api/v1`) call them; put new rules there rather than in a controller.

### Cross-cutting web middleware
Appended to every web request in `bootstrap/app.php`: `ScanUploads` (virus scan when `CLAMAV_PATH` is set; production uses ClamAV's `/usr/bin/clamdscan` with `--stream`, never `--fdpass`, which fails inside PHP-FPM's sandbox; a scanner that cannot answer refuses the upload, and files over clamd's 25 MB limit pass unscanned), `GuardStaffSession` (screen lock, password re-confirmation and required action reasons for routes listed in `config/security.php` or `ActionReasons`, export audit), `EnforceEmergencyControls` (mother admin's kill switches and per-company client features, matched by **path**, so add new client paths there) and `EnsureClientCompanyIsActive`.

### Queues
Three queues, served in order: `high` (payment invoice email, call pushes), `default`, `low` (bulk mail, imports, media conversion). Pick one with `onQueue()` in new jobs. Horizon's worker timeout is 60 s.

### Meal Management CMS
Office lunch program under `/admin/meal-management`, `meal_*` tables in the main database (it used to have its own database, moved in December 2026); never join its tables against `User`/`Admin`/business tables. `MealScheduleService` is the single source of truth for whether selection is open (don't reimplement the window check), and `MealClock` holds the timezone. Details: [`docs/architecture/meal-management.md`](docs/architecture/meal-management.md).

### Admin permission system
`app/Support/AdminPermissions.php` is the **single source of truth** for grantable CMS sections. Each `key` must simultaneously match:
1. the route-name segment after `admin.` (e.g. `admin.blogs.index` → `blogs`),
2. the `key` in `NAV_ITEMS` in `resources/js/components/Layout/AdminLayout.tsx`,
3. the whitelist used by the `admin.permission` middleware (`EnsureAdminHasPermission`),
4. a module `key` in `app/Support/AdminSections.php` (see below), so it shows up on a section page and in the grouped sidebar.

**Roles and permissions (PRM-01…PRM-12).** The `spatie/laravel-permission` package keeps roles and permissions in the **admin database** (`App\Models\Role`/`Permission`, guard `admin`; `PermissionCatalogue::ensure()` creates one permission per module key plus the scoped ones, and one empty "section role" per CMS section). `Admin::canAccess($key)` reads the permissions a person holds through their roles and directly. `module_permissions` and `section_roles` are no longer columns: they are compatible names on the `Admin` model (writing them stores permissions / section roles in the package; reading them returns what the person holds). People get **roles** (named bundles, made on `/admin/roles`, mother admin only) plus **extra permissions**; there is deliberately no way to remove one permission from one person (give a different role). Scope is part of the name (`leave.approve.team` / `.all`, see `AdminPermissions::scoped()` and `Admin::scopeFor()`); `ApprovalEngine` honours them for leave and expenses.

Route-name keys that are **not** `AdminPermissions` entries are special-cased in `EnsureAdminHasPermission`: `leads` (any lead role, via `Admin::canUseLeads()`), and `lead-settings` / `storage-cleanup` / `application-log` / `emergency` / `roles` (mother admin only).

**CMS sections.** `AdminSections` groups every module into eight sections (`overview`, `people-structure`, `production`, `governance`, `communication`, `website`, `operations-control`, `intelligence`; decision SA-21 set the first seven, and the `website` section was added afterwards on request so everything that edits the public website sits in one place: blogs, FAQs, brands, review control, services, categories, sub categories and the `website-settings` screen for contact details, addresses and social links). `overview` is added to anyone who holds any other section, since it carries the dashboard. It only *groups*: module access is still decided by permission keys, lead role and mother-admin gates (`AdminSections::canUseModule()`). Admins also get per-section roles (`admins.section_roles` JSON column); `rolesFor()` falls back to deriving roles from existing permissions so pre-sections accounts keep working. `/admin` renders the section cards (`Admin/Home.tsx`), `/admin/sections/{key}` a section page (`Admin/Section.tsx`, `SectionController`), and the dashboard now lives at `/admin/dashboard`. The list is shared to every admin page as the `adminSections` Inertia prop. `planned` entries are greyed-out placeholders for unbuilt plan modules (M1–M21) and grant nothing.

`Admin::canAccess($key)` returns true for the mother admin (`is_super_admin`) or `full_access` admins, otherwise checks the permissions the person holds through their roles and directly (see above). The mother admin (`Admin::motherAdmin()`) is the immutable master account used to gate destructive actions, and is exempt from session invalidation.

`EnsureAdminSessionIsCurrent` (alias `admin.session`) force-logs-out a non-mother admin mid-session if their `securityStamp()` (hash of password + `full_access` + the permissions they hold, plus `lead_role`, section roles and named roles once set) no longer matches what was stamped into the session at login — i.e. if the mother admin changes their access while they're logged in.

Routes under `admin.permission` derive the required key from the route name automatically; routes that don't follow the `admin.<key>.*` convention (e.g. `offer.update`) check `Admin::canAccess()` explicitly inside the controller instead.

### Lead Management (`app/Leads/`)
Self-contained CRM with its own namespace, admin controllers (`Admin/Leads`, `Admin/LeadSettings`), pages and tests (`tests/Feature/Admin/Leads`). Covers Meta/WhatsApp/email intake, outbound messaging, WhatsApp calling and the Android calling app. Read [`docs/architecture/leads.md`](docs/architecture/leads.md) before changing it.
- Access is by `Admin::lead_role` (`agent`/`manager`), not permission keys. Query through `LeadAccess::visibleLeads()`, never `Lead` directly in admin code.
- Change leads through the `Actions/` classes, not by mutating models in controllers. Automatically-arrived leads pass through `LeadIntake::received()` exactly once; hand-created ones skip it.
- Lead commands live outside `app/Console/Commands`, so each must be listed in `withCommands()` in `bootstrap/app.php`.

### Storage clean-up
Mother-admin-only `/admin/storage-cleanup` (`app/Support/StorageCleanup/`): `UnusedFiles` + `ReferenceIndex` find files nothing references, `StorageRecycleBin` holds removals for 7 days, and the daily `CleanStorage` command purges certain leftovers and expired bin items.

### Real-time (Laravel Reverb)
`routes/channels.php` defines private/presence channels for per-user notifications (`App.Models.User.{id}`), customer↔admin conversations (`conversations.{id}`, dual-guard), and admin-only dashboards (`admin.conversations`, `admin.orders`, `admin.transactions`, `admin.tasks`, `admin.meal-management` — each gated by the matching `canAccess()` permission key). The `/broadcasting/auth` route promotes the `admin` guard to default when an admin is subscribing, so `Broadcast::auth()` resolves the right user; it's also CSRF-exempt because Pusher.js authorizes via JSON, not a form post. Use the `echo-development` / `echo-react-development` skills when touching any of this.

### Payments: SSLCommerz + Google Pay
`app/Library/SslCommerz/`, `SslCommerzPaymentController`, `GooglePayCheckoutController`, `InvoicePdfBuilder`. Read [`docs/architecture/payments.md`](docs/architecture/payments.md) before changing checkout or callbacks. Rules that are easy to break:
- `success()` (browser) and `ipn()` (webhook) race for the same order. Only the winner of the atomic claim in `claimOrderForProcessing()` runs side effects, and **both handlers must dispatch the same events and side effects**.
- A new gateway callback route must also be added to `PreventRequestsDuringMaintenance` (so deploys don't drop payments) and to the CSRF exceptions in `bootstrap/app.php`.
- Invoice PDFs render in the queued `SendPaymentInvoiceEmail` job and are cached (`cachedContent()`), never inline in a callback.

### Offers & customer conversations
Admins build line-itemed `Offer`s (with `OfferMilestone`s) inside a customer conversation thread (`Conversation`/`Message`); the client views/accepts/declines via a signed-token URL (`/offer/{token}`). Accepting an offer feeds the checkout/payment pipeline. `app/Events/` has granular broadcast events for offers, orders, transactions, tasks, and conversations — check for an existing event before adding ad hoc broadcasting.

### Categories CMS and the service pages
`Category` (`app/Models/Category.php`) is the single source of truth for the services shown on `/services` and `/services/{slug}` (`Category::startServices()`), edited from `Admin/CategoryController`; there's no separate marketing page per category any more (`/{slug}` redirects to `/services/{slug}`). `Category::configShape()` (cached 60 min, keyed by slug) replaced the old `config('portfolio.categories')` array and is read by most category-aware code (`HomeController`, `PageController`, `HireUsController`, `PortfolioController`, `Admin/OfferController`, `Admin/PortfolioController`, `Admin/PortfolioSubCategoryController`, `Admin/TaskController`, `Admin/OrderController`, `TaskGenerator`) — go through it rather than querying `Category` directly. `Category::servicePageLinks()` feeds the footer's service links via `HandleInertiaRequests`. `Admin/CategoryController` busts both caches (plus `home.featuredPortfolios`, `hire-us.subcategories`) on every write — update that list if you add another cache derived from category data. Don't confuse `Category` with `PortfolioSubCategory`, a separate model loosely linked only by a `category_slug` string column (no FK); `CategoryPortfolioItem` is the one with a real `category_id` FK to `Category`.

### Two unrelated "chat" systems — don't conflate them
- **`ChatSession`/`ChatMessage`** (`ChatController::handleChat`) is the public FAQ widget (fallback replies come from Groq, `GROQ_API_KEY`): anonymous, tied to a `chat_session_id` stored in the visitor's server-side session (never trusted from request input, so one browser can't write into another's session), not broadcast over Reverb.
- **`Conversation`/`Message`** (`ConversationController`, `Admin/CustomerConversationController`) is the authenticated customer↔admin support chat described above, broadcast live via Reverb.

### Newsletter subscriptions
`SubscriptionController` (public) exposes double opt-in subscribe/unsubscribe via signed confirmation links emailed to the address (`ConfirmSubscriptionMail`, `ConfirmUnsubscribeMail`) — a `Subscription` record isn't activated/removed until the link is clicked, not on the initial form POST. `Admin/SubscriptionController` lets staff browse subscribers and blast an offer or custom email to the list (`OfferMail`/`CustomMail`). All public subscription routes are throttled (`throttle:5,1`).

### Error pages
`bootstrap/app.php` intercepts HTTP exceptions for status codes `403, 404, 429, 500, 503` and renders them via Inertia through `resources/js/pages/Error.tsx` (`CmsError.tsx` for `/admin` and `/staff`) instead of Laravel's default error HTML, so the SPA never falls back to a full-page reload. `Error.tsx` opts out of the normal layout since shared layout data may be unavailable when an error fires.

### Security headers & rate limiting
`app/Http/Middleware/SecurityHeaders.php` sets a strict CSP in production only (disabled locally so Vite HMR over plain HTTP still works). It allowlists each third-party origin actually in use (Google Pay, SSLCommerz embedded checkout/3DS redirect, Google Fonts, the Reverb websocket, Google Maps) and computes a `sha256` hash of Inertia's inline `data-page` JSON payload per-response rather than using `'unsafe-inline'`. The CSP's `report-uri` posts violations to `CspReportController::store` (`POST /csp-report`, throttled `throttle:30,1`). Named rate limiters live in `app/Providers/AppServiceProvider.php::configureRateLimiters()` (`login`, `admin-login`, `register`, `password-reset`, `payment-callback`, `subscription`, `user-chat-*`, and the lead limiters `lead-webhooks`, `lead-call-actions`, `calling-app-pair`) — auth limiters deliberately cap by `email+ip` *and* by account-alone, so an attacker rotating source IPs can't get a fresh allowance against one target.

### Password hashing policy
`config/hashing.php` deliberately supports **argon2id only** — bcrypt is fully disabled (its options block is explicitly blanked, not omitted, since Laravel would otherwise silently re-merge the framework's bcrypt defaults) and `'verify' => true` rejects any non-argon2id hash outright rather than accepting it. This is enforceable only because `php artisan auth:force-password-reset` (`app/Console/Commands/ForcePasswordReset.php`) was run once to invalidate every existing `User`/`Admin` password hash — users recover via the normal forgot-password email flow, but admins have no self-service reset and must go through `admin:reset-mother-admin-credentials` if the mother admin's own password is invalidated. The shared password complexity policy (`Password::defaults()` in `AppServiceProvider`, min 8 + letters + numbers + mixed case + symbols in production) is set in one place — update it there, not at individual call sites.

### Shared Inertia props & SSR exclusions
`HandleInertiaRequests::share()` pushes these props to every page: `name`, `auth.user`, `categories` (`Category::configShape()`), `footerServices` (`Category::servicePageLinks()`), `siteSettings` (`SiteSetting::current()->toPublicArray()`), and a `flash` bag with keys `success`, `error`, `invoice`, `payment_success`, `payment_error`, `checkout_url`, `subscription`. Use these exact key names when reading flash from the frontend.

SSR is disabled for `admin`, `admin/*`, `staff`, `staff/*`, `screen/*`, `two-factor/*`, `dashboard`, `profile`, `checkout`, `checkout/*`, `gpay/*`, `offer/*`, `orders/*`, `invoices`, `meetings`, `quotations`, `order-drafts`, `order-requests` (each with `/*` where it has sub pages), `projects` and `projects/*` via `HandleInertiaRequests::$withoutSsr`. If a page in those paths appears to hydrate differently from public pages, that's why.

### SiteSetting singleton
`SiteSetting` (`app/Models/SiteSetting.php`) is a single-row table for contact info, addresses, and social links. Always access it via `SiteSetting::current()` (cached indefinitely via `Cache::rememberForever`). `SiteSetting::forgetCache()` invalidates it. Edited from the admin `configuration` section. The `toPublicArray()` shape is what gets injected into shared Inertia props for the footer and contact page — don't read the model attributes directly on the frontend. `Admin/ConfigurationController` already calls `forgetCache()` on write — follow that pattern.

### Database backup download and restore
`Admin/ConfigurationController::downloadBackup()` (`GET admin/configuration/backup`, mother admin only, although the rest of that section needs just the `configuration` permission: the file holds everything) streams a zip of plain-SQL `pg_dump` dumps of both Postgres databases (client/`pgsql` and `admin`) via `DatabaseBackupService` (`app/Support/`). It shells out to the `pg_dump` binary per connection (not a hand-rolled table export, so schema changes need zero changes here), passes the password via `PGPASSWORD` env rather than argv (argv is visible to other processes via `ps aux`), and always deletes the raw per-database `.sql` files in a `finally` block regardless of success/failure — only the assembled zip survives, and the controller deletes that too after streaming it. Plain SQL format (not `-Fc`), so restoring a dump needs nothing beyond `psql -d dbname < file.sql`.

The Restore screen (`admin/configuration/restore`, mother admin only, `RestoreBackupController`) never restores inside a web request: the site sits behind Cloudflare, which cuts any request after about 100 s. `store()` validates, takes a short start lock, copies an upload into the backups folder and queues `App\Jobs\RunBackupRestore` on queue connection `restore` (`retry_after` 2100, so a long run is never offered to a second worker), served by the dedicated Horizon supervisor `supervisor-restore` (1 process, timeout 1900) in `config/horizon.php`. The job runs once (`tries` 1), runs `migrate --force` after every database restore, and always reopens the site if it closed it. Only one backup or restore runs at a time: a file lock (`BackupLock`) in the backups folder, not a cache lock, because a restore replaces the databases and flushes the cache. Progress is a JSON status file (`RestoreStatus`) in the same folder, which the page polls with a plain `fetch` (a 503 while the site is closed is expected and retried). Backups and the safety copy taken before every restore live in `storage/app/private/backups`, mode `2770` so that files made by the web server and by the queue worker (two users of one group) belong to one group and can each read the other's; there is no `nightly-backups` folder any more. Never deploy while a restore runs (deploy closes the site and `horizon:terminate` waits for the job). `deploy.sh` now refuses while a restore or download holds the lock or is queued (`DEPLOY_IGNORE_RESTORE=1` overrides). Before changing anything, a restore loads the backup into temporary databases and runs `migrate` there (`RestoreBackup::rehearse()`), so a backup that cannot be brought up to date is refused with nothing touched; `BackupSeal` rejects zips with duplicate or unsafe entry names, and the unpacked files are checked against the signed hashes. `backup:offsite` (nightly, off until `OFFSITE_BACKUP_REMOTE` is set) copies a sealed backup through rclone (a Google Drive *crypt* remote, so Drive holds only scrambled files), keeps `OFFSITE_BACKUP_KEEP_DAYS`, records `offsite-status.json` in the backups folder and feeds the `OffsiteBackupCheck` health check. Horizon, Pulse and `/health` sit behind `admin.session` (second sign-in step), and `X-Forwarded-Host` is not trusted.

### Post-payment task provisioning
`TaskGenerator::createFromTransaction(Transaction $transaction)` is called after a successful SSLCommerz payment to auto-create a `Task` record for the order (keyed by `transaction_id`, idempotent). It looks up the `User` by email from the transaction, derives the category from `Category::configShape()`, and sends `TaskStatusMail`. If you modify the `Transaction` → `Task` pipeline, verify idempotency (it guards on existing `task.transaction_id`). `CheckoutMetadata` stores buyer notes and file attachment paths (keyed by `upload_token` / `transaction_id`) from the checkout form; read it inside `PendingOrderResolver` when building the pending order.

### Blog system
`Blog` (`app/Models/Blog.php`) is a standalone CMS model for editorial posts. `Blog` stores `category` as a plain string (no FK to `Category`). `BlogController` serves the public listing (`/blogs`) and single-post (`/blogs/{slug}`) pages, both cached for 60 minutes (`blog.index`, `blog.show.{slug}`). `Admin/BlogController` manages CRUD from the CMS and busts `blog.index` on every write and `blog.show.{slug}` on update/delete — follow this dual-forget pattern if you add any new blog-derived cache. Blog posts are not linked to `Category` at the model level — the listing page passes category labels from `Category::configShape()` purely for frontend filtering.

### About, Privacy and Terms pages
Edited in the CMS under Website → "About & legal pages" (`Admin/SitePagesController`, permission key `site-pages`, three tabs, each saved on its own). One `page_contents` row per page (`about`, `privacy`, `terms`; JSON `content`), read through `PageContent::contentFor()` (cached forever, forgotten on save); a page with no row shows `Support/Pages/PageDefaults`, the text it had before it was editable. About holds the heading, the Managing Director block and the team (pictures go through `ImageUploadOptimizer` to WebP under `pages/`, a kept picture path is only trusted if the page already holds it); Privacy and Terms are lists of sections (the contents ids are made from the titles). The Privacy page still appends its automated-replies section itself while the assistant is on.

### Blog content editor (rich text)
The blog's Content field is a Tiptap editor (`components/Admin/RichTextEditor.tsx`, styles `cms-glass/21-editor.css`) that reads and saves plain HTML (a post that is still plain text is shown as paragraphs, and only saved as HTML when saved). Rules the project lead set (2026-12-31): pictures are uploaded at once (`POST admin/blogs/images`, `BlogImageController`, max 5 MB, converted to WebP synchronously, `blogs/content/`) and stay temporary (`blog_images` row with no `blog_id`) until the post is saved with them still in its content; `BlogContent::sync()` runs on every save: pictures the content uses become the post's, pictures it no longer uses are deleted from storage; deleting a post deletes its content pictures; unsaved ones are removed after 24 hours by the scheduled `BlogContent::pruneUnsaved()`. `BlogContent::sanitize()` (symfony/html-sanitizer plus a second pass that keeps only whitelisted `style` settings, YouTube frames and own/https pictures) cleans the HTML on every save; the public page cleans it again with DOMPurify (`Blogs/Show.tsx`, YouTube frames allowed). Pictures keep their alignment as `figure.img-left|center|right` and width as an inline `width: NN%`; the public CSS for these lives under `.osp-body` in `start-services/site/site.css`. A new editor feature that adds a tag, attribute or style must also be allowed in `BlogContent::sanitize()`.

### Dynamic sitemap
`SitemapController::index()` builds `/sitemap.xml` from static pages, `Category::configShape()` slugs (service + portfolio category pages), `PortfolioSubCategory` rows, and `Blog` posts, cached 60 min under the `sitemap.xml` key. `Admin/CategoryController`, `Admin/PortfolioSubCategoryController`, and `Admin/BlogController` all call `Cache::forget('sitemap.xml')` on writes — add the same call if a new model contributes URLs to the sitemap.

### Other CMS-managed content models
These simpler models are managed through the admin CMS and are largely independent of the core business logic:
- `PortfolioSubCategory` (CMS: Sub Categories) — `Admin/PortfolioSubCategoryController`; the update method auto-generates slug from `name` when the payload omits it. Its thumbnail and every gallery file are taken in **any** picture/video format and converted in the background like the home videos (`ConvertPortfolioMedia` on the `low` queue, `PortfolioMediaConverter`, settings in `config/portfolio-media.php`): pictures become WebP, gallery videos WebM with sound (first 60 s, 1280 px; one that does not finish inside the worker's 60 s shows Failed with the reason). `image` / `media_path` stay the finished file, `image_status`/`status` (`processing`/`ready`/`failed`) say what is pending; the public site reads only `Portfolio::ready()`, and a failed new thumbnail never removes the old one. `remove_image` on update removes the thumbnail. **Content optimization** (the project lead's name for this pipeline) covers every upload of the Website section: the blog cover (`blogs.image_status/error/source`, `remove_image` on update), the brand logo (`brands.logo_status/error/source`, SVG accepted and rasterized) and the previews of a service's order form (`ServicePreview` rows: upload returns `{id, status}`, `GET admin/services/previews/{id}` is polled until Ready, `ServicePreview::prune()` deletes the files of previews no draft form or latest published form uses any more). Rule: deleting or replacing content removes its file from disk (the old file goes when the new one is Ready; a failed upload and a finished file nobody wants any more are deleted too). Its Gallery section (pictures, uploaded videos, YouTube links) is stored as `Portfolio` rows (`sub_category_id`); there is no separate Portfolios section in the CMS.
- `Brand` (logo marquee), `Faq`, `ClientReview` — each has a corresponding `Admin/*Controller`. `Brand` is Redis-cached (`home.brands`, 60 min) and its admin controller busts that key on every write; `Faq` and `ClientReview` are queried fresh (no cache layer). Testimonials and the home page's "Clients Success" section were removed on 2026-12-30 (table dropped).

### Frontend structure
- Inertia pages are in `resources/js/pages`.
- `resources/js/actions` and `resources/js/routes` are **Wayfinder-generated** — don't hand-edit; run `php artisan wayfinder:generate` instead.
- `resources/js/components/UI` holds shared/shadcn-derived primitives (see `components.json`); check there before adding a new component.
- Heavy/animated homepage sections are `React.lazy()`-loaded with `<Suspense>` to keep initial bundle small — follow this pattern for similarly heavy new sections (see `PERFORMANCE.md`).
- **React Compiler** (`babel-plugin-react-compiler`) is enabled globally in `vite.config.ts`. Do **not** add manual `useMemo`, `useCallback`, or `React.memo` — the compiler handles all memoization automatically.

### Light/dark theme (old-look pages)
Use the `text-theme*`, `bg-theme-surface`, `border-theme` and `neo-panel*` tokens; `glass-panel` with hardcoded `text-white`/`text-zinc-*` is unreadable in light mode. See [`docs/architecture/theming.md`](docs/architecture/theming.md). This does not apply to the new home or the glass CMS, which follow the redesign dossier.

### Redis dependency
`SESSION_DRIVER`, `CACHE_STORE`, and `QUEUE_CONNECTION` all point to Redis. The dev stack (`composer dev`) won't behave correctly without a running Redis instance. The contact form (`ContactController::store`) dispatches `ProcessContactMessage` to the queue — this mail is never sent synchronously. If the `redis` PHP extension isn't available in a given environment, `REDIS_CLIENT=predis` (pure-PHP, `predis/predis`) is a drop-in fallback — no code changes needed, just the env var and the Composer package.

### Observability: Sentry, Pulse, Health, Horizon
`/pulse`, `/health` and `/horizon` are mother-admin only and linked with plain `<a>` tags, not Inertia `<Link>`. Their gate closures must declare `$user = null` or they silently deny, and `serializable_classes` in `config/cache.php` affects Pulse. Health checks cover the databases, cache, Redis, Horizon, the queue (heartbeat every minute), failed jobs, the scheduler, disk, SSL certificate expiry and the virus scanner's liveness; failures email `HEALTH_TO_ADDRESS` (needs `HEALTH_NOTIFICATIONS_ENABLED=true`, at most once an hour), and health history and failed jobs are pruned on a schedule. Details: [`docs/architecture/observability.md`](docs/architecture/observability.md).

### Vite bundle chunking
`vite.config.ts` defines chunk groups (`codeSplitting.groups`): `wayfinder` and `admin-routes` (so public pages never load the admin route list), `vendor-react`, `vendor-framer`, `vendor-three`, `vendor-gsap`, `vendor-lenis`, `vendor-animejs`, `vendor-radix`. When adding a heavy library, add it there and run `npm run perf:bundle-check`. The vendor group sets `includeDependenciesRecursively: false` on purpose: by default framer-motion pulled React's own core into the `vendor-framer` chunk, so every page (the home page too) downloaded all of framer-motion; check `manifest.json` after changing the groups that the home entry (`new-home/main.tsx`) does not import `vendor-framer`. The home page's account menu (`UserMenu`) is lazy-loaded, only for a signed-in customer.

### CMS glass: no text ghosts on a page switch
The glass lenses refract the text lying under them, which the engine reads into a scene. Right after a page switch that scene is out of date (the old page's words, or the new cards' own words taken for page text), so a lens showed slices of the old page ("…shboard"), a bold second copy of a card's text, or a smeared label for a frame or two (found by taking a screen recording apart frame by frame, 2026-12-31). `CmsBackground` therefore tells the engine: `holdScene()` when a visit to another address starts, `pageSwitched()` when it has arrived (marks and glass pieces are read again at once, lenses stay off for 650 ms), and the engine also holds its lenses for 600 ms after it starts. The page's own text is never touched; only what is seen through the glass waits. The same hold covers every other change of content, not only a page switch: a visit that changes the address or only its query (a page of a table, a filter, a search) holds too, and so does any batch of DOM changes that adds or removes about thirty elements or more (`bigSwap`: a tab or view switched inside a page, rows replaced, a section opened; 450 ms). A refresh of the same address, such as a poll, holds nothing.

### CMS file pickers
A file picker (`input[type=file]`) is a field like the others: the glass engine draws it as a control (it is no longer excluded in `engine/config.ts` CONTROLS) and `05-fields.css` gives it the field shape (12 px radius, 40 px high); its "Choose File" button (`::file-selector-button`) is the glossy blue glass pill, in step with the blue tick. This holds in modals too.

### CMS tabs and choices
Every row of switching buttons in the CMS (tabs, filter chips, views) marks the chosen one with `data-chosen={chosen || undefined}`; `18-fixes.css` then paints it blue, as on Home videos (Reels / Swarm). Done for Home videos, About & legal pages, Application Log levels, Invoice statuses, Profit view, Meal status, Lead import filters, the lead message Text / Formatted switch; the notification bell's tabs use `data-state="active"` for the same blue. Pagination page numbers and swatch pickers are not tabs and keep their own look. The blue fades in over about 0.3 s: the engine eases a piece's tint strength (`tintK` toward `tintGoal`, `GlassEngine.ts`), re-scans at once when `data-chosen` / `data-state` changes, and `18-fixes.css` eases the text colour over the same time, so there is no flash of white text on a pale button before the blue.

### CMS glass: nothing is draggable, cards look like the modal's
A text button that carries `role="switch"` for screen readers is skipped by the glass engine like a real toggle; add `data-glass` to it to make it a glass button like the others (done for "Hidden: click to show the reviews" on Website settings).

The project lead likes the modal's card and fields (2026-12-31), so a page card is drawn in the modal's tone: frosted grey-lavender glass (tone `vec3(0.78, 0.795, 0.865)` in both shaders, lightened by the white fill) with the modal's deeper shadow (`uHaze` raises the sheet shader's shadow), and the fields on it are lighter than the card. The modal itself is not touched: every one of these changes is behind `uOverlay < 0.5` / `item.solid`.

### CMS glass: nothing is draggable, hazy cards
The project lead's order (2026-12-31): no component in the CMS glass (`resources/js/cms-glass/GlassEngine.ts`) can be dragged any more (cards, table cards, buttons, modals: the pointer is no longer captured and a held piece does not follow it; hover only lights the glass: no zoom, no lean toward the pointer, no squash when it arrives, `scale(1.022)` on hover is gone from `04-buttons.css`; a card or modal does not squash or swell when pressed either; a button keeps its small press, and clicks work as before), and every card is drawn milky instead of clear: `item.solid` (a card is a big panel, not a bar or the whole page) sets the shader's `uMilk` fill and frost (`item.milk` 0.6 and `item.haze` / `uHaze` 2.2 for every card, table cards too since 2026-12-31 (the project lead wanted a table's background to look like the modal's); `uHaze` flattens what is behind a card to an even soft tone and drops the edge glow's spread, so no wave is seen through a card; the engine has two card shaders, `GLASS_FRAG` (controls, table cards) and `SHEET_FRAG` (big cards, which is where most cards go): a change to how cards look has to be made in both; the sheet shader shows a hazy card the well blurred `uSoft` copy of the waves, then an even tone; a field or button inside a hazy card or table (`item.inCard`; not a coloured button such as the blue tick, which keeps its own tint) gets the card's haze, a soft frosted fill (`item.milk` 0.75, not pure white) and `uOutline` (a stronger drop shadow, a lift), so it looks like a modal's field: a light glass pill with a bright rim and a gentle shadow, no border line, which looked odd; a grey fill was tried and rejected because it looked like the waves) too, or it looks through the card at the page behind; the engine strips the DOM background of a field, so its colour can only be changed in the shader; a piece's drop shadow is anchored to its bottom edge, so a tall resized text area has no grey bands down its sides; the fields, the select button and the dropdown's highlighted option no longer zoom on hover either); a card whose own content is a table is also never a sheet (never draggable) and its page-turn skeleton (`20-skeleton.css`) is tinted to the same tone. Do not give a card an opaque CSS background to get this: the engine draws the controls on a layer behind the page, so an opaque background would hide the buttons inside the card.

### CMS tables: skeleton while a page turns
Turning the page of any CMS list (a visit to the same address with another `page`, `lib/paginationVisit.ts`) covers every table on the page with a shimmering skeleton (`usePaginationSkeleton` in `AdminLayout`, styles in `cms-glass/20-skeleton.css`; at least 350 ms, header plus ten rows, no page spinner for these visits). It is put over the table's own card by the layout, so a new paginated page needs nothing; it has to be an opaque cover because the glass buttons of the old rows are drawn behind the page.

### Validation messages in the CMS
Every CMS form must show its errors: field errors next to the field, or `showErrors` on the page's `AdminLayout` (a banner for the validation errors of buttons that have no field). The admin route group runs `PlainAdminMessages`, which gives Laravel's technical texts plain wording (times, dates, "whole number", field names such as "employment type" instead of `employment_type_id`); add a field's plain name or a rule's message in `PlainAdminMessages::ATTRIBUTES` / `MESSAGES` instead of repeating it per form (a form's own message still wins). It does not run on the public website or the staff portal.

### Mother admin recovery
`php artisan admin:reset-mother-admin-credentials` — interactive "break glass" command that creates or resets the mother admin account and enforces the one-mother-admin invariant. Use it when the mother admin is locked out. Only one `is_super_admin` account is expected to exist; the command offers to demote any others.

### Career & job applications
`JobListing` (has `is_active`, `sort_order`) drives the public career page (`/careers`). `CareerController::apply()` uploads résumés to the `local` disk under `resumes/` — intentionally not publicly accessible. `Admin/JobApplicationController` provides staff download access to résumés; `Admin/JobListingController` manages the listings. Both require the `job-listings` / `job-applications` permission keys respectively.

### Deployment
A push to `main` that passes `ci.yml` triggers `deploy.yml` on a self-hosted runner, which deploys the CI-built assets as an atomic release (`scripts/deploy/deploy.sh`); `rollback.yml` is manual. One `migrate --force` covers all three databases. Production also needs a hand-made cron entry for `schedule:run`. Details: [`docs/architecture/deployment.md`](docs/architecture/deployment.md).

### Design Lab (next storefront sandbox)
`/design-lab` and `/design-lab/{slug}` (closure route `design-lab` in `routes/web.php`, outside `RedirectAdminToPanel`, sent with `X-Robots-Tag: noindex`, not in the sitemap or linked anywhere) render `pages/DesignLab/Index.tsx`, a standalone sandbox for the redesign that will eventually replace the storefront. Demos live self-contained under `resources/js/design-lab/<slug>/` and are registered in `resources/js/design-lab/registry.ts` (lazy-loaded, mounted client-only). Adding a demo needs no backend change. Demo CSS must never add global `html`/`body`/`@theme` rules. See `resources/js/design-lab/README.md`. Specs and keyframes are in `docs/design-lab/`. Keep storefront/CMS code free of imports from `design-lab/` until the redesign is promoted.

### AgencyOS additions (2026-12)
Project milestones (`Projects/Milestones`), date history (`Projects/Deadlines`), reassignment history (`Projects/Assignments`) and recovery plans (`Projects/RecoveryPlans`) are services: change a project or task date, assignee or Project Manager only through them, never by updating the column, or the history and notices are skipped. `Finance/RevenueAllocations` shares an order between sub-projects (versioned) and `ProfitBreakdown` prefers it over the older `revenue_splits`. Several services per order is off unless Super Admin sets `orders.multi_service` (extra drafts hang under the main draft by `parent_draft_id`; only the main draft is sent). `EmergencyControls` also holds the registration and order pauses (`EnforceEmergencyControls`, which also guards the client API). Staff alerts whose subject matches `OrderNotifications::alwaysInstant()` ignore the daily digest. Hash passwords with `Hash::make()`, never `bcrypt()` (argon2id only). The mobile API (`routes/api.php`, `/api/v1`) calls the same services as the screens; give new write routes their own throttle bucket. Overview and status: `docs/agencyos/16-progress-report.md`, `18-blueprint-comparison.md`, `19-blueprint-audit.md`.

**Frontend redesign:** the live glass theme is the OSL demo port — `resources/js/new-home/` (public home at `/`; the other public pages are `/services` (`resources/js/start-services/`) and the company pages (`/about-us`, `/contact`, `/faq`, `/blogs`, `/career`, `/terms-conditions`, `/privacy-policy`), framed by `start-services/site/`; the old website under `/old-web` was removed on 2026-12-30 and its addresses redirect) and `resources/js/cms-glass/` + `resources/css/cms-glass.css` (CMS and client portal). **Read `docs/frontend-redesign/DOSSIER.md` first when working on the redesign** (status, decisions, theme docs in `theme/`, `known-issues.md`). Its "How we work" rules bind every session: the theme definitions are fixed (fix misuse, never retune), design changes only (no functionality change, no backend change), work as an expert UI/UX designer from the user's side, verify every UI change in a browser, plans approved first. The earlier Design Lab theme (`resources/js/design-lab/glass-theme/`) and its docs are archived in `docs/frontend-redesign/archive/` — reference only, not used by any live page.

### New home page (`/`) and its CMS-managed videos
`/` is a separate React entry (`resources/js/new-home`, `views/new-home.blade.php`, no site CSS). Read [`docs/architecture/new-home.md`](docs/architecture/new-home.md) before changing it.
- `engine.js` is kept as written from the demo (not linted or formatted).
- Phones have a WebGL context limit of about 9; don't add WebGL layers casually.
- Videos and images come from the CMS (`home_videos`), are converted by a `low`-queue job and need ffmpeg/ffprobe. An empty list falls back to the built-in clips.

- **Mushak-6.3 tax invoice** (`resources/views/pdf/service-invoice.blade.php`, switched on by the agency setting `invoicing.use_mushak`): follows the NBR form field by field, in Bangla only, in BDT. The registered person's BIN, legal name, challan issue address and the responsible person (name, designation) are `SiteSetting` fields edited under Website settings; a client company's optional BIN is `companies.bin` (client profile, and staff under Companies). It embeds `resources/fonts/NotoSansBengali-*.ttf` because the server has no Bengali font. Supply destination is the client's address, unit "সেবা", supplementary duty 0.

### Roadmap doc
`docs/agencyos/` is the source of truth for the planned AgencyOS expansion (modules M1–M21, phases, decisions such as the three-section grouping), split into topic files indexed by `docs/agencyos/README.md`. Check it before building a new CMS module and update its statuses/decisions when one lands. `AGENTS.md` holds the Laravel Boost guidelines (package versions, which skills to activate per domain).

### Screen sizes (binding)
**Every UI change is checked at every screen size** (the project lead's standing order, 2026-12-27; it binds every
session, every AI and every developer). Phones 320, 350, 375 and 425 px (and 390, 430), foldables and tablets, **each
in portrait and in landscape**, then laptops, desktops, ultra-wide and 4K. The full list is `e2e/audit/sizes.mjs`
(37 sizes); never skip or remove one. A page is done only when it was measured at all of them (`e2e/audit/crawl.mjs`)
and looked at, with the glass on, at a phone, a phone on its side, a tablet, a laptop and an ultra-wide or 4K size.

### Everything in the interface (binding)
The project lead's standing order, 2026-12-27; it binds every session. Not only pages at rest: **every component, menu,
panel, dialog, dropdown, notice, form, state, interaction and animation** is checked and corrected, from the point of view of
an expert UI/UX researcher (accessibility, ease of use, keyboard, touch, empty and error states). Follow
`docs/frontend-redesign/UI-CHECKLIST.md`; `node e2e/audit/open.mjs <area>` presses everything and judges what opens.
Design improvements and bug fixes only: no backend change, no functionality change, and the core theme is never changed,
only misuse of it is corrected. Floating things use `CmsModal`, `HeaderPanel` or `GlassSelect`, never glass inside glass.
The frontend tests, manual and automated under the same numbers, are in `docs/frontend-redesign/testing/README.md`: mark them
there, then run `node e2e/audit/test-progress.mjs`.
**Manual testing (binding, the project lead's order, 2026-12-28):** every manual test is run by hand, including the
automated ones. The AI guides the project lead through each test interactively, one at a time (account, address,
screen size, numbered steps, what should be seen), marks Passed or Failed at once, fixes every failure and runs the
test again until it passes. A chapter's manual run starts once its automated tests pass. The full procedure is under
"Running the manual tests" in `docs/frontend-redesign/testing/README.md`.

**Brand:** the final guideline (December 2026) is summed up in `docs/frontend-redesign/brand.md`: colours, SF Pro, logo rules.

### Stack versions
PHP 8.3, Laravel 13, Inertia v3, React 19, Tailwind v4, Pest v4. These inform which API surface is current — e.g. `Inertia::optional()` replaces the removed `Inertia::lazy()`, and Tailwind v4 class names differ from v3.

### Testing conventions
- Pest tests live in `tests/Feature` (mirrors `Admin/`, `Auth/`, `Console/`, `Support/` areas) and `tests/Unit`. There's heavy coverage of authorization edge cases — see `tests/Feature/Admin/AdminAuthorizationTest.php`, `AuthorizationGapsTest.php`, `BroadcastChannelAuthorizationTest.php`, and `AdminSessionInvalidationTest.php` as the reference pattern when adding any new permission-gated route or channel.
- Two PHPUnit configs exist: `phpunit.xml` (default — this is what GitHub Actions CI runs, DB names `opticoresolutions_test`/`opticoresolutions_admin_test`) and `phpunit.pgsql.xml` (alternate local config, `APP_ENV=testing_pgsql`, different DB names `opticore_test`/`opticore_admin_test`). Both use Postgres for both the default and `admin` connections — there is no SQLite-in-memory shortcut here.
- **AgencyOS builders** live at the bottom of `tests/Pest.php`: `insertRow()` fills every required column of any table, `staffMember()` makes a staff account with an employee record, and `projectWithTask()` makes a project with an approved sub-project and a task (it relaxes foreign keys inside the test's transaction). Tests by area: `Feature/Projects`, `Feature/Finance`, `Feature/Orders`, `Feature/Staff`, `Feature/Api`, `Feature/Admin`. Switching between two admin accounts in one test signs the second out (the admin session stamp), so give each its own test. The glass dropdowns are tested with `resources/js/__tests__/helpers/glassSelect.ts`.
- Playwright e2e specs live in `e2e/` (numbered, e.g. `01-admin-login.spec.ts`) with shared helpers in `e2e/utils/`. `08-visual-regression.spec.ts` does screenshot-diff testing (snapshots in its adjacent `-snapshots/` dir — regenerate deliberately, don't just delete on mismatch) and `09-accessibility.spec.ts` runs axe-core checks; both run as part of the same `npm run test:e2e` suite as the functional journeys.
- E2E tests require `APP_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` env vars set locally. Admin journeys gracefully skip when these are missing. Contact form journey (`e2e/` Journey 6) is rate-limited at 5/min — don't run it in rapid succession.
