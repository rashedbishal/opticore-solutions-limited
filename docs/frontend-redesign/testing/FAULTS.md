# Faults found by the frontend tests

One line for each fault. A fault in the backend is also written in [BUGS.md](../../agencyos/testing/BUGS.md) and is not
mended here.

- **Weight:** 1 stops people or loses data · 2 hinders or misleads · 3 looks wrong · 4 could be better
- **State:** open · mended (waiting for a second test) · closed (tested again) · backend · decided (stays as it is)

| Fault | Test   | Weight | What happens, where, at which size and in which browser                                                                               | State  |
| ----- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| F-001 | 11.6.6 | 1      | The incoming WhatsApp call box was see-through: its text lay on the page's text, and Answer and Decline could not be seen. All sizes. | closed |
| F-002 | 7.3.14 | 2      | "The call could not start" was dark text on red with a 7 px button to close it. All sizes.                                            | closed |
| F-003 | 5.5.6  | 2      | With a dialog open when the screen locked, Tab went to the hidden dialog instead of the lock window.                                  | closed |
