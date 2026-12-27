# Manual test status

Plan: [../21-manual-test-plan.md](../21-manual-test-plan.md). Bugs: [BUGS.md](BUGS.md). Waiting for you: [AWAITING-YOU.md](AWAITING-YOU.md).

Status: Todo, Pass, Fail, Partial, Blocked, N/A. "How" says what was actually done (UI = clicked in Chrome, HTTP = request replay, DB/CLI = checked behind the screen).


## Results by part (end of run, 27 Dec 2026)

| Part | Cases | Pass | Fail | Partial | Blocked | Not run | Open S1 | Open S2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B Sign-in | 39 | 29 | 5 | 2 | 3 | 0 | 0 | 2 |
| C Roles/Super Admin/Config | 42 | 35 | 7 | 0 | 0 | 0 | 0 | 2 |
| D HR | 30 | 27 | 2 | 1 | 0 | 0 | 0 | 0 |
| E Attendance/leave | 28 | 23 | 5 | 0 | 0 | 0 | 1 | 1 |
| F Clients | 16 | 12 | 4 | 0 | 0 | 0 | 0 | 2 |
| G Services/drafts | 18 | 15 | 2 | 1 | 0 | 0 | 1 | 0 |
| H Quotations/orders | 28 | 25 | 1 | 2 | 0 | 0 | 0 | 0 |
| I Invoices/payments | 29 | 23 | 4 | 2 | 0 | 0 | 1 | 1 |
| J Projects | 42 | 27 | 4 | 11 | 0 | 0 | 0 | 2 |
| K Staff portal | 17 | 15 | 0 | 1 | 1 | 0 | 0 | 0 |
| L Eval/payroll/expenses | 40 | 33 | 2 | 4 | 0 | 1 | 0 | 0 |
| M Accounting | 15 | 14 | 1 | 0 | 0 | 0 | 0 | 0 |
| N Comms/leads/meal/CMS | 50 | 43 | 0 | 6 | 1 | 0 | 0 | 0 |
| O API | 13 | 10 | 3 | 0 | 0 | 0 | 0 | 2 |
| P Security | 20 | 13 | 2 | 5 | 0 | 0 | 0 | 1 |
| Q NFR | 15 | 5 | 2 | 5 | 2 | 1 | 1 | 0 |
| R Regression | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| **Total** | 443 | 349 | 44 | 41 | 7 | 2 | 3 | 10 |

**Exit criteria of the test plan are not met:** there are open S1 bugs (015, 027, 033) and open S2 bugs on money, access and company isolation.

**Not tested, or only in part, and why:** rows marked Blocked, Todo or Partial below give the reason each time. In short: real Google/Facebook and Gmail/Outlook, real devices for calls, Google Pay, the live server (HSTS/CSP, debug off, Horizon, cron), a working AI key, and the CMS and staff screens in a browser (the browser tool would not type the two-step code). Most "HTTP" results drove the app's routes directly, not the screens, so layout and button behaviour on those screens were not looked at.

## A. Before you start

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |

## B. Sign-in and account security (AUT)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| AUT-C01 | Register as a business client | Fail | UI: business sign-up, code emailed; but /dashboard opens before verification (BUG-004) |
| AUT-C02 | Register as an individual | Pass | HTTP: individual sign-up, no company fields, code emailed |
| AUT-C03 | Verify the email with the code | Pass | UI: code accepted; lands on the home page (/?verified=1), not a portal screen |
| AUT-B01 | Five wrong codes lock the tries | Pass | HTTP: locked after 5 wrong tries, right code also refused |
| AUT-B02 | Code expires after 10 minutes | Pass | HTTP: expired code refused (expiry moved back in DB), new code works |
| AUT-B03 | Resend limit (60 seconds) | Pass | HTTP: wait message inside 60 s; new code differs, old one refused |
| AUT-B04 | Login by email and by username | Pass | HTTP: email and username both sign in |
| AUT-B05 | Password rules | Pass | UI: weak password refused; CLI: production rule checked for all five samples (local mode only requires 8) |
| AUT-B06 | Same email twice | Pass | HTTP: same email in other case refused |
| AUT-B07 | Suspended company is blocked at once | Pass | HTTP: blocked on next click with suspension message, cannot sign in; reinstate works; history has reason |
| AUT-S01 | Login throttle counts the account, not only the address | Pass | HTTP: 429 after 5 tries on /login (same for unknown email), 3 on staff/admin login; also from a new session; changing IP not tried |
| AUT-S02 | No account enumeration in forgot-password | Pass | HTTP: same message for unknown address, no mail sent |
| AUT-S03 | Reset link is single use and expires | Pass | HTTP: reused link and aged link refused |
| AUT-S04 | Social login: new account | Blocked | needs a real Google/Facebook account (awaiting you) |
| AUT-S05 | Social login must not take over an unverified account (S1 if it fails) | Blocked | needs a real Google account (awaiting you) |
| AUT-S06 | Social login restores a self-deleted account | Blocked | needs a real Google account (awaiting you) |
| AUT-S07 | Unknown social provider | Pass | HTTP: /auth/github/redirect is a plain 404 error page |
| AUT-C10 | Each user type reaches the right home | Pass | HTTP/UI: admin gets section cards, employee /staff, client dashboard reachable (client is sent to / after sign-in) |
| AUT-B10 | Five wrong passwords lock a staff account | Pass | HTTP: locked after 5 wrong, email with unlock link, right password refused, listed in locked accounts |
| AUT-B11 | Unlock (two ways) | Fail | HTTP: both unlock ways work, tampered link 403; no history entry (BUG-005) |
| AUT-B12 | Two-step sign-in with an authenticator app | Pass | UI+HTTP: setup, recovery codes, later login asks code, wrong code refused |
| AUT-B13 | Recovery code works once | Pass | HTTP: recovery code works once only |
| AUT-B14 | Emailed code instead of the app | Pass | HTTP: emailed code works once only |
| AUT-B15 | Two-step is on for everyone by default | Pass | UI/HTTP: every new staff account is sent to two-step setup; "Require it for all staff" switch present (off/on toggle not tried) |
| AUT-B16 | Turn two-step off needs the password | Pass | HTTP: wrong password refused, right password turns it off |
| AUT-B17 | New browser alert | Pass | HTTP: new-sign-in email sent for new device |
| AUT-B18 | Password expires after 90 days | Pass | HTTP: password aged 91 days in DB; forced to /staff/password-expired; same password refused |
| AUT-B19 | Staff password reset | Pass | HTTP: reset link, old password refused, new works, other session ended |
| AUT-B20 | End-work button | Pass | HTTP: wrong password refused; right one records end time and signs out |
| AUT-B21 | Screen lock with PIN | Fail | UI: PIN, 5-try limit and server lock work; lock card invisible on staff portal (BUG-006); no Lock button (BUG-007) |
| AUT-B22 | Signed-in devices list | Pass | HTTP: ended session is logged out on next click |
| AUT-B23 | A person who left cannot log in | Pass | HTTP: former employee refused on both sign-ins, no tokens |
| AUT-B24 | Suspend and reinstate staff | Fail | HTTP: suspend/reinstate work; reason not in history (BUG-005) |
| AUT-S10 | Login doors and account types | Fail | HTTP: staff password refused as client and the reverse; no-permission employee can open /admin/dashboard (BUG-002) |
| AUT-S11 | Password asked again for risky actions | Partial | HTTP: password asked for risky actions, wrong one refused; the 15-minute expiry not waited out |
| AUT-S12 | Access change logs a person out | Pass | HTTP: role change signs the person out on next click; mother admin stays in |
| AUT-S13 | New session after login | Pass | HTTP: session cookie value changes at login |
| AUT-S14 | Cookie flags | Partial | HTTP: HttpOnly and SameSite=Lax; Secure flag not set on local http, check on the live https site |
| AUT-S15 | Monitoring pages are mother admin only | Pass | HTTP: horizon/pulse/health mother admin only |

