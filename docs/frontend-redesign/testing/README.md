# Frontend tests

Two sets of documents with the same numbers. Test 6.3.2 is the same test in both.

- **Manual** (`manual/`): everything a person can see, press or do in the frontend. This is the complete list.
- **Automated** (`automated/`): the part of that list a script can check, and with which tool. What a script cannot
  judge is listed at the end of each chapter with the reason, and is marked **Hand** in the manual chapter.

A number is chapter.section.test. New tests go at the end of their section, in both documents; numbers are never reused.
The backend has its own test run in [docs/agencyos/testing](../../agencyos/testing/STATUS.md).

## Progress: manual

<!-- manual -->

| Phase | Chapter                                                                                                           |   Tests | Hand only | Not run | Passed | Failed | Waiting |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ------: | --------: | ------: | -----: | -----: | ------: |
| A     | [1. Shell, theme and navigation](manual/01-shell-theme-and-navigation.md)                                         |      51 |        11 |      51 |      0 |      0 |       0 |
| A     | [2. Components and interactions](manual/02-components-and-interactions.md)                                        |      58 |         8 |      58 |      0 |      0 |       0 |
| A     | [3. Screen sizes and accessibility](manual/03-screen-sizes-and-accessibility.md)                                  |      46 |        21 |      46 |      0 |      0 |       0 |
| B     | [4. Public website](manual/04-public-website.md)                                                                  |      47 |        18 |      47 |      0 |      0 |       0 |
| B     | [5. Sign-in, accounts and security](manual/05-sign-in-accounts-and-security.md)                                   |      55 |         8 |      55 |      0 |      0 |       0 |
| C     | [6. Client portal](manual/06-client-portal.md)                                                                    |      63 |        10 |      63 |      0 |      0 |       0 |
| C     | [7. Staff portal](manual/07-staff-portal.md)                                                                      |      64 |         7 |      64 |      0 |      0 |       0 |
| D     | [8. CMS: overview, governance and intelligence](manual/08-cms-overview-governance-and-intelligence.md)            |      48 |         5 |      48 |      0 |      0 |       0 |
| D     | [9. CMS: people](manual/09-cms-people.md)                                                                         |      57 |         5 |      57 |      0 |      0 |       0 |
| D     | [10. CMS: production and clients](manual/10-cms-production-and-clients.md)                                        |      60 |         3 |      60 |      0 |      0 |       0 |
| D     | [11. CMS: communication and leads](manual/11-cms-communication-and-leads.md)                                      |      69 |        17 |      69 |      0 |      0 |       0 |
| D     | [12. CMS: website and money](manual/12-cms-website-and-money.md)                                                  |      52 |         4 |      52 |      0 |      0 |       0 |
| E     | [13. Whole journeys and live updates between people](manual/13-whole-journeys-and-live-updates-between-people.md) |      27 |        10 |      27 |      0 |      0 |       0 |
| E     | [14. Browsers, speed, faults and paper](manual/14-browsers-speed-faults-and-paper.md)                             |      36 |        21 |      36 |      0 |      0 |       0 |
|       | **All**                                                                                                           | **733** |   **148** | **733** |  **0** |  **0** |   **0** |

<!-- /manual -->

## Progress: automated

<!-- automated -->

| Phase | Chapter                                                                                                              |   Tests | To write | Partly | Passing | Failing |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ------: | -------: | -----: | ------: | ------: |
| A     | [1. Shell, theme and navigation](automated/01-shell-theme-and-navigation.md)                                         |      40 |        0 |      0 |      39 |       1 |
| A     | [2. Components and interactions](automated/02-components-and-interactions.md)                                        |      50 |        1 |     22 |      27 |       0 |
| A     | [3. Screen sizes and accessibility](automated/03-screen-sizes-and-accessibility.md)                                  |      25 |        0 |      3 |      19 |       3 |
| B     | [4. Public website](automated/04-public-website.md)                                                                  |      29 |       24 |      5 |       0 |       0 |
| B     | [5. Sign-in, accounts and security](automated/05-sign-in-accounts-and-security.md)                                   |      47 |       39 |      6 |       2 |       0 |
| C     | [6. Client portal](automated/06-client-portal.md)                                                                    |      53 |       39 |     14 |       0 |       0 |
| C     | [7. Staff portal](automated/07-staff-portal.md)                                                                      |      57 |       48 |      7 |       2 |       0 |
| D     | [8. CMS: overview, governance and intelligence](automated/08-cms-overview-governance-and-intelligence.md)            |      43 |       42 |      1 |       0 |       0 |
| D     | [9. CMS: people](automated/09-cms-people.md)                                                                         |      52 |       51 |      1 |       0 |       0 |
| D     | [10. CMS: production and clients](automated/10-cms-production-and-clients.md)                                        |      57 |       53 |      4 |       0 |       0 |
| D     | [11. CMS: communication and leads](automated/11-cms-communication-and-leads.md)                                      |      52 |       46 |      3 |       3 |       0 |
| D     | [12. CMS: website and money](automated/12-cms-website-and-money.md)                                                  |      48 |       38 |     10 |       0 |       0 |
| E     | [13. Whole journeys and live updates between people](automated/13-whole-journeys-and-live-updates-between-people.md) |      17 |       17 |      0 |       0 |       0 |
| E     | [14. Browsers, speed, faults and paper](automated/14-browsers-speed-faults-and-paper.md)                             |      15 |       13 |      0 |       2 |       0 |
|       | **All**                                                                                                              | **585** |  **411** | **76** |  **94** |   **4** |

