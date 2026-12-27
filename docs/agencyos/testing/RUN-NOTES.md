# Test run notes

## Local changes made for testing (undo afterwards)
- `.env`: `MAIL_MAILER=log` (was smtp/Gmail) and `SENTRY_LARAVEL_DSN` emptied. Original: `.env.backup`. Restore with `cp .env.backup .env && php artisan config:clear`. Note the two commented `LARAVEL_PDF_*_BINARY` lines are commented in both.
- Emails are read from `storage/logs/laravel.log`.

## Test accounts (local database only)
- Mother admin: the account given by the project owner.

- The test staff and client accounts no longer exist (database reset after the run).

## Undone at the end of the run
- `.env` restored from `.env.backup`; dev servers stopped.
- Two-step sign-in that the run set up on the mother admin was cleared: you will be asked to set it up with your own app at the next sign-in. Password unchanged.
- Settings put back: Mushak invoices off, several services per order off, AI handover words default, meal times cleared (not configured).

## Database reset (27 Dec 2026)
- All three databases were emptied and migrated again, and the mother admin recreated. Test records are gone; files uploaded during testing and earlier backups remain under `storage/`.