## C. Roles, permissions and Super Admin controls (PRM / SAD / CFG)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| PRM-C01 | Create a role | Pass | UI: role created by mother admin; SA1 refused at /admin/roles (HTTP) |
| PRM-C02 | Edit a role changes people at once | Pass | HTTP: role change applies to holder; in practice the holder is signed out and sees it after signing in again (same as AUT-S12) |
| PRM-C03 | Delete a role in use | Pass | HTTP: role in use deleted; message says holders keep other roles and extra permissions |
| PRM-C04 | Create an admin with a role plus extra permission | Pass | HTTP: role plus extra permission; sections match; non mother admin refused at users/create |
| PRM-C05 | Edit and delete an admin | Pass | HTTP: rename, permission edit, delete ok; mother admin cannot be deleted |
| PRM-B01 | Access changes need a written reason | Fail | HTTP: reason required, email and portal alert sent; reason not visible in history (BUG-003) |
| PRM-B02 | Only the mother admin changes access | Pass | HTTP replay: SA1/HR cannot create, delete or change access (SA1 PUT answers "Admin updated" but changes nothing) |
| PRM-B03 | Super Admin means "full access"; only MA can grant it | Pass | HTTP replay: SA1 cannot grant full access (silently ignored, not a 403) |
| PRM-B04 | Scoped permissions (team vs all) | Fail | HTTP: decisions scoped correctly; team approver still sees all requests (BUG-021) |
| PRM-B05 | Becoming Team Leader gives no extra power | Pass | HTTP sweep as Team Leader: only the dashboard (BUG-002) |
| PRM-B06 | Mother-admin-only pages | Pass | HTTP: SA1 refused, mother admin allowed |
| PRM-B07 | Previous-editor approval between Super Admins | Pass | HTTP: SA2 held, cannot self-approve, goes through once after SA1 approves; mother admin not held |
| PRM-B08 | Meal-only admin is kept out of the dashboard | Pass | HTTP: meal-only admin lands on meal page, employees refused |
| PRM-B09 | Every menu item matches its permission | Pass | HTTP: web-only, invoices-only, meal-only, HR, finance, counselor reach only their modules (dashboard issue is BUG-002) |
| PRM-B10 | Agency overview | Pass | HTTP: SA sees overview, hidden items remembered per person, HR refused (no waiting items in data to view) |
| PRM-B11 | Three "keep back from HR" switches | Pass | HTTP: three switches remove the fields from HR page data, SA still sees them; HR save keeps values |
| PRM-B12 | Module release switch | Pass | HTTP: module off = 404 for everyone incl. MA; on again works |
| PRM-S01 | Permission sweep with NOPERM (most important security test) | Fail | HTTP sweep of all /admin GET and write routes as NOPERM: only /admin/dashboard leaks (BUG-002). Routes needing a record id returned 404; re-checked with real ids under PRM-S03/S04 |
| PRM-S02 | Section boundary | Pass | HTTP: web-only admin refused elsewhere |
| PRM-S03 | Actions without permission are refused by the server | Pass | HTTP: 403 for save employee, issue invoice, payroll decision, discount decision, delete file |
| PRM-S04 | Records of other teams (IDOR) | Pass | HTTP: employee, expense, project, invoice, leave refused |
| PRM-S05 | History screens respect permissions | Pass | HTTP: 403 |
| PRM-S06 | Salary hidden in the data | Pass | HTTP: salary and bank number not in the page data |
| PRM-S07 | Personal data is encrypted and not in history | Pass | DB: NID and birth date encrypted; values absent from all audit rows |
| PRM-S08 | "View as" is read only | Fail | HTTP: view-as shows the portal, writes refused; start in history, stop not (BUG-011) |
| PRM-S09 | Mother admin cannot be removed | Pass | HTTP replay: edit/delete of mother admin refused |
| PRM-S10 | Recycle bin | Pass | HTTP: delete, restore, erase with reason, HR refused, invoices not erasable, history written (blogs are not kept in the bin) |
| PRM-S11 | Change history cannot be edited | Pass | HTTP: no edit/delete route for change history (404) |
| SAD-B01 | Switch off the client portal | Fail | HTTP: web portal 503, staff unaffected; client API still answers (BUG-008) |
| SAD-B02 | Pause client messaging | Fail | project-room messages still accepted (BUG-047) |
| SAD-B03 | Pause registrations and orders | Pass | HTTP: registration 503; web draft 503, API draft 423; restored after |
| SAD-B04 | Suspend and restore staff logins | Pass | HTTP: all staff suspended, only restored person could log in |
| SAD-B05 | Stop automation | Pass | see CMS-C01: emergency stop holds rules |
| SAD-S01 | Only MA | Pass | HTTP: SA1 and HR refused on page and replayed actions |
| SAD-F01 | Settings history | Fail | DB: who and when recorded, no reason (BUG-009) |
| CFG-C01 | Edit agency settings | Pass | HTTP: saved, out-of-range refused, history written (BUG-010); effect on next action checked in later parts |
| CFG-C02 | Edit message wording | Pass | HTTP: edited wording used in the real email; delete-to-default not yet tried |
| CFG-C03 | Terms versions | Pass | HTTP: new quotation carries published terms |
| CFG-B01 | Backup download | Pass | HTTP: zip with 3 SQL files plus signed manifest; no temp files left |
| CFG-B02 | Restore (only on a throwaway copy) | Pass | HTTP: safety backup taken, rename undone, confirm word required |
| CFG-S01 | Who can back up and restore | Pass | HTTP: backup needs configuration permission, restore mother admin only |
| CFG-S02 | A changed backup is refused | Pass | HTTP: tampered zip refused, nothing changed |

