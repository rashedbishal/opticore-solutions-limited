# Chapter 12: CMS: website and money (automated)

Phase D: CMS. [All chapters](../README.md) · [The same tests, manual](../manual/12-cms-website-and-money.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 12.1 Blogs, FAQs and jobs of text

Signed in as: mother admin. Start at: /admin/blogs. Playwright file: `e2e/frontend/12-cms-website.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 12.1.1 | Add a blog post with a cover | It is on the website under its category | Playwright |
| ◐ | 12.1.2 | Edit a post without choosing a new cover | The old cover stays | Vitest |
| ◐ | 12.1.3 | Save a post with an empty title and a huge picture | Messages at the fields; the text is kept | Vitest |
| ◐ | 12.1.4 | Delete a post | It asks first; the website no longer shows it | Playwright |
| ☐ | 12.1.5 | Add, edit, switch off and delete an FAQ | The FAQ page follows, in the right order | Playwright |
| ◐ | 12.1.6 | Add, edit, switch off and delete a testimonial | The home page follows | Playwright |
| ☐ | 12.1.7 | Add a brand with a logo, replace it, delete it | The logo is sharp and not stretched | Playwright |
| ☐ | 12.1.8 | Review control: change the order, delete one | The website follows | Playwright |

## 12.2 Services, categories and portfolio

Signed in as: mother admin. Start at: /admin/categories. Playwright file: `e2e/frontend/12-cms-catalogue.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 12.2.1 | Add a category with an icon and a colour | It is on the home page's buttons and in the menus | Playwright |
| ☐ | 12.2.2 | Edit a category's marketing page: every field | Each text shows in its place | Playwright |
| ☐ | 12.2.3 | Add and remove pictures in a category's gallery | The page follows | Playwright |
| ☐ | 12.2.4 | Delete a category that has portfolios | It warns or refuses clearly | Playwright |
| ◐ | 12.2.5 | Add a sub-category with three packages, features and questions | The Hire Us page shows them | Playwright |
| ◐ | 12.2.6 | Add a service with one question of each kind | The preview shows them as the client will see them | Vitest |
| ☐ | 12.2.7 | Reorder and remove questions | The order stays; removing asks first if there are answers | Playwright |
| ☐ | 12.2.8 | Enter the estimates of a service | New quotations and tasks start with them | Playwright |
| ☐ | 12.2.9 | Publish the form | New orders use it; orders already begun keep the old one | Playwright |
| ◐ | 12.2.10 | Add a portfolio with a file, and one with a YouTube address | A small picture appears; the video plays on the site | Vitest |
| ☐ | 12.2.11 | Give a portfolio its client and keywords | The portfolio search finds it | Playwright |
| ☐ | 12.2.12 | Edit "Who Are We?" items | The website follows | Playwright |

## 12.3 Home videos

Signed in as: mother admin. Start at: /admin/home-videos. Playwright file: `e2e/frontend/12-cms-home-videos.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 12.3.1 | Upload a video from a phone and one from a camera | "Working on it", then ready; it plays on the home page | Playwright |
| ☐ | 12.3.2 | Upload a file that is not a video | It says so | Playwright |
| ☐ | 12.3.3 | Change title, category and order; switch one off | The home page follows | Playwright |

## 12.4 Invoices

Signed in as: mother admin. Start at: /admin/invoices. Playwright file: `e2e/frontend/12-cms-invoices.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 12.4.1 | Go through each filter (Drafts, Issued, Part paid, Overdue, Paid, Cancelled) | The right invoices and sums | Playwright |
| ☐ | 12.4.2 | Review and issue a draft | It gets its number; the client can see it | Playwright |
| ◐ | 12.4.3 | Note a payment in part, then the rest | Still owed goes down; the state changes to Paid | Vitest |
| ☐ | 12.4.4 | Note more than is owed | Refused or explained | Playwright |
| ☐ | 12.4.5 | Note tax that the client kept back, with a certificate | The sums are right; the file opens | Playwright |
| ☐ | 12.4.6 | Give a credit note and have it approved | What is owed goes down | Playwright |
| ☐ | 12.4.7 | Mark as disputed, solve it | Reminders stop and start again | Playwright |
| ☐ | 12.4.8 | Cancel an invoice | It asks first; the number is not used again | Playwright |

## 12.5 Expenses, petty cash and vendors

Signed in as: mother admin. Start at: /admin/expenses. Playwright file: `e2e/frontend/12-cms-expenses.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 12.5.1 | Approve, refuse and pay back a claim | The person sees it; the sums follow | Playwright |
| ☐ | 12.5.2 | Approve one above budget | It says by how much and asks | Playwright |
| ☐ | 12.5.3 | Add a category | It can be chosen | Playwright |
| ☐ | 12.5.4 | Petty cash: money in and out | The balance is right; it cannot go below nothing unnoticed | Playwright |
| ☐ | 12.5.5 | Vendors: add one, note a bill with a file, pay a part | Still owed is right; the file opens | Playwright |
| ☐ | 12.5.6 | Cancel a bill | It asks first; the books follow | Playwright |

## 12.6 Accounting

Signed in as: mother admin. Start at: /admin/accounting. Playwright file: `e2e/frontend/12-cms-accounting.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 12.6.1 | Choose dates | Profit and loss, balance sheet and trial balance follow, and balance | Playwright |
| ☐ | 12.6.2 | Post new records | They appear in the journal once, not twice | Playwright |
| ☐ | 12.6.3 | Enter one by hand that does not balance | It cannot be posted and says by how much | Playwright |
| ☐ | 12.6.4 | Reverse an entry | It asks first; both entries are kept | Playwright |
| ☐ | 12.6.5 | Add an account | It can be chosen | Playwright |
| ☐ | 12.6.6 | Close the books, try to post before that date, reopen with a reason | Refused, then allowed | Playwright |
| ☐ | 12.6.7 | Bank: import a statement, match by itself and by hand, undo | Each line is in the right list | Playwright |
| ☐ | 12.6.8 | Profit by project, client and department | The totals agree with each other | Playwright |
| ☐ | 12.6.9 | Share a project between departments | The shares make 100% | Playwright |
| ☐ | 12.6.10 | Accountant review: approve, ask for changes | Notes are needed for changes; the history shows it | Playwright |
| ◐ | 12.6.12 | Read the reports on a phone | Amounts do not break over two lines | Audit script |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 12.3.4 | Judge the converted videos on a large screen | Judging the picture |
| 12.4.9 | Download the PDF, the receipt and the Mushak form | Reading and printing |
| 12.6.11 | Export the journal | Opening it in Excel |
| 12.6.13 | Compare one month with the invoices and expenses by hand | Checking by hand |
