# Chapter 3: Screen sizes and accessibility (automated)

Phase A: Foundations. [All chapters](../README.md) · [The same tests, manual](../manual/03-screen-sizes-and-accessibility.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 3.1 Every page at every size

Signed in as: all four areas. Start at: every page. Playwright file: `e2e/frontend/03-sizes.spec.ts`

| Mark | Test  | Steps                                                          | Must be true                                                    | Tool                        |
| :--: | ----- | -------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------- |
|  ✅  | 3.1.1 | Public pages at all 37 sizes                                   | No sideways scrolling, nothing cut off, covered or out of reach | Audit script                |
|  ✅  | 3.1.2 | Client portal at all 37 sizes                                  | The same                                                        | Audit script                |
|  ✅  | 3.1.3 | Staff portal at all 37 sizes                                   | The same                                                        | Audit script                |
|  ✅  | 3.1.4 | CMS at all 37 sizes                                            | The same                                                        | Audit script                |
|  ✅  | 3.1.5 | Everything that opens (menus, panels, dialogs) at all 37 sizes | It fits, or scrolls inside itself, and can be closed            | Playwright and audit script |
|  ✅  | 3.1.6 | Call windows and lock screen at all 37 sizes                   | The same                                                        | Audit script                |

## 3.2 Looking at real screens

Signed in as: all four areas. Start at: the most used pages. Playwright file: `e2e/frontend/03-keyboard.spec.ts`

| Mark | Test   | Steps                                                              | Must be true                            | Tool       |
| :--: | ------ | ------------------------------------------------------------------ | --------------------------------------- | ---------- |
|  ✅  | 3.2.10 | Turn the phone while a form is half filled in and a dialog is open | Nothing typed is lost; the dialog stays | Playwright |

## 3.3 Keyboard only

Signed in as: all four areas. Start at: main journeys. Playwright file: `e2e/frontend/03-keyboard.spec.ts`

|   Mark   | Test   | Steps                                                             | Must be true                                                          | Tool                                    |
| :------: | ------ | ----------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------- |
|    ✅    | 3.3.1  | Press Tab once on each area's first page                          | A visible focus ring; the order follows the page                      | Playwright                              |
|    ✅    | 3.3.2  | Go through ten CMS pages with Tab only                            | Every control can be reached, none is skipped, focus never disappears | Playwright                              |
|    ✅    | 3.3.3  | Go through the client and staff pages with Tab only               | The same                                                              | Playwright                              |
|    ✅    | 3.3.4  | Fill in and send a form with the keyboard only                    | Possible from start to end                                            | Playwright                              |
|    ✅    | 3.3.5  | Use a dropdown, a tab row, a switch and a date field by keyboard  | Enter, Space, the arrows and Escape do what is usual                  | Vitest                                  |
| ❌ F-024 | 3.3.6  | Follow the keyboard focus under the sticky top bar                | The focused control is never hidden behind the bar                    | Playwright                              |
|    ✅    | 3.3.7  | Open a menu, then press Tab past its end                          | The menu closes or keeps focus; focus does not wander behind it       | Vitest                                  |
| ❌ F-025 | 3.3.8  | Reorder a list without a mouse                                    | Possible with buttons or keys                                         | Playwright                              |
|    ✅    | 3.3.9  | Lock the screen and press Tab                                     | Focus stays inside the lock window                                    | Vitest                                  |
|    ◐     | 3.3.10 | Drag a lead on the board with the keyboard (Space, arrows, Space) | It moves and the move is saved                                        | Playwright (skips without seeded leads) |

## 3.4 Screen reader

Signed in as: all four areas. Start at: main journeys. Playwright file: `e2e/frontend/03-screenreader.spec.ts`

| Mark | Test  | Steps                                        | Must be true                                        | Tool       |
| :--: | ----- | -------------------------------------------- | --------------------------------------------------- | ---------- |
|  ◐   | 3.4.1 | Automatic accessibility check of every page  | No faults of level A or AA                          | Playwright |
|  ◐   | 3.4.8 | Check that images have a fitting description | Useful pictures are described; decoration is silent | Playwright |

## 3.5 Seeing, moving and reading differently

Signed in as: any. Start at: ten pages. Playwright file: `e2e/frontend/03-preferences.spec.ts`

|      Mark       | Test  | Steps                                              | Must be true                                                           | Tool         |
| :-------------: | ----- | -------------------------------------------------- | ---------------------------------------------------------------------- | ------------ |
|       ✅        | 3.5.1 | Zoom the browser to 200%                           | Everything can still be used; no sideways scrolling                    | Playwright   |
|       ✅        | 3.5.2 | Zoom to 400% on a laptop                           | One column, still usable                                               | Playwright   |
|       ✅        | 3.5.4 | Turn on Reduce Motion                              | Large movements stop; nothing important depends on them                | Playwright   |
|       ✅        | 3.5.5 | Turn on Increase Contrast                          | Text and edges get stronger                                            | Playwright   |
| ❌ F-026, F-027 | 3.5.8 | Measure text contrast on each page                 | 4.5 to 1 for text, 3 to 1 for large text and controls                  | Playwright   |
|       ✅        | 3.5.9 | Measure the size of everything that can be pressed | At least 24 px everywhere, about 40 px on a phone for frequent actions | Audit script |

## Left to manual testing

| Test   | What                                                               | Why a script cannot do it |
| ------ | ------------------------------------------------------------------ | ------------------------- |
| 3.2.1  | Phone 320 px (small Android or iPhone SE): sign in, use five pages | Judging comfort           |
| 3.2.2  | Phone 390 to 430 px, portrait: five pages in each area             | Judging comfort           |
| 3.2.3  | The same phone on its side                                         | Judging comfort           |
| 3.2.4  | Phone with a notch or a rounded screen, on its side                | Real phone                |
| 3.2.5  | Foldable: use a page folded, unfold it, fold it again              | Real foldable             |
| 3.2.6  | Tablet, portrait and landscape: CMS lists, a form, a chat          | Judging layout            |
| 3.2.7  | Laptop 1280 to 1536 px: ten CMS pages                              | Judging layout            |
| 3.2.8  | Ultra-wide (21:9): ten CMS pages                                   | Judging layout            |
| 3.2.9  | 4K at 100% and at 150% system scaling                              | Real 4K screen            |
| 3.2.11 | Open the phone's keyboard in a form, a chat and a dialog           | Phone keyboard            |
| 3.2.12 | Pull to refresh, swipe back, double tap on a phone                 | Real phone                |
| 3.4.2  | Read the CMS dashboard with NVDA or VoiceOver                      | Listening                 |
| 3.4.3  | Fill in a form with a screen reader                                | Listening                 |
| 3.4.4  | Open and close a dialog with a screen reader                       | Listening                 |
| 3.4.5  | Cause a notice, a chat message and an incoming call                | Listening                 |
| 3.4.6  | Read a table and its phone cards                                   | Listening                 |
| 3.4.7  | Go through the client's quotation and approve it                   | Listening                 |
| 3.5.3  | Set the system's text size to the largest on a phone               | Phone setting             |
| 3.5.6  | Turn on Windows high contrast                                      | Windows setting           |
| 3.5.7  | View five pages in greyscale                                       | Judging meaning           |
| 3.5.10 | Use the site with one thumb on a phone                             | Judging comfort           |