## D. Staff structure and HR (HRM)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| HRM-C01 | Department: create, edit, delete | Pass | UI: departments created. HTTP: rename, leader set, delete refused with people, empty delete ok |
| HRM-C02 | Job titles and employment types | Pass | UI/HTTP: add, edit, delete; in-use delete refused. Doc note: employment types have no probation setting (probation end is per employee) |
| HRM-C03 | Offboarding checklist templates | Pass | HTTP: added, edited, removed checklist steps (5 default steps exist) |
| HRM-B01 | Team Leader must belong to the department (and be active) | Pass | HTTP: other-department leader and left employee refused |
| HRM-B02 | Only one Team Leader per department | Pass | HTTP: one leader column; choosing another replaces the first |
| HRM-B03 | One person in several departments | Fail | HTTP: both departments saved, but workload shows only the main one (BUG-001) |
| HRM-C10 | Create an employee with a login | Pass | UI: E1 created; HTTP: 14 more; duplicate code/email, missing name, weak password, bad dates refused |
| HRM-C10b | Give a new employee a role | Pass | HTTP: MA can give roles at hiring (audit reason recorded); SA1/HR see no list and are refused (403) |
| HRM-C11 | Edit an employee | Pass | HTTP: values, off-days, extra field saved; job history lines for department and title (manager change not listed, BUG-012) |
| HRM-C12 | Photo and signature | Pass | HTTP: png accepted and shown; wrong types refused; oversized gives 413; guest cannot view |
| HRM-C13 | HR documents | Pass | HTTP: upload, download, delete; private; delete logged |
| HRM-C14 | Discipline records | Pass | HTTP: warning seen by employee, reply saved and visible to HR, withdraw needs reason and keeps record |
| HRM-C15 | Letters from templates | Pass | HTTP: PDF with filled fields, v2 keeps v1, delete template keeps letters; salary letter refused without payroll |
| HRM-C16 | Company policies | Pass | HTTP: acknowledgement stored with time; switched-off policy not asked |
| HRM-C17 | Extra HR fields | Pass | HTTP: field added for all, value saved per person |
| HRM-B10 | No reporting loop | Pass | HTTP: loop refused with message |
| HRM-B11 | Leave goes to the right approver | Pass | HTTP: E1 goes to direct manager; Team Leader goes to Super Admin / mother admin |
| HRM-B12 | Employees edit only contact details | Pass | HTTP: contact details save; job fields sent along are ignored |
| HRM-B13 | Name, NID, bank changes need HR approval | Pass | HTTP: old value until approved, applied on approve, unchanged on reject |
| HRM-B14 | Contract and probation reminders | Pass | HTTP+CLI: hr:send-reminders sends at 30 days (contract) and 15 days (probation) to people with Employees access (not the line manager) |
| HRM-B15 | Start offboarding | Pass | HTTP: notice days applied, earlier last day refused, only active employees, checklist created |
| HRM-B16 | Finish is refused until everything is clear (important) | Pass | HTTP: unticked, team leader and reports all block finishing, each named |
| HRM-B17 | Finish offboarding properly | Pass | HTTP: marked former, login off, open session ended; token check under API tests |
| HRM-B18 | Final settlement | Partial | HTTP: settlement saved; payroll appearance checked in PAY tests |
| HRM-B19 | Cancel offboarding | Pass | HTTP: cancel returns to active, login works |
| HRM-B20 | Org chart and job history | Pass | HTTP: org chart matches managers, leaver gone (page data, not viewed visually) |
| HRM-S01 | Employees cannot open each other's HR data | Pass | HTTP: other employees cannot download documents; payslips checked in PAY tests |
| HRM-S02 | HR without personal-data permission | Pass | HTTP: NID only as masked hint; with hide switches HR gets no birth date/phone (bank number checked in PAY tests) |
| HRM-S03 | Uploads: bad files | Fail | HTTP: photo/signature refuse bad files; HR documents accept disguised and empty files (BUG-013); virus scan not installed |
| HRM-S04 | Document download by changed id | Pass | HTTP: other accounts get 403, missing id 404 |

## E. Attendance, leave, holidays (ATT)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| ATT-C01 | Attendance rules | Pass | HTTP: rules saved; change-history entry |
| ATT-C02 | Seasonal office hours | Pass | HTTP: season hours used for late minutes; bad range refused; delete ok |
| ATT-C03 | Holidays | Pass | HTTP: company and optional holidays add/delete, duplicate date refused (use by meal/payroll checked there) |
| ATT-C04 | Leave types and allowances | Pass | HTTP: type add/hide/delete, allowances saved, used type cannot be deleted |
| ATT-C05 | Remote day | Pass | HTTP: remote day lets the person sign in from outside |
| ATT-B01 | Sign in from the office | Pass | HTTP: sign-in records start as office (see BUG-016) |
| ATT-B02 | Sign in from outside without remote day | Pass | HTTP: outside office list refused with message (simulated by changing the allowed address) |
| ATT-B03 | Sign in on a remote day | Pass | HTTP: remote day allowed and marked remote |
| ATT-B04 | Late arrival | Pass | HTTP: late minutes counted after grace |
| ATT-B05 | Breaks | Pass | HTTP+DB: break start/stop recorded |
| ATT-B06 | Forgot to end the day | Pass | CLI: attendance:close-days sets end to office closing time (18:00 Dhaka) |
| ATT-B07 | Extra hours | Pass | HTTP: extra hours saved as information only; midnight date issue BUG-017 |
| ATT-B08 | Work on an off day | Pass | HTTP: sign-in on a holiday marked off-day, no late minutes (pay checked in payroll) |
| ATT-B09 | Attendance correction request | Pass | HTTP: team leader then HR, in that order; refusal keeps old data; self and others refused |
| ATT-B10 | Field work day | Pass | HTTP: field day approved and recorded as field |
| ATT-B11 | Leave within allowance | Fail | HTTP: goes to manager, balance drops; manager and employee get no notice (BUG-019); open-task notice checked in project tests |
| ATT-B12 | Leave over the allowance | Pass | HTTP: refused over allowance |
| ATT-B13 | Bad leave dates | Fail | HTTP: bad ranges refused; off-day-only request accepted (BUG-018) |
| ATT-B14 | Hourly leave | Pass | HTTP: 3 hours = 0.375 day; refused when off |
| ATT-B15 | Cancel leave | Pass | HTTP: pending cancelled at once; approved needs HR; only owner; days return after |
| ATT-B16 | Optional holidays | Pass | HTTP: limit of 2 enforced |
| ATT-B17 | Nobody approves their own leave | Pass | HTTP: nobody approves own |
| ATT-B18 | Approver is on leave | Fail | HTTP: no fallback approver (BUG-020) |
| ATT-S01 | Not my approval | Pass | HTTP: refused, unchanged |
| ATT-S02 | Team-scoped approver outside the team | Pass | HTTP: team approver cannot decide outside team |
| ATT-S03 | Spoofed address | Fail | HTTP: forged X-Forwarded-For accepted (BUG-015) |
| ATT-S04 | Mobile API follows the same rule | Pass | HTTP: API refuses outside the office like the web |
| ATT-F01 | Leave messages | Fail | no mail or portal alert for leave steps (BUG-019) |

