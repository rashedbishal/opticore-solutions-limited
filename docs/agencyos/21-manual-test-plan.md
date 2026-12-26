# AgencyOS manual test guide (step by step, for the tester)

**Written:** 2026-12-26
**What this is:** a click-by-click guide. Every test says **who** to log in as, **where** to go, **what to do** in numbered steps, and **what you should see**. You do not need to know the code.
**Covers:** the staff admin area (`/admin`), the staff portal (`/staff`), the client portal (`/dashboard`, `/projects`, `/quotations`, `/invoices`, `/order-drafts`, `/profile`), the APIs, and security.
**Does not cover:** the public marketing pages' wording, and the old SSLCommerz code (only check it still works).

> **Honest note.** This guide was written from the docs and the route list. Nobody has run it yet. Button names below are written as the *purpose* ("click Save"); the real label may differ slightly. If a step cannot be done because a button or page is missing, mark the test **Blocked** and write what is missing. Numbers such as "10%", "500,000 BDT", "14 days", "90 days" come from the docs. **Always compare with the number the screen or settings page shows. If they differ, the screen is right and the doc is old; note it.**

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

### A3. Test accounts: create these first

Log in as the **mother admin (MA)** and create the accounts below. Use one **separate browser profile** per account (Chrome profiles are fine) because logging in as a second admin in the same browser logs the first one out. That is normal, not a bug.

| Code | Who | How to create | Used for |
| --- | --- | --- | --- |
| MA | Mother admin | Already exists. If locked out, the developer runs `php artisan admin:reset-mother-admin-credentials` | Everything |
| SA1, SA2 | Two Super Admins | MA: Admins (`/admin/users/create`), tick full access | Approvals, discounts |
| HR | HR person | Create an employee (`/admin/employees/create`), give role "HR" | People |
| FIN | Finance person | Employee with role "Finance" | Invoices, accounting, payroll |
| ACC | Counselor / accounts | Employee with permission for Order Requests | Quotations |
| TL1, TL2 | Team Leaders of department D1 and D2 | Employee + set as department Team Leader | Approvals |
| PM | Project Manager | Employee assigned as PM on project P1 later | Projects |
| E1, E2 | Employees under TL1 (department D1) | Employee form | Staff portal |
| E3 | Employee under TL2 (department D2) | Employee form | Cross-department tests |
| E4 | Employee with no department | Employee form | Edge cases |
| NOPERM | An admin with **no** permissions at all | `/admin/users/create`, tick nothing | Negative tests |
| MEAL | Admin whose **only** permission is Meal Management | `/admin/users/create` | Meal tests |
| LA, LM | Lead agent, lead manager | Admin form, set lead role | Leads |
| CL-A1, CL-A2 | Two clients in **Company A** | Register at `/register` as business, then staff invite the second | Client tests |
| CL-B1 | One client in **Company B** | Register as a second business | Isolation tests |
| CL-IND | Individual client (no company) | Register as individual | Edge case |

Write all emails and passwords in a private sheet. Use a catch-all mailbox so you can read every email sent.

### A4. Test data to prepare (once)

1. **Departments:** D1 (Team Leader TL1) and D2 (TL2). Page: `/admin/employee-setup`.
2. **Employment types:** "Full-time" (with probation), "Part-time", "Contract". Different notice days.
3. **Attendance rules:** put your test PC's public internet address in the office address list. Page: `/admin/attendance`. Keep your phone on mobile data as the "outside" address.
4. **Service S1:** create a service with one question of each type (text, number, choice, file, date) and one "show only if" rule. Publish it. Page: `/admin/services`.
5. **Work template** for D1 and D2, linked to service S1. Page: `/admin/projects/templates`.
6. **Currencies:** BDT and USD, with an exchange rate.
7. **Two client companies** (A and B) with at least one order each, so there is data to try to "steal".
8. **Make sure these are running** (ask the developer): scheduler cron, Horizon (queues), Reverb (live updates), Redis, mail catch-all. Without the scheduler, reminders, auto end-of-day, digests and the nightly jobs cannot be tested.
9. **Make a backup** before you begin (Admin → Configuration → Backup) so staging can be restored if you break it.

### A5. Standard recipes (referenced from many tests)

Read these once. Tests say "do recipe R3" instead of repeating them.

