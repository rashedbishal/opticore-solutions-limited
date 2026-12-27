# Chapter 11: CMS: communication and leads (automated)

Phase D: CMS. [All chapters](../README.md) · [The same tests, manual](../manual/11-cms-communication-and-leads.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 11.1 Customer support

Signed in as: mother admin, client. Start at: /admin/customer-conversations. Playwright file: `e2e/frontend/11-cms-support.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 11.1.1 | Open a conversation | Newest message at the bottom; the client's name and state are clear | Audit script |
| ☐ | 11.1.2 | Answer | It appears at the client without a reload | Playwright |
| ☐ | 11.1.3 | Send a file and a picture | The client can open them | Playwright |
| ☐ | 11.1.4 | Search the list | The right conversations; clearing brings all back | Playwright |
| ☐ | 11.1.5 | Watch the unread counts | Right in the list, the sidebar and the bell; gone after reading | Playwright |
| ☐ | 11.1.6 | Make an offer with milestones | It appears in the chat on both sides, with the right price | Vitest |
| ☐ | 11.1.7 | Send an offer without a price or with a past date | Refused at the field | Playwright |
| ☐ | 11.1.8 | Take back an offer | It asks first; the client can no longer accept it | Playwright |
| ☐ | 11.1.9 | Open Current orders and Pending payments | They match the client's page | Playwright |
| ☐ | 11.1.10 | Delete a pending payment, and a conversation | The password is asked for; only that goes | Playwright |
| ◐ | 11.1.11 | On a phone, open a chat and go back | One thing at a time | Audit script |

## 11.2 Notifications

Signed in as: mother admin. Start at: top bar. Playwright file: `e2e/frontend/11-cms-notifications.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 11.2.1 | Open the bell | Chats, leads and others, newest first | Audit script |
| ☐ | 11.2.2 | Press one | The right page opens and it is marked as read | Playwright |
| ☐ | 11.2.3 | Mark all as read, and Clear all | The count goes to nothing; Clear all asks first | Playwright |
| ☐ | 11.2.4 | Get a new one while the panel is open | It appears at the top | Playwright |

## 11.3 Lead list and details

Signed in as: mother admin. Start at: /admin/leads. Playwright file: `e2e/frontend/11-leads.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 11.3.1 | Add a lead by hand with everything | It is in the list; "Meeting" and "Follow-up" show | Playwright |
| ☐ | 11.3.2 | Add one with neither phone nor email | A clear message | Playwright |
| ☐ | 11.3.3 | Search and use all filters together | The right rows; the address keeps them | Playwright |
| ☐ | 11.3.4 | Open a lead beside the list | The panel opens; the list stays; Escape closes it | Playwright |
| ☐ | 11.3.5 | Change status, priority and person in the panel | The list follows at once | Playwright |
| ☐ | 11.3.6 | Write a note, plan a meeting, mark it done | All in the activity, in order | Playwright |
| ☐ | 11.3.7 | Add a deal and a task, close both | The totals follow | Playwright |
| ☐ | 11.3.8 | Set a tag, a custom field and the consent | Kept after a reload | Playwright |
| ☐ | 11.3.9 | Look at the score | It says why it is high or low | Playwright |
| ☐ | 11.3.10 | Merge two double leads | It says which one stays; nothing is lost | Playwright |
| ☐ | 11.3.11 | Draft a quotation from a lead, make it a client | Both are linked to the lead | Playwright |
| ☐ | 11.3.12 | Delete a lead | It asks first | Playwright |

## 11.4 Board, bulk, import and reports

Signed in as: mother admin. Start at: /admin/leads. Playwright file: `e2e/frontend/11-leads-work.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 11.4.1 | Drag a lead to another column | It moves smoothly and stays after a reload | Playwright |
| ☐ | 11.4.3 | Mark many leads, change status, person and tag | Exactly those leads change | Playwright |
| ☐ | 11.4.4 | Export the filtered list | The file holds the same leads | Playwright |
| ☐ | 11.4.6 | Import the sample file | The report shows imported, double and failed rows | Playwright |
| ☐ | 11.4.7 | Import a file with wrong columns, and an empty one | It says what is wrong and in which row | Playwright |
| ☐ | 11.4.8 | Reports: change dates, person and source | Figures follow; cost per lead is right | Playwright |
| ☐ | 11.4.9 | Look at the leads of one advert and export them | Only those leads | Playwright |

## 11.5 Lead settings

Signed in as: mother admin. Start at: /admin/lead-settings/*. Playwright file: `e2e/frontend/11-leads-settings.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 11.5.1 | Add, colour, reorder and delete a status | The board follows; one in use is handled clearly | Playwright |
| ☐ | 11.5.3 | Add a custom field of every kind, switch one off | The lead form follows | Playwright |
| ☐ | 11.5.4 | Add a scoring rule | Scores change | Playwright |
| ☐ | 11.5.5 | Add a currency, delete it | Deals can use it | Playwright |
| ☐ | 11.5.6 | Lead settings: change reminders and automatic changes | Kept; explained in plain words | Playwright |
| ☐ | 11.5.7 | Add a channel, test it, turn it off | The state is clear; secret keys are never shown again | Playwright |
| ☐ | 11.5.8 | Message templates: write one with a variable | The preview shows it filled in | Playwright |
| ☐ | 11.5.12 | Calling app settings: upload a new version, remove it | Progress shows; the download page offers the new one | Playwright |

## 11.6 WhatsApp and email with leads

Signed in as: mother admin. Start at: a lead. Playwright file: `e2e/frontend/11-leads-messages.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 11.6.3 | Send after 24 hours | It explains that a template is needed | Playwright |
| ✅ | 11.6.6 | Receive a call: answer, mute, hang up | Every state of the call box is readable; the buttons do what they say | Audit script |
| ✅ | 11.6.8 | Receive two calls at once | Both are shown and can be answered one after the other | Audit script |
| ✅ | 11.6.10 | Answer with the microphone blocked | It says how to allow it | Audit script |

## 11.7 Announcements, contacts, newsletter

Signed in as: mother admin. Start at: /admin/announcements. Playwright file: `e2e/frontend/11-cms-messages.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 11.7.1 | Announce to everyone, one department, chosen people, all clients | Only those see it | Playwright |
| ☐ | 11.7.2 | Track who read it | The numbers are right | Playwright |
| ☐ | 11.7.3 | Contacts: open, answer and delete a message | The email program opens with the address; deleting asks first | Playwright |
| ☐ | 11.7.4 | Newsletter: search, remove a subscriber | It asks first | Playwright |
| ☐ | 11.7.6 | Send an offer to all subscribers, on test data | It says how many will get it before sending | Playwright |
| ☐ | 11.7.8 | Chat archive and staff chat archive: open and search | Complete and in order | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 11.1.12 | Handle three chats at the same time | Judging the design |
| 11.2.5 | Allow browser notifications, get a chat with the CMS in the background | The system's notifications |
| 11.3.13 | Read a lead with a long history | Judging the design |
| 11.4.2 | Drag with a finger on a phone or tablet | Real touch |
| 11.4.5 | Open the export in Excel | Opening it in Excel |
| 11.5.2 | Add tags in several colours | Judging colour |
| 11.5.9 | Calling: choose a ringtone, play it, go back to the built-in one | Listening |
| 11.5.10 | Calling: name a backup person | Real phone call |
| 11.5.11 | Calling app: connect a phone, disconnect it | Real Android phone |
| 11.6.1 | Send a WhatsApp message | Real WhatsApp |
| 11.6.2 | Answer from the phone | Real WhatsApp |
| 11.6.4 | Send an email from a lead, answer it | A real mailbox |
| 11.6.5 | A lead comes in from a Facebook form | A real advert form |
| 11.6.7 | Receive a real call | Real WhatsApp |
| 11.6.9 | Call a lead | Real WhatsApp |
| 11.7.5 | Write an email to chosen people with copy and picture | A real mailbox |
| 11.7.7 | Look at the emails in Gmail, Outlook and on a phone | Real mailboxes |
