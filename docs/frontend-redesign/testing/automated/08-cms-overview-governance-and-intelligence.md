# Chapter 8: CMS: overview, governance and intelligence (automated)

Phase D: CMS. [All chapters](../README.md) · [The same tests, manual](../manual/08-cms-overview-governance-and-intelligence.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 8.1 Dashboards

Signed in as: mother admin. Start at: /admin/dashboard, /admin/agency-overview. Playwright file: `e2e/frontend/08-cms-overview.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 8.1.1 | Open the dashboard | Every figure opens or matches its list | Playwright |
| ☐ | 8.1.2 | Agency overview: look at each tile | The number equals the list behind it | Playwright |
| ☐ | 8.1.3 | Choose what to show, reload | The choice stays | Playwright |
| ☐ | 8.1.4 | Open something under "Waiting for a decision" | The right record opens | Playwright |
| ◐ | 8.1.5 | Look at the dashboard with very large numbers | They fit and are readable | Audit script |
| ☐ | 8.1.6 | Look at the "Live" sign while something new comes in | The figure changes without a reload | Playwright |

## 8.2 Admins and roles

Signed in as: mother admin. Start at: /admin/users, /admin/roles. Playwright file: `e2e/frontend/08-cms-access.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 8.2.1 | Add an admin with one role | They can sign in and see only their sections | Playwright |
| ☐ | 8.2.2 | Add an admin with an address that exists, and a weak password | Clear messages at the fields | Playwright |
| ☐ | 8.2.3 | Give an extra permission | That page appears for them after signing in again | Playwright |
| ☐ | 8.2.4 | Edit an admin without typing a password | The password stays as it was | Playwright |
| ☐ | 8.2.5 | Delete an admin | It asks first; they can no longer sign in | Playwright |
| ☐ | 8.2.6 | Try to delete or limit the mother admin | Not possible | Playwright |
| ☐ | 8.2.7 | Make a role, edit it, delete it | Everyone who holds it gets the change | Playwright |
| ☐ | 8.2.8 | Search and reset the admin list | Works as in every list | Playwright |
| ☐ | 8.2.9 | Unlock a locked account | The person can sign in again | Playwright |
| ☐ | 8.2.10 | Sign in as an ordinary admin and open each mother-admin page by its address | Not allowed, every time | Playwright |

## 8.3 Configuration

Signed in as: mother admin. Start at: /admin/configuration. Playwright file: `e2e/frontend/08-cms-configuration.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 8.3.1 | Agency settings: change a value, save | It stays; "Recent changes" shows who and when | Playwright |
| ☐ | 8.3.2 | Agency settings: enter letters or a negative number | Refused at the field | Playwright |
| ☐ | 8.3.3 | Email wording: change one, then use the standard wording again | Both work; placeholders are explained | Playwright |
| ☐ | 8.3.5 | Module switches: turn a module off | It disappears for everyone; its address says so; on again brings it back | Playwright |
| ☐ | 8.3.6 | General terms: publish a new version | New quotations show it; old ones keep theirs | Playwright |
| ☐ | 8.3.7 | Download a backup | The password is asked for if set; a zip file arrives | Playwright |
| ☐ | 8.3.8 | Restore: type something other than RESTORE | The button stays off | Playwright |
| ☐ | 8.3.10 | Website settings: change phone, address and a social link | The footer and contact page show it | Playwright |
| ☐ | 8.3.11 | Website settings: enter an address that is not a link | Refused at the field | Playwright |

## 8.4 Emergency, clean-up and logs

Signed in as: mother admin. Start at: /admin/emergency. Playwright file: `e2e/frontend/08-cms-emergency.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 8.4.1 | Pause the client portal | It asks first; clients see a calm message; the CMS shows clearly that it is paused | Playwright |
| ☐ | 8.4.2 | Switch it on again | Clients can go on | Playwright |
| ☐ | 8.4.3 | Do the same for messaging, registration and new orders | Only that part stops | Playwright |
| ☐ | 8.4.4 | Suspend one staff login with a reason, then restore it | They cannot sign in, then they can | Playwright |
| ☐ | 8.4.5 | Storage clean-up: look at the preview | Names, sizes and dates are clear before anything is removed | Playwright |
| ☐ | 8.4.6 | Move a file to the bin and restore it | It is back | Playwright |
| ☐ | 8.4.7 | Delete now | It asks first and names what goes | Playwright |
| ☐ | 8.4.8 | Application log: search, open an entry, use the pages | Long messages wrap; the search marks hits | Playwright |
| ☐ | 8.4.9 | Application log: delete an entry and a file | It asks first; only that is gone | Playwright |
| ☐ | 8.4.10 | Change history: filter by area and dates, open one | Before and after can be compared easily | Playwright |
| ☐ | 8.4.11 | Open the history of one record | Newest first, with names | Playwright |
| ☐ | 8.4.12 | Open /pulse, /health and /horizon | They open for the mother admin only | Playwright |

## 8.5 Assistant and automation

Signed in as: mother admin. Start at: /admin/ai-assistant, /admin/automation. Playwright file: `e2e/frontend/08-cms-intelligence.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 8.5.1 | Add information for the assistant, approve it | The visitor chat uses it | Playwright |
| ☐ | 8.5.2 | Edit and delete information | Works; deleting asks first and names the item | Playwright |
| ☐ | 8.5.3 | Turn the assistant off | The website chat says so or hides | Playwright |
| ☐ | 8.5.4 | Read "What it has said" | Conversations are complete and in order | Playwright |
| ☐ | 8.5.7 | Let the rule run | "What ran" shows it, and the right person is told | Playwright |
| ☐ | 8.5.8 | Pause and switch on a rule, and stop all | The state is clear at a glance | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 8.1.7 | Find in ten seconds: what needs me today | Judging the design |
| 8.3.4 | Email wording: send yourself that email | A real mailbox |
| 8.3.9 | Restore a backup, on a test copy only | Replaces all data |
| 8.5.5 | Judge ten answers about services, prices and complaints | Judging answers |
| 8.5.6 | Make an automation rule in plain words | Judging the design |