**R1. Try a page by typing the address (permission test).**
1. Log in as the account the test names (for example NOPERM).
2. Click the browser address bar, type the full address (site address plus the path from the test), press Enter. Do **not** use the menu; the menu hides things and that is not the test.
3. Pass = you see a "403 / not allowed" error page, or you are sent to the login/home page, and **no private data** is shown anywhere (also try *View page source* and look: no names, amounts or ids that you should not see).
4. Fail = you see the page, data, or an error 500.

**R2. Try the same action with a changed number (cross-access test, "IDOR").**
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
Who: guest · Where: `/login`
Steps: 1. Enter a real client email with wrong passwords 6+ times. 2. If you can, change your internet address (phone hotspot) and try again.
Expect: after the limit you see "too many attempts" (429) and must wait; also from another address for the same email. The message must not say whether the email exists.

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
Steps: 1. Enter wrong password 5 times. 2. Enter the right one.
Expect: account is locked, right password refused. As MA open `/admin/locked-accounts`: the person is listed.

### AUT-B11 Unlock
Who: MA/permitted admin · Where: `/admin/locked-accounts`
Steps: 1. Find the locked person. 2. Click Unlock. 3. The person logs in.
Expect: login works; history has an entry (R5).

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

### AUT-B15 Required for all staff
Who: MA · Where: two-factor setting (`/two-factor/required`)
Steps: 1. Switch "required for everyone" on. 2. Log in as a staff member who has not set it up.
Expect: they are forced to set up two-step before anything else.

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

### AUT-S10 Wrong login door
Steps: 1. Try to log an admin in at `/staff/login`, an employee at `/admin/login`, a client at both. 2. Try a client account at `/admin`.
Expect: refused or redirected; no half-session.

### AUT-S11 Password asked again for risky actions
Steps: as MA/FIN/HR do each: change someone's access, edit a salary, edit bank details, create/pay payroll, use emergency controls.
Expect: a "confirm your password" page (`/screen/confirm-password`) appears first. Cancel = nothing changed. Wrong password = refused.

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
Who: MA · Where: `/admin/roles`
Steps: 1. Click New role. 2. Name "Test HR". 3. Tick 3 permissions. 4. Save.
Expect: role is in the list with those permissions.

### PRM-C02 Edit a role changes people at once
Steps: 1. Give the role to person X (Admins/Employees form). 2. Log in as X and note what the sidebar shows. 3. As MA add one more permission to the role. 4. As X, reload.
Expect: X gets the new section on the next page load. Remove it again: it disappears.

### PRM-C03 Delete a role in use
Steps: try to delete the role that X still has.
Expect: refused with a message, or X is safely moved; X is never left half-configured.

### PRM-C04 Create an admin with a role plus extra permission
Where: `/admin/users/create`
Steps: 1. Fill the form. 2. Pick the role. 3. Tick one extra permission. 4. Save. 5. Log in as the new admin.
Expect: they see exactly the sections from the role plus the extra one; the Overview card appears automatically.

### PRM-C05 Edit and delete an admin
Steps: edit the name and permissions; delete a test admin.
Expect: saved; delete works; you can never delete or demote the last mother admin.

### PRM-B01 Access changes need a written reason
Steps: 1. Change a person's role or permissions. 2. Look at the form before saving.
Expect: a reason box is required. After saving: R5 shows the reason; the person got an **email and an in-portal alert** (R4).

### PRM-B02 You cannot give what you do not have
Steps: 1. Log in as an admin who may manage people but does not have permission P. 2. Try to give P to someone.
Expect: P is not offered or the save is refused.

### PRM-B03 Only MA creates Super Admins
Steps: as SA1, try to create another Super Admin or tick full access.
Expect: refused. As MA it works.

### PRM-B04 Scoped permissions (team vs all)
Steps: 1. Give approver A "approve leave: team" and approver B "approve leave: all". 2. Have E1 (team of A) and E3 (other team) request leave. 3. Log in as A and B and look at the requests.
Expect: A sees only the team's request; B sees both.

### PRM-B05 Becoming Team Leader gives no extra power
Steps: make an employee Team Leader of a department. Log in as them and look at the menus.
Expect: they have no new approval or admin powers until an admin grants them.

### PRM-B06 Mother-admin-only pages
Steps: log in as SA1 (full access) and open `/admin/emergency`, `/admin/roles`, `/admin/storage-cleanup`, `/admin/application-log`, `/admin/lead-settings/general`.
Expect: all refused (R1). MA can open all.

