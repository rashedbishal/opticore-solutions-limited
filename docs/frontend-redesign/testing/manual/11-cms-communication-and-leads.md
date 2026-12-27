# Chapter 11: CMS: communication and leads (manual)

Phase D: CMS. [All chapters](../README.md) · [The same tests, automated](../automated/11-cms-communication-and-leads.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 11.1 Customer support

Signed in as: mother admin, client. Start at: /admin/customer-conversations

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.1.1 | Open a conversation | Newest message at the bottom; the client's name and state are clear |  |
| ☐ | 11.1.2 | Answer | It appears at the client without a reload |  |
| ☐ | 11.1.3 | Send a file and a picture | The client can open them |  |
| ☐ | 11.1.4 | Search the list | The right conversations; clearing brings all back |  |
| ☐ | 11.1.5 | Watch the unread counts | Right in the list, the sidebar and the bell; gone after reading |  |
| ☐ | 11.1.6 | Make an offer with milestones | It appears in the chat on both sides, with the right price |  |
| ☐ | 11.1.7 | Send an offer without a price or with a past date | Refused at the field |  |
| ☐ | 11.1.8 | Take back an offer | It asks first; the client can no longer accept it |  |
| ☐ | 11.1.9 | Open Current orders and Pending payments | They match the client's page |  |
| ☐ | 11.1.10 | Delete a pending payment, and a conversation | The password is asked for; only that goes |  |
| ☐ | 11.1.11 | On a phone, open a chat and go back | One thing at a time |  |
| ☐ | 11.1.12 | Handle three chats at the same time | You always know whom you are answering | **Hand** |

## 11.2 Notifications

Signed in as: mother admin. Start at: top bar

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.2.1 | Open the bell | Chats, leads and others, newest first |  |
| ☐ | 11.2.2 | Press one | The right page opens and it is marked as read |  |
| ☐ | 11.2.3 | Mark all as read, and Clear all | The count goes to nothing; Clear all asks first |  |
| ☐ | 11.2.4 | Get a new one while the panel is open | It appears at the top |  |
| ☐ | 11.2.5 | Allow browser notifications, get a chat with the CMS in the background | The system shows it; pressing it opens the chat | **Hand** |

## 11.3 Lead list and details

Signed in as: mother admin. Start at: /admin/leads

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.3.1 | Add a lead by hand with everything | It is in the list; "Meeting" and "Follow-up" show |  |
| ☐ | 11.3.2 | Add one with neither phone nor email | A clear message |  |
| ☐ | 11.3.3 | Search and use all filters together | The right rows; the address keeps them |  |
| ☐ | 11.3.4 | Open a lead beside the list | The panel opens; the list stays; Escape closes it |  |
| ☐ | 11.3.5 | Change status, priority and person in the panel | The list follows at once |  |
| ☐ | 11.3.6 | Write a note, plan a meeting, mark it done | All in the activity, in order |  |
| ☐ | 11.3.7 | Add a deal and a task, close both | The totals follow |  |
| ☐ | 11.3.8 | Set a tag, a custom field and the consent | Kept after a reload |  |
| ☐ | 11.3.9 | Look at the score | It says why it is high or low |  |
| ☐ | 11.3.10 | Merge two double leads | It says which one stays; nothing is lost |  |
| ☐ | 11.3.11 | Draft a quotation from a lead, make it a client | Both are linked to the lead |  |
| ☐ | 11.3.12 | Delete a lead | It asks first |  |
| ☐ | 11.3.13 | Read a lead with a long history | You see within ten seconds what to do next | **Hand** |

## 11.4 Board, bulk, import and reports

Signed in as: mother admin. Start at: /admin/leads

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.4.1 | Drag a lead to another column | It moves smoothly and stays after a reload |  |
| ☐ | 11.4.2 | Drag with a finger on a phone or tablet | The page does not scroll while dragging | **Hand** |
| ☐ | 11.4.3 | Mark many leads, change status, person and tag | Exactly those leads change |  |
| ☐ | 11.4.4 | Export the filtered list | The file holds the same leads |  |
| ☐ | 11.4.5 | Open the export in Excel | Bangla names and phone numbers are right | **Hand** |
| ☐ | 11.4.6 | Import the sample file | The report shows imported, double and failed rows |  |
| ☐ | 11.4.7 | Import a file with wrong columns, and an empty one | It says what is wrong and in which row |  |
| ☐ | 11.4.8 | Reports: change dates, person and source | Figures follow; cost per lead is right |  |
| ☐ | 11.4.9 | Look at the leads of one advert and export them | Only those leads |  |

## 11.5 Lead settings

Signed in as: mother admin. Start at: /admin/lead-settings/*

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.5.1 | Add, colour, reorder and delete a status | The board follows; one in use is handled clearly |  |
| ☐ | 11.5.2 | Add tags in several colours | They can be told apart | **Hand** |
| ☐ | 11.5.3 | Add a custom field of every kind, switch one off | The lead form follows |  |
| ☐ | 11.5.4 | Add a scoring rule | Scores change |  |
| ☐ | 11.5.5 | Add a currency, delete it | Deals can use it |  |
| ☐ | 11.5.6 | Lead settings: change reminders and automatic changes | Kept; explained in plain words |  |
| ☐ | 11.5.7 | Add a channel, test it, turn it off | The state is clear; secret keys are never shown again |  |
| ☐ | 11.5.8 | Message templates: write one with a variable | The preview shows it filled in |  |
| ☐ | 11.5.9 | Calling: choose a ringtone, play it, go back to the built-in one | You hear each one | **Hand** |
| ☐ | 11.5.10 | Calling: name a backup person | They ring when the first one does not answer | **Hand** |
| ☐ | 11.5.11 | Calling app: connect a phone, disconnect it | The page shows the state of each phone | **Hand** |
| ☐ | 11.5.12 | Calling app settings: upload a new version, remove it | Progress shows; the download page offers the new one |  |

## 11.6 WhatsApp and email with leads

Signed in as: mother admin. Start at: a lead

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.6.1 | Send a WhatsApp message | It arrives on the phone; sent, delivered and read show | **Hand** |
| ☐ | 11.6.2 | Answer from the phone | It appears in the lead within seconds | **Hand** |
| ☐ | 11.6.3 | Send after 24 hours | It explains that a template is needed |  |
| ☐ | 11.6.4 | Send an email from a lead, answer it | The answer is in the same conversation | **Hand** |
| ☐ | 11.6.5 | A lead comes in from a Facebook form | It is in the list with its source | **Hand** |
| ☐ | 11.6.6 | Receive a call: answer, mute, hang up | Every state of the call box is readable; the buttons do what they say |  |
| ☐ | 11.6.7 | Receive a real call | It rings, both hear each other, and the call is in the lead's history | **Hand** |
| ☐ | 11.6.8 | Receive two calls at once | Both are shown and can be answered one after the other |  |
| ☐ | 11.6.9 | Call a lead | It rings on the phone; Cancel stops it | **Hand** |
| ☐ | 11.6.10 | Answer with the microphone blocked | It says how to allow it |  |

## 11.7 Announcements, contacts, newsletter

Signed in as: mother admin. Start at: /admin/announcements

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 11.7.1 | Announce to everyone, one department, chosen people, all clients | Only those see it |  |
| ☐ | 11.7.2 | Track who read it | The numbers are right |  |
| ☐ | 11.7.3 | Contacts: open, answer and delete a message | The email program opens with the address; deleting asks first |  |
| ☐ | 11.7.4 | Newsletter: search, remove a subscriber | It asks first |  |
| ☐ | 11.7.5 | Write an email to chosen people with copy and picture | The preview matches what arrives | **Hand** |
| ☐ | 11.7.6 | Send an offer to all subscribers, on test data | It says how many will get it before sending |  |
| ☐ | 11.7.7 | Look at the emails in Gmail, Outlook and on a phone | Right logo, no broken layout, buttons work, not in spam | **Hand** |
| ☐ | 11.7.8 | Chat archive and staff chat archive: open and search | Complete and in order |  |
