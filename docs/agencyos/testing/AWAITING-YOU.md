# Tests that need you

Tests that could not be finished without a person, a real device, or an outside account.

## Sign-in (Part B)
- **AUT-S04, S05, S06** (Google/Facebook sign-in): need a real Google or Facebook account to click through the provider's consent screen. S05 matters most (take-over guard).
- **AUT-S14** (part): on the live https site, check the session cookie has `Secure`.
- **AUT-S01** (part): the "try again from another network" step needs a second internet connection.

## AI features (Parts J and R)
- PRJ-B20 "explain" and PRJ-B21 translate with the AI switch ON need a working AI key and send text to an outside AI service. Only the "switch off" side was tested.

## Payroll (PAY-B09, on the live server)
- Install `qpdf` and set `QPDF_PATH`, then check the emailed payslip PDF opens only with the employee's password. Without it (as here) the email has no attachment.
- PAY-B02 (leaver's last pay) can only be run after the month in which the person left has ended.

## Calls and devices (STF-C04, LED-C09)
- Real voice/video/screen share between two or more devices and networks; pairing and calling with the Android calling app.
- Browser push notifications (STF-C07).
- COM-B01: the AI assistant replied "I cannot answer right now" (the AI service call failed with the local key). Check the AI key, then ask a question about an approved knowledge item and about a price.

## Screens to look at yourself
- CMS and staff portal in a browser, including phone and light/dark (NFR-08/10) and the service form preview (ORD-C01). The browser tool did not type the two-step code, although an earlier admin sign-in worked; if typing your code by hand also fails, that is a bug.
- Google Pay purchase (FIN-B14), two-tab editing (NFR-11), screen reader (NFR-09), letter and receipt PDF layout (NFR-14).
- On the server: Horizon/queue retry (NFR-04), cron stop on /health (NFR-03), CSP and HSTS headers (SEC-11), APP_DEBUG off (SEC-13).
- This computer's disk is 94% full (/health).
