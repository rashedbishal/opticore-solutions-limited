# Chapter 7: Staff portal (manual)

Phase C: Client and staff portals. [All chapters](../README.md) · [The same tests, automated](../automated/07-staff-portal.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 7.1 Home, attendance and leave

Signed in as: staff. Start at: /staff

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.1.1 | Open Staff home | Your name, working day, tasks, details and team are right |  |
| ☐ | 7.1.2 | Change what stands on the home page | It stays that way after a reload |  |
| ☐ | 7.1.3 | Take a break and come back | The time counts; the button changes |  |
| ☐ | 7.1.4 | End work | The password is asked for; the day is closed and you are signed out |  |
| ☐ | 7.1.5 | Attendance: look at the month | Each day's start, end and lateness; a small table on phones |  |
| ☐ | 7.1.6 | Ask to fix a wrong day | The request is listed as waiting; the leader sees it |  |
| ☐ | 7.1.7 | Report extra hours | The same |  |
| ☐ | 7.1.8 | Leave: ask for one day, several days and some hours | The days are counted right; days off are not counted |  |
| ☐ | 7.1.9 | Ask for more days than you have | It says how many are left |  |
| ☐ | 7.1.10 | Cancel a waiting request | It is gone from the leader's list |  |
| ☐ | 7.1.11 | Choose an optional holiday | It is marked as taken; the number left goes down |  |
| ☐ | 7.1.12 | As a leader, approve one request and refuse another | The person sees both answers with the reason |  |

## 7.2 Tasks and rooms

Signed in as: staff. Start at: /staff/tasks

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.2.1 | Open My tasks | Your tasks with due dates; late ones stand out |  |
| ☐ | 7.2.2 | Change a task's state | It stays; the project shows it |  |
| ☐ | 7.2.3 | Flag a problem, then have it solved | It shows on both sides and then goes away |  |
| ☐ | 7.2.4 | Ask for more time | The leader can say yes, or name another date |  |
| ☐ | 7.2.5 | Offer a task to another department | That department can take it or refuse it |  |
| ☐ | 7.2.6 | Add and remove people on a task | The list is right for everyone |  |
| ☐ | 7.2.7 | As a leader, approve work that is waiting | It moves on |  |
| ☐ | 7.2.8 | Open a project room, send a message and a file | It appears for the others; the file opens |  |
| ☐ | 7.2.9 | Open a room you do not belong to by its address | Not allowed |  |

## 7.3 Chat and calls between staff

Signed in as: two or three staff. Start at: /staff/chat

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.3.1 | Message a colleague | It appears on both sides without a reload |  |
| ☐ | 7.3.2 | See when it was read | "Seen" appears |  |
| ☐ | 7.3.3 | Send a file and a picture | Both can be opened by the other person |  |
| ☐ | 7.3.4 | Make a group, add and remove someone, leave it | Members are right; the removed person can no longer read it |  |
| ☐ | 7.3.5 | Set your status to Busy and Away | Colleagues see it |  |
| ☐ | 7.3.6 | On a phone, open a conversation and go back | One thing at a time, with a link back |  |
| ☐ | 7.3.7 | Scroll far up in a long chat | Old messages load; the place does not jump |  |
| ☐ | 7.3.8 | Look at a very long message, a link and an emoji | They wrap inside the bubble; the link opens |  |
| ☐ | 7.3.9 | Call a colleague by voice | Rings, connects, and both can end it |  |
| ☐ | 7.3.10 | Call by video and share the screen | Pictures show; sharing starts and stops |  |
| ☐ | 7.3.11 | Call three people | All are in one call; one leaving does not end it |  |
| ☐ | 7.3.12 | Look at the call window in every state | Readable, inside the screen, Answer and Decline easy to press |  |
| ☐ | 7.3.13 | Do not answer for 45 seconds | It stops by itself and is under Recent calls |  |
| ☐ | 7.3.14 | Call with the microphone blocked | A message that says what to do |  |
| ☐ | 7.3.15 | Judge sound and picture between two real computers | Clear, no echo, no long delay | **Hand** |
| ☐ | 7.3.16 | Call from the office to a phone on mobile data | It connects, or says why not | **Hand** |
| ☐ | 7.3.17 | Open Call check | It tests microphone, camera and connection and says what is wrong | **Hand** |

## 7.4 Meetings, news and evaluations

Signed in as: staff, leader. Start at: /staff/meetings

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.4.1 | Set up a meeting and invite colleagues | They see it and can answer |  |
| ☐ | 7.4.2 | Set up one that repeats each week | The later ones are listed |  |
| ☐ | 7.4.3 | Cancel one, and "this and later" | It asks first; only those are cancelled |  |
| ☐ | 7.4.4 | Write notes and action items, make one a task | They stay; the task is in the list |  |
| ☐ | 7.4.5 | Read the news, and as a leader send some | Only the right department sees it |  |
| ☐ | 7.4.6 | Open your evaluation and appeal once | The score is explained; a second appeal is not possible |  |
| ☐ | 7.4.7 | As a leader or marker, score someone | It can be saved; the total is right |  |

## 7.5 Money and papers

Signed in as: staff. Start at: /staff/expenses

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.5.1 | Claim an expense with a receipt photo from a phone | The camera or gallery opens; the photo arrives upright | **Hand** |
| ☐ | 7.5.2 | Claim one without a needed receipt | It says that a receipt is needed |  |
| ☐ | 7.5.3 | As a leader, approve, refuse, and approve above budget | The person sees the answer |  |
| ☐ | 7.5.4 | Open Payslips, download a PDF | It asks for the payslip password; the PDF can be read and the sums are right | **Hand** |
| ☐ | 7.5.5 | Set a payslip password | It is needed the next time |  |
| ☐ | 7.5.6 | Download the yearly statement | The right year and totals | **Hand** |
| ☐ | 7.5.7 | Open Documents, download one | The right file |  |
| ☐ | 7.5.8 | Agree to a policy | It is marked with the date; it cannot be undone by accident |  |
| ☐ | 7.5.9 | Answer a warning on your record | One answer only; it shows in the CMS |  |

## 7.6 Profile, alerts and the rest

Signed in as: staff. Start at: /staff/profile

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 7.6.1 | Change your contact details | Saved |  |
| ☐ | 7.6.2 | Ask HR to change your bank or name | It waits for HR and shows as waiting |  |
| ☐ | 7.6.3 | Upload a photo and a signature | They show at once, not stretched |  |
| ☐ | 7.6.4 | Make an API token | It is shown once, with a way to copy it |  |
| ☐ | 7.6.5 | Choose how you get alerts | It stays after a reload |  |
| ☐ | 7.6.6 | Allow notifications in the browser and get one | It appears with the site closed; pressing it opens the right page | **Hand** |
| ☐ | 7.6.7 | Report a problem | It is sent and you are told so |  |
| ☐ | 7.6.8 | Open the organisation chart on a phone and on a laptop | Everyone is in the right place; it can be read on both |  |
| ☐ | 7.6.9 | Open My activity | Your own steps, newest first |  |
| ☐ | 7.6.10 | As mother admin, view the portal as someone else | A clear bar says so; nothing can be changed; Stop viewing returns |  |
