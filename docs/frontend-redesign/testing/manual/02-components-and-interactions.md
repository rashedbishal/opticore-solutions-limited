# Chapter 2: Components and interactions (manual)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, automated](../automated/02-components-and-interactions.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 2.1 Buttons and links

Signed in as: mother admin. Start at: /admin/tasks, /admin/invoices

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.1.1 | Look at one button at rest, pointed at, pressed, focused by keyboard, busy and switched off | Six states that can be told apart | **Hand** |
| ☐ | 2.1.2 | Point at each icon-only button | A name appears after a moment, and it says what the button does |  |
| ☐ | 2.1.3 | Read the name of each icon-only button with a screen reader | A clear name such as "Edit invoice", never just "button" |  |
| ☐ | 2.1.4 | Press a save button twice, fast | Saved once |  |
| ☐ | 2.1.5 | Press a disabled button | Nothing happens and it looks switched off |  |
| ☐ | 2.1.6 | Count the main (blue) buttons on ten pages | At most one in each view | **Hand** |
| ☐ | 2.1.7 | Compare the last row of ten forms | Cancel first, Save last, at the right |  |

## 2.2 Text fields

Signed in as: mother admin. Start at: /admin/employees/create

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.2.1 | Press each field's label | The cursor goes into the field |  |
| ☐ | 2.2.2 | Type a very long word without spaces | It stays inside the field; the page does not widen |  |
| ☐ | 2.2.3 | Paste text with line breaks, emoji and Bangla | It is accepted or refused with a clear reason; it shows correctly after saving |  |
| ☐ | 2.2.4 | Let the browser fill in a form by itself | The filled text is readable, not black on dark or white on white | **Hand** |
| ☐ | 2.2.5 | Use the eye button in a password field | The password shows and hides; the cursor stays where it was |  |
| ☐ | 2.2.6 | Enter letters in a number field, a negative amount, and 0 | Refused or corrected, with a message that says why |  |
| ☐ | 2.2.7 | Enter a very large amount (999,999,999.99) | Shown in full with separators; it does not break the card |  |
| ☐ | 2.2.8 | Search fields: type, wait, clear | Results follow the text; clearing brings everything back |  |
| ☐ | 2.2.9 | Look at search fields beside dropdowns | Same height, in one line |  |
| ☐ | 2.2.10 | On a phone, open fields for email, phone, amount and code | The matching keyboard opens each time | **Hand** |
| ☐ | 2.2.11 | On an iPhone, press into any field | The page does not zoom in by itself | **Hand** |

## 2.3 Dropdowns

Signed in as: mother admin. Start at: /admin/leads

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.3.1 | Open a dropdown with the mouse | It swells open from its button; the chosen option is marked |  |
| ☐ | 2.3.2 | Open it with Enter, move with the arrows, choose with Enter | The choice is taken and focus is back on the button |  |
| ☐ | 2.3.3 | Type the first letters of an option | The option is found |  |
| ☐ | 2.3.4 | Press Escape, and press outside | It closes and nothing changes |  |
| ☐ | 2.3.5 | Open one near the bottom of the screen | It opens upward or scrolls; every option can be reached |  |
| ☐ | 2.3.6 | Open one with more than 30 options on a phone on its side | The list scrolls inside; the page behind does not |  |
| ☐ | 2.3.7 | Open a dropdown inside a dialog | It lies above the dialog and is readable |  |
| ☐ | 2.3.8 | Open the country code list on the registration page | All codes listed; the chosen one shows in the field |  |

## 2.4 Checkboxes, switches, tabs, dates, files

Signed in as: mother admin. Start at: several forms

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.4.1 | Press a checkbox and its text | Both change it; the tick is drawn in |  |
| ☐ | 2.4.2 | Press a switch in the client's preferences | On and off differ in place and colour; a reload keeps it |  |
| ☐ | 2.4.3 | Press each tab on ten tabbed pages | The panel changes and the chosen tab is unmistakable |  |
| ☐ | 2.4.4 | Open a date, a month and a time field and choose, with the mouse, by touch and by keyboard | The theme's own calendar opens out of the field (never the browser's), is readable, and draws back into the field; the date shows in the expected order |  |
| ☐ | 2.4.5 | Choose an end date before the start date | A clear message at the field |  |
| ☐ | 2.4.6 | Choose a file with the button | Its name and size show and it can be taken away |  |
| ☐ | 2.4.7 | Drag a file from the desktop onto an upload area | It is taken as if chosen | **Hand** |
| ☐ | 2.4.8 | Choose a file that is too large, and one of the wrong kind | Refused with the limit or the allowed kinds named |  |
| ☐ | 2.4.9 | Upload a large file on a slow line | Progress shows; leaving the page is not silent | **Hand** |
| ☐ | 2.4.10 | Pick an icon in the icon picker | Search works; the icon shows on the form; "Show more" adds icons |  |

## 2.5 Dialogs, panels and notices

Signed in as: mother admin. Start at: /admin/faqs and others

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.5.1 | Open any dialog | The page behind dims and blurs; the dialog is solid enough to read |  |
| ☐ | 2.5.2 | Close it with Escape, by pressing outside, and with its button | It closes all three ways |  |
| ☐ | 2.5.3 | Open it, then press Tab until you are round | Focus stays inside the dialog |  |
| ☐ | 2.5.4 | Close it | Focus is back on the button that opened it |  |
| ☐ | 2.5.5 | Open a dialog from a dialog | Escape closes only the top one |  |
| ☐ | 2.5.6 | Open a long dialog on a phone on its side | It scrolls and its last button can be reached |  |
| ☐ | 2.5.7 | Delete something, answer Cancel | Nothing is deleted |  |
| ☐ | 2.5.8 | Delete something, answer Delete | It disappears and a notice says so |  |
| ☐ | 2.5.9 | Press the delete button of every kind of item | Each asks first and names the item; nothing is deleted before the yes |  |
| ☐ | 2.5.10 | Save something | A green notice at the top right; a screen reader reads it; it can be closed |  |
| ☐ | 2.5.11 | Make an error happen | A red notice that says what to do; it stays until closed |  |
| ☐ | 2.5.12 | Open the notifications panel, then the call alerts panel | They open under their buttons; opening one closes the other |  |

## 2.6 Tables and lists

Signed in as: mother admin. Start at: /admin/clients, /admin/orders

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 2.6.1 | Sort, filter and search a table | The rows match; the filters show what is chosen; Reset clears them |  |
| ☐ | 2.6.2 | Go to the next page and the last page of a long list | The right rows, no doubles, and the filter is kept |  |
| ☐ | 2.6.3 | Look at the same table at 375 px | Each row is a card with its labels; nothing is missing |  |
| ☐ | 2.6.4 | Search for something that does not exist | A clear "nothing found" text, and a way to clear the search |  |
| ☐ | 2.6.5 | Open a list in an account with no data | An empty state that says what will appear and what to do |  |
| ☐ | 2.6.6 | Look at a row with a very long name and a missing value | The name wraps or can be read in full; the missing value shows a dash |  |
| ☐ | 2.6.7 | Mark several rows and use the bulk bar | The number chosen is right; the action applies to those rows only |  |
| ☐ | 2.6.8 | Drag a row or card to a new place (statuses, lead board) | It follows the pointer, drops where shown, and stays after a reload |  |
| ☐ | 2.6.9 | Do the same reorder with the keyboard or the arrow buttons | The same result without dragging |  |
| ☐ | 2.6.10 | Read a chart or figure tile and compare it with its table | The numbers agree | **Hand** |
