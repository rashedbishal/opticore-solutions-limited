# Chapter 13: Whole journeys and live updates between people (manual)

Phase E: The whole system. [All chapters](../README.md) · [The same tests, automated](../automated/13-whole-journeys-and-live-updates-between-people.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 13.1 From visitor to paid order

Signed in as: visitor, then client, admin, staff. Start at: /

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 13.1.1 | Register, order, get a quotation, approve it, pay by bank, get the work, review it | Every step leads to the next without help from outside |  |
| ☐ | 13.1.2 | Do the same as someone who has never seen the site, thinking aloud | Note every place where you hesitate | **Hand** |
| ☐ | 13.1.3 | Do the same on a phone only | It can be finished | **Hand** |
| ☐ | 13.1.4 | Compare what client, admin and staff see after each step | The same names, amounts and states |  |
| ☐ | 13.1.5 | Read every email sent on the way, in order | Right names, amounts and links; nothing double or missing | **Hand** |

## 13.2 From lead to client

Signed in as: admin, then client. Start at: /admin/leads

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 13.2.1 | Turn a lead into a client with a quotation | The person can sign in and finds it |  |
| ☐ | 13.2.2 | Look back at the lead afterwards | It shows that it was won, and links to the client |  |

## 13.3 A working day of an employee

Signed in as: staff, leader. Start at: /staff

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 13.3.1 | Sign in, take a task, ask for more time, talk in the room, claim an expense, end work | Everything is in one place; nothing has to be typed twice |  |
| ☐ | 13.3.2 | As a leader, answer everything that waits from one screen | Nothing is missed | **Hand** |
| ☐ | 13.3.3 | From hire to payslip: add an employee, attendance, payroll | The payslip is right |  |

## 13.4 Live updates

Signed in as: two people side by side. Start at: several pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 13.4.1 | Client writes, admin has the chat open | It appears within two seconds |  |
| ☐ | 13.4.2 | Admin sends an offer, client has the page open | It appears without a reload |  |
| ☐ | 13.4.3 | Client accepts an offer | The admin sees it at once |  |
| ☐ | 13.4.4 | A payment comes in | A notice in the CMS with the amount |  |
| ☐ | 13.4.5 | A new order comes in | The orders page and the dashboard follow |  |
| ☐ | 13.4.6 | A lunch choice is made | The count changes |  |
| ☐ | 13.4.7 | Two admins edit the same record | The second one is warned, or the last change is clear to both |  |
| ☐ | 13.4.8 | Two tabs of the same person | Read in one is read in the other |  |
| ☐ | 13.4.9 | Cut the network for a minute during a chat, then connect again | It says that it is offline; missed messages appear; nothing is sent twice |  |
| ☐ | 13.4.10 | Leave the computer asleep overnight with the CMS open | In the morning it works or asks you to sign in | **Hand** |

## 13.5 Calls, alerts and phones

Signed in as: two people, real devices. Start at: several pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 13.5.1 | Call between two staff on different computers | Sound and picture are good | **Hand** |
| ☐ | 13.5.2 | Take a WhatsApp call while a dialog is open | The call box is above it; both can still be used |  |
| ☐ | 13.5.3 | Take a WhatsApp call while the screen is locked | It does not show who is calling to a stranger |  |
| ☐ | 13.5.4 | Hear the ring in the CMS before and after pressing the page | It says when sound is blocked, then it rings | **Hand** |
| ☐ | 13.5.5 | Use a headset and change it during a call | Sound goes on in the new one | **Hand** |
| ☐ | 13.5.6 | Get alerts on an Android phone and an iPhone with the browser closed | They arrive; pressing one opens the right page | **Hand** |
| ☐ | 13.5.7 | Use the calling app: ring, answer, hang up | The call is in the lead's history | **Hand** |
