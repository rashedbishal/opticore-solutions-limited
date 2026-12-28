# Chapter 2: Components and interactions (automated)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, manual](../manual/02-components-and-interactions.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 2.1 Buttons and links

Signed in as: mother admin. Start at: /admin/tasks, /admin/invoices. Playwright file: `e2e/frontend/02-buttons.spec.ts`

| Mark | Test  | Steps                                                       | Must be true                                                    | Tool         |
| :--: | ----- | ----------------------------------------------------------- | --------------------------------------------------------------- | ------------ |
|  ◐   | 2.1.2 | Point at each icon-only button                              | A name appears after a moment, and it says what the button does | Playwright   |
|  ◐   | 2.1.3 | Read the name of each icon-only button with a screen reader | A clear name such as "Edit invoice", never just "button"        | Audit script |
|  ◐   | 2.1.4 | Press a save button twice, fast                             | Saved once                                                      | Playwright   |
|  ✅  | 2.1.5 | Press a disabled button                                     | Nothing happens and it looks switched off                       | Vitest       |
|  ◐   | 2.1.7 | Compare the last row of ten forms                           | Cancel first, Save last, at the right                           | Playwright   |

## 2.2 Text fields

Signed in as: mother admin. Start at: /admin/employees/create. Playwright file: `e2e/frontend/02-fields.spec.ts`

| Mark | Test  | Steps                                                     | Must be true                                                                   | Tool         |
| :--: | ----- | --------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------ |
|  ◐   | 2.2.1 | Press each field's label                                  | The cursor goes into the field                                                 | Audit script |
|  ◐   | 2.2.2 | Type a very long word without spaces                      | It stays inside the field; the page does not widen                             | Playwright   |
|  ◐   | 2.2.3 | Paste text with line breaks, emoji and Bangla             | It is accepted or refused with a clear reason; it shows correctly after saving | Playwright   |
|  ◐   | 2.2.5 | Use the eye button in a password field                    | The password shows and hides; the cursor stays where it was                    | Playwright   |
|  ✅  | 2.2.6 | Enter letters in a number field, a negative amount, and 0 | Refused or corrected, with a message that says why                             | Playwright   |
|  ◐   | 2.2.7 | Enter a very large amount (999,999,999.99)                | Shown in full with separators; it does not break the card                      | Playwright   |
|  ◐   | 2.2.8 | Search fields: type, wait, clear                          | Results follow the text; clearing brings everything back                       | Playwright   |
|  ◐   | 2.2.9 | Look at search fields beside dropdowns                    | Same height, in one line                                                       | Audit script |

## 2.3 Dropdowns

Signed in as: mother admin. Start at: /admin/leads. Playwright file: `e2e/frontend/02-dropdowns.spec.ts`

| Mark | Test  | Steps                                                       | Must be true                                                | Tool         |
| :--: | ----- | ----------------------------------------------------------- | ----------------------------------------------------------- | ------------ |
|  ☐   | 2.3.1 | Open a dropdown with the mouse                              | It swells open from its button; the chosen option is marked | Vitest       |
|  ✅  | 2.3.2 | Open it with Enter, move with the arrows, choose with Enter | The choice is taken and focus is back on the button         | Vitest       |
|  ✅  | 2.3.3 | Type the first letters of an option                         | The option is found                                         | Vitest       |
|  ✅  | 2.3.4 | Press Escape, and press outside                             | It closes and nothing changes                               | Vitest       |
|  ◐   | 2.3.5 | Open one near the bottom of the screen                      | It opens upward or scrolls; every option can be reached     | Audit script |
|  ◐   | 2.3.6 | Open one with more than 30 options on a phone on its side   | The list scrolls inside; the page behind does not           | Audit script |
|  ◐   | 2.3.7 | Open a dropdown inside a dialog                             | It lies above the dialog and is readable                    | Audit script |
|  ◐   | 2.3.8 | Open the country code list on the registration page         | All codes listed; the chosen one shows in the field         | Playwright   |

## 2.4 Checkboxes, switches, tabs, dates, files

Signed in as: mother admin. Start at: several forms. Playwright file: `e2e/frontend/02-controls.spec.ts`

| Mark | Test   | Steps                                                                        | Must be true                                                                                      | Tool         |
| :--: | ------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------ |
|  ◐   | 2.4.1  | Press a checkbox and its text                                                | Both change it; the tick is drawn in                                                              | Playwright   |
|  ◐   | 2.4.2  | Press a switch in the client's preferences                                   | On and off differ in place and colour; a reload keeps it                                          | Playwright   |
|  ◐   | 2.4.3  | Press each tab on ten tabbed pages                                           | The panel changes and the chosen tab is unmistakable                                              | Audit script |
|  ✅  | 2.4.4  | Open a date field and choose a day; Escape; a day outside the limits; typing | The theme's own calendar opens on the chosen month; the page gets the day; Escape changes nothing | Vitest       |
|  ◐   | 2.4.5  | Choose an end date before the start date                                     | A clear message at the field                                                                      | Playwright   |
|  ◐   | 2.4.6  | Choose a file with the button                                                | Its name and size show and it can be taken away                                                   | Playwright   |
|  ◐   | 2.4.8  | Choose a file that is too large, and one of the wrong kind                   | Refused with the limit or the allowed kinds named                                                 | Playwright   |
|  ◐   | 2.4.10 | Pick an icon in the icon picker                                              | Search works; the icon shows on the form; "Show more" adds icons                                  | Playwright   |