## F. Client accounts and companies (CLI)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| CLI-C01 | Staff add and invite a client | Pass | HTTP: company added, invite mail, password set, client sees only own company |
| CLI-C02 | Edit company details | Pass | HTTP: billing, counselor, licence (bad files refused; only staff who see the company can download) |
| CLI-C03 | Industries | Fail | HTTP: add/delete and duplicate refused; industry in use deleted (BUG-025) |
| CLI-C04 | Merge two companies | Fail | HTTP: people not moved and locked out (BUG-022) |
| CLI-C04b | Merge guard | Pass | HTTP: self-merge and wrong name refused; non Super Admin refused |
| CLI-C05 | Client edits own profile | Pass | HTTP: name, phone, password, summary preference saved; security mail still immediate |
| CLI-B02 | Feature switches per company | Fail | HTTP: addresses 403; menu still shows the feature (BUG-026); only ordering, meetings, messaging, promotions can be switched |
| CLI-B03 | Data-deletion request | Fail | HTTP: duplicate refused, anonymise removes personal data; non Super Admin can refuse (BUG-023), client not told (BUG-024) |
| CLI-B05 | Client deletes own account | Pass | HTTP: wrong password refused; deleted account cannot sign in (social restore awaits you) |
| CLI-B06 | Client announcements | Pass | HTTP: email and dashboard notice; dismissed stays closed |
| CLI-B07 | Lead to client | Pass | HTTP: company, user, draft quotation, invite mail; second convert refused |
| CLI-S01 | Company isolation (S1 if it fails) | Pass | HTTP: other company 404 on drafts, requests, quotations, invoices, receipts, projects, files |
| CLI-S02 | Same company can share | Pass | HTTP: same company colleague sees it |
| CLI-S03 | API ids | Pass | HTTP: API ids of another company 404 |
| CLI-S04 | Switched-off feature by address | Pass | HTTP: switched-off feature refused by address |
| CLI-S05 | Staff permissions on client screens | Pass | HTTP: 403 |

## G. Services, order forms, drafts (ORD)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| ORD-C01 | Build a service and its form | Partial | form preview on the builder screen not seen (admin screens need a two-step code in the browser) |
| ORD-C02 | Publish gives a numbered version | Pass | HTTP: versions 1, 2; sent requests keep their version. Unsent drafts move to the newest version (stated design), unlike the plan text |
| ORD-C04 | Price and delivery estimates | Pass | HTTP: estimates saved, bad range refused, client draft shows them |
| ORD-C05 | Delete a service | Pass | HTTP: used service soft-deleted and restorable |
| ORD-C06 | Client draft autosaves | Pass | HTTP: partial answers saved and listed (autosave timing not clicked) |
| ORD-C07 | Delete a draft | Pass | HTTP: delete draft with and without extras |
| ORD-C08 | Several services in one order | Pass | HTTP: extras listed under main, only main sent, refused when switch off |
| ORD-C09 | Draft limits | Fail | HTTP: deleted/submitted drafts still count (BUG-027); sixth service refused |
| ORD-B01 | "Show only if" hidden question | Pass | HTTP: hidden question not required, value not stored |
| ORD-B02 | Form validation | Fail | HTTP web and API field messages ok; file questions cannot be answered (BUG-028) |
| ORD-B03 | Submit the draft | Pass | HTTP: REQ number, client and staff lists, staff alerted, client confirmation uses edited wording |
| ORD-B04 | Draft reminders and removal | Pass | CLI: reminders day 23 and 29 once each, removed after 30 |
| ORD-B05 | Orders paused | Pass | HTTP: web 503, API 423 when paused |
| ORD-S01 | Other client's draft | Pass | HTTP and API: 404 for another company |
| ORD-S02 | Attachments | Pass | HTTP: checkout attachment upload refuses wrong types and oversize; draft file field not available (BUG-028) |
| ORD-S03 | Double submit | Pass | HTTP: three parallel submits give one request |
| ORD-S04 | Edit after submit | Pass | HTTP: save after submit 404 |
| ORD-S05 | Permission | Pass | HTTP: 403 |

## H. Order requests, quotations, approvals, orders (QUO)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| QUO-C01 | Assign a counselor | Pass | HTTP: counselor assigned and emailed |
| QUO-C02 | Create a quotation | Pass | HTTP: totals checked by hand; schedule must be 100% |
| QUO-C03 | Edit and delete a draft quotation | Partial | HTTP: draft edit works; no delete-draft action found yet |
| QUO-C04 | PDF | Pass | PDF text matches screen, Bangla renders, script shown as text; terms text shown, no terms version number |
| QUO-B01 | Big discount or big total needs Super Admin approval | Pass | HTTP: 11% waits, SA approves, then sends; rejection returns to draft on next send |
| QUO-B02 | Boundary | Pass | HTTP: exactly 10%, 500000 BDT and 5000 USD send; 0.01 above waits (limit is on total with VAT) |
| QUO-B03 | Nobody approves their own request | Pass | HTTP: SA request goes to mother admin only; self-approval refused; MA can approve own |
| QUO-B04 | Delivery time must be confirmed (only when a delivery time is entered) | Pass | HTTP: unconfirmed refused; only TL/SA confirm; change needs new confirmation and alerts SAs |
| QUO-B05 | Send | Pass | HTTP: locked, client emailed with link |
| QUO-B06 | Change price after sending creates a new version | Pass | HTTP: v2 made, client sees newest; draft refused |
| QUO-B06b | Fix wording on a sent quotation without a new version | Pass | HTTP: terms/notes change in place; lines ignored |
| QUO-B07 | Client approves | Pass | HTTP: order SO created with draft invoices per schedule |
| QUO-B08 | Client rejects | Pass | HTTP: rejected, counselor emailed (a reason is not required) |
| QUO-B09 | Expiry and renewal | Pass | HTTP+DB: expired refused, renewal reaches counselor, revise works; daily job scheduled |
| QUO-B10 | Old version cannot be approved | Pass | HTTP: same link shows only newest; 404 while revising |
| QUO-B11 | USD quotation | Pass | HTTP: USD kept |
| QUO-B12 | Cancel an order | Pass | HTTP: paid stays, unpaid void; needs reason (project check under PRJ) |
| QUO-B13 | Refund | Pass | HTTP: partial refund ok, over refused |
| QUO-B14 | Suspend for non-payment | Pass | HTTP: hold on suspend; ended by itself when paid |
| QUO-B15 | Scope change | Pass | HTTP: further quotation on the same request saved as a draft |
| QUO-B16 | Retainer | Pass | HTTP+CLI: monthly draft, no duplicate, off = none |
| QUO-B17 | Numbers are unique | Pass | HTTP: parallel creation, no duplicate numbers |
| QUO-S01 | Other client's quotation | Pass | HTTP: 404 |
| QUO-S02 | Approve twice | Pass | HTTP: three parallel approvals, one order |
| QUO-S03 | Totals cannot be changed by the client | Pass | HTTP: injected total ignored |
| QUO-S04 | Permissions | Pass | HTTP: 403 |
| QUO-S05 | Another counselor's request | Fail | HTTP: other counselor can view and edit (BUG-029) |
| QUO-F01 | Messages | Partial | mails and history entries seen during QUO tests; editing the wording and re-checking it was covered only by CFG-C03 |