### PRM-B07 Previous editor approval between Super Admins
Where: `/screen/edit-approvals`
Steps: 1. SA1 edits a protected setting. 2. SA2 tries to change the same thing.
Expect: SA2 must wait for SA1's approval, which SA1 grants on that screen. Only the allowed override works.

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
Where: `/admin/emergency`
Steps: 1. Click the portal switch, confirm password. 2. As CL-A1 open any page. 3. As staff open pages. 4. Call a client API address with a token (R: Part O).
Expect: clients see a clear "unavailable" page and API refuses; staff are fine. Switch back on: clients work again.

### SAD-B02 Pause client messaging
Steps: switch on; CL-A1 tries to send a message in chat and in a project room; staff try to message a client.
Expect: blocked with a clear message; reading still works.

### SAD-B03 Pause registrations and orders
Steps: 1. Switch both on. 2. Try `/register`, then submit an order draft (web and API).
Expect: registration is refused; order submit is refused. Existing drafts stay saved.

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
Where: `/admin/configuration/agency`
Steps: change one setting at a time: alert timing, PM project limit, appeal window, financial year start, several-services-per-order, Mushak 6.3 switch, optional holiday count. Write a reason when asked.
Expect: saved and used by the next related action; history entry per change with reason.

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
Who: HR (or MA) · Where: `/admin/employee-setup`
Steps:
1. In Departments click Add. Name "Test Dept". Choose a Team Leader. Save.
2. Click Edit on it, change the name, save.
3. Add an employee to it (see HRM-C10), then try to delete the department.
4. Remove the employee, then delete.
Expect: step 1/2 saved and shown. Step 3 delete is refused while people belong to it. Step 4 delete works.

### HRM-C02 Job titles and employment types
Steps: add, edit and delete a job title; add an employment type with notice days, probation, joining letter, extra-hours rule and festival-bonus rule.
Expect: saved; the settings show up later in leave, payroll and offboarding (checked in those parts). Delete is refused when in use.

### HRM-C03 Offboarding checklist templates
Where: `/admin/employee-setup` → Checklist
Steps: add 3 items; edit one; delete one.
Expect: saved; new offboardings get the items.

### HRM-B01 Team Leader must belong to the department
Steps: set an employee from D2 as Team Leader of D1.
Expect: refused with a message.

### HRM-B02 Only one Team Leader per department
Steps: try to set a second Team Leader on D1.
Expect: refused (or the first is replaced after confirmation, as the screen says); never two.

### HRM-B03 One person in several departments
Where: employee edit → departments
Steps: put E1 in D1 and D2.
Expect: saved; the workload page (`/admin/projects/workload`) counts E1 in both.

### D2. Employee records

### HRM-C10 Create an employee with a login
Who: HR · Where: `/admin/employees/create`
Steps:
1. Fill personal details, job title, employment type, department, manager and extra managers.
2. Fill the sign-in email and a temporary password (or choose to send an invite).
3. Save.
Expect: employee appears in the list and org chart; login exists; a welcome email arrives (R4); the employee can log in at `/staff/login`.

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
Where: employee → Offboarding
Steps: choose a leaving date; check the notice period.
Expect: notice period follows the employment type; checklist items appear.

### HRM-B16 Cannot finish offboarding of a leader (important)
Steps: start offboarding for TL1 (leads a department) or for someone who manages others; tick all checklist items; click Finish.
Expect: Finish is **refused** with the reason (still leads a department / manages people).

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
Steps: ask for more days than left.
Expect: refused or clear warning per rule.

### ATT-B13 Bad leave dates
Steps: try: end before start; overlap with other leave; only holidays/off-days; very old date.
Expect: refused or not counted, with a message.

### ATT-B14 Hourly leave
Steps: switch hourly leave on in `/admin/attendance/leave`, set hours, ask for 3 hours.
Expect: 3 hours deducted (not a day). When switched off, the option is gone.

### ATT-B15 Cancel approved leave
Steps: E1 cancels approved leave.
Expect: needs HR approval; balance returns only after.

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

### CLI-C05 Client edits own profile
Where: `/profile`
Steps: change name, phone, password, preferences (daily summary switch), add company details.
Expect: saved. With "daily summary" on, workflow emails come as one summary; **security codes still come at once**.

