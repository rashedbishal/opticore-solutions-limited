# Staging deploy checklist (AgencyOS)

Written 2026-12-14. Nothing is deployed yet. This is the order to follow for the first run on a **staging site**
(ARC-02), before anything reaches production. Tick each box as it is done. Items marked **(you)** need a
person with the server, accounts or authority; the rest can be run from the repository.

Status of the code: all work is committed locally and not pushed (about 340 commits ahead of `origin/main`;
134 migration files differ from `origin/main`). The server test suite (1913) and JS tests (116) pass.

## 0. What staging must be

- [ ] **(you)** A separate server or a separate site on the VPS: its own domain (for example
      `staging.opticoresolutionsltd.com`), its own `/var/www/opticore-staging`, its own three Postgres databases
      (`pgsql`, `admin`), its own Redis database number, its own Reverb app key.
- [ ] **(you)** Staging must never share a database, Redis, mail account or payment account with production.
- [ ] **(you)** Block search engines and the public: HTTP basic auth or an IP allow-list in front of the site, and
      `APP_ENV=staging`, `APP_DEBUG=false`.
- [ ] **(you)** Mail goes to a catch-all test inbox (Mailpit, Mailtrap or one real mailbox) so no real client or
      staff member is emailed from staging.
- [ ] **(you)** SSLCommerz: sandbox credentials only. Never the live store.

## 1. Server prerequisites (once)

From the notes in `scripts/deploy/deploy.sh` and `setup-vps.sh`:

- [ ] PHP 8.3 with the extensions the app uses (pgsql, redis or predis, imap for lead email, gd/intl/mbstring).
- [ ] `unzip`, `rsync`, Composer, Node 22, Google Chrome and `puppeteer` (PDFs: invoices, quotations, payslips,
      letters). Set `LARAVEL_PDF_CHROME_PATH=/usr/bin/google-chrome-stable`.
- [ ] **`qpdf` installed and `QPDF_PATH=/usr/bin/qpdf`** (payslips are emailed as locked PDFs; without it they
      are not locked).
- [ ] Optional: ClamAV and `CLAMAV_PATH` if uploads should be virus-scanned.
- [ ] Redis running (`SESSION_DRIVER`, `CACHE_STORE`, `QUEUE_CONNECTION` all use it).
- [ ] Horizon running under supervisor (queue worker) and Reverb running (`php artisan reverb:start`).
- [ ] **Scheduler cron** for the deploy user: `* * * * * cd <current> && php8.3 artisan schedule:run`.
      AgencyOS depends on it for 27 scheduled jobs (nightly backup 02:00, attendance close every 10 minutes,
      automation hourly, staff digests 17:00, invoice reminders 09:00 and more). The `/health` scheduler check
      turns red if it is missing.
- [ ] Disk: files are kept forever and nightly backups copy them all. Check free space (the dev machine has
      82 GB free; set an alert on the staging disk).
- [ ] Time zone: jobs use `Asia/Dhaka` explicitly; keep the server on UTC.

## 2. Environment file

Copy `.env.example`, then set at least:

- [ ] `APP_URL`, `APP_KEY` (new `php artisan key:generate`), `DB_*`, `DB_ADMIN_*` (`DB_MEAL_*` only if there is an old meal database to copy from, once).
- [ ] `MAIL_*` (test inbox), `MAIL_FROM_ADDRESS`.
- [ ] `REVERB_*`, `VITE_REVERB_*`, `BROADCAST_CONNECTION=reverb`.
- [ ] `SSLCOMMERZ_*` sandbox values (do not change the SSLCommerz library or controller).
- [ ] `QPDF_PATH`, `LARAVEL_PDF_CHROME_PATH`.
- [ ] `TWO_FACTOR_DEFAULT=true` (default). Staff will be asked to set up an authenticator app on first sign-in.
- [ ] `GEMINI_API_KEY` only when testing the AI assistant; `AI_CLIENT_CHAT_ENABLED=0` stays off until the
      privacy paragraph has been read.
- [ ] `VAPID_*` keys if browser push is tested (`php artisan webpush:vapid`).
- [ ] `BACKUP_KEEP=7` and **`BACKUP_COPY_DISK`** pointing at an off-server disk in `config/filesystems.php`
      (S3 or SFTP). **(you)** supply the bucket or server. Empty means no off-server copy (NFR-03).
- [ ] Sentry DSN for staging if used (separate project from production).

## 3. Before the first migration

- [ ] **Back up the staging databases** (even if empty) so a rollback is possible:
      Configuration → Download database backup, or `pg_dump` for each of the three databases.
- [ ] If staging is a copy of production data, copy a *recent* dump and run the migrations on the copy first.
      Check the time it takes; the roles migration rewrites permissions.
- [ ] **Know this:** `2026_12_12_130000_move_permissions_into_roles_package` moves each person's permissions
      into the roles package and drops the old column. It **cannot be rolled back**. Taking the backup above is
      the only way back.
- [ ] Know this: staff whose access changed are signed out once after the deploy. The mother admin is exempt.

## 4. Deploy

Deploys go through `scripts/deploy/deploy.sh` (atomic release, maintenance mode during migrate, health check,
automatic rollback). For the first staging deploy:

- [ ] Push the work to a branch (not `main`) and run CI (`ci.yml`): Pint, ESLint, Prettier, TypeScript,
      Larastan, Pest, `npm run build:ssr`, bundle-size check, `composer audit`.
      **(you)** decide the branch and the push; nothing has been pushed from this machine.
