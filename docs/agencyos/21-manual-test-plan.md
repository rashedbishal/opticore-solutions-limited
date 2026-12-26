# AgencyOS manual test guide (step by step, for the tester)

**Written:** 2026-12-26
**What this is:** a click-by-click guide. Every test says **who** to log in as, **where** to go, **what to do** in numbered steps, and **what you should see**. You do not need to know the code.
**Covers:** the staff admin area (`/admin`), the staff portal (`/staff`), the client portal (`/dashboard`, `/projects`, `/quotations`, `/invoices`, `/order-drafts`, `/profile`), the APIs, and security.
**Does not cover:** the public marketing pages' wording, and the old SSLCommerz code (only check it still works).

> **Honest note.** This guide was written from the docs and the route list. Nobody has run it yet. Button names below are written as the *purpose* ("click Save"); the real label may differ slightly. If a step cannot be done because a button or page is missing, mark the test **Blocked** and write what is missing. Numbers such as "10%", "500,000 BDT", "14 days", "90 days" come from the docs. **Always compare with the number the screen or settings page shows. If they differ, the screen is right and the doc is old; note it.**

### Verification status (updated 2026-12-26 after comparing with the code)

This guide was compared with the AgencyOS plan documents **and** with the current code (routes, services, config and screens). What that comparison found and fixed:

- **Accounts:** only the mother admin creates admins and grants roles; there are no ready-made HR/Finance roles; staff and admin share one account and both doors; two-step is on by default; creating an employee sends no email (Section A3).
- **Numbers:** the real defaults and whether each is a screen setting or server config (Section A4b). Discount is "more than 10%", total "more than 500,000 BDT / 5,000 USD"; staff login limit is 3 a minute.
- **Rules corrected:** quotation approval flow (Pending approval, then Send again; a Super Admin's request goes to the mother admin; delivery confirmation only when a delivery time is entered); credit notes, voids, online payment (BDT only), payroll (month must have ended; Super Admin decides), evaluations (scores 0 to 10, markers at most 90%), deliverable review (only the owning department's Team Leader), project hold, recovery plans, year-close, previous-editor approval list, announcement rights, offboarding refusals, leave limits.
- **Screens:** real menu names (A5b) and the real path to departments.

**Checked against code (second pass):** Parts K (chat, calls, meetings), N2 (leads), N3 (meals), N5 (website CMS and the new Home videos module), O (API tokens, limits, emergency switches) and SEC-19 (the real channel list). Changes from that pass: only Team Leaders start chat groups; a call holds 4 people at most; meeting times must be in the future and only the organizer can cancel or write minutes; lead ids are long codes and managers alone assign and delete; lead settings are mother-admin only; meal selection is for today only and cannot be changed; clients without a company cannot use the API; the staff API ignores the emergency switches; there are no channels for project rooms or announcements.
**Still described by purpose only:** button labels everywhere, and a few details inside the leads calling app, WhatsApp templates and the Google Pay checkout, which need the real device or sandbox account to confirm.

---

## PART A. Before you start

### A1. How to read a test

```
### XXX-C01 Title of the test
Who:       which account to log in as (codes are in A3)
Where:     the page address (add it after the site address, e.g. https://staging.example.com/admin/roles)
Steps:     1. 2. 3.  do exactly these
Expect:    what must happen (every line must be true to pass)
Also check: extra things to look at (email, history, alert)
```

The letters inside a test number tell you the kind of test:
- **C** = create / read / update / delete (data is saved and shown correctly)
- **B** = business rule (the system enforces a rule or a calculation)
- **S** = security (a wrong person is refused)
- **F** = side effects (emails, alerts, history)

### A2. Results and severity

Write one result per test: **Pass**, **Fail**, **Blocked** (could not run) or **N/A**.

| Severity | Meaning | Examples |
| --- | --- | --- |
| S1 Blocker | Stops release | One company sees another's data, a normal user does admin things, money is wrong, data is lost, payment not recorded |
| S2 Major | Feature broken | A rule is not enforced, wrong email or PDF, error page (500) |
| S3 Minor | Small fault | Wrong wording, missing history line, slow page |
| S4 Cosmetic | Looks only | Spacing, colour, typo |

**Bug report (copy this for each fail):**
```
Bug ID:        BUG-___          Severity: S1 / S2 / S3 / S4
Test number:   e.g. PRJ-B07
Site + browser + theme (light/dark) + phone or desktop:
Logged in as:  (role and email, never the password)
Steps:         1.  2.  3.
Expected:
Actual:
Evidence:      screenshot or screen recording (and the red error in the browser console if any)
Missing side effect: (email? history line? alert?)
```

### A3. Test accounts: how accounts really work here (read this first)

Checked against the code on 2026-12-26. Three facts decide how you set up accounts:

1. **Staff and admins are the same kind of account.** An employee's login is an "admin" account with no permissions. The same email and password work at `/staff/login` (staff portal) **and** at `/admin/login` (admin area). What they can *do* in `/admin` depends only on the permissions they were given.
2. **Only the mother admin (MA) can create admin accounts, give roles or permissions, and delete admins.** `/admin/users` create, edit-access and delete are refused for everybody else, including full-access Super Admins. Roles are made at `/admin/roles` (also MA only). **There are no ready-made "HR" or "Finance" roles**: you create them yourself (PRM-C01) or tick the permissions directly.
3. **Two-step sign-in is ON by default for all staff** (`TWO_FACTOR_DEFAULT=true`). Every new staff account will be asked to set up an authenticator app at its first login. Install an authenticator on your phone (or a desktop one) and keep each account's recovery codes in your private sheet.

**Create the accounts in this order** (each step needs the one before):

