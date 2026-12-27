# Chapter 7: Staff portal (automated)

Phase C: Client and staff portals. [All chapters](../README.md) · [The same tests, manual](../manual/07-staff-portal.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 7.1 Home, attendance and leave

Signed in as: staff. Start at: /staff. Playwright file: `e2e/frontend/07-staff-day.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 7.1.1 | Open Staff home | Your name, working day, tasks, details and team are right | Vitest |
| ☐ | 7.1.2 | Change what stands on the home page | It stays that way after a reload | Playwright |
| ☐ | 7.1.3 | Take a break and come back | The time counts; the button changes | Playwright |
| ☐ | 7.1.4 | End work | The password is asked for; the day is closed and you are signed out | Playwright |
| ◐ | 7.1.5 | Attendance: look at the month | Each day's start, end and lateness; a small table on phones | Audit script |
| ☐ | 7.1.6 | Ask to fix a wrong day | The request is listed as waiting; the leader sees it | Playwright |
| ☐ | 7.1.7 | Report extra hours | The same | Playwright |
| ☐ | 7.1.8 | Leave: ask for one day, several days and some hours | The days are counted right; days off are not counted | Playwright |
| ☐ | 7.1.9 | Ask for more days than you have | It says how many are left | Playwright |
| ☐ | 7.1.10 | Cancel a waiting request | It is gone from the leader's list | Playwright |
| ☐ | 7.1.11 | Choose an optional holiday | It is marked as taken; the number left goes down | Playwright |
| ☐ | 7.1.12 | As a leader, approve one request and refuse another | The person sees both answers with the reason | Playwright |

## 7.2 Tasks and rooms

Signed in as: staff. Start at: /staff/tasks. Playwright file: `e2e/frontend/07-staff-tasks.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 7.2.1 | Open My tasks | Your tasks with due dates; late ones stand out | Playwright |
| ☐ | 7.2.2 | Change a task's state | It stays; the project shows it | Playwright |
| ☐ | 7.2.3 | Flag a problem, then have it solved | It shows on both sides and then goes away | Playwright |
| ☐ | 7.2.4 | Ask for more time | The leader can say yes, or name another date | Playwright |
| ☐ | 7.2.5 | Offer a task to another department | That department can take it or refuse it | Playwright |
| ☐ | 7.2.6 | Add and remove people on a task | The list is right for everyone | Playwright |
| ☐ | 7.2.7 | As a leader, approve work that is waiting | It moves on | Playwright |
| ☐ | 7.2.8 | Open a project room, send a message and a file | It appears for the others; the file opens | Playwright |
| ☐ | 7.2.9 | Open a room you do not belong to by its address | Not allowed | Playwright |

## 7.3 Chat and calls between staff

Signed in as: two or three staff. Start at: /staff/chat. Playwright file: `e2e/frontend/07-staff-chat.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 7.3.1 | Message a colleague | It appears on both sides without a reload | Playwright |
| ☐ | 7.3.2 | See when it was read | "Seen" appears | Playwright |
| ☐ | 7.3.3 | Send a file and a picture | Both can be opened by the other person | Playwright |
| ☐ | 7.3.4 | Make a group, add and remove someone, leave it | Members are right; the removed person can no longer read it | Playwright |
| ☐ | 7.3.5 | Set your status to Busy and Away | Colleagues see it | Playwright |
| ◐ | 7.3.6 | On a phone, open a conversation and go back | One thing at a time, with a link back | Audit script |
| ☐ | 7.3.7 | Scroll far up in a long chat | Old messages load; the place does not jump | Playwright |
| ☐ | 7.3.8 | Look at a very long message, a link and an emoji | They wrap inside the bubble; the link opens | Playwright |
| ◐ | 7.3.9 | Call a colleague by voice | Rings, connects, and both can end it | Playwright |
| ◐ | 7.3.10 | Call by video and share the screen | Pictures show; sharing starts and stops | Playwright |
| ◐ | 7.3.11 | Call three people | All are in one call; one leaving does not end it | Playwright |
| ✅ | 7.3.12 | Look at the call window in every state | Readable, inside the screen, Answer and Decline easy to press | Audit script |
| ☐ | 7.3.13 | Do not answer for 45 seconds | It stops by itself and is under Recent calls | Playwright |
| ✅ | 7.3.14 | Call with the microphone blocked | A message that says what to do | Audit script |

## 7.4 Meetings, news and evaluations

Signed in as: staff, leader. Start at: /staff/meetings. Playwright file: `e2e/frontend/07-staff-meetings.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 7.4.1 | Set up a meeting and invite colleagues | They see it and can answer | Playwright |
| ☐ | 7.4.2 | Set up one that repeats each week | The later ones are listed | Playwright |
| ☐ | 7.4.3 | Cancel one, and "this and later" | It asks first; only those are cancelled | Playwright |
| ☐ | 7.4.4 | Write notes and action items, make one a task | They stay; the task is in the list | Playwright |
| ☐ | 7.4.5 | Read the news, and as a leader send some | Only the right department sees it | Playwright |
| ☐ | 7.4.6 | Open your evaluation and appeal once | The score is explained; a second appeal is not possible | Playwright |
| ☐ | 7.4.7 | As a leader or marker, score someone | It can be saved; the total is right | Playwright |

## 7.5 Money and papers

Signed in as: staff. Start at: /staff/expenses. Playwright file: `e2e/frontend/07-staff-papers.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 7.5.2 | Claim one without a needed receipt | It says that a receipt is needed | Playwright |
| ☐ | 7.5.3 | As a leader, approve, refuse, and approve above budget | The person sees the answer | Playwright |
| ☐ | 7.5.5 | Set a payslip password | It is needed the next time | Playwright |
| ☐ | 7.5.7 | Open Documents, download one | The right file | Playwright |
| ☐ | 7.5.8 | Agree to a policy | It is marked with the date; it cannot be undone by accident | Playwright |
| ☐ | 7.5.9 | Answer a warning on your record | One answer only; it shows in the CMS | Playwright |

## 7.6 Profile, alerts and the rest

Signed in as: staff. Start at: /staff/profile. Playwright file: `e2e/frontend/07-staff-profile.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 7.6.1 | Change your contact details | Saved | Playwright |
| ☐ | 7.6.2 | Ask HR to change your bank or name | It waits for HR and shows as waiting | Playwright |
| ☐ | 7.6.3 | Upload a photo and a signature | They show at once, not stretched | Playwright |
| ☐ | 7.6.4 | Make an API token | It is shown once, with a way to copy it | Playwright |
| ☐ | 7.6.5 | Choose how you get alerts | It stays after a reload | Playwright |
| ☐ | 7.6.7 | Report a problem | It is sent and you are told so | Playwright |
| ◐ | 7.6.8 | Open the organisation chart on a phone and on a laptop | Everyone is in the right place; it can be read on both | Audit script |
| ☐ | 7.6.9 | Open My activity | Your own steps, newest first | Playwright |
| ☐ | 7.6.10 | As mother admin, view the portal as someone else | A clear bar says so; nothing can be changed; Stop viewing returns | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 7.3.15 | Judge sound and picture between two real computers | Ears and eyes |
| 7.3.16 | Call from the office to a phone on mobile data | Two networks |
| 7.3.17 | Open Call check | Real devices |
| 7.5.1 | Claim an expense with a receipt photo from a phone | Phone camera |
| 7.5.4 | Open Payslips, download a PDF | Reading the PDF |
| 7.5.6 | Download the yearly statement | Reading the PDF |
| 7.6.6 | Allow notifications in the browser and get one | The system's notifications |
