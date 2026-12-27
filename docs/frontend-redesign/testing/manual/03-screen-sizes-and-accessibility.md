# Chapter 3: Screen sizes and accessibility (manual)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, automated](../automated/03-screen-sizes-and-accessibility.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 3.1 Every page at every size

Signed in as: all four areas. Start at: every page

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 3.1.1 | Public pages at all 37 sizes | No sideways scrolling, nothing cut off, covered or out of reach |  |
| ☐ | 3.1.2 | Client portal at all 37 sizes | The same |  |
| ☐ | 3.1.3 | Staff portal at all 37 sizes | The same |  |
| ☐ | 3.1.4 | CMS at all 37 sizes | The same |  |
| ☐ | 3.1.5 | Everything that opens (menus, panels, dialogs) at all 37 sizes | It fits, or scrolls inside itself, and can be closed |  |
| ☐ | 3.1.6 | Call windows and lock screen at all 37 sizes | The same |  |

## 3.2 Looking at real screens

Signed in as: all four areas. Start at: the most used pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 3.2.1 | Phone 320 px (small Android or iPhone SE): sign in, use five pages | Nothing feels cramped; the main action is easy to find | **Hand** |
| ☐ | 3.2.2 | Phone 390 to 430 px, portrait: five pages in each area | Good use of the space; text is comfortable to read | **Hand** |
| ☐ | 3.2.3 | The same phone on its side | Headers do not take half the screen; dialogs can be used | **Hand** |
| ☐ | 3.2.4 | Phone with a notch or a rounded screen, on its side | Nothing hides under the notch or the home bar | **Hand** |
| ☐ | 3.2.5 | Foldable: use a page folded, unfold it, fold it again | The page adapts at once; what was typed is still there | **Hand** |
| ☐ | 3.2.6 | Tablet, portrait and landscape: CMS lists, a form, a chat | Layouts change sensibly; nothing is stretched | **Hand** |
| ☐ | 3.2.7 | Laptop 1280 to 1536 px: ten CMS pages | Tables fit; no lonely single words or wasted areas | **Hand** |
| ☐ | 3.2.8 | Ultra-wide (21:9): ten CMS pages | Lines of text stay readable; content is not spread across the desk | **Hand** |
| ☐ | 3.2.9 | 4K at 100% and at 150% system scaling | Everything is sharp and large enough to press | **Hand** |
| ☐ | 3.2.10 | Turn the phone while a form is half filled in and a dialog is open | Nothing typed is lost; the dialog stays |  |
| ☐ | 3.2.11 | Open the phone's keyboard in a form, a chat and a dialog | The field you type in and the send or save button stay visible | **Hand** |
| ☐ | 3.2.12 | Pull to refresh, swipe back, double tap on a phone | The page behaves as phone users expect; nothing opens by accident | **Hand** |

## 3.3 Keyboard only

Signed in as: all four areas. Start at: main journeys

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 3.3.1 | Press Tab once on each area's first page | A visible focus ring; the order follows the page |  |
| ☐ | 3.3.2 | Go through ten CMS pages with Tab only | Every control can be reached, none is skipped, focus never disappears |  |
| ☐ | 3.3.3 | Go through the client and staff pages with Tab only | The same |  |
| ☐ | 3.3.4 | Fill in and send a form with the keyboard only | Possible from start to end |  |
| ☐ | 3.3.5 | Use a dropdown, a tab row, a switch and a date field by keyboard | Enter, Space, the arrows and Escape do what is usual |  |
| ☐ | 3.3.6 | Follow the keyboard focus under the sticky top bar | The focused control is never hidden behind the bar |  |
| ☐ | 3.3.7 | Open a menu, then press Tab past its end | The menu closes or keeps focus; focus does not wander behind it |  |
| ☐ | 3.3.8 | Reorder a list without a mouse | Possible with buttons or keys |  |
| ☐ | 3.3.9 | Lock the screen and press Tab | Focus stays inside the lock window |  |
| ☐ | 3.3.10 | Drag a lead on the board with the keyboard (Space, arrows, Space) | It moves and the move is saved |  |

## 3.4 Screen reader

Signed in as: all four areas. Start at: main journeys

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 3.4.1 | Automatic accessibility check of every page | No faults of level A or AA |  |
| ☐ | 3.4.2 | Read the CMS dashboard with NVDA or VoiceOver | Headings come in a sensible order; figures are read with their labels | **Hand** |
| ☐ | 3.4.3 | Fill in a form with a screen reader | Each field's name, whether it is required, and its error are read | **Hand** |
| ☐ | 3.4.4 | Open and close a dialog with a screen reader | Its name is read; the page behind is not read | **Hand** |
| ☐ | 3.4.5 | Cause a notice, a chat message and an incoming call | Each is announced once, without moving your place | **Hand** |
| ☐ | 3.4.6 | Read a table and its phone cards | Each value is read with its column name | **Hand** |
| ☐ | 3.4.7 | Go through the client's quotation and approve it | The whole decision can be made without seeing the screen | **Hand** |
| ☐ | 3.4.8 | Check that images have a fitting description | Useful pictures are described; decoration is silent |  |

## 3.5 Seeing, moving and reading differently

Signed in as: any. Start at: ten pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 3.5.1 | Zoom the browser to 200% | Everything can still be used; no sideways scrolling |  |
| ☐ | 3.5.2 | Zoom to 400% on a laptop | One column, still usable |  |
| ☐ | 3.5.3 | Set the system's text size to the largest on a phone | Text grows and is not cut off | **Hand** |
| ☐ | 3.5.4 | Turn on Reduce Motion | Large movements stop; nothing important depends on them |  |
| ☐ | 3.5.5 | Turn on Increase Contrast | Text and edges get stronger |  |
| ☐ | 3.5.6 | Turn on Windows high contrast | Buttons, fields and focus can still be seen | **Hand** |
| ☐ | 3.5.7 | View five pages in greyscale | Status, errors and chosen items can still be told apart | **Hand** |
| ☐ | 3.5.8 | Measure text contrast on each page | 4.5 to 1 for text, 3 to 1 for large text and controls |  |
| ☐ | 3.5.9 | Measure the size of everything that can be pressed | At least 24 px everywhere, about 40 px on a phone for frequent actions |  |
| ☐ | 3.5.10 | Use the site with one thumb on a phone | Frequent actions are within reach and apart from destructive ones | **Hand** |