## 2.5 Dialogs, panels and notices

Signed in as: mother admin. Start at: /admin/faqs and others. Playwright file: `e2e/frontend/02-dialogs.spec.ts`

| Mark | Test   | Steps                                                          | Must be true                                                                | Tool                  |
| :--: | ------ | -------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------- |
|  ✅  | 2.5.1  | Open any dialog                                                | The page behind dims and blurs; the dialog is solid enough to read          | Playwright            |
|  ✅  | 2.5.2  | Close it with Escape, by pressing outside, and with its button | It closes all three ways                                                    | Playwright and Vitest |
|  ✅  | 2.5.3  | Open it, then press Tab until you are round                    | Focus stays inside the dialog                                               | Playwright            |
|  ✅  | 2.5.4  | Close it                                                       | Focus is back on the button that opened it                                  | Playwright            |
|  ✅  | 2.5.5  | Open a dialog from a dialog                                    | Escape closes only the top one                                              | Playwright            |
|  ✅  | 2.5.6  | Open a long dialog on a phone on its side                      | It scrolls and its last button can be reached                               | Playwright            |
|  ✅  | 2.5.7  | Delete something, answer Cancel                                | Nothing is deleted                                                          | Playwright            |
|  ✅  | 2.5.8  | Delete something, answer Delete                                | It disappears and a notice says so                                          | Playwright            |
|  ✅  | 2.5.9  | Press the delete button of every kind of item                  | Each asks first and names the item; nothing is deleted before the yes       | Audit script          |
|  ✅  | 2.5.10 | Save something                                                 | A green notice at the top right; a screen reader reads it; it can be closed | Playwright and Vitest |
|  ✅  | 2.5.11 | Make an error happen                                           | A red notice that says what to do; it stays until closed                    | Playwright            |
|  ✅  | 2.5.12 | Open the notifications panel, then the call alerts panel       | They open under their buttons; opening one closes the other                 | Playwright            |

## 2.6 Tables and lists

Signed in as: mother admin. Start at: /admin/clients, /admin/orders. Playwright file: `e2e/frontend/02-tables.spec.ts`

| Mark | Test  | Steps                                                      | Must be true                                                          | Tool       |
| :--: | ----- | ---------------------------------------------------------- | --------------------------------------------------------------------- | ---------- |
|  ✅  | 2.6.1 | Sort, filter and search a table                            | The rows match; the filters show what is chosen; Reset clears them    | Playwright |
|  ✅  | 2.6.2 | Go to the next page and the last page of a long list       | The right rows, no doubles, and the filter is kept                    | Playwright |
|  ✅  | 2.6.3 | Look at the same table at 375 px                           | Each row is a card with its labels; nothing is missing                | Playwright |
|  ✅  | 2.6.4 | Search for something that does not exist                   | A clear "nothing found" text, and a way to clear the search           | Playwright |
|  ✅  | 2.6.5 | Open a list in an account with no data                     | An empty state that says what will appear and what to do              | Playwright |
|  ✅  | 2.6.6 | Look at a row with a very long name and a missing value    | The name wraps or can be read in full; the missing value shows a dash | Playwright |
|  ✅  | 2.6.7 | Mark several rows and use the bulk bar                     | The number chosen is right; the action applies to those rows only     | Playwright |
|  ✅  | 2.6.8 | Drag a row or card to a new place (statuses, lead board)   | It follows the pointer, drops where shown, and stays after a reload   | Playwright |
|  ✅  | 2.6.9 | Do the same reorder with the keyboard or the arrow buttons | The same result without dragging                                      | Playwright |

## Left to manual testing

| Test   | What                                                                                        | Why a script cannot do it        |
| ------ | ------------------------------------------------------------------------------------------- | -------------------------------- |
| 2.1.1  | Look at one button at rest, pointed at, pressed, focused by keyboard, busy and switched off | Judging appearance               |
| 2.1.6  | Count the main (blue) buttons on ten pages                                                  | Judging emphasis                 |
| 2.2.4  | Let the browser fill in a form by itself                                                    | Browser autofill                 |
| 2.2.10 | On a phone, open fields for email, phone, amount and code                                   | Phone keyboard                   |
| 2.2.11 | On an iPhone, press into any field                                                          | Real iPhone                      |
| 2.4.7  | Drag a file from the desktop onto an upload area                                            | Dragging from the desktop        |
| 2.4.9  | Upload a large file on a slow line                                                          | Needs a slow line and a big file |
| 2.6.10 | Read a chart or figure tile and compare it with its table                                   | Comparing meaning                |
