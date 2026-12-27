# Chapter 10: CMS: production and clients (automated)

Phase D: CMS. [All chapters](../README.md) · [The same tests, manual](../manual/10-cms-production-and-clients.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 10.1 Requests and quotations

Signed in as: mother admin. Start at: /admin/order-requests. Playwright file: `e2e/frontend/10-cms-quotations.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 10.1.1 | Open a new request | What the client asked for is easy to read; the files open | Playwright |
| ☐ | 10.1.2 | Give it to a counselor | They are told and see it | Playwright |
| ◐ | 10.1.3 | Write a quotation: add, change and remove lines | The sums follow at once and are right | Vitest |
| ◐ | 10.1.4 | Add discount and VAT | Net, VAT and total are right to the cent | Vitest |
| ◐ | 10.1.5 | Add a payment plan that does not add up to 100% | It says so and cannot be sent | Vitest |
| ☐ | 10.1.6 | Write one in dollars and one in taka | The right sign and separators everywhere | Playwright |
| ☐ | 10.1.7 | Save a draft, leave, return | Everything is there | Playwright |
| ☐ | 10.1.8 | Send one that needs approval | It waits for the right person; approve and reject both work | Playwright |
| ☐ | 10.1.9 | Send it | The client sees it exactly as in the preview | Playwright |
| ☐ | 10.1.10 | Change it after sending | A new version; the old one can still be read | Playwright |
| ☐ | 10.1.11 | Confirm the delivery date | The client sees it | Playwright |
| ☐ | 10.1.12 | Leave the page with unsaved changes | You are warned, or nothing is lost | Playwright |

## 10.2 Orders and retainers

Signed in as: mother admin. Start at: /admin/service-orders, /admin/orders. Playwright file: `e2e/frontend/10-cms-orders.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 10.2.1 | Cancel an order with a reason | It asks first; the client sees the state | Playwright |
| ☐ | 10.2.2 | Note a refund, larger than what was paid | Refused | Playwright |
| ☐ | 10.2.3 | Pause a project until it is paid, go on again | Both sides see it | Playwright |
| ☐ | 10.2.4 | Add a monthly retainer, pause it | The next invoice comes, or does not | Playwright |
| ☐ | 10.2.5 | Website orders: filter by state, dates, amount and category together | The right rows; Reset clears all | Playwright |
| ☐ | 10.2.6 | Website payments: open the details and the invoice | The numbers agree with the order | Playwright |
| ☐ | 10.2.7 | Erase pending or failed ones, on test data | It asks for the password and names how many go | Playwright |
| ☐ | 10.2.8 | Clear all, press Cancel in the dialog | Nothing is deleted | Playwright |

## 10.3 Projects

Signed in as: mother admin. Start at: /admin/projects. Playwright file: `e2e/frontend/10-cms-projects.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 10.3.1 | Start a project from an order | It has the right client, services and budget | Playwright |
| ☐ | 10.3.3 | Add a task with hours, a person and a date | It is in the project and in their list | Playwright |
| ☐ | 10.3.4 | Change a date | You are asked why; the history shows it | Playwright |
| ☐ | 10.3.5 | Move a task between people | Both are told; the history shows it | Playwright |
| ☐ | 10.3.6 | Delete a task | It asks first and names the task | Playwright |
| ☐ | 10.3.7 | Add, finish and move a milestone | The client sees the right state | Playwright |
| ☐ | 10.3.8 | Upload a version, share it with the client | They can open it; the version number goes up | Playwright |
| ☐ | 10.3.9 | Add a link instead of a file | It opens in a new tab | Playwright |
| ☐ | 10.3.10 | Press "Share for 30 minutes" | The link opens without signing in, and no longer after 30 minutes | Playwright |
| ☐ | 10.3.11 | Say why a version came back | It counts as our error or theirs, as chosen | Playwright |
| ☐ | 10.3.12 | Ask for more budget, approve it | The budget changes; before that it does not | Playwright |
| ☐ | 10.3.13 | Put a project on hold and end the hold | Dates move as stated | Playwright |
| ☐ | 10.3.14 | Make a recovery plan, tick its actions, apply it | The new dates are in place | Playwright |
| ☐ | 10.3.15 | Write in the room, translate a message | The translation stands under the message | Playwright |
| ☐ | 10.3.16 | Close a project | What is missing is named; then it is closed | Playwright |
| ☐ | 10.3.17 | Files: look at them, delete one | It asks first; the space used goes down | Playwright |

## 10.4 Templates, statuses and workload

Signed in as: mother admin. Start at: /admin/projects/templates. Playwright file: `e2e/frontend/10-cms-templates.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 10.4.1 | Make a template with tasks that wait for each other | The order is clear | Playwright |
| ☐ | 10.4.2 | Trial run | Dates and people are shown; nothing is made | Playwright |
| ☐ | 10.4.3 | Use it, duplicate it, delete it | Works; deleting asks first and names the item | Playwright |
| ☐ | 10.4.4 | Add, rename and delete a status | Projects show it; one in use cannot be deleted | Playwright |
| ☐ | 10.4.5 | Change the closing rules | The next closing follows them | Playwright |
| ☐ | 10.4.6 | Workload | Who has too much stands out; the hours add up | Playwright |

## 10.5 Client workflow

Signed in as: mother admin. Start at: /admin/tasks. Playwright file: `e2e/frontend/10-cms-workflow.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 10.5.1 | Add a task for a client found by name | The right client is linked; pictures and files are kept | Vitest |
| ☐ | 10.5.2 | Edit it and mark it delivered | The password is asked for; the client gets it on the dashboard | Playwright |
| ☐ | 10.5.3 | Open a task's page | Notes, files and picture are complete | Playwright |
| ☐ | 10.5.4 | Filter by state and dates, reset | The right rows | Playwright |
| ☐ | 10.5.5 | Delete a task | The password is asked for; only that one goes | Playwright |

## 10.6 Clients and companies

Signed in as: mother admin. Start at: /admin/clients, /admin/companies. Playwright file: `e2e/frontend/10-cms-clients.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 10.6.1 | Find a client by name, email and phone | Found each way | Playwright |
| ☐ | 10.6.2 | Open a client | Contact, orders, payments, offers and chat agree with those pages | Playwright |
| ☐ | 10.6.3 | Delete a client with open work | A strong warning first | Playwright |
| ☐ | 10.6.4 | Answer a data deletion request: remove and refuse | It asks first; the client gets the answer | Playwright |
| ☐ | 10.6.5 | Give a company a counselor and billing details | New invoices use them | Playwright |
| ☐ | 10.6.6 | Download a company's trade licence | The right file; only for those who may see it | Playwright |
| ☐ | 10.6.7 | Switch off one feature for a company | Only that company loses it | Playwright |
| ☐ | 10.6.8 | Suspend a company, reinstate it | Its people see a calm message, then can go on | Playwright |
| ☐ | 10.6.9 | Merge two companies | It says what moves; afterwards nothing is lost or double | Playwright |
| ☐ | 10.6.10 | Add and remove an industry | One in use is handled clearly | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 10.1.13 | Write a real quotation with 15 lines | Judging the design |
| 10.3.2 | Open a project and find: state, who, next date, what is late | Judging the design |
| 10.3.18 | Work through a project page on a phone | Judging comfort |