<!-- /automated -->

The tables are written by `node e2e/audit/test-progress.mjs`. Run it after marking tests. It also reports a test that is
in one document but not in the other, and a failed test without a fault number.

## Running the manual tests

### The procedure (binding: the project lead's order, 2026-12-28)

Every session and every AI follows this without being asked again.

1. **Every manual test is run by hand, every one**, also the ones the automated tests already cover. The automated
   pass does not replace the manual one; it comes first, so the manual run finds fewer faults.
2. **The AI guides the project lead through each test, one at a time, interactively.** For each test it gives:
   which account to sign in with, which page to open (the exact address), which screen size and browser, then numbered
   steps in plain words, and what the person should see. It prepares whatever it can itself (data, sizes, the
   address), then waits for what the person saw. When the answer is unclear it asks one question.
3. **Each test ends Passed or Failed.** The AI marks it in the manual chapter at once (✅ or ❌), with no mark the
   person did not confirm.
4. **A failed test is fixed and run again until it passes.** The AI writes the fault in [FAULTS.md](FAULTS.md) (its
   number behind the ❌), fixes it (frontend; a backend fault goes to `docs/agencyos/testing/BUGS.md` for the backend
   developer), then guides the same test again, and the other tests of that section that the fix could touch.
5. **The goal is every test passed.** A chapter is done only when all its tests are ✅.
6. **Order:** a chapter's manual run starts once its automated tests pass. Chapters whose automated tests are still
   being written wait; the others need not.
7. At the end of each session: run `node e2e/audit/test-progress.mjs`, fill in the session list below, commit.

**The person or AI that runs a session is the QA lead**, not a clicker of steps. That means:

- Test as the person who uses the page. The steps are the least to do. Look around: what else could that person try?
- Try to break it: too much, too little, twice, backwards, in the middle, with a bad connection.
- "It works" is not enough. Is it clear, quick, calm and good-looking? If you hesitated, a user will be lost. Note it.
- Never explain a fault away and never mark something you did not see yourself.
- Do not mend while testing. Note the fault, go on, mend afterwards, then run that test again and its section once.

One session is one or two sections, about an hour:

1. Choose the next section with ☐ in the lowest phase. When time is short, do the **Hand** tests first.
2. Prepare: the account, the page, the browser and the screen size. Write them in the session list below.
3. Do each step, compare with "You should see", and mark it at once.
4. For ❌ write a line in [FAULTS.md](FAULTS.md) and put its number behind the mark.
5. At the end run the progress script and commit the documents.

An AI that leads a session with a person: name one test at a time in plain words, wait for what the person saw, ask one
question when the answer is not clear, mark it, go on. The AI does the preparing, the marking and the writing.

### Where and with what

| Need            | Use                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Place           | A local copy with the fake data ([how](../../../e2e/audit/README.md)). Never the live site for tests that change things |
| Accounts        | `audit-admin@`, `audit-staff@` and `audit-client@example.test`; more people are in the same data                        |
| Sizes           | At least 375x667, 844x390, 820x1180, 1440x900 and one very wide screen; the full list is `e2e/audit/sizes.mjs`          |
| Browsers        | Chrome for everything; the others in chapter 14                                                                         |
| Real things     | An iPhone, an Android phone, a headset, a WhatsApp number, a mailbox, a printer                                         |
| Dangerous tests | Restore, Clear all, Emergency controls, sending to all subscribers: only on the test copy                               |

### Sessions

| Date | Who | Sections | Browser and device | Passed | Failed |
| ---- | --- | -------- | ------------------ | ------ | ------ |

## Writing the automated tests

- Chapter by chapter, in the order of the phases. A chapter is done when every line is ✅ or has a fault number.
- **Playwright** (`e2e/frontend/`): journeys and pages in a real browser. The file is named above each table. Put the
  test number first in the title: `test('6.3.2 the client can decline a quotation', …)`.
- **Vitest** (`resources/js/__tests__/`): one component and its states, without a server.
- **Audit scripts** (`e2e/audit/`): the same check on every page and every size.
- Find things as a person does, by role and name. Each test makes the data it needs and does not depend on another.
- Use the test databases only. Never call the real WhatsApp, payment, email or Google: answer for them in the test.
- Run them with `npm run test:frontend` (one chapter: `npx playwright test --project=frontend 01-`). They need the app on
  port 8000 with the fake data and `AUDIT_PASSWORD` in `.env`. Use a fresh `npm run build` with `public/hot` moved aside;
  on the Vite server many tests run out of time. Sign-ins are kept in `e2e/frontend/.sessions`. A CMS account may sign in
  8 times an hour, so only tests about signing in or out may do it.
- A known backend fault keeps its test, marked `test.fail()`: the run stays green and tells you when it was mended.
- Mark ✅ only after the test was seen to pass, and to fail when the thing it checks is broken.
- ◐ means that an older test or script touches this but was not checked against the line. Read it, finish it, run it.

## Order of work

| Phase | Chapters | Why in this order                                             |
| ----- | -------- | ------------------------------------------------------------- |
| A     | 1 to 3   | Every page uses these parts; a fault here shows up everywhere |
| B     | 4, 5     | The first thing people meet; without sign-in nothing works    |
| C     | 6, 7     | Clients pay here and staff work here every day                |
| D     | 8 to 12  | The largest part, used by fewer people                        |
| E     | 13, 14   | Needs the rest to be right first                              |