## I. Invoices, payments, credit notes (FIN)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| FIN-C01 | Draft invoices follow the schedule | Pass | HTTP+DB: drafts follow 50/50 schedule, sum = order total |
| FIN-C02 | Issue an invoice | Pass | HTTP: refusals as listed, gap-free numbers, PDF, client and billing mail (date is UTC, BUG-031) |
| FIN-C03 | Record a payment | Pass | HTTP: cash and bank, receipts emailed, PDF; refusals as listed |
| FIN-C04 | Tax certificate | Pass | HTTP: certificate required with tax withheld, downloadable by staff |
| FIN-C05 | Void an invoice | Pass | HTTP: void without payments; paid invoice refused |
| FIN-C06 | Credit note | Pass | HTTP: small applies, large waits for SA (tested with limit lowered to 200, then restored), over balance/draft/paid refused |
| FIN-C07 | Dispute | Pass | HTTP+CLI: disputed, reminders skip it |
| FIN-C08 | Mushak 6.3 layout | Pass | PDF shows Mushak-6.3 fields; BIN empty until set; accountant to review |
| FIN-C09 | Billing contact | Pass | HTTP: billing contact also emailed |
| FIN-B01 | Partial payment | Pass | HTTP: partly paid then paid |
| FIN-B02 | Overpayment | Pass | HTTP: refused |
| FIN-B03 | Double payment entry | Fail | HTTP: identical request twice = two payments (BUG-030) |
| FIN-B04 | Payment reminders | Pass | CLI: mails at D-3, D, D+3, D+7, none when disputed |
| FIN-B05 | Paid invoice restarts paused project | Pass | HTTP: see QUO-B14 |
| FIN-B06 | Foreign currency | Pass | HTTP: rate required and stored (ledger checked under ACC) |
| FIN-B07 | Void or credit after payment | Pass | HTTP: refused |
| FIN-B08 | Closed books | Pass | HTTP: entry dated in closed books lands on first open day |
| FIN-B09 | Pay online successfully (BDT only) | Fail | Chrome sandbox: paid once, part paid, receipt; client ends on sign-in page (BUG-032). USD/0/over refused |
| FIN-B10 | Failed and cancelled payments | Partial | Chrome: cancel records nothing, invoice payable; same sign-out (BUG-032). Fail and tab-close not run |
| FIN-B11 | Return and gateway callback race | Pass | curl: ipn x2 and success x2, one payment, no extra receipt |
| FIN-B12 | Tampered payment | Pass | curl: reused val_id and fake val_id rejected |
| FIN-B13 | During a deploy | Fail | all callbacks 503 in maintenance (BUG-033) |
| FIN-B14 | Old website checkout | Partial | Chrome sandbox: two website purchases paid; follow-up created for a categorised offer, none without category (BUG-051); checkout button hangs (BUG-050); Google Pay needs a real device |
| FIN-B15 | Invoice QR verification | Pass | HTTP: owner sees verified PDF, changed link 404, other client 403, logged-out redirected |
| FIN-S01 | Other company's invoice files | Pass | HTTP: other company 404 |
| FIN-S02 | Staff without Finance | Pass | HTTP: 403 |
| FIN-S03 | Wipe/erase on website payments | Fail | HTTP: HR refused, wrong password refused; no reason, not logged (BUG-034); not executed with right password |
| FIN-S04 | Gateway callbacks | Pass | curl: fake bodies record nothing |
| FIN-S05 | Mixed ids | Pass | HTTP: 404 |

## J. Projects, tasks, deliverables (PRJ)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| PRJ-C01 | Project is created from an order | Pass | HTTP: right company, order link, PM set |
| PRJ-C01b | A project needs a status list first | Partial | HTTP: duplicate and cancelled refused; statuses are seeded so the no-status case was not reachable |
| PRJ-C02 | Sub-projects | Pass | HTTP |
| PRJ-C03 | Tasks | Pass | HTTP: 4h of 10h = 40%, delete works |
| PRJ-C04 | Task statuses | Partial | HTTP: add/finished/delete used refused; a second status named Done was accepted |
| PRJ-C05 | Dependencies | Pass | HTTP: fs/ss/ff/sf, loop and self refused, blocks status |
| PRJ-C06 | Work templates | Pass | HTTP: publish, simulate changes nothing, apply, duplicate, version recorded |
| PRJ-C07 | Milestones | Partial | HTTP: add/edit/move/complete/delete ok, client sees only client-facing; owner field crashes (BUG-035) |
| PRJ-C08 | Project room | Partial | HTTP: client sees only visible messages, internal file 404; client must be added by hand (BUG-037) |
| PRJ-C09 | Project files | Partial | HTTP: upload/download/delete, private; no version number shown in data, delete audit not verified; empty and fake PDF accepted (BUG-013) |
| PRJ-C10 | Closure rules | Pass | HTTP |
| PRJ-C11 | Project budget | Pass | HTTP: budget and extra approval (needs money rights; PM alone gets 403) |
| PRJ-B01 | Work waits for the Team Leader | Pass | HTTP |
| PRJ-B02 | Only that department's Team Leader approves | Pass | HTTP: other TL and employee refused; rejected part locked |
| PRJ-B03 | PM project limit | Pass | HTTP: warning when over the limit (limit restored) |
| PRJ-B04 | Auto assignment | Pass | HTTP: person on leave skipped, qualified E2 chosen |
| PRJ-B05 | Hold | Pass | HTTP: approval needed, one at a time, only running ends, 3-day hold shifted 3 days |
| PRJ-B06 | Dates go through the history | Partial | HTTP: reason required, original date kept; history screen not checked visually |
| PRJ-B07 | Extension refused with another date | Fail | HTTP: refusing with another date changes the task date at once (BUG-036) |
| PRJ-B08 | More time approved | Pass | HTTP |
| PRJ-B09 | Task transfer | Partial | HTTP: app transfers Team Leader to other department Team Leader, not employee to employee; accept/refuse work |
| PRJ-B10 | Flag a problem | Partial | HTTP: flag and TL resolve work; flagger gets no notice on resolve |
| PRJ-B11 | Recovery plan | Pass | HTTP: who writes/decides/applies as expected (owner field crashes, BUG-035) |
| PRJ-B12 | Waiting for the client | Partial | HTTP+CLI: works when client is a room member; nobody reminded otherwise (BUG-037) |
| PRJ-B13 | Deliverables flow | Pass | HTTP: flow, mails, refusals as listed (employee needs the Projects module to upload: no staff-portal upload) |
| PRJ-B14 | Client cannot download unreleased files | Pass | HTTP: 404 |
| PRJ-B15 | Share link | Pass | HTTP: works, refused when expired or altered; link type redirects |
| PRJ-B16 | Delivered needs final files and the PM | Fail | HTTP: delivered with an unreviewed file (BUG-038) |
| PRJ-B17 | Close and reopen | Pass | HTTP: needs delivered, paid and ticked; reopen SA with reason |
| PRJ-B18 | Rating | Fail | HTTP: second rating not stored but says thank you (BUG-039) |
| PRJ-B19 | Revenue allocation | Pass | HTTP: must equal order total, versions |
| PRJ-B20 | Risk warnings and AI explanation | Partial | HTTP: rule warning shows; AI text needs the switch and a real AI key |
| PRJ-B21 | Translate a message | Partial | HTTP: refused with switch off; on needs real AI key |
| PRJ-B22 | Daily alert emails | Pass | CLI: due/late/project overdue mails to assignee, TL, PM, SAs |
| PRJ-S01 | Employee not on the project | Pass | HTTP: 403/404 |
| PRJ-S02 | Client never sees internal data | Pass | HTTP: no internal text/hours/margin on client page (API under Part O) |
| PRJ-S03 | Other company's project | Pass | HTTP: 404 |
| PRJ-S04 | Delete/modify without the right | Pass | HTTP: 403 |
| PRJ-S05 | Share link guessing | Pass | HTTP: 403 |
| PRJ-S06 | Direct file paths | Pass | curl: direct paths 404, admin download redirects anon |
| PRJ-S07 | Bad uploads | Fail | HTTP: extensions refused, empty/fake accepted (BUG-013) |
| PRJ-S08 | Extra fields in a request | Pass | HTTP: client internal/approved flags ignored |