- [ ] Run `deploy.sh` for staging, or build locally (`npm run build`) and rsync a release.
- [ ] `php artisan migrate --force` (one run covers all three connections; do not add a second
      `--database=` run).
- [ ] `php artisan wayfinder:generate` is a build-time step; the built assets already include it.
- [ ] `php artisan config:cache route:cache view:cache event:cache`, restart PHP-FPM, Reverb and
      `php artisan queue:restart` (Horizon).
- [ ] Open `/up` and `/health`: every check green (databases, cache, disk, scheduler heartbeat).
- [ ] `php artisan route:list` shows `/api/v1` routes and no errors on boot.

## 5. First-day set-up on staging

- [ ] Create the mother admin: `php artisan admin:reset-mother-admin-credentials`. Sign in, set up 2FA.
- [ ] Create departments, job titles, skill levels, the holiday calendar, leave types and hourly-leave settings
      (Agency settings: `leave_hour_step`, `leave_hours_per_day`).
- [ ] Create roles (Roles screen), then staff accounts with employee records and Team Leaders.
- [ ] Create services, project templates (with milestones), quotation sections and the standard price list
      (**(you)** the real price list is still undecided).
- [ ] Set the agency settings: `orders.multi_service` (off by default), approval rules, emergency controls
      defaults, daily digest times.
- [ ] Run a manual backup (Configuration → backup) and one restore on a **scratch** database. Confirm the
      off-server copy lands.

## 6. Click-through (the part that has never been done)

Use real people in the roles, in a browser and on a real phone. Record failures in this file or the progress
report.

**Clients**
- [ ] Register, verify email by code, sign in, set 2FA if offered, change password.
- [ ] Place an order (one service, then several services if the setting is on), draft, send, receive quotation,
      accept, pay by SSLCommerz sandbox (success, fail, cancel). Invoice PDF opens and the QR check works.
- [ ] Project review, client files, announcements (email and the closable dashboard notice), data deletion request.

**Staff**
- [ ] Clock in and out, forgot-to-clock-out sweep, late rules, breaks, leave request (full day, half day,
      hourly), approval by Team Leader, balance after approval.
- [ ] Tasks: create, assign, extension request and the rejected path, reassignment, priority timings.
- [ ] Project: milestones (template and manual), original-deadline history, recovery plan and the approval by
      impact, revenue shares (versioned).
- [ ] Expenses and petty cash, vendor bills, payroll run, payslip PDF locked with the `qpdf` password,
      salary advances, final settlement.
- [ ] Meetings, chat, documents, announcements by audience (departments, people, Team Leaders, clients).
- [ ] Evaluations, department ranking, year-end winners (HR picks, no automatic proposal).
- [ ] HR letters and versions, warnings, offboarding with the login block.
- [ ] Accounting: journal, bank reconciliation import (bad dates rejected), accountant review, financial reports.
- [ ] Emergency controls: pause orders, pause registration, suspend staff logins; confirm clients and the
      client API are refused while paused, then restored.
- [ ] Sessions: idle lock, password expiry, locked accounts, the 403 page (CMS style) for a staff member without
      access.

**Real-world services (need accounts)**
- [ ] Voice and video call between two networks (no relay server exists, so expect some networks to fail).
- [ ] Email and SMS delivery to the test inbox; automation alerts and daily digests at their times.
- [ ] AI assistant with a test key, with the privacy paragraph read first.
- [ ] Nightly backup at 02:00 runs by itself, emails on failure, and the off-server copy arrives.

**CMS look**
- [ ] The glass look on a real graphics card (drag cards, hover, overlapping, edge reflections) and on a phone.
- [ ] The pages not yet screenshotted: employee profile, project detail, quotation editor, staff portal pages.

## 7. Rollback

- [ ] `rollback.yml` (type `confirm: yes`) or `scripts/deploy/rollback.sh` to the previous release. This restores
      the code only.
- [ ] To undo data changes (including the roles migration), restore the pre-migration backup from step 3 with
      `php artisan backup:restore` (takes a safety backup first, each database replaced all or nothing) or
      `psql < dump.sql` per database.
- [ ] Do not try `migrate:rollback` across the roles migration.

## 8. Exit criteria for staging (go or no-go for production)

- [ ] Every box in step 6 passed, or each failure has a fix merged and re-tested.
- [ ] Off-server backup copy proven by a restore on a scratch database.
- [ ] Checks the progress report names: project-room internal notes never visible to clients, staff alert
      emails, payroll, accounting, refunds and credit notes, sign-in changes.
- [ ] Accountant has reviewed the chart of accounts, opening balances, VAT and Mushak format.
- [ ] A lawyer has read overtime (none), unused leave expiring, data deletion rules and the new privacy paragraph.
- [ ] Management has decided again about an external security test (the earlier decision was "no"; with open
      sign-up, online payments and salary data it is worth reconsidering).
- [ ] Owner acceptance recorded.
- [ ] A production deploy plan: backup, maintenance window, migrate, health check, announce the one-time
      sign-out, watch `/health`, Horizon and the logs for the first day.

## Things only you can provide

1. The staging server or site, its domain, databases and Redis.
2. Mail test inbox, SSLCommerz sandbox credentials, optional AI key and VAPID keys.
3. The off-server backup disk (S3 or SFTP) for `BACKUP_COPY_DISK`.
4. The real price list, vendors and hosting decisions, the client-portal font.
5. Permission to push a branch and run CI/deploy, since nothing has been pushed from this machine.