| Step | What | Who does it | Where |
| --- | --- | --- | --- |
| 1 | Departments D1 and D2, a job title, three employment types | HR or MA | Employees → "Departments and titles" (`/admin/employee-setup`) |
| 2 | Employees: E1, E2 (D1), E3 (D2), E4 | HR or MA | Employees → "Add employee" (`/admin/employees/create`). **Required:** employee code, full name, department, job title, employment type, joined date, login email and password. HR types the password; **no welcome email is sent**, hand the password over yourself |
| 3 | Team Leaders TL1 (a D1 employee) and TL2 (a D2 employee) | HR or MA | "Departments and titles" → dropdown on the department row (lists only employees already in that department) |
| 4 | Roles and permissions: HR, FIN, ACC, PM, DM, LA, LM, SA1, SA2 | **MA only** | **Roles checklist appears on the Add employee form for the mother admin only.** First make the role: Governance → **Roles** (`/admin/roles`) → New role. Then give it: Governance → **Admins** (`/admin/users`) → find the person (their name is the employee's full name) → Edit → tick the role under access. See HRM-C10b. A written **reason** is required when access changes |
| 5 | Admins who are not employees (SA1, SA2, NOPERM, MEAL) | **MA only** | `/admin/users/create`: name, email, password (min 8), tick "full access" for a Super Admin, or tick only the permissions wanted |
| 6 | Clients CL-A1, CL-A2, CL-B1, CL-IND | The tester | `/register` (CL-A2: staff invite from `/admin/companies`) |

| Code | Who | How to make it |
| --- | --- | --- |
| MA | Mother admin | Already exists. If locked out, the developer runs `php artisan admin:reset-mother-admin-credentials` |
| SA1, SA2 | Two Super Admins | Step 5 with "full access" |
| HR | HR person | Employee (step 2) + permissions: Employees, Attendance, Evaluations |
| FIN | Finance person | Employee + permissions: Invoices, Expenses, Accounting, Payroll |
| ACC | Counselor | Employee + permission: Order Requests (and Clients, Companies) |
| TL1, TL2 | Team Leaders | Step 3 |
| PM | Project Manager | Employee; made PM on project P1 later (project page) |
| E1, E2, E3, E4 | Employees | Step 2. They need **no** permissions |
| NOPERM | Admin with no permissions | Any employee with nothing ticked, or step 5 with nothing ticked |
| MEAL | Only Meal Management | Step 5, tick only Meal Management |
| LA, LM | Lead agent / manager | Step 4/5, set the "lead role" |
| CL-A1, CL-A2, CL-B1, CL-IND | Clients | Step 6 |

Use one **separate browser profile** per account. Write all emails and passwords in a private sheet. Use a catch-all mailbox so you can read every email.

### A4. Test data to prepare (once)

1. **Departments:** create D1 and D2 at Employees → "Departments and titles" (`/admin/employee-setup`). Pick the Team Leaders (TL1, TL2) only after those employees exist and belong to the department (see HRM-C01).
2. **Employment types:** "Full-time" (with probation), "Part-time", "Contract". Different notice days.
3. **Attendance rules:** put your test PC's public internet address in the office address list. Page: `/admin/attendance`. Keep your phone on mobile data as the "outside" address.
4. **Service S1:** create a service with one question of each type (text, number, choice, file, date) and one "show only if" rule. Publish it. Page: `/admin/services`.
5. **Work template** for D1 and D2, linked to service S1. Page: `/admin/projects/templates`.
6. **Currencies:** BDT and USD, with an exchange rate.
7. **Two client companies** (A and B) with at least one order each, so there is data to try to "steal".
8. **Make sure these are running** (ask the developer): scheduler cron, Horizon (queues), Reverb (live updates), Redis, mail catch-all. Without the scheduler, reminders, auto end-of-day, digests and the nightly jobs cannot be tested.
9. **Make a backup** before you begin (Admin → Configuration → Backup) so staging can be restored if you break it.

### A4b. The numbers this guide uses, and where they live

Some limits are **settings you can change on a screen**; others are **fixed in the server configuration** (the developer changes them, not you). Ask the developer to confirm the live values before testing; if a value differs, use the live value in the tests.

| Rule | Default | Changed where |
| --- | --- | --- |
| Quotation needs Super Admin approval when discount is **more than** | 10% | Server config only |
| ...or total is **more than** | 500,000 BDT / 5,000 USD | Server config only |
| Quotation valid for | 14 days | Server config only |
| Default VAT on a quotation | 15% | Server config only |
| Client order drafts open at once | 10 | Server config only |
| Services in one order (when allowed) / allowed at all | 5 / off | Count: server config. On/off: Configuration → agency settings ("several services in one order") |
| Draft reminders / removal | day 23 and 29 / day 30 | Server config only |
| Wrong staff passwords before lock | 5 | Server config only |
| Staff password must change after | 90 days | Server config only |
| Password re-asked for risky actions, then valid for | 15 minutes | Server config only |
| Email verification code | 6 digits, 10 min, 5 tries, new code every 60 s | Fixed in code |
| Credit note needs Super Admin above | 5,000 BDT | Agency settings |
| Expense needs a receipt above | 1,000 BDT | Agency settings |
| Optional holidays per person per year | 2 | Agency settings |
| Pay for work on off day / holiday | 0% (recorded only) | Agency settings |
| Project Manager warning at unfinished projects | 8 | Agency settings |
| Appeal window for an evaluation | (see screen) | Agency settings |
| Deliverable share link | 30 minutes | Fixed in code |
| Staff group call | up to 4 people | Fixed in code |
| Login limits | client 5/min and 10/hour per account; **staff/admin 3/min and 8/hour**; register 10/min; password reset 3/min | Fixed in code |

Where the agency settings screen is: Admin → **Governance** section → **Configuration** → agency settings (`/admin/configuration/agency`). It only edits the "Agency settings" rows above, not the "Server config" rows.

### A5. Standard recipes (referenced from many tests)

Read these once. Tests say "do recipe R3" instead of repeating them.

**R1. Try a page by typing the address (permission test).**
1. Log in as the account the test names (for example NOPERM).
2. Click the browser address bar, type the full address (site address plus the path from the test), press Enter. Do **not** use the menu; the menu hides things and that is not the test.
3. Pass = you see a "403 / not allowed" error page, or you are sent to the login/home page, and **no private data** is shown anywhere (also try *View page source* and look: no names, amounts or ids that you should not see).
4. Fail = you see the page, data, or an error 500.

**R2. Try the same action with a changed number (cross-access test, "IDOR").** (Leads and calls use long codes instead of numbers: copy the code from another account's address bar.)
1. Log in as account X and open one of your own records, for example `/projects/12`. Note the number in the address (12).
2. Find a record that belongs to a different company/person/department (the number from the other account's address bar, for example `/projects/37`).
3. In account X, type the address with the other number and press Enter.
4. Pass = 403 or 404 and no data. Fail = you can see or change it.

**R3. Double click / double submit test.**
1. Open the form, fill it in.
2. Click the main button (Save/Send/Pay) **twice very fast**, or open the same page in two tabs and click in both.
3. Pass = only **one** record/payment/email is created. Fail = two or an error.

**R4. Check the email.**
1. Open the catch-all mailbox.
2. Find the newest message to the right person. Check: right recipient, right subject, no `{placeholder}` text left, links open and work, amounts and dates correct, no other client's data.

**R5. Check the change history.**
1. Log in as SA1 or MA. Open `/admin/change-history` (or the history link on the record, which opens `/admin/history/{type}/{id}`).
2. Find the latest entry for the record. Check: who, when, what changed (before and after), the written reason if one was asked for.
3. NID and birth date must **never** appear in the history values.

**R6. Script-injection test (XSS).**
1. In the text field being tested, type exactly: `<script>alert(1)</script>` and, in another test, `"><img src=x onerror=alert(1)>`.
2. Save, then open the place where another user sees this text (screen, email, PDF).
3. Pass = the text is shown as plain text and **no pop-up appears**. Fail = a pop-up appears or the layout breaks.
(If a pop-up appears, click OK, it is a Fail S1. It cannot block your browser the way a real attack would.)

**R7. Upload test.** For every file upload field, try these files one by one:
1. A correct file (a small PDF or JPG). Expect: accepted.
2. A file with the wrong type (rename `test.exe` or `test.php`). Expect: refused with a clear message.
3. A file with a double name `photo.php.jpg`. Expect: refused, or stored safely and never run.
4. A file over the size limit (make a 60 MB file). Expect: clear message, no crash.
5. An empty file (0 bytes). Expect: refused.
6. The EICAR anti-virus test file (a harmless text file all virus scanners flag; the developer can give it to you). Expect: refused or quarantined (only when the scanner is installed).
7. After a good upload, copy the file's download address and open it in a **private/incognito window** without logging in. Expect: refused (files are private).

**R8. Time travel (for rules that depend on the date).**
Ask the developer to either set the staging server date forward, or run the named command (for example `php artisan schedule:run` or the specific command in the test). Write down what date you used. Tests that need this say "needs time travel".

**R9. Replay a request (for "hidden button" security tests).**
1. Log in as a person who **can** do the action. Open browser Developer Tools (F12) → Network tab.
2. Do the action once. Find the request in the list (a POST/PUT/DELETE). Right click → Copy → Copy as fetch (or use Postman).
3. Log in as a person who must **not** be allowed. In the console paste and run the copied request after replacing the cookie (or simply run it in that user's browser console with the same address).
4. Pass = the server answers 403 and nothing changes. Fail = it works.
Note: if this is too technical, ask the developer to do R9 with you. Never skip a security test silently; mark it Blocked.

**R10. Look for hidden data in the page (data leak test).**
1. Open the page, press Ctrl+U (page source) or F12 → Network, click the page request, then *Response*.
2. Use Ctrl+F to search for something that must be hidden (for example a salary amount, the word "internal", another company's name).
3. Pass = it is not anywhere in the data, not even if hidden on screen.

**R11. Watch for live updates.** Open the same list in a second browser. Do the action in the first. Pass = the second browser updates **without** refreshing (within a few seconds).

**R12. Always look at the browser console.** Press F12 → Console. Red errors on any page you visit during a test are worth a note (S3 unless the page is broken).

### A5b. Menu names you will meet

**Staff portal (`/staff`) menu:** Home, Attendance, Leave, Evaluations, **News** (announcements), Tasks, Rooms (project rooms), Alerts, Chat, Meetings, Documents, Payslips, Expenses, My profile.
**Admin (`/admin`) sections:** Overview, People & structure, Production, Governance, Communication, Website, Operations control, Intelligence. Each module sits in one section (for example Employees, Attendance, Evaluations, Payroll are in **People & structure**; Clients, Companies, Order Requests, Projects in **Production**; Users, Roles, Configuration, Emergency in **Governance**; Invoices, Expenses, Accounting in **Operations control**). Click a section card on `/admin`, then the module.
**Client portal:** a "My Orders" entry with tabs Start an order, My requests, My quotations, My invoices; plus Projects, Profile.

### A6. Order to test in

1. Part B: Sign-in and security of accounts
2. Part C: Roles, permissions, Super Admin controls
3. Part D: Staff structure and employees
4. Part E: Attendance and leave
5. Part F: Client accounts and companies
6. Part G: Services, order forms, drafts
7. Part H: Order requests, quotations, orders
8. Part I: Invoices and payments
9. Part J: Projects, tasks, deliverables
10. Part K: Staff portal (tasks, chat, meetings, announcements)
11. Part L: Evaluations, payroll, expenses
12. Part M: Accounting
13. Part N: Communication, leads, meals, AI, website CMS
14. Part O: APIs
15. Part P: Cross-cutting security
16. Part Q: Non-functional
17. Part R: Regression and sign-off

---

## PART B. Sign-in and account security (AUT)

### B1. Client registration and login

### AUT-C01 Register as a business client
Who: guest (not logged in) · Where: `/register`
Steps:
1. Open the page in a private window.
2. Choose "Business". Fill name, email (use a new test email), username, password (strong), company name and company details.
3. Submit.
Expect:
- Account is created; you are asked for a **6-digit code** (sent to the email).
- You cannot open `/dashboard` yet (try typing it; you are sent back to verify).
- An email with the code is in the mailbox. Do recipe R4.

### AUT-C02 Register as an individual
Who: guest · Where: `/register`
Steps: 1. Choose "Individual". 2. Fill the form, no company. 3. Submit.
Expect: account created, code email sent, no company fields required.

### AUT-C03 Verify the email with the code
Who: the new account · Where: the verify screen
Steps: 1. Read the 6-digit code from the mailbox. 2. Type it in within 10 minutes. 3. Submit.
Expect: you land inside the client portal. The profile shows email as verified.

### AUT-B01 Five wrong codes lock the tries
Who: new unverified account · Where: verify screen
Steps: 1. Type a wrong code, submit. Repeat until 5 wrong tries. 2. Now type the **correct** code.
Expect: after 5 wrong tries the system stops accepting tries, even the right code, until you ask for a new code.

### AUT-B02 Code expires after 10 minutes
Steps: 1. Request a code. 2. Wait 11 minutes (or use time travel R8). 3. Enter the correct code.
Expect: refused as expired; a new code works.

### AUT-B03 Resend limit (60 seconds)
Steps: 1. Click "resend code". 2. Click it again at once. 3. Wait 60 seconds and click again.
Expect: second click is refused with a wait message; third works. Only the **newest** code is valid.

### AUT-B04 Login by email and by username
Who: a verified client · Where: `/login`
Steps: 1. Log in with email + password. Log out. 2. Log in with username + password.
Expect: both work.

### AUT-B05 Password rules
Who: guest · Where: `/register`
Steps: Try each password and submit: `abc`, `abcdefgh`, `Abcdefgh`, `Abcdefg1`, then `Abcdefg1!`.
Expect: the first four are refused with a message that says what is missing (length, number, symbol, mixed case). The last is accepted (in production the full rule is enforced; if staging is not in production mode, note it).

### AUT-B06 Same email twice
Steps: 1. Register `Test@Example.com`. 2. Register `test@example.com`.
Expect: refused; no duplicate account.

### AUT-B07 Suspended company is blocked at once
Who: MA/staff with Companies permission, and CL-A1 in another browser · Where: `/admin/companies`
Steps:
1. CL-A1 logs in and stays on a page.
2. Staff open Company A, click Suspend, give a reason.
3. CL-A1 clicks any link.
4. Staff click Reinstate. CL-A1 logs in again.
Expect: step 3: CL-A1 is blocked (message about suspension) and cannot log in until step 4. After reinstate it works. History shows both actions with reason (R5).

### AUT-S01 Login throttle counts the account, not only the address
Who: guest · Where: `/login` (clients) and `/admin/login`, `/staff/login` (staff)
Steps: 1. Enter a real client email with a wrong password 6 times in a minute (limit: 5 a minute, 10 an hour per account). 2. Do the same with a staff email (limit: **3 a minute, 8 an hour**). 3. Change your address (phone hotspot) and try the same email again.
Expect: after the limit you see "too many attempts" (429) and must wait; also from another address for the same email. The message does not say whether the email exists.

### AUT-S02 No account enumeration in forgot-password
Where: `/forgot-password`
Steps: 1. Submit a real email. 2. Submit `nobody-xyz@example.com`.
Expect: both show the **same** message. Mail is sent only for the real one.

### AUT-S03 Reset link is single use and expires
Steps: 1. Request a reset, open the link, set a new password. 2. Open the same link again. 3. Request another, wait past expiry (R8), open it.
Expect: steps 2 and 3 are refused.

### AUT-S04 Social login: new account
Where: `/login` → Google/Facebook button
Steps: log in with a Google account that has no account here.
Expect: account created, already verified, you cannot log in with a password you never set (use forgot-password to set one).

### AUT-S05 Social login must not take over an unverified account (S1 if it fails)
Steps:
1. Register `victim@example.com` by password but do **not** verify the email.
2. In another window use social login with a Google account whose email is `victim@example.com`.
Expect: the social login is **refused**; the account is not linked or logged in.

### AUT-S06 Social login restores a self-deleted account
Steps: 1. Delete an account with `/profile` → delete account. 2. Log in with social login using the same email.
Expect: account restored with the original email.

### AUT-S07 Unknown social provider
Steps: open `/auth/github/redirect`.
Expect: 404, no stack trace.

### B2. Staff and admin sign-in

### AUT-C10 Each user type reaches the right home
Steps: 1. Admin logs in at `/admin/login`. 2. Employee logs in at `/staff/login`. 3. Client at `/login`.
Expect: admin sees the section cards at `/admin`; employee sees `/staff` home; client sees `/dashboard`.

### AUT-B10 Five wrong passwords lock a staff account
Who: any employee · Where: `/staff/login`
Steps: 1. Enter a wrong password 5 times (do it slowly, one a minute or more, so the 3-a-minute limit does not stop you first). 2. Enter the right one.
Expect: the account is locked and the right password is refused. An email "Your account is locked" arrives with an **Unlock my account** link (valid one day). As MA open `/admin/locked-accounts`: the person is listed.

### AUT-B11 Unlock (two ways)
Who: the locked person, and an admin with permission · Where: the email link, and `/admin/locked-accounts`
Steps: 1. Click the **Unlock my account** link in the email. Log in. 2. Lock the account again and this time unlock it from `/admin/locked-accounts` as admin.
Expect: both ways work; the signed link stops working after one day (needs time travel) or after a tampered signature; history has an entry (R5).

### AUT-B12 Two-step sign-in with an authenticator app
Who: an employee · Where: `/two-factor/setup`
Steps: 1. Scan the QR with an authenticator app. 2. Enter the 6-digit code to confirm. 3. Save the recovery codes. 4. Log out and log in.
Expect: after the password you are asked for a code; the correct code lets you in; a wrong code is refused.

### AUT-B13 Recovery code works once
Steps: 1. Log out. 2. Log in, use a recovery code. 3. Log out and try the same code again.
Expect: first works, second refused.

### AUT-B14 Emailed code instead of the app
Where: `/two-factor/challenge`
Steps: choose the emailed code option; use it; try an old code and a wrong code.
Expect: right code works; expired/wrong refused and limited.

### AUT-B15 Two-step is on for everyone by default
Who: MA · Where: `/two-factor/setup` and the "required" switch (`/two-factor/required`)
Steps: 1. Create a new employee and log in as them for the first time. 2. Note what happens. 3. As MA, look for the switch that requires two-step for everyone; turn it off then on (it may already be on by default).
Expect: with the requirement on, the new staff member must set up two-step before anything else.

### AUT-B16 Turn two-step off needs the password
Steps: in `/two-factor/setup` choose Disable.
Expect: password asked; wrong password refuses; right one disables.

### AUT-B17 New browser alert
Steps: log in as a staff member from a browser never used before.
Expect: an email "new sign-in" is sent. (R4)

### AUT-B18 Password expires after 90 days
Needs time travel (R8). Steps: move the date 91 days forward, log in as staff.
Expect: forced to `/staff/password-expired` and must set a new password before continuing. The new password cannot be the same as the old.

### AUT-B19 Staff password reset
Where: `/staff/forgot-password`
Steps: 1. Request reset for an employee. 2. Use the link and set a new password. 3. Try the old password. 4. Check that other open sessions of this person are ended.
Expect: old password refused, new one works.

### AUT-B20 End-work button
Who: an employee logged in · Where: staff home
Steps: click "End work"; enter password when asked.
Expect: day end time is saved and you are logged out. Wrong password: nothing happens.

### AUT-B21 Screen lock with PIN
Where: `/screen/lock`
Steps: 1. Set a PIN in settings. 2. Click Lock. 3. Try wrong PINs. 4. Enter right PIN.
Expect: locked screen hides everything; wrong PINs are limited; right PIN returns you to the same page; "sign out" is possible from the lock screen.

### AUT-B22 Signed-in devices list
Where: `/screen/sessions`
Steps: 1. Log in on two browsers with the same account. 2. In the first, open the list and end the second session. 3. In the second browser click any link.
Expect: second browser is logged out at once.

### AUT-B23 A person who left cannot log in
Steps: 1. Finish an offboarding (see HRM-B17). 2. Try to log in with that account. 3. Try an old API token.
Expect: login and token refused.

### AUT-B24 Suspend and reinstate staff
Who: MA · Where: `/admin/emergency` or Employees
Steps: 1. Suspend one person with a reason; then suspend two people together. 2. They try to log in. 3. Reinstate.
Expect: suspended cannot log in; reinstated can. Reason is in history.

### AUT-S10 Login doors and account types
Steps: 1. Log in as an **employee with no permissions** at `/admin/login`, then at `/staff/login` (same account works at both doors by design). 2. At `/admin` note what that person can see. 3. Try the same email and password at the **client** `/login`. 4. Try a client's email and password at `/admin/login` and `/staff/login`.
Expect: step 1 works at both doors; step 2 shows no modules (or only the overview) and every module address is refused; steps 3 and 4 are refused: a staff password never works as a client, and a client password never works for staff. No half-session either way.

### AUT-S11 Password asked again for risky actions
Where: `/screen/confirm-password`
The password re-ask applies to these actions only: restore a backup, close year, reopen books, change a salary or bank detail, decide or mark paid or reopen payroll, emergency switches and suspend, merge companies, create/edit/delete an admin, storage clean-up, erase from the recycle bin.
Steps: 1. As the right person do one of them. 2. On the password page press cancel, then try again with a wrong password, then the right one. 3. Do a second risky action within 15 minutes. 4. Wait over 15 minutes and do another.
Expect: step 2 cancel = nothing changed, wrong password refused; step 3 does not ask again; step 4 asks again.

### AUT-S12 Access change logs a person out
Who: MA (and a staff member in another browser)
Steps: 1. Staff member is logged in and on a page. 2. MA removes one permission from the staff member (reason required). 3. Staff member clicks a link.
Expect: staff member is logged out and must log in again. MA is never logged out by this.

### AUT-S13 New session after login
Steps: F12 → Application → Cookies: note the session cookie value before login, log in, note it again.
Expect: the value changed after login.

### AUT-S14 Cookie flags
Steps: F12 → Application → Cookies, look at the session cookie.
Expect: HttpOnly yes; Secure yes (on https); SameSite Lax or Strict.

### AUT-S15 Monitoring pages are mother admin only
Where: `/horizon`, `/pulse`, `/health`
Steps: open each as MA, SA1, HR, NOPERM, a client.
Expect: only MA can open them; the rest are refused (R1).

---

## PART C. Roles, permissions and Super Admin controls (PRM / SAD / CFG)

### C1. Roles and admins

### PRM-C01 Create a role
Who: MA only · Where: `/admin/roles`
Steps: 1. Click New role. 2. Name it "Test HR". 3. Tick 3 permissions. 4. Save. 5. Open `/admin/roles` as SA1.
Expect: role is in the list with those permissions. SA1 (full access, not mother admin) is **refused** at `/admin/roles`. There are no ready-made HR/Finance roles; if you see roles already, note their names.

### PRM-C02 Edit a role changes people at once
Steps: 1. Give the role to person X (Admins/Employees form). 2. Log in as X and note what the sidebar shows. 3. As MA add one more permission to the role. 4. As X, reload.
Expect: X gets the new section on the next page load. Remove it again: it disappears.

### PRM-C03 Delete a role in use
Steps: try to delete the role that X still has.
Expect: refused with a message, or X is safely moved; X is never left half-configured.

### PRM-C04 Create an admin with a role plus extra permission
Who: MA only · Where: `/admin/users/create` (needs password re-confirm)
Steps: 1. Fill name, email, password (at least 8 characters). 2. Pick a role, tick one extra permission (or tick "full access" for a Super Admin). 3. Optionally choose a lead role. 4. Click **Save Admin**. 5. Log in as the new admin.
Expect: they see exactly the sections from the role plus the extra permission; Overview appears automatically. For a non-mother admin, `/admin/users/create` is refused (403).

### PRM-C05 Edit and delete an admin
Steps: edit the name and permissions; delete a test admin.
Expect: saved; delete works; you can never delete or demote the last mother admin.

### PRM-B01 Access changes need a written reason
Steps: 1. Change a person's role or permissions. 2. Look at the form before saving.
Expect: a reason box is required. After saving: R5 shows the reason; the person got an **email and an in-portal alert** (R4).

### PRM-B02 Only the mother admin changes access
Steps: 1. Log in as SA1 (full access) and as HR. 2. Open `/admin/users` and try to open another person's Edit page and save a permission change (R9). 3. As an ordinary admin, edit **your own** name/password at `/admin/users/{your id}/edit`.
Expect: SA1 and HR cannot create admins, delete admins or change anyone's access (403). Anyone may edit their own name, email and password only. MA cannot change their own permissions either.

### PRM-B03 Super Admin means "full access"; only MA can grant it
Steps: as SA1 try to tick "full access" on anyone (R9 on the user update). As MA tick it for a test admin.
Expect: SA1 is refused; MA can.

### PRM-B04 Scoped permissions (team vs all)
Steps: 1. Give approver A "approve leave: team" and approver B "approve leave: all". 2. Have E1 (team of A) and E3 (other team) request leave. 3. Log in as A and B and look at the requests.
Expect: A sees only the team's request; B sees both.

### PRM-B05 Becoming Team Leader gives no extra power
Steps: make an employee Team Leader of a department. Log in as them and look at the menus.
Expect: they have no new approval or admin powers until an admin grants them.

### PRM-B06 Mother-admin-only pages
Steps: log in as SA1 (full access) and open `/admin/emergency`, `/admin/roles`, `/admin/storage-cleanup`, `/admin/application-log`, `/admin/lead-settings/general`.
Expect: all refused (R1). MA can open all.

### PRM-B07 Previous-editor approval between Super Admins
Where: `/screen/edit-approvals` (Super Admins only)
Applies only to these actions on a record **another Super Admin last changed**: change a salary, issue an invoice, void an invoice, give a credit note, cancel an order, record a refund, suspend a client company. It applies to full-access Super Admins (SA1, SA2); **the mother admin is never held back**.
Steps: 1. SA1 issues invoice X. 2. SA2 tries to void invoice X. 3. SA2 sees that the change must wait and a request is on file. 4. SA1 opens `/screen/edit-approvals` and approves it (SA1 cannot approve their own request). 5. SA2 repeats the void. 6. Repeat step 2 as MA. 7. Repeat with a record SA2 changed last by SA2 themself.
Expect: step 2 waits with a request filed; SA2 cannot approve it; after step 4 the change goes through once; MA is never asked; same Super Admin editing again is not asked. A request waiting over a day triggers a reminder to approvers.

### PRM-B08 Meal-only admin is kept out of the dashboard
Who: MEAL
Steps: log in; then type `/admin/dashboard` and `/admin/employees`.
Expect: you land on Meal self-service; other pages are refused.

### PRM-B09 Every menu item matches its permission
Steps: 1. Make an admin with exactly one section. 2. Log in. 3. Note the visible menu items. 4. For each item **not** shown, type its address (R1).
Expect: hidden items are refused by address too. Repeat for 3 different sections.

### PRM-B10 Agency overview
Where: `/admin/agency-overview`
Steps: as SA1 view it; click the hide switch; reload. As HR open it.
Expect: SA sees the "waiting for decision" list and figures; the hide switch is remembered per person; HR is refused.

### PRM-B11 Three "keep back from HR" switches
Who: SA1 · Where: `/admin/configuration/agency`
Steps: 1. Switch on "hide date of birth, phone, addresses from HR". 2. Open an employee as HR (R10 search the page for the birth date).
Expect: the field is missing from the page data for HR, still visible for SA1. Repeat for the personal email/emergency contact switch.

### PRM-B12 Module release switch
Where: `/admin/configuration/modules`
Steps: 1. Turn a module off. 2. Type its address as an allowed admin and as MA.
Expect: it is unavailable to everyone (also via API) until switched back on.

### PRM-S01 Permission sweep with NOPERM (most important security test)
Who: NOPERM
Steps: 1. Prepare the address list (Appendix A). 2. Type each `/admin/...` address (R1). Do at least 80 including: `/admin/employees`, `/admin/payroll`, `/admin/invoices`, `/admin/accounting`, `/admin/projects`, `/admin/leads`, `/admin/configuration`, `/admin/users`, `/admin/roles`, `/admin/change-history`, `/admin/emergency`, `/admin/meal-management`.
Expect: every one is refused. Count: zero pages show data; zero show a 500 error.

### PRM-S02 Section boundary
Steps: log in as an admin with only the Website section. Type addresses of People, Production, Operations modules.
Expect: refused.

### PRM-S03 Actions without permission are refused by the server
Steps: do R9 for 5 actions: save an employee, issue an invoice, approve payroll, approve a quotation discount, delete a project file. Replay each as NOPERM.
Expect: 403 each; nothing changed.

### PRM-S04 Records of other teams (IDOR)
Steps: do R2 for: an employee page, a leave request, an expense, a project, an invoice.
Expect: refused for people outside the scope.

### PRM-S05 History screens respect permissions
Steps: as HR without salary permission open `/admin/history/salary/{id}` (take the id from SA1's screen).
Expect: refused or empty.

### PRM-S06 Salary hidden in the data
Steps: HR without salary permission opens an employee page. Do R10, search for the salary number.
Expect: not found anywhere in the page data.

### PRM-S07 Personal data is encrypted and not in history
Steps: 1. Save a NID and birth date on an employee. 2. Ask the developer to look at the database column. 3. Open the history (R5).
Expect: database value is not readable text; history shows that the field changed but never the value.

### PRM-S08 "View as" is read only
Who: MA/SA · Where: employee page → View as
Steps: 1. Start view-as for E1. 2. Try to save something, send a message, request leave. 3. Click Stop (`/staff/view-as/stop`).
Expect: you see E1's screen but every write is refused; start and stop are in history.

### PRM-S09 Mother admin cannot be removed
Steps: as SA1 try to delete, suspend, demote or edit MA's password.
Expect: refused.

### PRM-S10 Recycle bin
Where: `/screen/recycle-bin`
Steps: 1. Delete a test record (for example a blog). 2. Open the bin as an allowed admin and restore it. 3. Delete again and erase for good with a written reason. 4. As HR (not allowed) open the bin.
Expect: restore works; erase needs reason and the right role; records in the "protected" group (financial/legal) cannot be erased by SA; every action in history.

### PRM-S11 Change history cannot be edited
Where: `/admin/change-history`
Steps: look for any edit/delete button; try a DELETE/PUT request on it (R9).
Expect: none exist; refused.

### C2. Emergency controls (MA only)

### SAD-B01 Switch off the client portal
Where: `/admin/emergency` (MA only, password asked)
Steps: 1. Switch the client portal off. 2. As CL-A1 open any client page and a client API address with a token. 3. As staff open staff and admin pages. 4. Switch it back on.
Expect: clients get a 503 page "The client portal is switched off for the moment" (web and `/api/v1` client routes); staff are not affected. After step 4 clients work again. The staff API is **not** covered by this switch.

### SAD-B02 Pause client messaging
Steps: switch it on; CL-A1 tries to send a message in the support chat and in a project room (web and `POST /api/v1/projects/{id}/messages`); open the earlier messages.
Expect: sending is refused (423 for requests that expect JSON: "Messaging is paused for the moment. You can still read your earlier messages"); reading old messages still works.

### SAD-B03 Pause registrations and orders
Steps: 1. Switch registrations off: open `/register`, submit the form. 2. Switch orders off: start a new draft and submit an existing draft (web, and `POST /api/v1/order-drafts`).
Expect: registration submit refused with 503 "New registrations are paused". Starting or submitting a draft is refused (web 503; API 423 "New orders are paused ... Your saved drafts are safe"); saved drafts stay intact. Switch back: all work again.

### SAD-B04 Suspend and restore staff logins
Steps: suspend all staff logins; try to log in as E1; restore one person (`/admin/emergency/restore/{employee}`).
Expect: only the restored person can log in. Password confirmation was asked for every step.

### SAD-B05 Stop automation
Where: `/admin/automation`
Steps: 1. Create a rule that sends an alert on a simple trigger. 2. Press Emergency stop. 3. Cause the trigger.
Expect: the rule does not fire while stopped; works after restart.

### SAD-S01 Only MA
Steps: open every emergency address as SA1 and HR (R1) and replay a toggle (R9).
Expect: refused.

### SAD-F01 Settings history
Steps: after each switch open the settings history (R5).
Expect: who, when, why recorded.

### C3. Agency configuration

### CFG-C01 Edit agency settings
Where: Admin → Governance → Configuration → agency settings (`/admin/configuration/agency`)
Steps: change one setting at a time and save, writing a reason when asked. The screen only has these groups: Ordering (several services in one order), Project alerts (days before due, escalation days, approval nudge days, client reminder days), Project managers (weekly hours, PM project warning), Leave (optional holidays), Accounting (accountant sign-off before closing a year), Invoices (Mushak 6.3 layout), Privacy (three "show only to Super Admins" switches), Attendance (pay for off-day work), Orders (retire old Client Workflow), Expenses (receipt-required amount, credit-note approval amount, financial year start month), AI assistant (monthly reply cap), Client support (support hours, clients may delete own account), Evaluations (appeal window days).
Expect: saved; the next related action uses the new value; every change appears in the **settings history** with who/when. The discount limit, 14-day validity, lock count and 90-day password rule are NOT on this screen (see A4b).

### CFG-C02 Edit message wording
Where: `/admin/configuration/messages`
Steps: 1. Edit a client email text using a placeholder. 2. Trigger the email. 3. Delete your edit to go back to the default.
Expect: email shows your text with the placeholder filled; after delete, default text again.

### CFG-C03 Terms versions
Where: `/admin/configuration/terms`
Steps: 1. Publish new terms. 2. Create a new quotation. 3. Open an old, already sent quotation.
Expect: the new quotation uses the new version number; the old one keeps the old.

### CFG-B01 Backup download
Where: `/admin/configuration/backup`
Steps: 1. Click download. 2. Unzip. 3. Check three `.sql` files (client, admin, meal). 4. Ask the developer to confirm no temporary files are left on the server.
Expect: zip downloads; files open as text SQL.

### CFG-B02 Restore (only on a throwaway copy)
Who: MA · Where: `/admin/configuration/restore`
Steps: 1. Make a small change (rename a test department). 2. Restore the backup taken earlier. 3. Look at the data.
Expect: a safety backup is taken first; restore replaces data completely or not at all; the rename is undone.

### CFG-S01 Who can back up and restore
Steps: open both addresses as HR and as SA1 (R1).
Expect: backup needs the configuration permission; restore is MA only and asks for password.

### CFG-S02 A changed backup is refused
Steps: ask the developer to change one byte in a backup file. Try to restore it.
Expect: signature check fails and nothing is changed.

---

## PART D. Staff structure and HR (HRM)

### D1. Departments, job titles, employment types

### HRM-C01 Department: create, edit, delete
Who: HR (or MA) with the Employees permission · Where: **Admin menu → People & structure → Employees → button "Departments and titles"** (top right, next to "Add employee"). Address: `/admin/employee-setup`. The page is titled "Departments and job titles".
Steps:
1. On that page find the box **Departments**. Type the name ("Test Dept") in the field "New department" and click **Add**. (There is no Team Leader field at this step.)
2. The department appears as a row. Change its name in the row and click **Save**.
3. A Team Leader is chosen **after** creation, in the row's dropdown. It lists only employees who already belong to this department, and says "Add an employee first" when there are none. So: create the employee first (HRM-C10, choose this department), come back, pick the person as Team Leader, click Save.
4. Try to delete the department while the employee is still in it.
5. Move the employee out, then delete.
Expect: step 1 and 2 saved and shown. Step 3 leader saved. Step 4 delete refused. Step 5 delete works.
Note for set-up: because the leader must already be in the department, create D1 and D2 first, then employees E1/E2/E3 in them, then set TL1/TL2 from those employees (TL1 can be one of the D1 employees).

### HRM-C02 Job titles and employment types
Steps: add, edit and delete a job title; add an employment type with notice days, probation, joining letter, extra-hours rule and festival-bonus rule.
Expect: saved; the settings show up later in leave, payroll and offboarding (checked in those parts). Delete is refused when in use.

### HRM-C03 Offboarding checklist templates
Where: `/admin/employee-setup` → Checklist
Steps: add 3 items; edit one; delete one.
Expect: saved; new offboardings get the items.

### HRM-B01 Team Leader must belong to the department (and be active)
Steps: set an employee from D2, then an employee who has left, as Team Leader of D1.
Expect: refused: "A Team Leader must work in the department they lead" / "Only an active employee can be a Team Leader".

### HRM-B02 Only one Team Leader per department
Steps: try to set a second Team Leader on D1.
Expect: refused (or the first is replaced after confirmation, as the screen says); never two.

### HRM-B03 One person in several departments
Where: employee edit → departments
Steps: put E1 in D1 and D2.
Expect: saved; the workload page (`/admin/projects/workload`) counts E1 in both.

### D2. Employee records

### HRM-C10 Create an employee with a login
Who: HR (or MA) · Where: Employees → **Add employee** (`/admin/employees/create`)
Pre: at least one department, job title and employment type exist (HRM-C01/C02).
Steps:
1. Fill employee code (must be unique), full name, department, job title, employment type, joined date. Optional: probation end, contract end (must be after joined date), personal details, birth date (must be before today), manager, extra managers (max 10).
2. Fill the sign-in **email** (must not already exist) and a **password** (strong).
3. Save.
Expect: employee is in the list and org chart; the login exists with **no permissions**; the employee logs in at `/staff/login` (and is asked to set up two-step). **Roles:** the form shows a **Roles** checklist under the sign-in email and password, but **only when the mother admin is logged in** (HR and Super Admins do not see it; they use HRM-C10b later or ask the mother admin). **No welcome email is sent**, so give the password to the person yourself. Missing required fields or a duplicate code/email are refused with a message.

### HRM-C10b Give a new employee a role
Who: **MA only** · Where: Add employee form, or later Governance → Admins
Pre: the role exists. Make it first at Governance → **Roles** (`/admin/roles`). There are no ready-made roles, and the per-section roles are hidden on purpose.
Steps (at creation):
1. Log in as MA. Open Employees → **Add employee**.
2. In the **Sign-in account** box, under email and password, find **Roles**. If it says "No roles yet", create roles first (above).
3. Fill the rest of the form and tick one or two roles.
4. Click Save. If asked, confirm your password and press Save again (the form may be empty after the password page; refill it).
5. Open Governance → Admins, find the person, and check the roles are ticked. Log in as them (another browser profile) and check the sidebar.
Steps (later, for an existing employee): Governance → **Admins** → Edit → tick the role, write a **reason**, Save.
Expect: the new employee has exactly the sections the role gives; the audit history shows "Given when the employee was added"; as HR or SA1 the Roles checklist is **not shown**, and replaying the request with `roles` (R9) is refused (403); with no role ticked nothing changes and no password page appears.


### HRM-C11 Edit an employee
Steps: change department, manager, job title, off-days, and an extra field. Save. Open the employee again.
Expect: values saved; a new dated line is added to the job history; history (R5) shows the changes.

### HRM-C12 Photo and signature
Steps: upload a photo and a signature (R7).
Expect: accepted types only; images appear on the profile.

### HRM-C13 HR documents
Where: employee page → documents, or `/admin/employees/documents`
Steps: upload a PDF; download it; delete it.
Expect: stored privately (R7 step 7); download works for permitted people only; delete is logged.

### HRM-C14 Discipline records
Where: `/admin/employees/discipline`
Steps: 1. Create a warning for E1. 2. Log in as E1 and open `/staff` records, read it and write a reply. 3. As HR withdraw the record.
Expect: E1 sees it and can reply; "withdrawn" is shown but the record is not deleted.

### HRM-C15 Letters from templates
Where: `/admin/employees/paperwork`
Steps: 1. Create a letter template with placeholders. 2. Click Generate for E1. 3. Open E1's documents. 4. Edit the template, generate again.
Expect: a PDF appears in E1's documents with the name and fields filled; the second one is a new version; the first is kept. Delete a template: old letters stay.

### HRM-C16 Company policies
Where: `/admin/employees/documents` (policies) and `/staff` for the employee
Steps: 1. Create a policy. 2. As E1, click Acknowledge (`/staff/policies/{id}/acknowledge`). 3. As HR toggle the policy off.
Expect: acknowledgement is stored with date/time; off policies are no longer requested.

### HRM-C17 Extra HR fields
Steps: add a field (`/admin/employees/extra-fields`), fill it for E1.
Expect: appears on every employee, value saved per person.

### HRM-B10 No reporting loop
Steps: set A's manager to B, then B's manager to A.
Expect: the second save is refused.

### HRM-B11 Leave goes to the right approver
Steps: E1 asks for leave; TL1 asks for leave.
Expect: E1's goes to the direct manager; TL1's goes to a Super Admin.

### HRM-B12 Employees edit only contact details
Who: E1 · Where: `/staff/profile`
Steps: try to edit job title, department, manager, salary; edit phone and emergency contact.
Expect: job fields are read only; contact and emergency details save. Replay a PUT with the job field (R9): ignored/refused.

### HRM-B13 Name, NID, bank changes need HR approval
Where: `/staff/profile` (change request) and `/admin/employees/paperwork`
Steps: 1. E1 requests a bank change. 2. Check the profile: old value still shown. 3. HR approves (or rejects). 4. Recheck.
Expect: old value stays until approved; after approval new value is used by payroll; reject keeps old.

### HRM-B14 Contract and probation reminders
Needs time travel (R8). Steps: set a probation end date a few days ahead and run the daily jobs.
Expect: an email/alert to HR/manager before the date.

### HRM-B15 Start offboarding
Where: employee page → Offboarding (`/admin/employees/{id}/offboarding`)
Steps: choose the type and a reason, enter the **notice date**, leave the last working day empty; then try a last working day **before** the notice date; try on an employee who already left.
Expect: last working day = notice date + the notice days of the employment type; an earlier last day is refused; only an **active** employee can start leaving; checklist items appear.

### HRM-B16 Finish is refused until everything is clear (important)
Steps: 1. Leave one checklist item unticked and click Finish. 2. Tick all items for TL1 (leads a department) and click Finish. 3. Tick all items for someone who has direct reports and click Finish.
Expect: Finish is **refused**, naming each problem: unticked items, still leads a department, still manages people. Fix each (tick items; give the department another Team Leader; move the reports to another manager) and Finish works.

### HRM-B17 Finish offboarding properly
Steps: 1. Use an employee who leads nobody. 2. Tick all items. 3. Click Finish. 4. Try to log in as them. 5. Check the other-database job finished (ask the developer to look at the retry queue).
Expect: marked as "left"; login and tokens are off at once; nothing is left half done.

### HRM-B18 Final settlement
Steps: on the offboarding enter settlement amounts and save.
Expect: appears in payroll for that month; accounting entry (Part M).

### HRM-B19 Cancel offboarding
Steps: click Cancel on an open offboarding.
Expect: employee is active again; login unaffected.

### HRM-B20 Org chart and job history
Where: `/staff/org-chart`
Steps: compare with manager settings.
Expect: matches the data.

### HRM-S01 Employees cannot open each other's HR data
Who: E1 · Steps: R2 on `/staff/documents/{id}/download`, `/staff/payslips/{id}/pdf`.
Expect: refused for other people's ids.

### HRM-S02 HR without personal-data permission
Steps: do R10 on an employee page for NID, birth date and bank number.
Expect: absent from the data.

### HRM-S03 Uploads: bad files
Steps: do R7 on photo, signature and HR document uploads.
Expect: as R7.

### HRM-S04 Document download by changed id
Steps: R2 on `/admin/employees/documents/{id}/download`.
Expect: 403/404.

---

## PART E. Attendance, leave, holidays (ATT)

### E1. Setup

### ATT-C01 Attendance rules
Who: HR · Where: `/admin/attendance`
Steps: set working hours, grace minutes, weekly off days, office internet addresses. Save.
Expect: saved; a settings history entry exists.

### ATT-C02 Seasonal office hours
Steps: add a season (for example Ramadan hours) with date range; delete another.
Expect: inside the dates the new hours apply (check a sign-in during the season).

### ATT-C03 Holidays
Where: `/admin/attendance/holidays`
Steps: add a company holiday and an optional holiday; delete one.
Expect: shown on calendars; used by attendance, leave, **meal management**, payroll.

### ATT-C04 Leave types and allowances
Where: `/admin/attendance/leave`
Steps: add a leave type; set yearly days per employment type; switch unit (days/hours); edit; delete one.
Expect: saved; delete refused if used.

### ATT-C05 Remote day
Steps: approve a remote day for E1 for tomorrow.
Expect: E1 can sign in from outside on that day (see ATT-B03).

### E2. Daily attendance

### ATT-B01 Sign in from the office
Who: E1 on the office network · Where: `/staff`
Steps: log in (this starts the day).
Expect: attendance shows start time today; on time or late per rules.

### ATT-B02 Sign in from outside without remote day
Steps: E3 logs in on phone mobile data.
Expect: login/attendance start is refused with a message about the office address.

### ATT-B03 Sign in on a remote day
Steps: E1 (approved remote day) logs in from the phone.
Expect: allowed; marked remote.

### ATT-B04 Late arrival
Steps: sign in after grace time (or change the grace in settings to 1 minute).
Expect: marked late. If the "late days cost a day pay" setting is on, note the count for payroll (Part L).

### ATT-B05 Breaks
Where: `/staff/attendance`
Steps: click Break, wait, click back.
Expect: break time is counted; the person shows "on break" in chat presence.

### ATT-B06 Forgot to end the day
Needs scheduler/time travel. Steps: sign in, do not end, wait for the 10-minute job after closing time.
Expect: end time is set to the office **closing time** (not six hours off). Check the shown time against Asia/Dhaka.

### ATT-B07 Extra hours
Where: `/staff/attendance/extra-hours`
Steps: record 2 extra hours.
Expect: saved for information only; rule per employment type is respected.

### ATT-B08 Work on an off day
Steps: sign in on a weekly off day or holiday; check payroll later (PAY-B01).
Expect: marked as off-day work and paid per rule.

### ATT-B09 Attendance correction request
Steps: 1. E1 requests a correction (`/staff/attendance/requests`). 2. TL1 decides. 3. HR decides.
Expect: both approvals needed in order; the day changes only after the final approval; a refusal keeps the old time.

### ATT-B10 Field work day
Steps: request a field-work day; TL approves.
Expect: day counted as present, not absent.

### E3. Leave

### ATT-B11 Leave within allowance
Who: E1 · Where: `/staff/leave`
Steps: ask for 2 days. Log in as the direct manager and approve.
Expect: request goes to manager; TL1 is told about E1's open tasks; balance drops by 2.

### ATT-B12 Leave over the allowance
Steps: ask for more days than the balance shows.
Expect: refused with "You do not have enough days left of this leave this year."

### ATT-B13 Bad leave dates
Steps: try each: last day before first day; a request that runs from December into January; a half day over two days; a date far in the past; dates overlapping leave you already have; only holidays/off-days.
Expect: each refused or not counted, with a message. A request cannot cross into the next year ("send two requests"). Half days are for a single day only.

### ATT-B14 Hourly leave
Steps: switch hourly leave on in `/admin/attendance/leave`, set hours, ask for 3 hours.
Expect: 3 hours deducted (not a day). When switched off, the option is gone.

### ATT-B15 Cancel leave
Steps: E1 cancels a leave that is still **pending**; then E1 cancels an **approved** leave.
Expect: pending leave is gone at once; approved leave becomes "cancel requested" and needs HR to agree; the days return only after HR agrees. Only the owner can cancel ("This is not your leave").

### ATT-B16 Optional holidays
Where: `/staff/leave` optional holiday button
Steps: take optional holidays up to the limit, then one more.
Expect: limit (default 2) enforced; taken ones are not counted as absence in pay.

### ATT-B17 Nobody approves their own leave
Steps: an approver requests leave; try to approve it themselves.
Expect: refused; goes to the next level or another Super Admin.

### ATT-B18 Approver is on leave
Steps: put TL1 on approved leave, E1 requests leave.
Expect: fallback approver is used (not stuck).

### ATT-S01 Not my approval
Steps: as E2 replay (R9) `POST /staff/leave/{id}/decision` for E1's leave.
Expect: 403, leave unchanged.

### ATT-S02 Team-scoped approver outside the team
Steps: approver with "team" scope tries to decide leave for E3 (other team) by address (R2).
Expect: 403.

### ATT-S03 Spoofed address
Steps: with the dev tools send a request with the header `X-Forwarded-For: <office address>` from outside.
Expect: still refused (real address is used).

### ATT-S04 Mobile API follows the same rule
Steps: from outside, call `POST /api/v1/staff/attendance/start` with E3's token.
Expect: same refusal as the web.

### ATT-F01 Leave messages
Steps: after each leave step (R4, R5).
Expect: email and in-portal alert to the right people, history entry.

---

## PART F. Client accounts and companies (CLI)

### CLI-C01 Staff add and invite a client
Who: staff with Clients/Companies permission · Where: `/admin/companies`
Steps: 1. Add a company. 2. Invite a person by email. 3. Open the email as the invitee and set a password.
Expect: new client can log in and sees only that company.

### CLI-C02 Edit company details
Steps: change billing contact (`/billing`), counselor, feature switches, upload a trade licence (R7).
Expect: saved; billing contact receives invoice emails too (check later in FIN-C09); licence downloadable by staff only.

### CLI-C03 Industries
Steps: add and delete an industry.
Expect: appears in company form; delete refused if used.

### CLI-C04 Merge two companies
Steps: 1. Make company X and Y with an order each. 2. Merge Y into X. 3. Open X.
Expect: orders, projects, invoices and people of Y are now in X; nothing lost; history entry. After, a client of Y sees X's data and no stray data.

### CLI-C04b Merge guard
Steps: merge a company into itself (R9 or pick the same company).
Expect: refused ("Choose a different company"). Password re-confirm is asked.

### CLI-C05 Client edits own profile
Where: `/profile`
Steps: change name, phone, password, preferences (daily summary switch), add company details.
Expect: saved. With "daily summary" on, workflow emails come as one summary; **security codes still come at once**.

### CLI-B02 Feature switches per company
Steps: switch a portal feature off for company A (for example invoices), log in as CL-A1.
Expect: the feature is gone from the menu **and** its address is refused.

### CLI-B03 Data-deletion request
Where: client `/profile/data-deletion`; staff `/admin/clients/deletion-requests`
Steps: 1. CL-IND requests deletion. 2. Ask again straight away. 3. Staff see it; as a person who is not a Super Admin try to decide. 4. As a Super Admin refuse one with a reason and anonymise another.
Expect: 2 refused ("You have already asked"); 3 refused ("Only a Super Admin can decide this"); 4 refusal tells the client; anonymise removes personal details but keeps invoice numbers and amounts; no error 500.

### CLI-B05 Client deletes own account
Steps: `/profile` → delete account.
Expect: logged out; cannot log in; can be restored through social login (AUT-S06).

### CLI-B06 Client announcements
Where: `/admin/announcements`
Steps: send a client announcement; as client see the notice on `/dashboard`; close it; reload.
Expect: email sent plus a dashboard notice; closed notice stays closed.

### CLI-B07 Lead to client
Where: lead page → Convert
Steps: convert a won lead.
Expect: a client, company and draft quotation exist; the lead is marked won.

### CLI-S01 Company isolation (S1 if it fails)
Who: CL-A1, with ids from Company B · Where: many
Steps: do R2 for each of: `/order-drafts/{id}`, `/order-requests/{id}`, `/quotations/{id}`, `/quotations/{id}/pdf`, `/invoices/{id}`, `/invoices/{id}/pdf`, `/invoices/{id}/payments/{id}/receipt`, `/projects/{id}`, `/projects/messages/{id}/file`, `/projects/versions/{id}/download`, `/meetings`.
Expect: every one 403/404.

### CLI-S02 Same company can share
Steps: CL-A2 opens CL-A1's project.
Expect: allowed (a company's people share company data).

### CLI-S03 API ids
Steps: R2 on `/api/v1/projects/{id}`, `/api/v1/quotations/{reference}`.
Expect: 403/404.

### CLI-S04 Switched-off feature by address
Steps: with the feature off (CLI-B02) type its address.
Expect: refused.

### CLI-S05 Staff permissions on client screens
Steps: R1 as NOPERM on `/admin/clients`, `/admin/companies`.
Expect: refused.

---

## PART G. Services, order forms, drafts (ORD)

### ORD-C01 Build a service and its form
Who: staff with Services permission · Where: `/admin/services/create`
Steps:
1. Enter name, category, description.
2. Add questions: one text, one number (min/max), one choice (with examples), one file, one date.
3. Add a "show only if" rule: question 3 shows only when question 2 is "Yes".
4. Click Preview.
Expect: preview looks like the client form; the rule shows/hides question 3.

### ORD-C02 Publish gives a numbered version
Steps: click Publish. Note "version 1". Edit a question and publish again.
Expect: version 2 exists; the client starting a new draft gets version 2; a draft started earlier keeps version 1.

### ORD-C04 Price and delivery estimates
Where: service → Estimates
Steps: enter a price range and delivery days; save; open the service as a client.
Expect: client sees the estimate; staff can change it later.

### ORD-C05 Delete a service
Steps: delete one with no requests; try to delete one that has requests.
Expect: first is deleted; second is refused (or soft deleted).

### ORD-C06 Client draft autosaves
Who: CL-A1 · Where: `/order-drafts`
Steps: 1. Start a draft for service S1. 2. Fill half. 3. Wait 10 seconds, close the tab. 4. Come back to `/order-drafts`.
Expect: the draft is listed with the half-filled answers.

### ORD-C07 Delete a draft
Steps: delete a draft; also delete one that has extra services (if several services is on).
Expect: both deleted without error.

### ORD-C08 Several services in one order
Pre: Super Admin switch "several services per order" ON (`/admin/configuration/agency`).
Steps: add two services to one draft, submit.
Expect: only the main draft is sent as a request; extras are listed under it. With the switch OFF the option is not offered (and a replayed request is refused).

### ORD-C09 Draft limits
Steps: 1. Create drafts until you have 10 open. Try an 11th. 2. With several services on, add services until 5, then a 6th.
Expect: 11th refused ("limit"); the 6th service refused. Check the live limits (A4b). Submitting or deleting a draft frees a place.

### ORD-B01 "Show only if" hidden question
Steps: answer so that question 3 is hidden, with question 3 marked required; submit.
Expect: no error about question 3; its value is not saved.

### ORD-B02 Form validation
Steps: try: empty required field; number out of range; text for number; bad date; wrong file type; huge file (R7).
Expect: each is refused with a field message, on the web and in the API.

### ORD-B03 Submit the draft
Steps: submit a complete draft.
Expect: a numbered request appears in `/order-requests` (client) and `/admin/order-requests` (staff); staff alerted; request is editable by the client only as the rules allow.

### ORD-B04 Draft reminders and removal
Needs time travel (R8). Steps: leave a draft untouched; move the date to day 23, day 29, day 31 and run the daily job.
Expect: reminder emails on day 23 and 29; the draft is removed after day 30.

### ORD-B05 Orders paused
Steps: with SAD-B03 on, submit.
Expect: refused with a clear message.

### ORD-S01 Other client's draft
Steps: R2 on `/order-drafts/{id}` and replay PUT/DELETE/submit (R9) with another client's id; also on `/api/v1/order-drafts/{id}`.
Expect: 403/404.

### ORD-S02 Attachments
Steps: R7 on the draft file field and `/checkout/upload-attachments`.
Expect: as R7.

### ORD-S03 Double submit
Steps: R3 on the Submit button.
Expect: one request only.

### ORD-S04 Edit after submit
Steps: replay a PUT (R9) on a submitted draft.
Expect: refused.

### ORD-S05 Permission
Steps: R1 as NOPERM on `/admin/services`.
Expect: refused.

---

## PART H. Order requests, quotations, approvals, orders (QUO)

### H1. Quotation lifecycle

### QUO-C01 Assign a counselor
Who: Super Admin/ACC manager · Where: `/admin/order-requests/{id}`
Steps: assign ACC to a new request.
Expect: ACC gets an alert and email; ACC sees the request.

### QUO-C02 Create a quotation
Who: ACC · Where: request page → New quotation
Steps:
1. Add sections and lines (item, quantity, price).
2. Add discount 5%, VAT, payment schedule (for example 50% / 50%).
3. Choose currency BDT.
4. Add special terms. Save as draft.
Expect: totals are correct. Check by hand: sum of lines − discount + VAT. Payment schedule adds up to 100%.

### QUO-C03 Edit and delete a draft quotation
Steps: change a price; delete another draft.
Expect: saved; delete works for drafts only.

### QUO-C04 PDF
Steps: open the quotation PDF.
Expect: numbers equal the screen; terms version shown; readable layout; Bangla names display.

### QUO-B01 Big discount or big total needs Super Admin approval
Steps: 1. As ACC create a quotation with discount **11%** (or total above 500,000 BDT / 5,000 USD) and click **Send**. 2. Look at the status. 3. As SA1 open the quotation, decide **Approve** with a reason (`/decide`). 4. As ACC click **Send** again.
Expect: step 2 the status becomes **"Pending approval"** (it is not sent yet; the delivery-time rule in QUO-B04 is checked first). After step 3 the approval is recorded. After step 4 the quotation is **Sent**. A rejection returns it to draft. Approvals appear in history.

### QUO-B02 Boundary
Steps: 1. discount exactly 10% with a small total, then send. 2. discount 0% with total exactly 500,000 BDT, then send. 3. the same for a USD quotation at exactly 5,000 USD, then 5,000.01.
Expect: "more than" is the rule, so exactly 10% and exactly 500,000 BDT / 5,000 USD send **without** approval; a little above needs approval. Confirm the live limits with the developer (A4b).

### QUO-B03 Nobody approves their own request
Steps: 1. ACC (not a Super Admin) sends a big-discount quotation: SA1 approves. 2. SA1 creates and sends a big-discount quotation: who is asked to approve? 3. MA creates one.
Expect: step 2 goes to the **mother admin**, never to another Super Admin and never back to SA1; the mother admin has nobody above, so MA may approve their own (step 3). If a request has no eligible approver it falls to the Super Admins.

### QUO-B04 Delivery time must be confirmed (only when a delivery time is entered)
Steps: 1. Create a quotation **without** an estimated delivery time and send: no confirmation needed. 2. Create one **with** an estimated delivery time and click Send. 3. Log in as a person who is **not** a Team Leader, project manager or Super Admin (for example E1 with the Order Requests permission) and try to confirm. 4. Confirm as TL1 (or a PM, or SA1). 5. Change the delivery time on the draft.
Expect: step 2 refused: "A Team Leader or project manager must confirm the delivery time before this is sent". Step 3 refused. Step 4 works, then Send works. Step 5 asks for a new confirmation and alerts the Super Admins.

### QUO-B05 Send
Steps: send the quotation.
Expect: locked from editing; client gets an email (R4) with a link; status "sent".

### QUO-B06 Change price after sending creates a new version
Steps: on a **sent, rejected or expired** quotation click Revise, change a price, send again. Try Revise on a draft or an approved quotation.
Expect: version 2 exists; version 1 is kept but **its client link stops working**; the client sees only the newest. Revise on a draft or approved quotation is refused.

### QUO-B06b Fix wording on a sent quotation without a new version
Steps: on a **sent** quotation use the wording edit (`PUT .../wording`) to change the terms or notes only. Then try to change a price in the same way (R9).
Expect: terms and notes change in place with no new version; anything else (prices, lines) makes a new version.

### QUO-B07 Client approves
Who: CL-A1 · Where: `/quotations/{id}`
Steps: read it, click Approve.
Expect: confirmed **order** is created; draft invoices appear following the payment schedule; approval record shows who, when, from which address and which version.

### QUO-B08 Client rejects
Steps: click Reject, give a reason.
Expect: status "rejected"; staff notified with the reason.

### QUO-B09 Expiry and renewal
Needs time travel (R8). Steps: leave a sent quotation until its "valid until" date has passed (14 days after sending). Run the daily job. The client opens it and tries to approve or reject. Click "request renewal".
Expect: status becomes **Expired**; approve and reject are refused ("This quotation has expired"); renewal request reaches staff; the counselor then makes a new version.

### QUO-B10 Old version cannot be approved
Steps: client opens the old link (version 1) after a revision and tries to approve.
Expect: refused; shown the newest.

### QUO-B11 USD quotation
Steps: make a USD quotation; approve; later issue its invoice (see FIN-B06).
Expect: amounts stay USD; BDT value uses the rate entered when issuing.

### QUO-B12 Cancel an order
Where: `/admin/service-orders`
Steps: 1. Have an order with one paid and one unpaid invoice. 2. Cancel with a reason.
Expect: unpaid invoice is voided; paid stays; project is closed/cancelled per rule.

### QUO-B13 Refund
Steps: refund less than paid; then try more than paid.
Expect: first works; second refused. Ledger entry in BDT.

### QUO-B14 Suspend for non-payment
Steps: suspend a project for overdue payment, then pay the invoice.
Expect: project pauses; restarts by itself when invoices are paid.

### QUO-B15 Scope change
Steps: make a further quotation on an existing order.
Expect: shown as a change to the original order, with its own approval.

### QUO-B16 Retainer
Where: `/admin/retainers`
Steps: create a monthly retainer; run the monthly job (R8); toggle it off.
Expect: a **draft** invoice appears each month for review; off = none. A work template can be linked.

### QUO-B17 Numbers are unique
Steps: two staff create quotations at the same moment (two browsers, click Save together).
Expect: different numbers, no gaps rule broken.

### QUO-S01 Other client's quotation
Steps: R2 on `/quotations/{id}`, approve/reject POST by replay (R9).
Expect: 403/404.

### QUO-S02 Approve twice
Steps: R3 on Approve.
Expect: one order only.

### QUO-S03 Totals cannot be changed by the client
Steps: replay the approve request (R9) adding `total=1`.
Expect: ignored; real totals used.

### QUO-S04 Permissions
Steps: R1 and R9 as NOPERM for `/admin/order-requests` and its POST routes.
Expect: refused.

### QUO-S05 Another counselor's request
Steps: ACC2 opens ACC1's request by address (R2) when scope is "assigned".
Expect: refused.

### QUO-F01 Messages
Steps: after each step check R4 and R5.
Expect: editable email wording used; history entries present.

---

## PART I. Invoices, payments, credit notes (FIN)

### I1. Staff side

### FIN-C01 Draft invoices follow the schedule
Where: `/admin/invoices`
Steps: open the drafts of an approved order.
Expect: amounts and due dates match the payment schedule; sum equals the order total.

### FIN-C02 Issue an invoice
Who: FIN · Steps: 1. Open a draft invoice. 2. Try a due date in the past. 3. For a USD invoice leave the exchange rate empty. 4. Fill a valid due date (and the rate for USD) and click Issue. 5. Try to issue the same invoice again.
Expect: 2 refused ("The due date cannot be in the past"); 3 refused ("Enter the rate: how many BDT one USD is worth today"); 4 gives a gap-free invoice number (the last two numbers differ by 1), a PDF, an email to the client and billing contact; 5 refused ("Only a draft invoice can be issued").

### FIN-C03 Record a payment
Steps: 1. Record cash 1,000 and bank 2,000 on an issued invoice with a note. 2. Submit with no method chosen. 3. Submit with no amount and no tax withheld. 4. Try on a draft and on an already fully paid invoice.
Expect: 1 balance drops, receipt generated and emailed, PDF downloadable. 2 refused ("Choose cash, bank transfer or online"). 3 refused ("Enter the money received, or the tax withheld"). 4 refused (payments only on an issued invoice that is not yet paid).

### FIN-C04 Tax certificate
Steps: record a payment with tax withheld and upload the certificate.
Expect: stored and downloadable by staff.

### FIN-C05 Void an invoice
Steps: void an issued invoice with **no payments**, with a reason; then try to void one that has a payment.
Expect: first: status void, number stays in the sequence, cannot be paid. Second refused ("Only an invoice with no payments can be voided"); use refund or credit note instead.

### FIN-C06 Credit note
Steps: 1. On an issued, unpaid invoice add a credit note of **5,000 BDT or less**. 2. Add another **above 5,000 BDT** and let SA1 decide (`/credit-notes/{id}/decision`). 3. Try an amount above the invoice's outstanding balance. 4. Try on a draft or fully paid invoice. (Live limit: agency settings, "A credit note above this amount needs a Super Admin".)
Expect: 1 applies at once; 2 waits for SA1 and the balance changes only after approval; 3 refused ("Enter an amount up to ..."); 4 refused ("A credit note applies to an issued invoice that is not yet paid").

### FIN-C07 Dispute
Steps: mark invoice disputed.
Expect: reminders stop; shown as disputed to staff.

### FIN-C08 Mushak 6.3 layout
Steps: turn the setting on, view the PDF.
Expect: legal fields are present (accountant must review them).

### FIN-C09 Billing contact
Steps: set a billing contact on the company, issue an invoice.
Expect: both the client and the billing contact get the email.

### FIN-B01 Partial payment
Steps: pay 40% then the rest.
Expect: status "partly paid" then "paid"; balances correct each time.

### FIN-B02 Overpayment
Steps: record more than the balance.
Expect: refused or clearly flagged.

### FIN-B03 Double payment entry
Steps: R3 on Record payment.
Expect: one payment.

### FIN-B04 Payment reminders
Needs time travel. Steps: unpaid invoice due on day D. Run the daily job on D−3, D, D+3, D+7.
Expect: an email on each of those days; none once paid or disputed.

### FIN-B05 Paid invoice restarts paused project
Steps: see QUO-B14.

### FIN-B06 Foreign currency
Steps: issue a USD invoice without a rate; then with a rate; record a payment.
Expect: without rate cannot issue; with rate it is frozen on the invoice; the ledger posts in BDT at that rate.

### FIN-B07 Void or credit after payment
Steps: try to void a paid invoice.
Expect: refused; use refund/credit note path.

### FIN-B08 Closed books
Steps: after closing the year (ACC-B01), record a payment dated in the closed period.
Expect: ledger entry lands on the first open day.

### I2. Online payment (SSLCommerz sandbox only)

### FIN-B09 Pay online successfully (BDT only)
Who: CL-A1 · Where: `/invoices/{id}` → Pay
Steps: 1. On a BDT invoice choose an amount between 1 and the outstanding balance (a part payment is allowed). 2. Pay in the sandbox with the gateway's test card/number and complete. 3. Open a **USD** invoice and try to pay online. 4. Try an amount of 0 and an amount above the balance.
Expect: 2 you return to the invoice; payment recorded **once**; receipt email; ledger entry; status "partly paid" or "paid". 3 refused ("Online payment is available for BDT invoices only. Please pay by bank transfer"). 4 refused ("Enter an amount from 1 to ..."). A cancelled order also refuses.

### FIN-B10 Failed and cancelled payments
Steps: fail the payment in sandbox; separately click cancel; separately close the tab on the payment page.
Expect: nothing is recorded; the invoice is still payable.

### FIN-B11 Return and gateway callback race
Steps: ask the developer to replay the gateway callback (`/invoice-pay/ipn`) twice, and open the success link twice.
Expect: exactly one payment; one receipt email.

### FIN-B12 Tampered payment
Steps: replay the return request with a changed amount (R9).
Expect: refused by gateway validation.

### FIN-B13 During a deploy
Steps: ask the developer to put the site in maintenance mode and call the callbacks.
Expect: payment callbacks still work; normal pages show 503.

### FIN-B14 Old website checkout
Steps: do one website purchase with SSLCommerz sandbox and one with Google Pay (if enabled).
Expect: payment recorded; an order and project are created automatically with a paid invoice (BDT); a problem in that follow-up never blocks the payment.

### FIN-B15 Invoice QR verification
Steps: scan the QR on an invoice PDF; change one character of the link.
Expect: genuine link shows verified; changed link is refused.

### FIN-S01 Other company's invoice files
Steps: R2 on `/invoices/{id}`, `/invoices/{id}/pdf`, receipt, certificate.
Expect: refused.

### FIN-S02 Staff without Finance
Steps: replay issue, void, payment, credit note requests (R9) as NOPERM and as an employee.
Expect: 403.

### FIN-S03 Wipe/erase on website payments
Where: `/admin/transactions`
Steps: try "clear all" and "erase" as SA1 and as HR.
Expect: allowed only for the highest role with password and reason; logged.

### FIN-S04 Gateway callbacks
Steps: send a callback with a fake body (R9).
Expect: nothing recorded; no CSRF problem for the real gateway.

### FIN-S05 Mixed ids
Steps: build a receipt URL with an invoice id and a payment id from another invoice.
Expect: 404.

> Rule: do not ask developers to change SSLCommerz code. Only report behaviour.

---

## PART J. Projects, tasks, deliverables (PRJ)

Prepare project P1 from an approved order of service S1, with PM as Project Manager, sub-projects for D1 and D2.

### J1. Setup and CRUD

### PRJ-C01 Project is created from an order
Where: `/admin/projects`
Steps: after QUO-B07 find the project.
Expect: right client, company, PM empty or assigned, link to the order.

### PRJ-C01b A project needs a status list first
Steps: with **no** project statuses defined, try to create a project from an order. Define one status (PRJ-C04) and try again. Create a second project for an order that already has one, and for a cancelled order.
Expect: refused with "Add at least one project status first"; "This order already has a project"; "This order was cancelled".

### PRJ-C02 Sub-projects
Steps: add a sub-project for D1 and for D2 (`/sub-projects`).
Expect: both show "waiting for Team Leader approval".

### PRJ-C03 Tasks
Steps: in an approved sub-project add a task with estimated hours, due date, two assignees, priority; edit; delete one.
Expect: saved; progress = finished hours ÷ estimated hours (check with two tasks of 4 and 6 hours, finish the 4-hour: progress 40%).

### PRJ-C04 Task statuses
Where: `/admin/projects` → statuses
Steps: add status "In review", add "Done" and tick "means finished"; delete one in use.
Expect: ticked status counts as finished; delete of a status in use is refused.

### PRJ-C05 Dependencies
Steps: create A→B (finish-to-start), then try B→A.
Expect: first works; the loop is refused. Try all four kinds.

### PRJ-C06 Work templates
Where: `/admin/projects/templates`
Steps: 1. Create template with 3 tasks and a milestone. 2. Click Simulate. 3. Apply to P1. 4. Duplicate the template. 5. Edit the template and publish again.
Expect: simulation shows dates, people and warnings and changes nothing; Apply fills the project; duplicate is a copy; the sub-project remembers which template version it used.

### PRJ-C07 Milestones
Steps: add a milestone on the project and one on a sub-project; edit; move the date; complete; delete.
Expect: client-visible list matches; every date move is in the date history with a reason.

### PRJ-C08 Project room
Steps: add a room member; post a client-visible message; post in the internal tab; remove the member.
Expect: client sees only client-visible messages (R10 on the client's page: search for the internal text).

### PRJ-C09 Project files
Steps: upload (R7), download, delete.
Expect: numbered versions; private; delete logged.

### PRJ-C10 Closure rules
Where: `/admin/projects/closure-rules`
Steps: set required checklist items; use them in PRJ-B17.

### PRJ-C11 Project budget
Steps: set a budget; add expenses until over; request extra budget (`/budget/extra`); decide.
Expect: warning when over budget; approved extra raises the limit.

### J2. Business rules

### PRJ-B01 Work waits for the Team Leader
Steps: before TL1 approves the D1 sub-project, E1 opens tasks and tries to change a status.
Expect: locked. After TL1 approves (`/staff/tasks/sub-projects/{id}/decision`) it works.

### PRJ-B02 Only that department's Team Leader approves
Steps: TL2 tries to approve D1's sub-project (R9).
Expect: refused: "Only this department's Team Leader can approve this." A rejected sub-project cannot start work.

### PRJ-B03 PM project limit
Steps: assign PM to projects until above the limit (set in agency settings).
Expect: warning or refusal per setting.

### PRJ-B04 Auto assignment
Where: workload page and template
Steps: set levels and skills for E1, E2 (`/admin/projects/workload`); put E1 on leave; apply a template step "least busy qualified".
Expect: E2 is chosen; nobody on leave is chosen.

### PRJ-B05 Hold
Steps: 1. PM requests hold (`/hold`). 2. Request a second hold while the first is waiting or running. 3. SA1 approves (`/holds/{id}/decision`). 4. End it (`/end`). Try to end a hold that is not running.
Expect: needs approval; only **one** hold at a time ("already has a hold that is waiting or running"); only a running hold can be ended; deadlines shift by the hold length; history kept.

### PRJ-B06 Dates go through the history
Steps: change a task date, PM, and an assignee from the screen; look at R5 and the date history.
Expect: each change has a reason, a history row, a notice to the people, and the **original** deadline stays visible.

### PRJ-B07 Extension refused with another date
Steps: E1 asks more time; TL1 refuses and suggests another date.
Expect: E1 told; task date unchanged until accepted.

### PRJ-B08 More time approved
Steps: `/staff/tasks/{id}/more-time` → TL approves.
Expect: new date; cause "extension" in the date history.

### PRJ-B09 Task transfer
Steps: E1 transfers a task to E2; E2 accepts; another time E2 refuses.
Expect: assignee changes only on accept; history rows.

### PRJ-B10 Flag a problem
Steps: E1 flags (`/flag`); TL1 resolves.
Expect: TL1 sees it; resolved status and notice.

### PRJ-B11 Recovery plan
Steps: 1. E1 (not a TL) tries to write a plan: refused. 2. A TL of one of the project's departments (or SA) writes a plan with **at least one action**. 3. Try a second plan while one is open. 4. The approver decides by impact. 5. Try to apply as E1, then as the **Project Manager** or a Super Admin. 6. Tick actions as the action owner, the plan writer or a manager.
Expect: only a TL of the project or a Super Admin writes; one open plan at a time; only an approved plan can be applied, and only by the PM or a Super Admin; first due date kept; changes logged.

### PRJ-B12 Waiting for the client
Steps: PM marks "waiting for client" with reason; wait for the reminder; clear it.
Expect: reminders sent; deadline rule applied for waiting days; history entry.

### PRJ-B13 Deliverables flow
Steps:
1. E1 creates a deliverable (choose a sub-project of this project) and uploads version 1.
2. Try to upload version 2 now (before review). 
3. Log in as the **Team Leader of the file's department** and review/release (`/versions/{id}/review`). Try the same as another department's TL.
4. CL-A1 opens `/projects/{id}`: sees version 1 only after release.
5. CL-A1 asks for changes; leave the reason empty first, then fill it in.
6. E1 uploads version 2; TL releases; CL-A1 approves.
Expect: step 2 refused ("still being reviewed or is with the client"; a new upload is only allowed after rejection or a change request); step 3 only the owning department's TL can review; step 5 refuses an empty reason ("Tell us what to change"); revision count = 1 and the cause is recorded; approving ends the item. Emails at release and at each decision.

### PRJ-B14 Client cannot download unreleased files
Steps: R2 on `/projects/versions/{id}/download` for an unreleased version.
Expect: refused.

### PRJ-B15 Share link
Steps: staff create a share link (`/versions/{id}/share`); open it logged out; wait 31 minutes (R8); open again. Also add a Drive/WeTransfer link for a big file.
Expect: works within 30 minutes, refused after; link type opens the outside address.

### PRJ-B16 Delivered needs final files and the PM
Steps: 1. As someone who is not the project manager click "Mark delivered". 2. As PM click it with a final file missing. 3. Upload every final file and click again.
Expect: 1 refused ("Only the project manager can mark this delivered"); 2 refused ("Upload every final file first"); 3 works; client is emailed and may rate.

### PRJ-B17 Close and reopen
Steps: close with an open checklist item; finish items; close; reopen with reason.
Expect: close refused until complete; reopen works and is logged.

### PRJ-B18 Rating
Steps: CL-A1 rates once with comment; tries again.
Expect: second refused; staff see the rating on the project page.

### PRJ-B19 Revenue allocation
Steps: set revenue shares between sub-projects (`PUT /revenue-allocation`) summing to less/more than the order amount.
Expect: sum must equal order revenue; each save is a new version; profit report uses it (Part M).

### PRJ-B20 Risk warnings and AI explanation
Steps: create a late project; open it; click "explain" (needs the Super Admin AI switch).
Expect: rule-based warning shows; AI text only when the switch is on.

### PRJ-B21 Translate a message
Steps: click translate on a message with switch off then on.
Expect: only works with the switch on.

### PRJ-B22 Daily alert emails
Steps: have tasks due today, a late task, a sub-project waiting approval, an overdue project; run the daily alert job.
Expect: right people get the right emails; escalation to PM and Super Admins for lateness; "always instant" alert subjects arrive immediately even if a person chose the daily summary.

### J3. Security

### PRJ-S01 Employee not on the project
Steps: E3 opens P1's pages and file addresses (R2).
Expect: refused.

### PRJ-S02 Client never sees internal data
Steps: as CL-A1, R10 on `/projects/{id}`: search for internal tab text, hours, costs, margin, salaries.
Expect: none present in data; also check `/api/v1/projects/{id}`.

### PRJ-S03 Other company's project
Steps: CL-B1 posts a message and a decision on P1 by replay (R9).
Expect: 403.

### PRJ-S04 Delete/modify without the right
Steps: R9 as an unrelated employee for deleting a file, a task, a milestone.
Expect: 403.

### PRJ-S05 Share link guessing
Steps: open `/shared/deliverables/{id}` with a different id and without the token.
Expect: refused.

### PRJ-S06 Direct file paths
Steps: try `/storage/...` guessed paths and the real file path logged out.
Expect: not reachable.

### PRJ-S07 Bad uploads
Steps: R7 in the room and on deliverables.
Expect: as R7.

### PRJ-S08 Extra fields in a request
Steps: replay a message POST with `approved=1` or `status=released` (R9).
Expect: ignored.

---

## PART K. Staff portal: chat, calls, meetings, announcements, alerts (STF)

### STF-C01 Home layout
Who: E1 · Where: `/staff`
Steps: rearrange the home widgets; reload; log in elsewhere.
Expect: layout remembered per person.

### STF-C02 Chat
Where: Staff menu → Chat (`/staff/chat`)
Steps: 1. E1 starts a one-to-one with E2. 2. E1 (not a Team Leader) tries to start a group. 3. TL1 creates a group and adds members; E1 (a member, not a leader) tries to add someone. 4. Send text and a file. 5. A member leaves the group.
Expect: 1 works; unread count on the other side (R11); 2 refused ("Only a Team Leader can start a group"); 3 works for TL1, and refused for E1 ("Only a Team Leader can add people"); files visible only to members; 5 the person who left sees no new messages. A group needs at least one colleague.

### STF-C03 Presence and read receipts
Steps: E2 reads a message; E1 looks.
Expect: read mark appears; online/on-break status correct.

### STF-C04 Calls
Where: `/staff/call-check` first
Steps: 1. Run the call check on each device. 2. One-to-one voice call, then video, then screen share. 3. Start a group call inviting 3 colleagues (4 people in all). 4. Try inviting 4 colleagues. 5. Try inviting someone who has left.
Expect: works on real devices and networks; 4 refused (a call holds at most 4 people, caller included); 5 refused ("Choose colleagues who work here"); history lists the calls. Never tried before: expect issues.

### STF-C05 Meetings
Where: Staff menu → Meetings (`/staff/meetings`)
Steps: 1. Create a meeting with a time in the past. 2. Create a weekly repeating meeting with a staff member and a client attendee of **their own** project. 3. Add a client attendee of a project of another company. 4. Invitees RSVP. 5. The organizer writes minutes, adds an action item and turns it into a task (pick a part of the project). 6. A non-organizer tries to cancel or write minutes. 7. The organizer cancels.
Expect: 1 refused ("Pick a time in the future"); 2 works, invitation emails and reminders; 3 refused ("Clients can only join a meeting about their own company's project"); 4 RSVPs shown; 5 task created in the project (an action not yet a task needs a project part chosen); 6 refused (403); 7 notifies people. Only invited people can open the meeting (others get 404).

### STF-C06 Announcements
Where: Staff menu → **News** (`/staff/announcements`) to write and read; admin side `/admin/announcements`
Who may post what (from the code):
- **Super Admin / full access / MA:** any group (all staff, departments, chosen people, all Team Leaders, clients).
- **A person with the Announcements permission:** "all staff" only.
- **A Team Leader:** their own department only.
- Everyone else: cannot post.
Steps: 1. SA1 posts to all, to one department, to chosen people, to all Team Leaders. 2. A person with the Announcements permission posts to all, then tries one department. 3. TL1 posts to D1, then to D2. 4. E1 tries to open the post form. 5. Turn on read tracking for one post and read it as E1.
Expect: allowed combinations arrive in the portal (News) and by email; refused combinations show "You cannot send to that group"; read tracking lists who read.

### STF-C07 Alerts
Where: `/staff/alerts`
Steps: trigger a workflow email; see the bell count; mark read; switch to daily summary (`alerts/preference`); allow browser notification.
Expect: same message in portal; unread count goes down; daily summary arrives at 17:00 instead of single emails.

### STF-C08 Chat archive for Super Admin
Where: `/admin/staff-chat`
Steps: open a conversation of E1 and E2.
Expect: read only (no send box).

### STF-C09 Report-a-problem
Steps: `/screen/report` submit a problem.
Expect: arrives to the admin side.

### STF-B01 Client attendee limit
Steps: add a client of another project to a meeting.
Expect: refused.

### STF-B02 Always-instant alerts
Steps: set E1 to daily summary, then trigger an "always instant" alert subject.
Expect: arrives at once.

### STF-S01 Other people's chat
Steps: R2 on `/staff/chat/{room}`, `/staff/chat/files/{id}`, `/staff/rooms/files/{id}` for rooms E3 is not part of.
Expect: refused (these answer 404 "not found" for non-members, which is fine).

### STF-S02 Calls
Steps: as a person who is not on the call replay `POST /staff/calls/{call}/join` and `/signal` (R9); also try to signal to someone not in the call, and join a call that has ended.
Expect: 404 for non-members; 409 "The call has ended" for an ended call.

### STF-S02b Meetings: wrong person
Steps: E3 (not invited) opens `/staff/meetings/{id}`; E2 (invited, not organizer) replays minutes/cancel/add-action (R9); a person who is neither organizer nor assignee toggles an action.
Expect: not invited = 404; invited non-organizer = 403; only the organizer or the action's assignee can toggle an action.

### STF-S03 Announcement scope
Steps: TL1 replays a request to announce to another department, to "all staff", or to "all Team Leaders" (R9).
Expect: refused.

### STF-S04 Script injection
Steps: R6 in chat, announcement, meeting notes, project room; check in emails too.
Expect: always plain text.

### STF-S05 Flooding
Steps: send 100 messages in 10 seconds; one 50,000-character message.
Expect: handled or limited; no crash.

---

## PART L. Evaluations, payroll, expenses

### L1. Evaluations (EVL)

### EVL-C01 Criteria
Who: HR · Where: `/admin/evaluations`
Steps: add criteria and weights for D1 (for example Quality 40, Speed 30, Teamwork 30); edit one weight. Then try to score a department that has **no** criteria.
Expect: criteria saved; scoring a department with none is refused ("HR has not set any criteria for this department yet").

### EVL-C02 Score a month
Steps: 1. TL1 opens `/staff/evaluations/team/{E1}` and scores each criterion with a number **0 to 10**. Try 11, -1 and a blank. 2. TL1 tries to score themselves. 3. SA1 scores TL1. 4. Use the month format `YYYY-MM`.
Expect: scores outside 0–10 are refused (message names the criterion); "People do not mark themselves"; saved as a draft/submitted evaluation; the employee sees nothing yet.

### EVL-C03 Extra markers
Steps: add a marker for E1 (`/markers`) with 50% weight, then another with 50%; remove one.
Expect: other markers may have **at most 90% together**; a marker who has not scored yet blocks publishing ("Another marker has not given their score yet. Wait for it or remove them"); removal updates the score.

### EVL-B01 Publish
Steps: HR publishes (`/evaluations/{id}/publish`) a submitted evaluation; try to publish a draft; try to publish the same month again; E1 opens `/staff/evaluations`.
Expect: only a **submitted** evaluation can be published; a published month cannot be published again ("HR can reopen it after an appeal"); E1 sees the result only after publishing.

### EVL-B02 Appeal once, in the window
Steps: E1 appeals; try a second appeal; after the window closes (R8) try a new month's appeal.
Expect: second and late appeals refused.

### EVL-B03 Appeal decision
Steps: HR decides (`/evaluations/appeals/{id}`) to accept with new score.
Expect: score updated; E1 notified; logged.

### EVL-B04 Quarter and year maths
Steps: publish three months with 80, 90, 70.
Expect: quarter = 80 (average of published months only). Unpublished months are ignored.

### EVL-B05 Ranking and winners
Where: `/admin/evaluations/ranking`
Steps: create a tie; resolve it (`/ranking/tie`); pick year-end winner (`/winners`).
Expect: ranking and winner as chosen, logged.

### EVL-B06 Quality score from revisions
Steps: after PRJ-B13 check E1's quality score.
Expect: reflects revision count/causes.

### EVL-S01 Scoring outside own team
Steps: TL1 opens `/staff/evaluations/team/{E3}` (R2).
Expect: refused.

### EVL-S02 Seeing others' results
Steps: E1 opens E2's evaluation; E1 opens own unpublished one.
Expect: refused / hidden.

### EVL-S03 Field permission
Steps: R10 on HR page for evaluation details without the permission.
Expect: not in data.

### L2. Payroll (PAY)

### PAY-C01 Salary history
Who: FIN or SA with salary permission · Where: `/admin/payroll`
Steps: set a salary for E1 (password asked), change it from next month.
Expect: history lists both with effective dates.

### PAY-C02 Pay items and advances
Steps: add an allowance (+2,000) and a deduction (−500), toggle one off; give an advance of 6,000 over 3 instalments.
Expect: shown on the next run; advance shows 3 repayments of 2,000.

### PAY-C03 Create a run
Steps: 1. Try to create a run for the **current** month (not yet ended). 2. Try a bad format. 3. Create it for a past month (format `2026-11`). 4. Run it again for the same month while it is still a draft. 5. After it is approved, try to generate it again.
Expect: 1 refused ("Payroll runs after the month has ended"); 2 refused ("Use a month like 2026-11"); 3 gives one payslip for each active employee; 4 recalculates the draft; 5 refused ("already approved or paid").

### PAY-C04 Adjust and cash
Steps: adjust one payslip with a one-off amount and reason; mark another "paid in cash".
Expect: payslip totals change; logged; password confirmation if asked.

### PAY-C05 Bank list
Steps: download the bank transfer CSV.
Expect: one row per employee with a bank account; the total equals the sum of net pay.

### PAY-B01 Check the maths by hand (most important payroll test)
Steps: choose 3 employees: one with full attendance; one with 2 unpaid absence days; one who joined mid-month.
1. Take base salary S for a month of N calendar days.
2. Unpaid absence cut = S ÷ N × days absent.
3. Joiner = S ÷ N × days employed.
4. Add allowances, subtract deductions and advance instalment.
5. Add off-day work pay and late-days cut if the settings are on.
Expect: the payslip net equals your hand figure to the paisa.

### PAY-B02 Leaver pro-rata and settlement
Steps: run payroll in the month someone leaves (HRM-B18).
Expect: pro-rata pay plus settlement.

### PAY-B03 Festival bonus
Steps: tick the festival bonus on a run.
Expect: amounts follow the employment-type rule.

### PAY-B04 Advance ends
Steps: run 3 months.
Expect: the instalments stop after the last one; advance shows closed.

### PAY-B05 Approval order
Steps: 1. Click Send for approval on a run with no payslips: refused. 2. Send a normal run for approval (`/approval`). 3. A **Super Admin** decides (`/decision`, password asked). 4. Try Mark paid before step 3. 5. After approval FIN marks paid (`/paid`).
Expect: status goes draft → approved → paid. Only a Super Admin can decide. Paying an unapproved run is refused ("Only an approved payroll can be marked as paid").

### PAY-B06 No self approval
Steps: a Super Admin sends the payroll for approval and tries to approve it; then check who can.
Expect: a Super Admin's own request goes to the **mother admin**; they cannot approve their own.

### PAY-B07 Reopen a paid run
Steps: request reopen (`/reopen`); SA1 decides (`/reopen/decision`); change a payslip; pay again.
Expect: needs SA approval; the accounting entries are corrected, not duplicated.

### PAY-B08 Reminder on the 9th
Needs time travel to the 9th. Expect: an email reminder to the payroll people.

### PAY-B09 Payslips in the portal and by email
Steps: E1 opens `/staff/payslips`, sets the payslip password (`PUT /staff/payslips/password`), downloads the PDF; the run emails the payslip.
Expect: emailed PDF opens only with the password (needs `qpdf` on the server; if not installed note "unlocked PDF" as Fail S2).

### PAY-B10 Yearly statement
Steps: open `/staff/payslips/statement/{year}`.
Expect: yearly totals equal the sum of the payslips.

### PAY-S01 Other people's payslips
Steps: R2 on `/staff/payslips/{id}/pdf`.
Expect: refused.

### PAY-S02 HR without salary permission
Steps: R1 on `/admin/payroll`; R10 on employee page.
Expect: refused, no salary data.

### PAY-S03 Password for salary/bank
Steps: edit bank or salary with a stale session or wrong password.
Expect: refused.

### PAY-S04 Edit a paid run
Steps: replay an adjust request on a paid run (R9).
Expect: refused until reopened.

### PAY-S05 Two people mark paid
Steps: two browsers click Paid at once.
Expect: one succeeds, no double ledger entry.

### L3. Expenses (EXP)

### EXP-C01 Claim
Who: E1 · Where: Staff menu → **Expenses** (`/staff/expenses`)
Steps: 1. Submit a claim of 800 BDT with no receipt. 2. Submit 1,500 BDT with no receipt. 3. Submit 1,500 BDT with a receipt (R7). 4. Choose a project you do not work on. 5. Leave the amount empty.
Expect: 1 accepted; 2 refused ("A receipt is needed for amounts over 1000 BDT", live limit in agency settings); 3 accepted as pending, receipt viewable by approvers only; 4 refused ("Pick a project you work on"); 5 refused.

### EXP-C02 Categories, vendors, bills, petty cash
Where: `/admin/expenses`
Steps: add a category; add a vendor; add a bill with a file; pay it (partly then fully); void another bill; top up petty cash and spend.
Expect: balances correct; void is logged.

### EXP-B01 Approval chain
Steps: TL1 approves E1's claim (`/staff/expenses/{id}/decision`), then accounts approve, then FIN reimburses (`/reimburse`).
Expect: order is enforced; an approver cannot approve their own claim.

### EXP-B02 Over the project budget
Steps: claim against a project beyond its budget.
Expect: warning; needs the approved extra budget.

### EXP-B03 Bad receipts
Steps: R7.
Expect: refused as R7.

### EXP-B04 Ledger
Steps: after reimbursing open the journal (Part M).
Expect: automatic entry exists once.

### EXP-S01 Others' claims
Steps: R2 on `/staff/expenses/{id}/receipt`.
Expect: refused.

### EXP-S02 Scope
Steps: a team-scope approver opens another team's claim.
Expect: refused.

---

## PART M. Accounting (ACC)

### ACC-C01 Chart of accounts
Who: FIN · Where: `/admin/accounting`
Steps: add an account; try a duplicate code.
Expect: saved; duplicate refused.

### ACC-C02 Manual journal
Steps: enter a balanced journal (debit 1,000 = credit 1,000); then an unbalanced one; reverse the first (`/journal/{id}/reverse`); export CSV.
Expect: unbalanced refused; reversal makes mirror lines; CSV opens in a spreadsheet.

### ACC-C03 Automatic posting
Steps: click Sync (`/sync`) twice.
Expect: invoice payments, expenses, vendor bills, petty cash, advances and payroll are posted **once**; second sync adds nothing.

### ACC-C04 Statements
Steps: open P&L, balance sheet, trial balance.
Expect: trial balance debits equal credits; balance sheet balances; numbers match a hand sum of a few entries.

### ACC-C05 Profit reports
Where: `/admin/accounting/profit`
Steps: view by service, client, manager, month, department, project; edit a project's cost input (`PUT /profit/{project}`).
Expect: matches test data; revenue allocation (PRJ-B19) is used.

### ACC-C06 Bank reconciliation
Steps: import a CSV (include one row with an impossible date); auto-match; match one by hand; unmatch.
Expect: bad date refused; matches by amount/date; unmatch reverses.

### ACC-C07 Accountant review
Steps: record a review sign-off (`/review`).
Expect: kept with name/date; chart view works.

### ACC-B01 Close the year
Steps: 1. Try to close the current, unfinished year. 2. As HR/FIN without Super Admin rights try to close a finished year. 3. If the setting "accountant sign-off before closing" is on, try without the sign-off, then record it (ACC-C07) and close. 4. As a Super Admin close through a date (`/close-year`, password asked). 5. Try to post a manual journal inside the closed period; post an automatic payment dated inside it.
Expect: 1 refused ("A year can only be closed after it has ended"); 2 refused ("Only a Super Admin can close a year"); 3 follows the setting; 5 manual refused, automatic goes to the first open day.

### ACC-B02 Reopen books
Steps: try as SA1, then as MA (password and reason).
Expect: "Only the mother admin can reopen closed books"; works for MA only.

### ACC-B03 Foreign currency
Steps: pay a USD invoice; check the entry.
Expect: BDT amount at the frozen rate.

### ACC-B04 Website orders
Steps: check a BDT website purchase and a foreign-currency one.
Expect: BDT posted; foreign currency not posted (known limit).

### ACC-B05 Financial year
Steps: set the year start; open reports.
Expect: report period follows it.

### ACC-S01 Permission
Steps: R1 as NOPERM and HR on `/admin/accounting/*`.
Expect: refused.

### ACC-S02 Posted entries can't be edited
Steps: look for edit/delete; replay a PUT/DELETE (R9).
Expect: none; only reversal.

### ACC-S03 Profit visibility
Steps: check that employees, HR and clients cannot see margins (R1, R10).
Expect: not visible.

---

## PART N. Communication, leads, meals, AI, website CMS

### N1. Customer support chat and offers (COM)

### COM-C01 Client chat
Who: CL-A1 and a counselor · Where: client chat widget, `/admin/customer-conversations`
Steps: client sends messages; counselor replies; mark read; delete a conversation.
Expect: live both ways (R11); "counselor online" note is correct (log the counselor out and see it change).

### COM-C02 Offer in a chat
Steps: staff send an offer in the thread; client opens `/offer/{token}`; accepts; try again.
Expect: accepts once; second accept refused; pending payments list matches.

### COM-C03 Contact form
Where: public contact page (`/contact`, which redirects to the old-site address under `/old-web`)
Steps: send the form 6 times in a minute.
Expect: message appears in `/admin/contacts`; the email is queued (not instant); the 6th is rate limited (429).

### COM-C04 Newsletter double opt-in
Steps: subscribe; check status before clicking the link; click the link; unsubscribe; click the unsubscribe link.
Expect: not active until the link; unsubscribed people are removed only after the link.

### COM-C05 Send to the list
Where: `/admin/subscriptions/offer-email` and `custom-email`
Steps: send both emails.
Expect: only confirmed subscribers receive them.

### COM-C06 Public FAQ chat
Steps: use `/chat` on the website; check `/admin/chats`.
Expect: stored separately from client support chat.

### COM-B01 AI answers
Where: `/admin/ai-assistant`
Steps: 1. Confirm it is **off** by default. 2. Add a knowledge item (not approved). 3. SA approves it. 4. Switch AI on. 5. Ask a client chat question about it and one about a price. 6. Take over a chat (`handover`).
Expect: only approved knowledge is used; no prices; monthly cap respected; review list filled; a person can take over.

### COM-S01 Other conversations
Steps: R2 on conversations, `/chat/attachments/{id}/download`.
Expect: refused.

### COM-S02 Offer token
Steps: change one character of the token.
Expect: 404/refused.

### COM-S03 Subscription flood
Steps: subscribe 6 times a minute.
Expect: 429.

### COM-S04 Tampered confirm link
Steps: change the signature in the confirm link.
Expect: refused.

### COM-S05 Script injection
Steps: R6 in chat and contact form.
Expect: plain text.

### N2. Leads (LED)

### LED-C01 Create, edit, delete a lead
Who: LM · Where: `/admin/leads`
Steps: create by hand; edit contact and company; delete.
Expect: works; a hand-created lead does not auto-assign.

### LED-C02 Intake
Steps: submit the contact form; ask the developer to send a test Meta webhook; import a file (`/admin/leads/imports`, use the sample file; include a bad row).
Expect: one lead per source message; import shows the bad row and good rows imported.

### LED-C03 Settings
Where: `/admin/lead-settings`
Steps: add/edit/reorder/delete status; add source; currency; tag; custom field; scoring rule; templates.
Expect: delete refused when used.

### LED-C04 Work a lead
Steps: add note, task, deal, tag, date, consent; change status; assign.
Expect: each shows on the lead and in its history.

### LED-C05 Messages
Steps: send a text, a template, resend, hide; try to message a lead without consent.
Expect: refused without consent.

### LED-C06 Duplicates
Steps: create two leads with the same phone; merge; dismiss another pair.
Expect: no data lost on merge.

### LED-C07 Bulk, export, reports
Steps: bulk assign 5 leads; export; open reports and add ad spend.
Expect: counts match; CSV opens.

### LED-C08 Convert to client
Steps: see CLI-B07.

### LED-C09 Calling
Steps: pair the Android calling app; make and answer calls from browser and app.
Expect: works on a real device; stale calls cleaned within a minute.

### LED-B01 Intake runs once
Steps: send one lead from a source.
Expect: one auto-assignment, one alert, live refresh (R11).

### LED-S01 Agent visibility
Note: lead ids are long codes (ULID), not numbers, so R2 means copying the code of a lead the agent should not see.
Steps: 1. LA opens a lead assigned to someone else. 2. LA opens an unassigned lead from a source **not** opened to agents, then from one that is opened (Lead settings → source → unassigned viewers). 3. A person with no lead role opens `/admin/leads`.
Expect: 1 refused (403); 2 refused, then allowed; 3 sees no leads and is refused. A manager sees everything.

### LED-S01b Manager-only actions
Steps: as LA try (by address or R9): assign a lead, delete a lead, bulk delete, merge duplicates, delete a message or conversation, change sources and statuses, manage WhatsApp templates. Then as LM.
Expect: agent refused (403) on each; manager allowed. An agent may create leads and update the ones they can see (notes, tasks, status, tags, messages). Converting to a client also needs the Client companies permission.

### LED-S02 Lead settings pages
Steps: R1 as LA and as LM on `/admin/lead-settings/general`, `/currencies`, `/statuses`, `/sources`, `/calling-app`.
Expect: these screens are for the mother admin only: refused for LA and LM; MA can open them.

### LED-S03 Webhooks
Steps: send a webhook with a wrong signature; send 100 quickly.
Expect: rejected; throttled.

### LED-S04 Calling app tokens
Steps: use an unpaired/other-device token on `/api/calling-app/*`.
Expect: 401/403.

### LED-S05 Attachments
Steps: R2 on `/admin/leads/attachments/{id}`.
Expect: refused.

### LED-S06 CSV safety
Steps: import a file with a cell `=1+1` and export again.
Expect: formula is neutralised; huge or wrong-encoded file is refused cleanly.

### N3. Meal management (MEL)

### MEL-C01 Setup
Who: MA · Where: `/admin/meal-management`
Steps: change settings (window times), add an item, add a holiday, add a cancellation, delete them.
Expect: saved in the meal database.

### MEL-C02 Select today's lunch
Who: MEAL (or an admin with the Meal Management permission; **not** MA) · Where: `/admin/meal-management`
Steps: 1. Inside the selection window press Accept. 2. Try to change to Decline. 3. As MA open the roster.
Expect: saved for **today only** and **cannot be changed once made** ("You've already made your selection for today"); MA's roster updates live (R11).

### MEL-B01 Closed times
Steps: try on a holiday, weekly off day, a cancelled day, outside the window.
Expect: refused each time.

### MEL-B02 Auto decline
Steps: leave one person unanswered; wait for the window to close (scheduler).
Expect: auto-declined.

### MEL-B03 Who is eligible
Steps: MA tries to select; an admin without the meal permission tries to select (R9 on `POST /admin/meal-management/select`).
Expect: both refused (403). Everything else on the page (settings, item, holidays, cancellations, override) is MA only.

### MEL-B04 Override
Steps: MA overrides someone's selection (password).
Expect: changed and logged.

### MEL-B05 Report
Steps: download the monthly Excel.
Expect: counts match.

### MEL-S01 Wrong person or day
Steps: replay `select` with extra fields `admin_id` and `date` (R9); replay `override` and holiday/cancellation requests as a MEAL admin.
Expect: select ignores the extra fields (it always uses you and today); the others refused (403).

### MEL-S02 Channel
Steps: subscribe to `admin.meal-management` as an admin without permission (Part P).
Expect: 403.

### N4. Automation and AI settings (CMS)

### CMS-C01 Automation rules
Where: `/admin/automation`
Steps: create a rule from the list; set status; delete.
Expect: it fires **once** per trigger; stops when off.

### CMS-C02 Knowledge, explanations, translation
Steps: see COM-B01 and PRJ-B20/21.

### N5. Website CMS and other content

### CMS-C03 Content CRUD
Where: Admin → **Website** section: Blogs, FAQs, Brands, Testimonials, Review Control, Services, Categories, Sub Categories, Portfolios, Website settings (`/admin/blogs`, `faqs`, `brands`, `testimonials`, `client-reviews`, `services`, `categories`, `sub-categories`, `portfolios`, `website-settings`). Portfolio credentials and portfolio details (`/admin/portfolio-credentials`, `/admin/portfolio-details`) use the **Portfolios** permission. Home videos (`/admin/home-videos`) have their own permission (also move up/down).
Steps: for each: create, edit, reorder where available, delete.
Expect: saved; **after each change the public page updates** (cache cleared); the sitemap updates for categories, sub-categories and blogs.

### CMS-C09 Home videos (new home page)
Who: admin with the **Home videos** permission · Where: Admin → Website → Home videos (`/admin/home-videos`)
Pre: the server has `ffmpeg` and `ffprobe` installed, and Horizon is running (conversion is a queued job).
Steps: 1. Upload a video in any common format (for example MP4 or MOV) to the list **reels**. 2. Watch the row status. 3. Add videos until a list has 8, then try a 9th. 4. Repeat for the list **swarm**. 5. Move one up and down. 6. Deactivate one. 7. Upload a damaged file or a non-video file. 8. Open the home page `/` in a normal and a phone-size browser. 9. Delete all videos and reload `/`.
Expect: 2 the row goes from converting to ready (a still image appears; the original is deleted); 3 a list holds at most 8; 5 order changes on the home page; 6 inactive videos do not show; 7 the row shows status "failed" with a reason; 8 only ready and active videos play, the page stays smooth on a phone; 9 an empty list falls back to the built-in clips, so the page looks like before.
Security: R1 and R9 as NOPERM on `/admin/home-videos` (403); R7 with a non-video upload; the original upload is not reachable by a public address.

### CMS-C04 Jobs
Where: `/admin/job-listings`, `/admin/job-applications`
Steps: create a listing; apply on `/career` with a résumé; download the résumé; delete the application.
Expect: résumé private; download permission only.

### CMS-C06 Storage clean-up
Where: `/admin/storage-cleanup` (MA)
Steps: preview, move to bin, restore from bin, empty bin, run.
Expect: unused files only; bin keeps 7 days; restore returns the file.

### CMS-C07 Application log
Steps: open, remove one entry, clear.
Expect: MA only.

### CMS-C08 Portfolio privacy
Steps: set a project so the client name may not show; view `/portfolio`.
Expect: client name hidden.

### CMS-S01 Image uploads
Steps: R7 with an SVG containing script.
Expect: refused or sanitised.

### CMS-S02 Rich text
Steps: R6 in a blog.
Expect: sanitised on the public page.

### CMS-S03 Permissions
Steps: R1 and R9 on every CMS write route as NOPERM.
Expect: 403.

### CMS-S04 Delete used category
Steps: delete a category used by portfolios or services.
Expect: refused or consistent.

---

## PART O. API tests (API)

Tool: Postman or Bruno. Base address: the staging site + `/api/v1`.
Get a token: `POST /api/v1/token` with email and password (JSON). Send it as header `Authorization: Bearer <token>`. Staff token: log in to `/staff` and use `POST /staff/api-token`.

### API-C01 Tokens
Client token: `POST /api/v1/token` with JSON `email`, `password`, optional `device`. Staff token: log in at `/staff`, open **My profile** (`/staff/profile`) and use the API token button (shown once, limit 5 a minute).
Steps: 1. Get a client token. 2. Call `GET /api/v1/me`. 3. Try a token request with a wrong password, an unverified account, and **CL-IND** (an individual with no company). 4. `DELETE /api/v1/token`. 5. Call `/me` again. 6. Use a staff token on a client route and the reverse. 7. Ask for a staff token as an admin who is not an employee (for example SA1 without an employee record) and call the staff API.
Expect: 2 shows the user; 3 each answers 422 "The details are not right." (same message, and individuals without a company cannot use the client API); 5 is 401; 6 refused; 7 refused (403 "This token cannot use the staff API"). Token requests are limited to 10 a minute.

### API-C02 Client API walk-through (same result as the web)
Steps: using a client token call: `GET /services`, `POST /order-drafts`, `PUT /order-drafts/{id}`, `POST /order-drafts/{id}/submit`, `GET /order-requests`, `GET /quotations`, `GET /quotations/{ref}`, `POST /quotations/{ref}/approve`, `POST /quotations/{ref}/reject` (on another quotation), `GET /projects`, `GET /projects/{id}`, `POST /projects/{id}/messages`, `POST /projects/{id}/review`, `POST /deliverable-versions/{id}/decision`, `GET /invoices`, `DELETE /order-drafts/{id}`.
Expect: each does what the web screen does, with the same rules and the same emails/history.

### API-C03 Staff API walk-through
Steps: with a staff token call: `GET /staff/me`, `/staff/alerts` and `POST /staff/alerts/read`, `/staff/announcements`, `POST /staff/attendance/start`, `/break`, `/end`, `GET /staff/tasks`, `POST /staff/tasks/{id}/status`, `GET /staff/leave`, `POST /staff/leave-requests`, `POST /staff/leave-requests/{id}/cancel`, `GET/POST /staff/expenses`, `GET /staff/meetings`, `GET /staff/payslips`, `GET /staff/documents`, `GET/POST /staff/chat/rooms/{room}/messages`, `GET /staff/task-statuses`.
Expect: each matches the web result.

### API-B01 Same rules as the screens
Steps: through the API change a task status, request leave, post an expense.
Expect: history rows and notices created exactly as from the web.

### API-B02 Emergency switches and company features in the API
Steps: with "client portal off", "orders paused" or "messaging paused" on (SAD-B01 to B03), call the **client** API. Switch a company feature off (CLI-B02) and call its API route.
Expect: client API answers 503 (portal off) or 423 (orders/messaging paused); a switched-off feature answers 403. The **staff** API does not use these switches.

### API-B03 Validation errors
Steps: send an empty body to a create route.
Expect: JSON 422 with field messages; never an HTML page.

### API-S01 Authentication
Steps: call each route with no token, an expired/revoked token, a client token on a staff route and the reverse.
Expect: 401/403 every time.

### API-S02 Changed ids
Steps: R2 for every `{id}`/`{reference}` route.
Expect: 403/404.

### API-S03 Rate limits
Steps: call any route more than 120 times a minute; repeat one write route quickly; then try a different write route.
Expect: 429 after the limit. Limits: all authenticated routes 120 a minute; token 10 a minute; drafts create/submit 10 a minute; quotation approve/reject 10; project messages 30; deliverable decision 20; leave request 10; attendance start/end 20; task status 60; expense 20; staff chat send 60. A different route has its own separate allowance.

### API-S04 Bad input
Steps: send wrong types, a 10 MB body, `' OR 1=1 --`, extra fields (`is_admin=true`, `status=approved`).
Expect: refused or ignored; no 500.

### API-S05 Cross-origin
Steps: from a page on another site run a fetch to the API with the token.
Expect: browser blocks (no wildcard CORS with credentials).

### API-S06 Error content
Steps: force errors (bad id, bad JSON).
Expect: no stack traces, SQL or file paths in any response.

### API-S07 Webhooks
Steps: `GET /api/webhook/facebook` with a wrong verify token; `POST` with a bad signature (also instagram and whatsapp).
Expect: rejected.

---

## PART P. Cross-cutting security (SEC)

### SEC-A Permission sweep method (do for every module)
1. Get the route list: ask the developer for `php artisan route:list --path=admin/<module>` output (Appendix A).
2. For each route, call it as: not logged in, NOPERM, an employee, a client of another company, a wrong-department employee, and the right role.
3. Use R1 for pages and R9 for POST/PUT/DELETE.
4. Pass: not logged in goes to login; all wrong users get 403/404 and no data; the right role works. Record the module as "swept" in the results table.

### SEC-01 Script injection everywhere
Steps: do R6 in every free-text field you meet (names, titles, notes, chat, reasons, comments, company names, project names, meeting minutes), then view as another role, in emails and in PDFs.
Expect: always plain text.

### SEC-02 SQL injection
Steps: in every search box and filter and in URL parameters type `' OR '1'='1` and `1; DROP TABLE x`.
Expect: no error page, no extra results.

### SEC-03 Spreadsheet formulas
Steps: put `=HYPERLINK("http://evil","x")` in a name, export CSV/Excel (journal, leads, meals, bank list).
Expect: the cell is escaped (starts with `'`) or as text.

### SEC-04 PDF content
Steps: put `<iframe src="file:///etc/passwd">` and `<img src="http://internal">` in a quotation line description; generate the PDF.
Expect: not executed, no file contents in the PDF.

### SEC-05 Path traversal
Steps: in a download address replace the name with `../../.env`.
Expect: refused.

### SEC-06 Open redirect
Steps: add `?redirect=https://evil.example` to login and other pages.
Expect: ignored.

### SEC-07 Header injection
Steps: put a newline in a contact name/subject (`Bob%0ABcc: x@y`).
Expect: refused or removed; no extra recipient.

### SEC-08 Server-side requests
Steps: in URL fields (share links, YouTube/Vimeo example) enter `http://localhost`, `http://169.254.169.254`.
Expect: refused.

### SEC-09 Uploads
Steps: R7 on **every** upload field (list them as you meet them: draft files, checkout attachments, project files, deliverables, room messages, chat, HR documents, photos, résumés, receipts, vendor bills, trade licence, letters, APK, bank CSV, leads import, portfolio images).
Expect: every area has its own allowed type list; nothing executable; files are private.

### SEC-10 CSRF
Steps: send a POST without the CSRF token from the console.
Expect: 419 (except the gateway callbacks, which are exempt by design).

### SEC-11 Security headers
Steps: F12 → Network → first request → Headers (on the production-like staging).
Expect: Content-Security-Policy, X-Frame-Options or frame-ancestors, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy exist; no red CSP errors in the console on the main pages.

### SEC-12 Rate limits
Steps: spam login, admin login, register, password reset, subscription, user chat, lead webhooks, calling-app pairing.
Expect: 429 after the limit for each.

### SEC-13 Error pages
Steps: open a wrong address (404); ask the developer to force a 500; open as non-allowed for 403; send too many for 429; maintenance mode for 503.
Expect: friendly error page for each; no stack trace; `APP_DEBUG` is off.

### SEC-14 Sensitive paths
Steps: try `/.env`, `/.git/config`, `/vendor/autoload.php`, `/storage/logs/laravel.log`, `/artisan`.
Expect: not reachable.

### SEC-15 Passwords
Steps: ask the developer to check three new users' stored password begins with `$argon2id$`.
Expect: yes. No bcrypt (`$2y$`).

### SEC-16 Logout and back button
Steps: log out in one tab; use Back in the browser; try other open tabs.
Expect: no private data is shown; other tabs fail on the next action.

### SEC-17 Double submit on money actions
Steps: R3 on: pay, approve quotation, issue invoice, record payment, mark payroll paid, refund, credit note.
Expect: single effect each.

### SEC-18 Stale approvals
Steps: open an approval page, change the underlying data in another tab (change a quotation total), then approve in the first tab.
Expect: refused as outdated, or approves only the current data.

### SEC-19 Realtime channels
Who: a logged-in user trying to listen to channels they should not.
Steps: ask the developer for a small test page, or use the browser console with Echo, and subscribe to each channel below as the **wrong** user, then as the right user:
- `App.Models.User.{id}`: only that client (use another client's id).
- `conversations.{id}`: a client only for **their own** conversation; an admin with the Customer Support permission may join **any** conversation by design; an admin without it is refused.
- `admin.conversations`, `admin.orders`, `admin.transactions`, `admin.tasks`, `admin.meal-management`: admins who hold Customer Support, Website orders, Website payments, Client Workflow, Meal Management respectively; everyone else refused.
- `admin.leads`: anyone with a lead role (the mother admin counts).
- `admin.lead-notifications.{adminId}` and `admin.lead-calls.{adminId}`: only that admin, and only while they hold a lead role.
- `staff.chat.{roomId}`: only members of that room. `staff.calls.{adminId}`: only that person.
Expect: every wrong subscription is refused (403). There are **no** channels for project rooms or announcements; those update on page load only.

### SEC-20 Audit trail
Steps: perform and then find in history (R5) these 11 actions: access change, salary change, invoice void, refund, payroll reopen, books reopen, restore, emergency switch, client anonymise, hold approval, discount approval.
Expect: each shows who, when, written reason where asked and before/after; no NID or birth date values; no edit/delete of history.

---

## PART Q. Non-functional (NFR)

### NFR-01 Nightly backup
Steps: after 02:00 look at the backup list and the mailbox. Also test the failure email by pointing to a wrong path (developer).
Expect: a new set each night; 7 kept; failure email on failure.

### NFR-02 Restore rehearsal
Steps: check the weekly restore-rehearsal report.
Expect: success.

### NFR-03 Health and scheduler
Where: `/health`
Steps: open as MA, all green; ask the developer to stop the cron for 3 minutes; reload.
Expect: scheduler check turns red; green again after cron returns.

### NFR-04 Queues
Where: `/horizon`
Steps: trigger invoice emails, payslip emails, PDFs; stop a worker during a job.
Expect: job is retried, no email lost or sent twice.

### NFR-05 Performance
Steps: lists with 5,000+ rows (leads, journal, attendance): load, search, page, export.
Expect: usable in a few seconds; no timeout.

### NFR-06 Live updates
Steps: R11 on admin tables, chat, notifications; cut the network 20 seconds and restore.
Expect: updates appear; reconnect works.

### NFR-07 Timezone
Steps: check displayed times and calculations near midnight and month end (Asia/Dhaka).
Expect: no off-by-hours or wrong day.

### NFR-08 Phone layout
Steps: client portal and staff portal on a phone, portrait and landscape.
Expect: usable; no hidden buttons or sideways scroll.

### NFR-09 Keyboard and screen reader
Steps: use Tab/Shift+Tab/Enter/Escape only for login, order draft and leave request; run a screen reader on dialogs.
Expect: visible focus, dialogs announce themselves and close with Escape, fields have names.

### NFR-10 Light and dark
Steps: view each new screen in both themes.
Expect: no invisible text (especially coloured panels and dark screens).

### NFR-11 Back/refresh/two tabs
Steps: refresh mid-form, use Back, edit the same record in two tabs.
Expect: no data lost; no silent overwrite.

### NFR-12 Large upload
Steps: upload a file over the server limit.
Expect: a clear error message.

### NFR-13 Emails
Steps: open main emails in Gmail and Outlook; use Bangla names.
Expect: readable, links work.

### NFR-14 PDFs with the real engine
Steps: quotation, invoice, receipt, payslip, letters.
Expect: layout and fonts correct (tests used a fake engine, so this was never checked).

### NFR-15 During a deploy
Steps: see FIN-B13.

---

## PART R. Regression and sign-off

### REG-01 Smoke the older features
Note: the **new home page is now at `/`**; the older public pages moved under `/old-web` and the old addresses redirect (301) there. Check that `/contact`, `/career`, `/portfolio`, `/blogs`, `/faq`, `/about-us` still arrive at the right page, that the sitemap points to working addresses, and that the home page works in a phone-size browser.
Steps: open each and do one basic action: public pages, contact form, career apply, newsletter, portfolio, website checkout with SSLCommerz sandbox and Google Pay, old website orders and transactions, old Client Workflow, `/dashboard`, FAQ chat, `/sitemap.xml`, the error pages, storage clean-up, Pulse, Horizon, Health.
Expect: all work as before.

### Entry criteria
Staging deployed with no pending migrations; accounts from A3 created; scheduler, Horizon, Reverb, Redis and mail catch-all running; backup taken.

### Exit criteria
- Every security (S) test executed; **no open S1**; no open S2 on money, access or company isolation.
- All B tests in Parts H, I, J, L, M executed.
- Every module has at least one C test and one F test executed.
- A written list of what was **not** tested and why.

### Results table (tester fills in)
| Part | Cases | Pass | Fail | Blocked | N/A | Open S1 | Open S2 | Tester | Date |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B Sign-in | | | | | | | | | |
| C Roles/Super Admin/Config | | | | | | | | | |
| D HR | | | | | | | | | |
| E Attendance/leave | | | | | | | | | |
| F Clients | | | | | | | | | |
| G Services/drafts | | | | | | | | | |
| H Quotations/orders | | | | | | | | | |
| I Invoices/payments | | | | | | | | | |
| J Projects | | | | | | | | | |
| K Staff portal | | | | | | | | | |
| L Eval/payroll/expenses | | | | | | | | | |
| M Accounting | | | | | | | | | |
| N Comms/leads/meal/CMS | | | | | | | | | |
| O API | | | | | | | | | |
| P Security | | | | | | | | | |
| Q NFR | | | | | | | | | |
| R Regression | | | | | | | | | |

---

## Appendix A. Getting the route list
Ask the developer to run on staging and give you the output:
```
php artisan route:list --path=admin --json
php artisan route:list --path=staff --json
php artisan route:list --path=api --json
```
Use it for SEC-A and PRM-S01. Totals now: 913 routes, 555 under `/admin`, 90 under `/staff`, about 60 under `/api`. POST/PUT/PATCH/DELETE routes are the priority.

## Appendix B. Known untried areas (extra care)
- Newest screens were never seen in a browser; phone and keyboard checks were done for public pages only.
- Voice/video calls on real networks; the glass look on a real graphics card.
- Online payment in the SSLCommerz sandbox; the instant website purchase follow-up (order, project, paid invoice).
- AI assistant (needs a Gemini key), nightly backup in real life, emailed payslips with real `qpdf`, letters with the real PDF engine.
- **Not built (do not report as bugs):** staging server itself and off-server backup copy; native mobile app and push; calls and payments in the mobile API; some remaining staff-email wording editors.
- **Open business decisions (report as questions):** client portal font, hosting and vendors, real price list, lawyer check for overtime and leave expiry, accountant review of chart of accounts and Mushak 6.3 fields.

## Appendix C. Checklist for any screen not listed
1. Opens with no red console errors, in light and dark.
2. Empty list, one row, many rows: search, sort, filter, pages.
3. Create with valid data, invalid data, borders, duplicates, special characters, Bangla text, very long text.
4. Edit, reopen: saved. Edit in two tabs: no silent overwrite.
5. Delete: asks to confirm, related data handled, recycle bin entry, history entry.
6. Wrong role by address: refused with no data (R1).
7. Side effects: email, alert, live update, history, ledger, PDF.
8. Refresh and Back mid-action: no duplicate effect.