## K. Staff portal: chat, calls, meetings, announcements, alerts (STF)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| STF-C01 | Home layout | Pass | HTTP: hidden widgets remembered per person (drag order not checked visually) |
| STF-C02 | Chat | Pass | HTTP: direct, group rules, file private, leaver sees nothing new |
| STF-C03 | Presence and read receipts | Partial | HTTP: status and unread count work; no read mark is shown to the sender (BUG-043) |
| STF-C04 | Calls | Blocked | call set-up rules pass (max 4, leaver refused, history); real audio/video/screen share needs real devices |
| STF-C05 | Meetings | Pass | HTTP: all refusals, invites, cancel mail, task from action (non-invited assignee gets 404, see BUG-043) |
| STF-C06 | Announcements | Pass | HTTP: allowed and refused groups; reads counted; all-staff mails |
| STF-C07 | Alerts | Pass | HTTP+CLI: list, read, daily summary; browser push not tried |
| STF-C08 | Chat archive for Super Admin | Pass | HTTP: SA reads; others 403 |
| STF-C09 | Report-a-problem | Pass | HTTP: mailed to admins |
| STF-B01 | Client attendee limit | Pass | HTTP |
| STF-B02 | Always-instant alerts | Pass | HTTP: approval-needed subject arrived at once while on daily summary |
| STF-S01 | Other people's chat | Pass | HTTP: 404 |
| STF-S02 | Calls | Pass | HTTP: 404, ended call 409 |
| STF-S02b | Meetings: wrong person | Pass | HTTP: 404/403 |
| STF-S03 | Announcement scope | Pass | HTTP: extra fields ignored, admin route 403 |
| STF-S04 | Script injection | Pass | HTTP: text kept as data (React escapes); visual check under SEC |
| STF-S05 | Flooding | Pass | HTTP: 100 messages accepted (no rate limit), 50,000 chars refused |

## L. Evaluations, payroll, expenses

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| EVL-C01 | Criteria | Pass | HTTP: criteria saved and edited; department without criteria refused |
| EVL-C02 | Score a month | Pass | HTTP: 11, -1, blank refused; self refused; draft hidden |
| EVL-C03 | Extra markers | Pass | HTTP: max 90% together, unscored marker blocks publish, weighted 50/50 = 7.00 |
| EVL-B01 | Publish | Pass | HTTP |
| EVL-B02 | Appeal once, in the window | Partial | HTTP: second appeal refused; closed appeal window not time-travelled |
| EVL-B03 | Appeal decision | Fail | HTTP: rescore works, no notice to employee (BUG-040) |
| EVL-B04 | Quarter and year maths | Pass | HTTP: quarter and year averages of published months only |
| EVL-B05 | Ranking and winners | Pass | HTTP: tie only SA, winner logged |
| EVL-B06 | Quality score from revisions | Partial | HTTP: quality measure shows 10 when only client-change revisions; our-error case not tried |
| EVL-S01 | Scoring outside own team | Pass | HTTP: 403 |
| EVL-S02 | Seeing others' results | Pass | HTTP |
| EVL-S03 | Field permission | Pass | HTTP: 403 |
| PAY-C01 | Salary history | Pass | HTTP: history with effective dates, password asked |
| PAY-C02 | Pay items and advances | Pass | HTTP: allowance, deduction, toggle, advance in 3 parts |
| PAY-C03 | Create a run | Pass | HTTP: refusals as listed, draft recalculates |
| PAY-C04 | Adjust and cash | Pass | HTTP: one-off with reason (payslips are rebuilt), cash mark on paid run |
| PAY-C05 | Bank list | Partial | HTTP: CSV only for approved/paid; a person without a bank account is listed with blank account |
| PAY-B01 | Check the maths by hand (most important payroll test) | Pass | HTTP+hand: 29500, 28000, 15000; Oct 19838.71 matched to the paisa |
| PAY-B02 | Leaver pro-rata and settlement | Todo | not run: the leaver left this month, payroll runs after month end |
| PAY-B03 | Festival bonus | Pass | HTTP: 50% bonus only after 12 months |
| PAY-B04 | Advance ends | Pass | HTTP: advance settled after 3 paid runs |
| PAY-B05 | Approval order | Pass | HTTP |
| PAY-B06 | No self approval | Pass | HTTP: SA own request decided by mother admin |
| PAY-B07 | Reopen a paid run | Pass | HTTP: reopen needs SA, advance restored; ledger see ACC |
| PAY-B08 | Reminder on the 9th | Pass | CLI: reminder mails to payroll people (status temporarily set unpaid, restored) |
| PAY-B09 | Payslips in the portal and by email | Partial | HTTP: portal PDF works; qpdf not configured here, so payslips are emailed without any file (check live server) |
| PAY-B10 | Yearly statement | Pass | HTTP+PDF: totals equal |
| PAY-S01 | Other people's payslips | Pass | HTTP: 404 |
| PAY-S02 | HR without salary permission | Pass | HTTP: 403, no salary data |
| PAY-S03 | Password for salary/bank | Pass | HTTP: not saved without password |
| PAY-S04 | Edit a paid run | Pass | HTTP: 404 on paid run |
| PAY-S05 | Two people mark paid | Pass | HTTP: two parallel, one accepted |
| EXP-C01 | Claim | Pass | HTTP: all five as listed |
| EXP-C02 | Categories, vendors, bills, petty cash | Pass | HTTP: category, vendor, bill part/full pay, void, petty cash |
| EXP-B01 | Approval chain | Pass | HTTP: own refused, reimburse needs approval; note: a person with approve-all can take both approval steps |
| EXP-B02 | Over the project budget | Fail | HTTP: no warning (BUG-041) |
| EXP-B03 | Bad receipts | Pass | HTTP: php, empty, fake, oversize refused |
| EXP-B04 | Ledger | Pass | HTTP: each reimbursed claim posted once (second sync adds nothing) |
| EXP-S01 | Others' claims | Pass | HTTP: 404 |
| EXP-S02 | Scope | Pass | HTTP: other team leader refused |