### CLI-B02 Feature switches per company
Steps: switch a portal feature off for company A (for example invoices), log in as CL-A1.
Expect: the feature is gone from the menu **and** its address is refused.

### CLI-B03 Data-deletion request
Where: client `/profile/data-deletion`; staff `/admin/clients/deletion-requests`
Steps: 1. CL-IND requests deletion. 2. Staff see it. 3. Refuse one with a reason; anonymise another.
Expect: refusal tells the client; anonymise removes personal details but keeps invoice numbers and amounts. No error 500.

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

### QUO-B01 Big discount needs Super Admin approval
Steps: 1. Create a quotation with discount 11% (or total over 500,000 BDT). 2. Try to send. 3. As SA1 open it and Approve with a reason (`/decide`). 4. ACC sends.
Expect: step 2 refused (needs approval); after step 3 sending works. Approval is in history.

### QUO-B02 Boundary
Steps: discount exactly 10% and total exactly 500,000 BDT.
Expect: no approval needed. Check the numbers against the live settings first.

### QUO-B03 Cannot approve own big discount
Steps: if the creator is also a Super Admin, try to approve the quotation they made.
Expect: refused; another Super Admin must approve.

### QUO-B04 Delivery time must be confirmed
Steps: 1. Enter a delivery time. 2. Try to send without confirmation. 3. TL1/PM/SA confirms (`/confirm-delivery`). 4. Change the delivery time on the draft.
Expect: send refused until confirmed; changing the time asks for a new confirmation and alerts Super Admins.

### QUO-B05 Send
Steps: send the quotation.
Expect: locked from editing; client gets an email (R4) with a link; status "sent".

### QUO-B06 Change price after sending creates a new version
Steps: click Revise, change a price, send again.
Expect: version 2 exists; version 1 is kept; client sees the newest.

### QUO-B07 Client approves
Who: CL-A1 · Where: `/quotations/{id}`
Steps: read it, click Approve.
Expect: confirmed **order** is created; draft invoices appear following the payment schedule; approval record shows who, when, from which address and which version.

### QUO-B08 Client rejects
Steps: click Reject, give a reason.
Expect: status "rejected"; staff notified with the reason.

### QUO-B09 Expiry and renewal
Needs time travel. Steps: leave a sent quotation 15 days. Client opens it. Click "request renewal".
Expect: Approve is refused after 14 days; renewal request reaches staff.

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
Who: FIN · Steps: open a draft, click Issue (enter exchange rate for USD).
Expect: gap-free invoice number (check the last two numbers differ by 1); PDF opens; client emailed; billing contact also gets it.

### FIN-C03 Record a payment
Steps: record cash 1,000, bank 2,000 on an invoice; attach a note.
Expect: balance drops; receipt generated and emailed; receipt PDF downloadable.

### FIN-C04 Tax certificate
Steps: record a payment with tax withheld and upload the certificate.
Expect: stored and downloadable by staff.

### FIN-C05 Void an invoice
Steps: void an issued unpaid invoice with a reason.
Expect: status void; the number remains in the sequence; cannot be paid.

### FIN-C06 Credit note
Steps: add a credit note of a small amount; add another above the approval limit; SA1 decides (`/credit-notes/{id}/decision`).
Expect: small one applies; large one waits for SA1; balance changes only after approval.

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

### FIN-B09 Pay online successfully
Who: CL-A1 · Where: `/invoices/{id}` → Pay
Steps: choose BDT, pay in the sandbox with the gateway's test card/number, complete.
Expect: you return to the invoice; payment is recorded **once**; receipt email; ledger entry; paid status.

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

### PRJ-B02 Wrong Team Leader
Steps: TL2 tries to approve D1's sub-project (R9).
Expect: refused.

### PRJ-B03 PM project limit
Steps: assign PM to projects until above the limit (set in agency settings).
Expect: warning or refusal per setting.

### PRJ-B04 Auto assignment
Where: workload page and template
Steps: set levels and skills for E1, E2 (`/admin/projects/workload`); put E1 on leave; apply a template step "least busy qualified".
Expect: E2 is chosen; nobody on leave is chosen.

### PRJ-B05 Hold
Steps: 1. PM requests hold (`/hold`). 2. SA1 approves. 3. Wait, then end (`/end`).
Expect: needs approval; deadlines move by the hold length; history shows it.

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
Steps: 1. TL1 writes a plan for a late project. 2. Approver decides by impact. 3. PM applies the new date. 4. Tick recovery actions.
Expect: PM cannot apply before approval; first due date kept; logged.

