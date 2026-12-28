# Chapter 1: Shell, theme and navigation (automated)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, manual](../manual/01-shell-theme-and-navigation.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 1.1 The glass theme

Signed in as: mother admin. Start at: /admin/dashboard. Playwright file: `e2e/frontend/01-theme.spec.ts`, and `01-theme-without-webgl.spec.ts` for 1.1.9

| Mark | Test  | Steps                                    | Must be true                                                                                                        | Tool       |
| :--: | ----- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------- |
|  ✅  | 1.1.1 | Open the page and wait two seconds       | Cards, buttons and fields are clear glass over the moving background; no black, white or empty boxes                | Playwright |
|  ✅  | 1.1.5 | Press a button, drag off it, let go      | It returns to its place, nothing is carried out, and it still works (the rubber movement itself is judged in 1.1.4) | Playwright |
|  ✅  | 1.1.6 | Press a button quickly ten times         | One action each time it should act; the glass never sticks in the pressed shape                                     | Playwright |
|  ✅  | 1.1.9 | Turn off WebGL in the browser and reload | Same layout with plain frosted glass; blue and red buttons keep their colour and white text                         | Playwright |

## 1.2 Brand, type and icons

Signed in as: any. Start at: several pages. Playwright file: `e2e/frontend/01-brand.spec.ts`

| Mark | Test  | Steps                                                               | Must be true                                                 | Tool       |
| :--: | ----- | ------------------------------------------------------------------- | ------------------------------------------------------------ | ---------- |
|  ✅  | 1.2.2 | Look at the browser tab on the website, CMS, staff and client pages | The Opticore icon and a title that names the page            | Playwright |
|  ✅  | 1.2.3 | Compare headings, labels and numbers across five pages              | All in SF Pro, with the same sizes for the same kind of text | Playwright |

## 1.3 CMS sidebar and top bar

Signed in as: mother admin. Start at: /admin. Playwright file: `e2e/frontend/01-cms-shell.spec.ts`

| Mark | Test   | Steps                                                                 | Must be true                                                                                              | Tool       |
| :--: | ------ | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------- |
|  ✅  | 1.3.1  | Open /admin                                                           | One card for each section you may use; each opens its own page                                            | Playwright |
|  ✅  | 1.3.2  | Open a section from its card                                          | Its modules are listed; modules not built yet are grey and cannot be pressed                              | Playwright |
|  ✅  | 1.3.3  | Press each link in the sidebar of each section                        | The right page opens and that link is marked as the current one                                           | Playwright |
|  ✅  | 1.3.4  | Close and reopen the sidebar with its button                          | It folds into the button and back; the page takes the free space; the choice is remembered after a reload | Playwright |
|  ✅  | 1.3.5  | Open the Leads group in the sidebar, then reload                      | The group opens and shows its links; the current page's group is open                                     | Playwright |
|  ✅  | 1.3.6  | On a phone, open the menu, choose a page                              | The menu covers the page, closes after the choice and the page opens                                      | Playwright |
|  ✅  | 1.3.7  | On a phone, open the menu, press outside it, and again with Escape    | It closes both ways and focus returns to the menu button                                                  | Playwright |
|  ✅  | 1.3.8  | Turn a tablet from portrait to landscape with the menu open           | The menu adapts; no dark layer is left on the page                                                        | Playwright |
|  ✅  | 1.3.9  | Use every breadcrumb on a deep page (an invoice, a lead, an employee) | Each step opens the right page                                                                            | Playwright |
|  ✅  | 1.3.10 | Scroll down a long page                                               | The top bar stays; content fades under it and its buttons stay readable                                   | Playwright |
|  ✅  | 1.3.11 | Press "Back to sections"                                              | The section cards open                                                                                    | Playwright |
|  ✅  | 1.3.12 | Press Sign Out                                                        | You are signed out; the browser's Back button does not show the CMS again                                 | Playwright |

## 1.4 Staff and client frames

Signed in as: staff, client. Start at: /staff, /dashboard. Playwright file: `e2e/frontend/01-portal-shell.spec.ts`

