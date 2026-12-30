# Chapter 5: Sign-in, accounts and security (manual)

Phase B: Website and accounts. [All chapters](../README.md) · [The same tests, automated](../automated/05-sign-in-accounts-and-security.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 5.1 Client registration

Signed in as: visitor. Start at: /register

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.1.1 | Register as an individual with good values | The account is made and the code page opens |  |
| ☐ | 5.1.2 | Register as a company | The company fields appear and are asked for |  |
| ☐ | 5.1.3 | Leave every field empty and send | A message at each required field; the first one gets the focus |  |
| ☐ | 5.1.4 | Use an email address that already exists | A clear message that does not lose what was typed |  |
| ☐ | 5.1.5 | Type two different passwords, then a weak one | Each has its own message; the rules are named |  |
| ☐ | 5.1.6 | Choose another country code and type a number | Both are saved together and show correctly in the profile |  |
| ☐ | 5.1.7 | Send the form without accepting the terms | It is refused and says why; the terms can be opened |  |
| ☐ | 5.1.8 | Press Enter before the page has finished loading | Nothing personal appears in the address bar |  |
| ☐ | 5.1.9 | Enter the right code from the email | The dashboard opens |  |
| ☐ | 5.1.10 | Enter a wrong code, an old code, and ask for a new one | A clear message each time; the new code works |  |
| ☐ | 5.1.11 | Paste the code instead of typing it | It is taken in full |  |
| ☐ | 5.1.12 | Look at the code email on a phone and a computer | Right logo, readable, the code is easy to copy | **Hand** |

## 5.2 Client sign-in

Signed in as: client. Start at: /login

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.2.1 | Sign in with email, then with username | The dashboard opens both ways |  |
| ☐ | 5.2.2 | Use a wrong password | One message that does not tell which part was wrong; the email address stays |  |
| ☐ | 5.2.3 | Use a wrong password many times | After a while you are asked to wait, with the time named |  |
| ☐ | 5.2.4 | Tick Remember Me, close the browser, open it again | Still signed in |  |
| ☐ | 5.2.5 | Ask for a reset link and use it | A new password can be set; the old one no longer works |  |
| ☐ | 5.2.6 | Use the reset link a second time | It is refused, with a way to get a new one |  |
| ☐ | 5.2.7 | Sign in with Google | You arrive in the right account | **Hand** |
| ☐ | 5.2.8 | Sign in with Facebook | The same | **Hand** |
| ☐ | 5.2.9 | Cancel at Google or Facebook | Back on the sign-in page with a calm message | **Hand** |
| ☐ | 5.2.10 | Let a password manager save and fill the password | It offers to save and fills the right fields | **Hand** |
| ☐ | 5.2.11 | Look at the sign-in, registration and reset pages at 375, 820 and 1440 px | The design is as it was, nothing broken |  |

## 5.3 CMS and staff sign-in

Signed in as: mother admin, staff. Start at: /admin/login, /staff/login

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.3.1 | Sign in to the CMS | The sections open straight away (no static intro, no confirmation window) |  |
| ☐ | 5.3.2 | Use a wrong password | The failure message; it can be closed; the email address stays |  |
| ☐ | 5.3.3 | Fail until the account is locked | A clear message; the account is under Locked accounts in the CMS |  |
| ☐ | 5.3.4 | Sign in to the staff portal | Staff home opens and your working day has started |  |
| ☐ | 5.3.5 | Staff: forgot password | The same message whether or not the address exists; the link in the email works |  |
| ☐ | 5.3.6 | Staff: sign in with an expired password | "Time to change your password"; after the change you go on |  |
| ☐ | 5.3.7 | Sign in as staff and open a CMS page you may not see | "Not allowed", with a way back |  |
| ☐ | 5.3.8 | Change someone's roles while they are signed in | They are signed out at their next step and see why |  |

## 5.4 Two-step sign-in

Signed in as: staff, mother admin. Start at: /two-factor/setup

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.4.1 | Turn it on with a phone app | The picture can be scanned; the code is accepted | **Hand** |
| ☐ | 5.4.2 | Turn it on by typing the key by hand | The same result |  |
| ☐ | 5.4.3 | Sign in with a code | You go on; a wrong code gives a clear message |  |
| ☐ | 5.4.4 | Choose "Email me a code instead" | The code arrives and works |  |
| ☐ | 5.4.5 | Turn it off with your password | It is off; a wrong password is refused |  |
| ☐ | 5.4.6 | Mother admin: require it for all staff | Staff without it are led to the set-up at their next sign-in |  |

## 5.5 Screen lock

Signed in as: staff, mother admin. Start at: /two-factor/setup

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.5.1 | Set a PIN and a short time, then do nothing | The screen locks after that time; the page behind cannot be read |  |
| ☐ | 5.5.2 | Press the lock button in the staff portal | It locks at once |  |
| ☐ | 5.5.3 | Type a wrong PIN | A message under the field; the field is empty and ready |  |
| ☐ | 5.5.4 | Type the right PIN | The same page returns, with what you had typed |  |
| ☐ | 5.5.5 | Press Escape, press outside, press Tab many times | The lock stays, and focus stays inside it |  |
| ☐ | 5.5.6 | Lock while a dialog is open | The lock is on top; after unlocking the dialog is still there |  |
| ☐ | 5.5.7 | Reload, and open a second tab, while locked | Both are locked |  |
| ☐ | 5.5.8 | Press the sign-out button on the lock | The sign-in page opens |  |
| ☐ | 5.5.9 | Put the computer to sleep and wake it | The screen is locked | **Hand** |
| ☐ | 5.5.10 | On a phone, unlock with the PIN | The number keyboard opens; the lock window stays visible above it | **Hand** |

## 5.6 Devices, reasons and recycle bin

Signed in as: mother admin. Start at: /screen/*

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 5.6.1 | Open Signed-in devices | Your devices, with "This device" marked |  |
| ☐ | 5.6.2 | End another device | That browser is signed out at its next step |  |
| ☐ | 5.6.3 | Do an action that needs a reason | You are asked why; an empty reason is refused; then the action is done |  |
| ☐ | 5.6.4 | Do a sensitive action | Your password is asked for, once for a while |  |
| ☐ | 5.6.5 | Change which actions need a reason | The change works at once |  |
| ☐ | 5.6.6 | Open Changes waiting for approval | Each can be opened, approved and refused |  |
| ☐ | 5.6.7 | Recycle bin: restore something | It is back where it was |  |
| ☐ | 5.6.8 | Recycle bin: erase something | You are asked first; then it is gone for good |  |