### PRJ-B12 Waiting for the client
Steps: PM marks "waiting for client" with reason; wait for the reminder; clear it.
Expect: reminders sent; deadline rule applied for waiting days; history entry.

### PRJ-B13 Deliverables flow
Steps:
1. E1 creates a deliverable and uploads version 1.
2. TL1 reviews and releases (`/versions/{id}/review`).
3. CL-A1 opens `/projects/{id}`: sees version 1 only after release.
4. CL-A1 asks for changes with a reason.
5. E1 uploads version 2, TL1 releases, CL-A1 approves.
Expect: the client cannot see unreleased versions; revision count = 1; cause is recorded; approving ends the item. Emails go at release and at each decision.

### PRJ-B14 Client cannot download unreleased files
Steps: R2 on `/projects/versions/{id}/download` for an unreleased version.
Expect: refused.

### PRJ-B15 Share link
Steps: staff create a share link (`/versions/{id}/share`); open it logged out; wait 31 minutes (R8); open again. Also add a Drive/WeTransfer link for a big file.
Expect: works within 30 minutes, refused after; link type opens the outside address.

### PRJ-B16 Delivered needs final files
Steps: click "Mark delivered" with no final files; upload then click again.
Expect: first refused; second works; client is emailed and may rate.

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
Steps: 1. E1 starts a one-to-one with E2 (`/staff/chat`). 2. TL1 creates a group, adds members. 3. Send text and a file. 4. A member leaves.
Expect: unread count on the other side (R11); files visible only to members; a person who left sees no new messages.

### STF-C03 Presence and read receipts
Steps: E2 reads a message; E1 looks.
Expect: read mark appears; online/on-break status correct.

### STF-C04 Calls
Where: `/staff/call-check` first
Steps: 1. Run the call check on each device. 2. One-to-one voice call, then video, then screen share. 3. Group call with 4 people, then try a 5th.
Expect: works on real devices and networks; the 5th is refused; history lists the calls. Note: never tried before, expect issues.

### STF-C05 Meetings
Where: `/staff/meetings`
Steps: 1. Create a weekly repeating meeting with a staff member and a client attendee of **their own** project. 2. Invitees RSVP. 3. Write minutes. 4. Add an action item and turn it into a task. 5. Cancel one date.
Expect: invitation emails and reminders; RSVPs shown; the task is created in the project; cancel notifies people.

### STF-C06 Announcements
Where: `/staff/announcements` and `/admin/announcements`
Steps: SA sends to all; HR sends to all; TL1 sends to own department; SA sends to chosen people and to all Team Leaders; turn on read tracking.
Expect: each appears in the portal and by email; read tracking lists who read.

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
Expect: refused.

### STF-S02 Calls
Steps: replay `POST /staff/calls/{call}/join` and `/signal` as a person not invited (R9).
Expect: 403.

### STF-S03 Announcement scope
Steps: TL1 replays a request to announce to another department (R9).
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
Steps: add criteria and weights for D1 (for example Quality 40, Speed 30, Teamwork 30); edit one weight.
Expect: weights must total the required figure (100) before scoring; message if not.

### EVL-C02 Score a month
Steps: TL1 opens `/staff/evaluations/team/{E1}`, scores each criterion, saves. SA1 scores TL1.
Expect: saved as draft; employee sees nothing yet.

### EVL-C03 Extra markers
Steps: add and remove a marker for E1 (`/markers`).
Expect: counted in the score; removal updates it.

### EVL-B01 Publish
Steps: HR publishes (`/evaluations/{id}/publish`); E1 opens `/staff/evaluations`.
Expect: E1 sees the result only after publishing.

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
Steps: create the run for a month with data (attendance, leave, advances).
Expect: one payslip for each active employee.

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
Steps: 1. Preparer submits for approval (`/approval`). 2. SA1 decides (`/decision`). 3. FIN marks paid (`/paid`). Try to click Paid before approval.
Expect: paying an unapproved run is refused.

