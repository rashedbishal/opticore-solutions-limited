# Chapter 14: Browsers, speed, faults and paper (automated)

Phase E: The whole system. [All chapters](../README.md) · [The same tests, manual](../manual/14-browsers-speed-faults-and-paper.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 14.1 Browsers and systems

Signed in as: client, staff, mother admin. Start at: the ten most used pages. Playwright file: `e2e/frontend/14-browsers.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 14.1.1 | Chrome on Windows, macOS and Linux | Everything works and looks right | Playwright |
| ☐ | 14.1.3 | Firefox | The same; the glass may be simpler | Playwright |
| ☐ | 14.1.11 | In a private window | Signing in and paying work | Playwright |

## 14.2 Speed

Signed in as: any. Start at: the ten most used pages. Playwright file: `e2e/frontend/14-speed.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 14.2.1 | Measure the first opening of the home page, sign-in, dashboards | The main content within 2.5 s; no shifting of the page | Playwright |
| ✅ | 14.2.2 | Check the size of the scripts and styles | Inside the limits of the bundle check | Audit script |
| ☐ | 14.2.3 | Open a list with a thousand rows | Quick to open and to scroll | Playwright |
| ☐ | 14.2.4 | Type fast in a search field and a long form | Letters appear at once | Playwright |
| ☐ | 14.2.7 | Use a slow mobile line (3G) | The page can be read early; pictures come later without pushing the text away | Playwright |

## 14.3 When something goes wrong

Signed in as: any. Start at: several pages. Playwright file: `e2e/frontend/14-faults.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 14.3.1 | Open an address that does not exist, on the website and in the CMS | A helpful page in the right design, with a way back | Playwright |
| ☐ | 14.3.2 | Look at the pages for 403, 429, 500 and 503 | Each says in plain words what happened and what to do | Playwright |
| ☐ | 14.3.3 | Press Save while the network is off | It says so; what was typed stays | Playwright |
| ☐ | 14.3.4 | Press Save after your sign-in has ended | You can sign in and do not lose your text without warning | Playwright |
| ☐ | 14.3.5 | Break one picture and one video address | The place stays tidy | Playwright |
| ✅ | 14.3.7 | Open the browser's console on every page | No red errors | Audit script |

## 14.4 Paper and files

Signed in as: any. Start at: several pages. Playwright file: `e2e/frontend/14-paper.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 14.4.4 | Check that each PDF comes, with the right name and number | It is a PDF and not an error page | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 14.1.2 | Edge on Windows | Real Windows |
| 14.1.4 | Safari on macOS | Real Mac |
| 14.1.5 | Safari on iPhone and iPad | Real iPhone and iPad |
| 14.1.6 | Chrome and Samsung Internet on Android | Real Android |
| 14.1.7 | A computer without a graphics card | Real computer |
| 14.1.8 | A browser two years old | Old browser |
| 14.1.9 | With an ad blocker on | Browser add-on |
| 14.1.10 | With the browser's own translation to Bangla | Browser translation |
| 14.2.5 | Work for an hour in the CMS without a reload | Takes time |
| 14.2.6 | Use an old laptop on battery | Real computer |
| 14.3.6 | Deploy a new version while the page is open | Needs a deployment |
| 14.3.8 | Turn on maintenance | On the server |
| 14.4.1 | Print an invoice, a quotation, a receipt, a payslip and a letter on A4 | Real printer |
| 14.4.2 | Print a CMS list from the browser | Judging the print |
| 14.4.3 | Open every PDF on a phone and on a computer | Reading |
| 14.4.5 | Open every CSV in Excel and in Google Sheets | Opening them |
| 14.4.6 | Open a downloaded calendar or meeting link on a phone | Real phone |
| 14.5.1 | Read every page once only for its words | Reading |
| 14.5.2 | Look at every page once only for its looks | Judging the design |
| 14.5.3 | Give the site to someone outside the team with one task | Watching a person |
| 14.5.4 | Go through every fault noted so far | Judgement |