| Mark | Test  | Steps                                                 | Must be true                                                                             | Tool       |
| :--: | ----- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------- |
|  ✅  | 1.4.1 | Staff, laptop: press every item in the side panel     | Each page opens, the header names it and the blue pill moves onto its item               | Playwright |
|  ✅  | 1.4.2 | Staff, phone: open the menu button                    | The panel opens over the page, closes after a choice, by pressing outside and with Escape | Playwright |
|  ✅  | 1.4.3 | Client, laptop: press each item in the side panel                | Each page opens and the brand pill moves onto its item; the website links open            | Playwright |
|  ✅  | 1.4.4 | Client, 768 to 1023 px wide: open the menu       | The menu button is shown and the panel's logo is not crushed                                     | Playwright |
|  ✅  | 1.4.5 | Client, phone: open the menu, choose, press outside, Escape | It closes each time; after Escape focus is back on the button                                            | Playwright |
|  ✅  | 1.4.6 | Website (signed in): press every footer link                       | Each opens a real page; social links open the right profile in a new tab                 | Playwright |
|  ✅  | 1.4.7 | Client: open a short page on a very tall screen       | The portal fills the screen, with no strip under the page                         | Playwright |

## 1.5 Moving between pages

Signed in as: any. Start at: several pages. Playwright file: `e2e/frontend/01-navigation.spec.ts`

|   Mark   | Test  | Steps                                                   | Must be true                                                                  | Tool       |
| :------: | ----- | ------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- |
|    ✅    | 1.5.1 | Go from one page to another in the CMS                  | A short loading sign if it takes time; the new page starts at the top         | Playwright |
|    ✅    | 1.5.2 | Go to a page, scroll, open a detail, press Back         | The list returns to the same place with the same filters                      | Playwright |
|    ✅    | 1.5.3 | Copy the address of a filtered list into a new tab      | The same filtered list opens                                                  | Playwright |
|    ✅    | 1.5.4 | Reload each main page                                   | It opens again without an error or a flash of another layout                  | Playwright |
| ❌ F-008 | 1.5.5 | Open a CMS page while signed out                        | The sign-in page opens, and after signing in you reach the page you asked for | Playwright |
|    ✅    | 1.5.6 | Open a page your role may not see by typing its address | A clear "not allowed" page inside the CMS, with a way back                    | Playwright |
|    ✅    | 1.5.7 | Open three pages quickly one after another              | Only the last one is shown; no old content appears later                      | Playwright |
|    ✅    | 1.5.8 | Open a page with a slow connection                      | The loading sign appears and buttons do not act twice                         | Playwright |
|    ✅    | 1.5.9 | Press a link with the middle mouse button or Ctrl       | It opens in a new tab                                                         | Playwright |
|    ✅    | 1.5.10 | Press every link in the side panel, one after another | Only the page changes; the side panel, header and background are never built again | Playwright |
|    ✅    | 1.5.11 | Open a page that takes two seconds, then go back to the sections | Only the page part is veiled; the side panel and header stay clear; the panel folds into its button | Playwright |

## 1.6 Light and dark

Signed in as: client, visitor. Start at: /old-web, /dashboard. Playwright file: `e2e/frontend/01-themes.spec.ts`

| Mark | Test  | Steps                                                  | Must be true                                                        | Tool       |
| :--: | ----- | ------------------------------------------------------ | ------------------------------------------------------------------- | ---------- |
|  ✅  | 1.6.1 | Switch the theme in the menu                           | The whole page changes at once; the choice stays after a reload     | Playwright |
|  ✅  | 1.6.2 | Read every client page in the dark theme               | All text is readable; chosen tabs and main buttons are clearly blue | Playwright |
|  ✅  | 1.6.3 | Open dropdowns, dialogs and the chat in the dark theme | They are dark too, with readable text                               | Playwright |
|  ✅  | 1.6.4 | Set the computer to dark and open the CMS              | The CMS stays light, including its date pickers                     | Playwright |

## Left to manual testing

| Test   | What                                                                                          | Why a script cannot do it   |
| ------ | --------------------------------------------------------------------------------------------- | --------------------------- |
| 1.1.2  | Watch the background for ten seconds                                                          | Judging movement            |
| 1.1.3  | Move the pointer slowly over a card and a button                                              | Judging movement            |
| 1.1.4  | Press and hold a button, then let go                                                          | Judging movement            |
| 1.1.7  | Look at text standing on every kind of glass (card, table, field, chip, button)               | Judging legibility          |
| 1.1.8  | Scroll a long table quickly up and down                                                       | Judging movement            |
| 1.1.10 | Leave the page open for 30 minutes, then use it                                               | Takes time and an eye       |
| 1.1.11 | Switch to another tab for five minutes and come back                                          | Needs a real browser window |
| 1.2.1  | Look at the logo in the sidebar, on the sign-in pages, in the client portal header and footer | Judging sharpness           |
| 1.2.4  | Look at colours of main buttons, links and chosen items                                       | Judging colour              |
| 1.2.5  | Look at the icons on ten pages                                                                | Judging consistency         |
| 1.2.6  | Read the Bangla text on a Mushak invoice and in a name field                                  | Reading Bangla              |