### PAY-B06 No self approval
Steps: the person who prepared the run approves it.
Expect: refused.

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
Who: E1 · Where: `/staff/expenses`
Steps: submit an expense with a receipt (R7).
Expect: listed as pending; receipt opens for approvers only.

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
Steps: close through a date (`/close-year`); try to post a manual journal inside the closed period; post an automatic payment dated inside it.
Expect: manual refused; automatic goes to the first open day.

### ACC-B02 Reopen books
Steps: try as SA1, then as MA (password and reason).
Expect: only MA can.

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
Where: public `/contact`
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
Steps: LA opens a lead not assigned to them from a source not opened to agents (R2).
Expect: 404/403.

### LED-S02 Manager pages
Steps: R1 as LA on `/admin/lead-settings/*`.
Expect: refused.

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

### MEL-C02 Selection
Who: an eligible admin · Steps: accept and decline inside the window.
Expect: saved; MA's table updates live (R11).

### MEL-B01 Closed times
Steps: try on a holiday, weekly off day, a cancelled day, outside the window.
Expect: refused each time.

### MEL-B02 Auto decline
Steps: leave one person unanswered; wait for the window to close (scheduler).
Expect: auto-declined.

### MEL-B03 Who is eligible
Steps: MA and an admin without meal permission.
Expect: neither can select.

### MEL-B04 Override
Steps: MA overrides someone's selection (password).
Expect: changed and logged.

### MEL-B05 Report
Steps: download the monthly Excel.
Expect: counts match.

### MEL-S01 Wrong person or day
Steps: replay select with another admin's id or a closed date (R9).
Expect: refused.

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
Where: `/admin/blogs`, `faqs`, `brands`, `testimonials`, `client-reviews`, `services`, `categories`, `sub-categories`, `portfolios`, `portfolio-credentials`, `portfolio-details`, `website-settings`
Steps: for each: create, edit, reorder where available, delete.
Expect: saved; **after each change the public page updates** (cache cleared); sitemap updated for categories/blogs.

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

### API-C01 Token issue and revoke
Steps: 1. Get a token. 2. Call `GET /api/v1/me`. 3. `DELETE /api/v1/token`. 4. Call `/me` again.
Expect: step 2 shows the user; step 4 is 401.

### API-C02 Client API walk-through (same result as the web)
Steps: using a client token call: `GET /services`, `POST /order-drafts`, `PUT /order-drafts/{id}`, `POST /order-drafts/{id}/submit`, `GET /order-requests`, `GET /quotations`, `GET /quotations/{ref}`, `POST /quotations/{ref}/approve`, `POST /quotations/{ref}/reject` (on another quotation), `GET /projects`, `GET /projects/{id}`, `POST /projects/{id}/messages`, `POST /projects/{id}/review`, `POST /deliverable-versions/{id}/decision`, `GET /invoices`, `DELETE /order-drafts/{id}`.
Expect: each does what the web screen does, with the same rules and the same emails/history.

### API-C03 Staff API walk-through
Steps: with a staff token call: `GET /staff/me`, `/staff/alerts` and `POST /staff/alerts/read`, `/staff/announcements`, `POST /staff/attendance/start`, `/break`, `/end`, `GET /staff/tasks`, `POST /staff/tasks/{id}/status`, `GET /staff/leave`, `POST /staff/leave-requests`, `POST /staff/leave-requests/{id}/cancel`, `GET/POST /staff/expenses`, `GET /staff/meetings`, `GET /staff/payslips`, `GET /staff/documents`, `GET/POST /staff/chat/rooms/{room}/messages`, `GET /staff/task-statuses`.
Expect: each matches the web result.

### API-B01 Same rules as the screens
Steps: through the API change a task status, request leave, post an expense.
Expect: history rows and notices created exactly as from the web.

### API-B02 Switches apply to the API
Steps: with emergency "client portal off" or "orders paused" call the API.
Expect: refused with a JSON message.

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
Steps: repeat one write route 100 times quickly; then try a different write route.
Expect: 429 on the first; the second has its own separate allowance.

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
Steps: ask the developer to give you a small test page or use the browser console with Echo to subscribe to each channel below as the wrong user:
`App.Models.User.{another id}`, `conversations.{another company's id}`, `admin.conversations`, `admin.orders`, `admin.transactions`, `admin.tasks`, `admin.meal-management`, `admin.leads`, `admin.lead-notifications.{another admin id}`, `admin.lead-calls.{another admin id}`, and the staff chat/call/project room channels.
Expect: every subscription is refused (403).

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
