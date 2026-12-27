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