## M. Accounting (ACC)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| ACC-C01 | Chart of accounts | Pass | HTTP: added; duplicate code refused |
| ACC-C02 | Manual journal | Pass | HTTP: unbalanced refused, reversal mirrors once, CSV export |
| ACC-C03 | Automatic posting | Pass | HTTP: 22 posted, second sync 0, totals checked |
| ACC-C04 | Statements | Pass | HTTP+hand: trial balance and balance sheet balance; salaries, expenses, VAT+income match payments |
| ACC-C05 | Profit reports | Fail | HTTP: USD missing and VAT counted (BUG-042); split over 100% refused, allocation used |
| ACC-C06 | Bank reconciliation | Pass | HTTP: bad date refused, auto and hand match, unmatch, duplicate import skipped |
| ACC-C07 | Accountant review | Pass | HTTP: sign-off saved, chart CSV |
| ACC-B01 | Close the year | Pass | HTTP: as listed (sign-off setting off) |
| ACC-B02 | Reopen books | Pass | HTTP: SA refused, MA with reason reopens |
| ACC-B03 | Foreign currency | Pass | HTTP+hand: USD posted at frozen rate |
| ACC-B04 | Website orders | Pass | BDT website payment posted by books:post; foreign currency not posted (seen earlier) |
| ACC-B05 | Financial year | Pass | HTTP: report period follows year start (restored) |
| ACC-S01 | Permission | Pass | HTTP: 403 |
| ACC-S02 | Posted entries can't be edited | Pass | HTTP: no edit/delete routes |
| ACC-S03 | Profit visibility | Pass | HTTP: client page has no margin data |

## N. Communication, leads, meals, AI, website CMS

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| COM-C01 | Client chat | Pass | HTTP and Chrome: live delivery seen |
| COM-C02 | Offer in a chat | Pass | HTTP: accept once, pending payment listed |
| COM-C03 | Contact form | Pass | HTTP: 6th is 429, listed in admin, mail queued |
| COM-C04 | Newsletter double opt-in | Pass | HTTP: confirmed by link; removed only after unsubscribe link |
| COM-C05 | Send to the list | Pass | HTTP: offer mail to confirmed subscribers (BCC), custom mail to typed addresses |
| COM-C06 | Public FAQ chat | Pass | HTTP: FAQ chat stored separately |
| COM-B01 | AI answers | Partial | HTTP: off by default, SA approval, handover word, staff takeover and off all stop it; AI answer failed with the configured key (see AWAITING) |
| COM-S01 | Other conversations | Pass | HTTP: 403 |
| COM-S02 | Offer token | Pass | HTTP: 404 |
| COM-S03 | Subscription flood | Pass | HTTP: 429 |
| COM-S04 | Tampered confirm link | Pass | HTTP: 403 |
| COM-S05 | Script injection | Pass | HTTP: kept as text |
| LED-C01 | Create, edit, delete a lead | Pass | HTTP: create, edit, delete; not auto-assigned in manual mode |
| LED-C02 | Intake | Pass | HTTP: WhatsApp test webhook with signature, CSV import with bad rows; contact form intake seen as source |
| LED-C03 | Settings | Partial | HTTP: status/currency in use refused, others added; a tag in use can be deleted; source edit and messenger templates not tried |
| LED-C04 | Work a lead | Pass | HTTP: note, task, deal, tag, consent, status, assign shown |
| LED-C05 | Messages | Partial | HTTP: send, template, resend, hide; blocked after privacy consent withdrawn (by design messaging is allowed when no consent is recorded, unlike the test text); no real delivery |
| LED-C06 | Duplicates | Pass | HTTP: merge kept data, dismiss works |
| LED-C07 | Bulk, export, reports | Pass | HTTP: bulk assign, export CSV, ad spend; report numbers not checked visually |
| LED-C08 | Convert to client | Pass | see CLI-B07 |
| LED-C09 | Calling | Blocked | needs real devices |
| LED-B01 | Intake runs once | Pass | HTTP: one lead, one auto-assignment; replay ignored |
| LED-S01 | Agent visibility | Pass | HTTP: 403; unassigned viewer opens it |
| LED-S01b | Manager-only actions | Pass | HTTP: agent 403 on all, manager allowed |
| LED-S02 | Lead settings pages | Pass | HTTP: mother admin only |
| LED-S03 | Webhooks | Pass | HTTP: bad signature 403; limit is 600/min per IP so 130 fast posts all accepted |
| LED-S04 | Calling app tokens | Pass | HTTP: 401 without valid token |
| LED-S05 | Attachments | Partial | HTTP: unknown attachment 404; no real attachment to try |
| LED-S06 | CSV safety | Pass | HTTP: formula names refused on import, export prefixes a quote (code), over 10 MB and non-CSV refused |
| MEL-C01 | Setup | Pass | HTTP |
| MEL-C02 | Select today's lunch | Pass | HTTP: today only, no change; live roster not watched |
| MEL-B01 | Closed times | Pass | HTTP: holiday, weekly off, cancelled day, before window |
| MEL-B02 | Auto decline | Pass | CLI: meal:auto-decline after lock time |
| MEL-B03 | Who is eligible | Pass | HTTP: 403 |
| MEL-B04 | Override | Pass | HTTP: wrong password refused; audit log row |
| MEL-B05 | Report | Pass | HTTP: xlsx count matches |
| MEL-S01 | Wrong person or day | Pass | HTTP |
| MEL-S02 | Channel | Pass | HTTP: 403 |
| CMS-C01 | Automation rules | Pass | HTTP+CLI: draft does nothing, fires once, stop works; delete |
| CMS-C02 | Knowledge, explanations, translation | Partial | see COM-B01, PRJ-B20/21 |
| CMS-C03 | Content CRUD | Partial | HTTP: FAQ, blog, brand, testimonial, category, sub-category, portfolio, website settings update public pages and caches (BUG-044, BUG-045); services covered in ORD; client review reorder not tried |
| CMS-C09 | Home videos (new home page) | Pass | HTTP: convert, failed file, order, deactivate, delete, 403; more than 8 per list is accepted by design now (config/home-videos.php), test text is out of date; phone view not tried |
| CMS-C04 | Jobs | Pass | HTTP: apply, fake PDF refused, resume download admin only, delete |
| CMS-C06 | Storage clean-up | Pass | HTTP: only unused file older than a day; bin, restore, empty, run |
| CMS-C07 | Application log | Pass | HTTP: view, remove one, clear; SA refused |
| CMS-C08 | Portfolio privacy | Pass | HTTP: hidden client name not shown or searchable |
| CMS-S01 | Image uploads | Pass | HTTP: SVG refused |
| CMS-S02 | Rich text | Pass | HTTP: content sanitised by DOMPurify on the page; visual check under SEC |
| CMS-S03 | Permissions | Pass | HTTP: 403 |
| CMS-S04 | Delete used category | Pass | HTTP: refused |

