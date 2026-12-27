# Chapter 13: Whole journeys and live updates between people (automated)

Phase E: The whole system. [All chapters](../README.md) · [The same tests, manual](../manual/13-whole-journeys-and-live-updates-between-people.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 13.1 From visitor to paid order

Signed in as: visitor, then client, admin, staff. Start at: /. Playwright file: `e2e/frontend/13-journey-order.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 13.1.1 | Register, order, get a quotation, approve it, pay by bank, get the work, review it | Every step leads to the next without help from outside | Playwright |
| ☐ | 13.1.4 | Compare what client, admin and staff see after each step | The same names, amounts and states | Playwright |

## 13.2 From lead to client

Signed in as: admin, then client. Start at: /admin/leads. Playwright file: `e2e/frontend/13-journey-lead.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 13.2.1 | Turn a lead into a client with a quotation | The person can sign in and finds it | Playwright |
| ☐ | 13.2.2 | Look back at the lead afterwards | It shows that it was won, and links to the client | Playwright |

## 13.3 A working day of an employee

Signed in as: staff, leader. Start at: /staff. Playwright file: `e2e/frontend/13-journey-staff.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 13.3.1 | Sign in, take a task, ask for more time, talk in the room, claim an expense, end work | Everything is in one place; nothing has to be typed twice | Playwright |
| ☐ | 13.3.3 | From hire to payslip: add an employee, attendance, payroll | The payslip is right | Playwright |

## 13.4 Live updates

Signed in as: two people side by side. Start at: several pages. Playwright file: `e2e/frontend/13-live.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 13.4.1 | Client writes, admin has the chat open | It appears within two seconds | Playwright |
| ☐ | 13.4.2 | Admin sends an offer, client has the page open | It appears without a reload | Playwright |
| ☐ | 13.4.3 | Client accepts an offer | The admin sees it at once | Playwright |
| ☐ | 13.4.4 | A payment comes in | A notice in the CMS with the amount | Playwright |
| ☐ | 13.4.5 | A new order comes in | The orders page and the dashboard follow | Playwright |
| ☐ | 13.4.6 | A lunch choice is made | The count changes | Playwright |
| ☐ | 13.4.7 | Two admins edit the same record | The second one is warned, or the last change is clear to both | Playwright |
| ☐ | 13.4.8 | Two tabs of the same person | Read in one is read in the other | Playwright |
| ☐ | 13.4.9 | Cut the network for a minute during a chat, then connect again | It says that it is offline; missed messages appear; nothing is sent twice | Playwright |

## 13.5 Calls, alerts and phones

Signed in as: two people, real devices. Start at: several pages. Playwright file: `e2e/frontend/13-hand only.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 13.5.2 | Take a WhatsApp call while a dialog is open | The call box is above it; both can still be used | Playwright |
| ☐ | 13.5.3 | Take a WhatsApp call while the screen is locked | It does not show who is calling to a stranger | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 13.1.2 | Do the same as someone who has never seen the site, thinking aloud | Judging the design |
| 13.1.3 | Do the same on a phone only | Judging comfort |
| 13.1.5 | Read every email sent on the way, in order | Real mailboxes |
| 13.3.2 | As a leader, answer everything that waits from one screen | Judging the design |
| 13.4.10 | Leave the computer asleep overnight with the CMS open | Takes a night |
| 13.5.1 | Call between two staff on different computers | Ears and eyes |
| 13.5.4 | Hear the ring in the CMS before and after pressing the page | Listening |
| 13.5.5 | Use a headset and change it during a call | Real headset |
| 13.5.6 | Get alerts on an Android phone and an iPhone with the browser closed | Real phones |
| 13.5.7 | Use the calling app: ring, answer, hang up | Real Android phone |
