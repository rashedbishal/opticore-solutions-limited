# Chapter 1: Shell, theme and navigation (manual)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, automated](../automated/01-shell-theme-and-navigation.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 1.1 The glass theme

Signed in as: mother admin. Start at: /admin/dashboard

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ✅ | 1.1.1 | Open the page and wait two seconds | Cards, buttons and fields are clear glass over the moving background; no black, white or empty boxes; the Processing icon stays still |  |
| ✅ | 1.1.2 | Watch the background for ten seconds | The light waves drift slowly and evenly, with no jump when they repeat | **Hand** |
| ✅ | 1.1.3 | Move the pointer slowly over a card and a button | The light follows the pointer; the piece leans a little and settles | **Hand** |
| ☐ | 1.1.4 | Press and hold a button, then let go | It squashes at once, lights up under the pointer and springs back | **Hand** |
| ☐ | 1.1.5 | Press a button, drag off it, let go | It stretches like rubber, returns, and nothing is carried out |  |
| ☐ | 1.1.6 | Press a button quickly ten times | One action each time it should act; the glass never sticks in the pressed shape |  |
| ☐ | 1.1.7 | Look at text standing on every kind of glass (card, table, field, chip, button) | Every word is easy to read; nothing from behind shows through the letters | **Hand** |
| ☐ | 1.1.8 | Scroll a long table quickly up and down | Glass and content move together; no trailing edges or late pieces | **Hand** |
| ☐ | 1.1.9 | Turn off WebGL in the browser and reload | Same layout with plain frosted glass; blue and red buttons keep their colour and white text |  |
| ☐ | 1.1.10 | Leave the page open for 30 minutes, then use it | Still smooth; nothing turned black or disappeared | **Hand** |
| ☐ | 1.1.11 | Switch to another tab for five minutes and come back | The glass is there at once, without a reload | **Hand** |

## 1.2 Brand, type and icons

Signed in as: any. Start at: several pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 1.2.1 | Look at the logo in the sidebar, on the sign-in pages, in the client portal header and footer | The right logo, spelled correctly, sharp, never stretched | **Hand** |
| ☐ | 1.2.2 | Look at the browser tab on the website, CMS, staff and client pages | The Opticore icon and a title that names the page |  |
| ☐ | 1.2.3 | Compare headings, labels and numbers across five pages | All in SF Pro, with the same sizes for the same kind of text |  |
| ☐ | 1.2.4 | Look at colours of main buttons, links and chosen items | The brand blue everywhere; red only for deleting, ending or refusing | **Hand** |
| ☐ | 1.2.5 | Look at the icons on ten pages | One style and weight; the same action has the same icon everywhere | **Hand** |
| ☐ | 1.2.6 | Read the Bangla text on a Mushak invoice and in a name field | Letters join correctly; no empty boxes | **Hand** |

## 1.3 CMS sidebar and top bar

Signed in as: mother admin. Start at: /admin

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 1.3.1 | Open /admin | One card for each section you may use; each opens its own page |  |
| ☐ | 1.3.2 | Open a section from its card | Its modules are listed; modules not built yet are grey and cannot be pressed |  |
| ☐ | 1.3.3 | Press each link in the sidebar of each section | The right page opens and that link is marked as the current one |  |
| ☐ | 1.3.4 | Close and reopen the sidebar with its button | It folds into the button and back; the page takes the free space; the choice is remembered after a reload |  |
| ☐ | 1.3.5 | Open the Leads group in the sidebar, then reload | The group opens and shows its links; the current page's group is open |  |
| ☐ | 1.3.6 | On a phone, open the menu, choose a page | The menu covers the page, closes after the choice and the page opens |  |
| ☐ | 1.3.7 | On a phone, open the menu, press outside it, and again with Escape | It closes both ways and focus returns to the menu button |  |
| ☐ | 1.3.8 | Turn a tablet from portrait to landscape with the menu open | The menu adapts; no dark layer is left on the page |  |
| ☐ | 1.3.9 | Use every breadcrumb on a deep page (an invoice, a lead, an employee) | Each step opens the right page |  |
| ☐ | 1.3.10 | Scroll down a long page | The top bar stays; content fades under it and its buttons stay readable |  |
| ☐ | 1.3.11 | Press "Back to sections" | The section cards open |  |
| ☐ | 1.3.12 | Press Sign Out | You are signed out; the browser's Back button does not show the CMS again |  |

## 1.4 Staff and client frames

Signed in as: staff, client. Start at: /staff, /dashboard

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 1.4.1 | Staff, laptop: press every item in the side panel | Each page opens, the header names it and the blue pill moves onto its item |  |
| ☐ | 1.4.2 | Staff, phone: open the menu button | The panel opens over the page, closes after a choice, by pressing outside and with Escape |  |
| ☐ | 1.4.3 | Client, laptop: press each item in the side panel | Each page opens and the brand pill moves onto its item; the website links open |  |
| ☐ | 1.4.4 | Client, 768 to 1023 px wide: open the menu | The menu button is shown and the panel's logo is not crushed |  |
| ☐ | 1.4.5 | Client, phone: open the menu, choose, press outside, Escape | It closes each time; after Escape focus is back on the button |  |
| ☐ | 1.4.6 | Website (signed in): press every footer link | Each opens a real page; social links open the right profile in a new tab |  |
| ☐ | 1.4.7 | Client: open a short page on a very tall screen | The portal fills the screen, with no strip under the page |  |

## 1.5 Moving between pages

Signed in as: any. Start at: several pages

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 1.5.1 | Go from one page to another in the CMS | A short loading sign if it takes time; the new page starts at the top |  |
| ☐ | 1.5.2 | Go to a page, scroll, open a detail, press Back | The list returns to the same place with the same filters |  |
| ☐ | 1.5.3 | Copy the address of a filtered list into a new tab | The same filtered list opens |  |
| ☐ | 1.5.4 | Reload each main page | It opens again without an error or a flash of another layout |  |
| ☐ | 1.5.5 | Open a CMS page while signed out | The sign-in page opens, and after signing in you reach the page you asked for |  |
| ☐ | 1.5.6 | Open a page your role may not see by typing its address | A clear "not allowed" page inside the CMS, with a way back |  |
| ☐ | 1.5.7 | Open three pages quickly one after another | Only the last one is shown; no old content appears later |  |
| ☐ | 1.5.8 | Open a page with a slow connection | The loading sign appears and buttons do not act twice |  |
| ☐ | 1.5.9 | Press a link with the middle mouse button or Ctrl | It opens in a new tab |  |
| ☐ | 1.5.10 | Press every link in the side panel, one after another | Only the page changes; the side panel and header stay still, without a flash |  |
| ☐ | 1.5.11 | Open a page that takes a moment, then go back to the sections | Only the page part is veiled; the side panel and header stay clear; the panel folds into its button |  |

## 1.6 Light and dark

Signed in as: client, visitor. Start at: /old-web, /dashboard

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 1.6.1 | Switch the theme in the menu | The whole page changes at once; the choice stays after a reload |  |
| ☐ | 1.6.2 | Read every client page in the dark theme | All text is readable; chosen tabs and main buttons are clearly blue |  |
| ☐ | 1.6.3 | Open dropdowns, dialogs and the chat in the dark theme | They are dark too, with readable text |  |
| ☐ | 1.6.4 | Set the computer to dark and open the CMS | The CMS stays light, including its date pickers |  |