## O. API tests (API)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| API-C01 | Tokens | Pass | HTTP: client and staff tokens, same refusal text, no-company/unverified refused, revoke then 401, cross-use 403 |
| API-C02 | Client API walk-through (same result as the web) | Pass | HTTP: services, draft create/update/submit/delete, lists, project view, message, review, deliverable decision; quotation approve/reject only tried on closed quotations (422) and other company (404) |
| API-C03 | Staff API walk-through | Pass | HTTP: all staff reads, attendance, leave request/cancel, task status, chat send, alerts read; expense create only validation |
| API-B01 | Same rules as the screens | Pass | HTTP: leave and task status went through the same services |
| API-B02 | Emergency switches and company features in the API | Fail | BUG-008, BUG-047, BUG-048; orders paused gives 423 |
| API-B03 | Validation errors | Fail | 422 JSON ok; 403/404 are HTML pages (BUG-046) |
| API-S01 | Authentication | Pass | HTTP |
| API-S02 | Changed ids | Pass | HTTP: other company 404, other staff documents and rooms 404 |
| API-S03 | Rate limits | Pass | HTTP: 429 on token, approve, create, general 120 |
| API-S04 | Bad input | Pass | HTTP: refused or ignored, no 500 |
| API-S05 | Cross-origin | Pass | HTTP: wildcard origin without credentials; bearer token needed |
| API-S06 | Error content | Fail | no stack trace seen except expected local debug on 405; 403/404 HTML (BUG-046); recheck on live with APP_DEBUG off |
| API-S07 | Webhooks | Pass | HTTP: bad verify token refused; bad signature refused when an app secret is configured (sources without a secret accept unsigned posts) |

## P. Cross-cutting security (SEC)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| SEC-01 | Script injection everywhere | Pass | script text kept as text in pages, mail, PDF, chat; only CMS blog uses raw HTML and it is sanitised |
| SEC-02 | SQL injection | Pass | HTTP: 396 injection tries on search/filter parameters, no 500 |
| SEC-03 | Spreadsheet formulas | Fail | BUG-049 (payroll bank list) |
| SEC-04 | PDF content | Pass | real PDF engine: markup printed as text |
| SEC-05 | Path traversal | Pass | HTTP: 403/404 |
| SEC-06 | Open redirect | Pass | HTTP: redirect parameter ignored |
| SEC-07 | Header injection | Pass | HTTP: newline removed, one recipient |
| SEC-08 | Server-side requests | Pass | HTTP: only YouTube addresses accepted; no other server-side URL fetch field found |
| SEC-09 | Uploads | Fail | BUG-013, BUG-037 (empty/fake files accepted); other upload fields refused wrong types where tried |
| SEC-10 | CSRF | Pass | HTTP: 419 without token |
| SEC-11 | Security headers | Partial | local: nosniff, frame and referrer headers present; CSP and HSTS are production only, check on live |
| SEC-12 | Rate limits | Pass | HTTP: login, admin login, register, forgot, pairing, subscribe, chat give 429; lead webhooks limit 600/min |
| SEC-13 | Error pages | Partial | friendly 403/404 pages; 500/503 and APP_DEBUG off must be checked on live; API errors BUG-046 |
| SEC-14 | Sensitive paths | Pass | HTTP: not reachable (dev server; check live web server too) |
| SEC-15 | Passwords | Pass | all 4 users and 23 admins use argon2id |
| SEC-16 | Logout and back button | Pass | HTTP: after logout redirected to login; back button not tried in browser |
| SEC-17 | Double submit on money actions | Partial | payment recorded twice (BUG-030); approve, issue, pay-run paid, refund, credit note single effect where tried |
| SEC-18 | Stale approvals | Partial | superseded quotation versions cannot be approved; other approval pages not tried |
| SEC-19 | Realtime channels | Pass | HTTP: channel authorisation matrix matches the rule for 12 channels |
| SEC-20 | Audit trail | Partial | logged: audit log, setting history, books locks; NID/birth date redacted; no edit/delete; reasons missing where noted (BUG-003, 009, 034) |

## Q. Non-functional (NFR)

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| NFR-01 | Nightly backup | Pass | CLI: backup:nightly made databases and files sets; schedule 02:00 Dhaka; failure mail and 7-set rotation not forced |
| NFR-02 | Restore rehearsal | Pass | CLI: backup:rehearse restored client, admin and meal databases |
| NFR-03 | Health and scheduler | Partial | /health opens for mother admin; reds are expected local ones (debug on, not cached, no virus scanner) and disk 94% full; cron stop not tried |
| NFR-04 | Queues | Blocked | Horizon is not running locally (queue:work used); check on the server |
| NFR-05 | Performance | Partial | 5,000 leads: list, search, page, export, reports all under 1 s; journal and attendance not loaded with volume |
| NFR-06 | Live updates | Pass | Chrome: staff reply appeared live in the client chat; network cut not tried |
| NFR-07 | Timezone | Fail | BUG-031 (dates/times in UTC) |
| NFR-08 | Phone layout | Partial | Chrome: client portal, home and contact at 390x844 and 844x390 without sideways scroll; staff portal and CMS not seen |
| NFR-09 | Keyboard and screen reader | Partial | keyboard sign-in works; order draft, leave request and screen reader not tried |
| NFR-10 | Light and dark | Partial | client portal readable in light and dark; staff and CMS not seen |
| NFR-11 | Back/refresh/two tabs | Todo | not run (needs manual two-tab editing) |
| NFR-12 | Large upload | Pass | HTTP: 16 MB chat file refused with message (422), 40 MB refused (413) |
| NFR-13 | Emails | Blocked | needs real Gmail/Outlook |
| NFR-14 | PDFs with the real engine | Pass | real engine: quotation, invoice, payslip PDFs, Bangla renders; letter and receipt layout not viewed |
| NFR-15 | During a deploy | Fail | see FIN-B13 (BUG-033) |

## R. Regression and sign-off

| Test | Title | Status | How / notes |
| --- | --- | --- | --- |
| REG-01 | Smoke the older features | Partial | old addresses redirect, contact, career, newsletter, portfolio, checkout, chat, health, pulse, horizon work; sitemap has one dead link (BUG-045); Google Pay not tried |
