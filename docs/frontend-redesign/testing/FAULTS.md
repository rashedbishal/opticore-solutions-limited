# Faults found by the frontend tests

One line for each fault. A fault in the backend is also written in [BUGS.md](../../agencyos/testing/BUGS.md) and is not
mended here.

- **Weight:** 1 stops people or loses data · 2 hinders or misleads · 3 looks wrong · 4 could be better
- **State:** open · mended (waiting for a second test) · closed (tested again) · backend · decided (stays as it is)

| Fault | Test   | Weight | What happens, where, at which size and in which browser                                                                               | State   |
| ----- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| F-001 | 11.6.6 | 1      | The incoming WhatsApp call box was see-through: its text lay on the page's text, and Answer and Decline could not be seen. All sizes. | closed  |
| F-002 | 7.3.14 | 2      | "The call could not start" was dark text on red with a 7 px button to close it. All sizes.                                            | closed  |
| F-003 | 5.5.6  | 2      | With a dialog open when the screen locked, Tab went to the hidden dialog instead of the lock window.                                  | closed  |
| F-004 | 1.3.7  | 2      | CMS menu on a phone or tablet: Escape did not close it, and after closing the keyboard was lost at the top of the page.               | closed  |
| F-005 | 1.4.2  | 2      | Staff menu on a phone: neither Escape nor pressing outside closed it.                                                                 | closed  |
| F-006 | 1.3.12 | 2      | After signing out, the browser's Back button showed the last CMS page with its contents again. Also staff and client portals.         | closed  |
| F-007 | 1.6.2  | 3      | My Workspace, dark theme: the category line under a task was too faint (4.2 to 1).                                                    | closed  |
| F-008 | 1.5.5  | 3      | Signing in to the CMS always opens the sections, not the page that was asked for. The staff portal does it right. BUG-053.            | backend |
| F-009 | 1.4.5  | 3      | Client menu on a slow phone: after Escape the keyboard sometimes did not return to the menu button.                                   | closed  |
| F-010 | 1.1.9  | 4      | CMS sidebar: the initial in the round badge was dark on blue.                                                                         | closed  |
| F-011 | 1.1.4  | 3      | CMS side panel opened too fast and suddenly, not like liquid glass (R1).                                                              | mended  |
| F-012 | –      | 2      | Scrolling the CMS stuttered: glass and text came apart, 45 of 239 frames on the agency overview (R2).                                 | mended  |
| F-013 | –      | 2      | Holding a table made the page's header see-through (R3).                                                                              | mended  |
| F-014 | –      | 3      | CMS glass did not bend, reflect, stretch and swing as glass does (R4); a bright diagonal hairline in large cards.                     | mended  |
| F-015 | 2.3.1  | 3      | Closing a dropdown splashed at its top (R5).                                                                                          | mended  |
| F-016 | –      | 3      | About 170 actions in the CMS and portals were bare text without a button shape (R6).                                                  | mended  |
| F-017 | 2.4.4  | 3      | Date, month and time fields opened the browser's own picker (R7).                                                                     | mended  |
| F-018 | 2.3.7  | 2      | In a dialog, the rims of the fields below were drawn across an open dropdown.                                                         | mended  |
| F-019 | 1.6.2  | 3      | My Workspace, light theme: each project row was a second pane with square corners over the card.                                      | mended  |
| F-020 | 1.5.10 | 2      | Some entries of the CMS side panel (security pages, Review Control) loaded the whole page again, side panel and header included.      | mended  |
| F-021 | 1.1.4  | 3      | Labels and colours beside a glass field were mirrored in its rim, which looked like dirt.                                             | mended  |
| F-022 | –      | 4      | An icon and a sentence stood above the title of every CMS page; removed as unnecessary.                                               | mended  |
| F-023 | 1.5.11 | 2      | The loading veil covered the side panel and header too, so every page change looked like a full reload.                               | mended  |
| F-024 | 3.3.6  | 2      | Keyboard focus can pass underneath the sticky CMS top bar while tabbing through the FAQ page.                                         | open    |
| F-025 | 3.3.8  | 2      | On Lead Statuses, Space and arrow keys start a drag but do not move the focused status to another row or save an order.               | open    |
| F-026 | 3.5.8  | 2      | Public Contact labels and field text are nearly white on the near-white page background (contrast ratio 1.07–1.10).                   | open    |
| F-027 | 3.5.8  | 2      | CMS Employees status chips have 4.07:1 text contrast and muted pagination text has 3.09:1 contrast.                                   | open    |
| F-028 | 4.5.1  | 2      | The new home page has no `og:image`, so social shares have no preview picture.                                                        | open    |
| F-029 | 4.5.4  | 2      | With JavaScript disabled, `/` renders an empty page instead of a message or basic content.                                            | open    |
| F-030 | 4.7.5  | 2      | The public AI chat loses its conversation when the page is reloaded.                                                                  | open    |
| F-031 | 1.1.1  | 3      | The Processing card's count is live-updated, but its icon spins continuously as if it were loading; the separate Live indicator already shows updates. | closed  |
