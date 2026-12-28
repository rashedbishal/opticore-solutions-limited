# Start of every session (binding)

The project lead's order, 2026-12-28. Every session and every AI reads this page first and follows it without being
asked again. The numbers below are kept current: update them at the end of every session and whenever a pass
changes them.

## 1. Open the session with a choice

Read the status below (and [PROGRESS.md](PROGRESS.md) for detail), then ask the project lead, as a multiple-choice
question, which work this session is for. Give each option with its numbers, so the choice is informed:

- **Manual testing** (the next unmarked test, how many are left, the estimated time left)
- **Automated testing** (the next chapter to write, how many tests are left)
- **Bug fixing** (open frontend faults, faults mended but not yet tested again, backend bugs for the backend developer)
- **Development / design** (open findings and requests from the tracker)
- anything else the project lead names

Recommend one option and say why (for example: "chapter 2's automated tests are done, so its manual run can start").
Throughout the session, offer choices as multiple-choice questions where a decision is the project lead's, with the
recommended one first.

## 2. Testing mode

When the session is manual testing, follow "Running the manual tests" in [testing/README.md](testing/README.md):

- Guide one test at a time: account, exact address, screen size and browser, numbered steps in plain words, what the
  person should see. Prepare what can be prepared; wait for what they saw; ask one question when unclear.
- Mark the result in the manual chapter **at once** (✅ passed, ❌ failed with its fault number). Never mark what the
  person did not confirm.
- A failure goes into [testing/FAULTS.md](testing/FAULTS.md), is fixed (backend faults into
  `docs/agencyos/testing/BUGS.md`), and the test is run again until it passes.
- **Every response ends with the progress**, from the documents, not from memory:
  `Manual: X of 733 passed (chapter N: a of b; section n.m: c of d) · failed and open: f · fixed, to test again: g`
- At the end of the session: `node e2e/audit/test-progress.mjs`, update the status below and the session list in the
  testing README, commit.

## 3. Status (updated 2026-12-28, evening)

| Area                                          |                                                   Done | Total |                                                                                                 Left | Estimate left                                                                                                       | Next                                                                           |
| --------------------------------------------- | -----------------------------------------------------: | ----: | ---------------------------------------------------------------------------------------------------: | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Manual tests passed                           |                                                      0 |   733 |                                                                                                  733 | about 55 hours of sessions (about 4 to 5 minutes a test with guiding and retests; measure after the first sessions) | 1.1.1                                                                          |
| Automated tests passing                       |                                                     97 |   585 |                                                                                                  488 | about 12 to 18 hours of writing                                                                                     | finish chapter 4                                                               |
| Hand-only tests (no automation possible)      |                                                      0 |   148 |                                                                                                  148 | part of the manual hours                                                                                            | each chapter's hand-only list is being challenged as its automation is written |
| Frontend faults                               |                                               9 closed |    30 |                                              13 mended, waiting for a second test; 7 open; 1 backend | retested inside the manual run                                                                                      | [testing/FAULTS.md](testing/FAULTS.md)                                         |
| Backend bugs open (for the backend developer) |                                          51 dealt with |    54 |                                                                         3: BUG-052, BUG-053, BUG-054 | not frontend work                                                                                                   | `docs/agencyos/testing/BUGS.md`                                                |
| Design and layout work                        | all stages done (CMS, staff, client, public, 37 sizes) |       | small findings: small tap targets on the offer page, no main heading on `/admin/leads/notifications` | under an hour                                                                                                       | [PROGRESS.md](PROGRESS.md)                                                     |

Order of chapters whose automated tests pass, so their manual run may start: chapter 1.

How the estimates are made: manual hours = tests left x minutes per test measured in the last sessions (4.5 minutes
until measured); automated hours = tests left / tests written per hour in the last chapter. Correct both after every
session.
