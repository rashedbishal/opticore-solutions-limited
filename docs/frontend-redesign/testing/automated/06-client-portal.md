# Chapter 6: Client portal (automated)

Phase C: Client and staff portals. [All chapters](../README.md) · [The same tests, manual](../manual/06-client-portal.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 6.1 Dashboard and profile

Signed in as: client. Start at: /dashboard, /profile. Playwright file: `e2e/frontend/06-dashboard.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 6.1.1 | Open the dashboard | The figures match the orders below them | Playwright |
| ◐ | 6.1.2 | Use the tabs Active, Completed, All | The right orders in each | Vitest |
| ◐ | 6.1.3 | Open a client account without orders | A friendly empty state that leads to the first order | Vitest |
| ☐ | 6.1.4 | Close an announcement | It stays closed after a reload | Playwright |
| ☐ | 6.1.5 | Open notifications and messages from the dashboard | The right things open | Playwright |
| ☐ | 6.1.6 | Profile: change name, phone and address, save | The new values show everywhere | Playwright |
| ◐ | 6.1.7 | Profile: save with an empty name and a wrong phone number | Messages at the fields; nothing lost | Vitest |
| ☐ | 6.1.8 | Profile: fill in the company with a BIN and a trade licence | Saved; the BIN shows on new invoices | Playwright |
| ☐ | 6.1.9 | Change each notification switch | It stays after a reload | Playwright |
| ☐ | 6.1.10 | Change the password | The old one no longer works; other devices are signed out if so stated | Playwright |
| ☐ | 6.1.11 | Go through your orders with Previous and Next | The right pages; the buttons stop at the ends | Playwright |
| ☐ | 6.1.12 | Ask for your data to be removed | You are asked first; the request shows in the CMS | Playwright |
| ☐ | 6.1.13 | Delete the account | It asks for the password and says what will happen; afterwards you are signed out | Playwright |

## 6.2 Ordering

Signed in as: client. Start at: /order-drafts. Playwright file: `e2e/frontend/06-ordering.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 6.2.1 | Choose a service and start an order | The service's own questions appear | Playwright |
| ◐ | 6.2.2 | Answer every kind of question (text, choice, several, number, date, file) | Each keeps its answer | Vitest |
| ☐ | 6.2.3 | Leave the page halfway and return by "Your unfinished orders" | Everything is still there | Playwright |
| ◐ | 6.2.4 | Leave required questions empty and send | Messages at the questions; you are taken to the first one | Vitest |
| ☐ | 6.2.5 | Add several files, remove one, add a too large one | The list is right; the refusal names the limit | Playwright |
| ☐ | 6.2.6 | Add another service to the order | It appears under "Other services in this order"; you can go back and forth | Playwright |
| ☐ | 6.2.7 | Send the order | A clear confirmation; it is under My requests with its reference | Playwright |
| ☐ | 6.2.8 | Delete an unfinished order | It asks first; then it is gone | Playwright |
| ☐ | 6.2.9 | Open My requests and one request | What you asked for, the state, and your files, which open | Playwright |
| ☐ | 6.2.10 | While new orders are paused in the CMS, try to order | A calm explanation, not an error | Playwright |

## 6.3 Quotations

Signed in as: client. Start at: /quotations. Playwright file: `e2e/frontend/06-quotations.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 6.3.1 | Open a quotation | Lines, discount, VAT, total, payment plan and expiry are right and add up | Vitest |
| ◐ | 6.3.2 | Open it on a phone | Quantity and price stand under each item; the total stays easy to find | Audit script |
| ☐ | 6.3.3 | Approve it | You are asked to confirm; then it says what happens next | Playwright |
| ☐ | 6.3.4 | Decline it with a reason | It is marked declined; the reason shows in the CMS | Playwright |
| ☐ | 6.3.5 | Ask to renew an expired one | A confirmation; the CMS shows the request | Playwright |
| ☐ | 6.3.6 | Try to approve an expired one | Not possible, and it says why | Playwright |
| ☐ | 6.3.8 | Open another client's quotation by its address | Not allowed | Playwright |

## 6.4 Projects and deliveries

Signed in as: client. Start at: /projects. Playwright file: `e2e/frontend/06-projects.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 6.4.1 | Open a project | Milestones, state and dates are right; internal notes do not show | Playwright |
| ☐ | 6.4.2 | Approve a version | It is marked approved and cannot be approved twice | Playwright |
| ☐ | 6.4.3 | Ask for changes with a comment | The team sees it; the revisions left go down | Playwright |
| ☐ | 6.4.4 | Download a file and play a video | The right file; the video plays | Playwright |
| ☐ | 6.4.5 | Send a message, with and without a file | It appears at once, and in the CMS | Playwright |
| ☐ | 6.4.6 | Send a review with stars and words | It is saved once; it shows in Review control | Playwright |
| ☐ | 6.4.8 | Answer a meeting invitation yes, then no | Your answer shows; the join link opens | Playwright |

## 6.5 Offers and support chat

Signed in as: client. Start at: /offer/{token}, any page. Playwright file: `e2e/frontend/06-offers-chat.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 6.5.1 | Open an offer from the chat and from an email | The same offer, with price, days and milestones | Playwright |
| ◐ | 6.5.2 | Accept it | You go on to payment; it cannot be accepted twice | Playwright |
| ◐ | 6.5.3 | Decline it | It is marked declined, also in the chat | Playwright |
| ☐ | 6.5.4 | Open an expired offer and a wrong address | A clear message each time | Playwright |
| ☐ | 6.5.5 | Open the support chat, send a message | It appears at once and is marked sent, then seen | Playwright |
| ☐ | 6.5.6 | Send a picture, a PDF and a too large file | The picture shows small; the PDF can be opened; the large one is refused with the limit | Playwright |
| ◐ | 6.5.7 | Close the chat with Escape and with its button | It closes; the unread count is right the next time | Vitest |
| ☐ | 6.5.8 | Get a message while the chat is closed | The count goes up | Playwright |
| ☐ | 6.5.10 | While client messaging is switched off in the CMS | It says so; nothing seems broken | Playwright |

## 6.6 Paying

Signed in as: client. Start at: /checkout, /invoices. Playwright file: `e2e/frontend/06-paying.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 6.6.1 | Checkout: look at the order | Service, price, currency and total are right | Vitest |
| ◐ | 6.6.2 | Checkout with an incomplete profile | You are asked to complete it and come back to the same order | Vitest |
| ☐ | 6.6.3 | Checkout: change currency | The amount changes; the rate is sensible | Playwright |
| ☐ | 6.6.4 | Checkout: add a brief and files, remove one | They are kept and reach the CMS | Playwright |
| ◐ | 6.6.5 | Press Complete Payment | The payment page opens; the button cannot be pressed twice | Playwright |
| ☐ | 6.6.10 | Open My invoices and one invoice | Amounts, paid, still owed and due date agree | Playwright |
| ☐ | 6.6.13 | Scan the code on an invoice, or open its check address | It says that the invoice is real, without showing private details | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 6.3.7 | Download the PDF and read it | Reading and printing |
| 6.4.7 | Press the WhatsApp link | Another app |
| 6.5.9 | Chat on a phone with the keyboard open | Phone keyboard |
| 6.6.6 | Pay with a test card at the gateway | Another company's page |
| 6.6.7 | Fail and cancel a payment | Another company's page |
| 6.6.8 | Pay with Google Pay | Real Google account |
| 6.6.9 | Pay by bKash or Nagad in test mode | Another company's page |
| 6.6.11 | Pay a part of an invoice | Another company's page |
| 6.6.12 | Download the invoice and the receipt | Reading a printed form |
| 6.6.14 | Close the browser during payment and return | Another company's page |
