# Chapter 9: CMS: people (automated)

Phase D: CMS. [All chapters](../README.md) · [The same tests, manual](../manual/09-cms-people.md)

Marks: ☐ to be written · ◐ an existing test covers a part, finish it · ✅ written and passing · ❌ failing (add the fault number).

## 9.1 Employees

Signed in as: mother admin. Start at: /admin/employees. Playwright file: `e2e/frontend/09-cms-employees.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ◐ | 9.1.1 | Add an employee with everything filled in | They are in the list and can sign in to the staff portal | Vitest |
| ☐ | 9.1.2 | Save with required fields empty | Messages at the fields; the page goes to the first one; nothing is lost | Playwright |
| ☐ | 9.1.3 | Edit job, department and leader | The organisation chart changes | Playwright |
| ☐ | 9.1.4 | Add more departments and own days off | Attendance uses them | Playwright |
| ☐ | 9.1.5 | Add a field for all employees | It appears on everyone's form | Playwright |
| ☐ | 9.1.6 | Filter by department, search a name | The right people | Playwright |
| ☐ | 9.1.7 | Suspend someone with a reason, switch them on again | They cannot sign in, then they can; the reason is kept | Playwright |
| ☐ | 9.1.8 | View as an employee | Their portal opens, read only, with a clear way back | Playwright |

## 9.2 Departments and set-up

Signed in as: mother admin. Start at: /admin/employee-setup. Playwright file: `e2e/frontend/09-cms-employee-setup.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.2.1 | Add, rename and delete a department, a job title and an employment type | Each change shows in the employee form | Playwright |
| ☐ | 9.2.2 | Change notice days and festival bonus of an employment type | Leaving and payroll use them | Playwright |
| ☐ | 9.2.3 | Delete one that is in use | Refused, saying who uses it | Playwright |
| ☐ | 9.2.4 | Change the leaving checklist | New leaving processes use it | Playwright |

## 9.3 Papers, warnings and leaving

Signed in as: mother admin. Start at: /admin/employees/documents. Playwright file: `e2e/frontend/09-cms-paperwork.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.3.1 | Upload a document for someone, download it, remove it | The person sees it, then no longer | Playwright |
| ☐ | 9.3.2 | Publish a policy | Staff are asked to agree; the CMS shows who has | Playwright |
| ☐ | 9.3.3 | Write a warning | The person sees it and can answer once | Playwright |
| ☐ | 9.3.4 | Withdraw a warning with a reason | It stays in the history as withdrawn | Playwright |
| ☐ | 9.3.6 | Answer a change request from staff | The new value is on their record | Playwright |
| ☐ | 9.3.7 | Start a leaving process, tick the checklist | Progress shows; missing steps are named | Playwright |
| ☐ | 9.3.8 | Enter the settlement and finish | They can no longer sign in; the record stays | Playwright |
| ☐ | 9.3.9 | Cancel a leaving process | Everything is as before | Playwright |

## 9.4 Attendance and leave

Signed in as: mother admin. Start at: /admin/attendance. Playwright file: `e2e/frontend/09-cms-attendance.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.4.1 | Choose another day | Who came, who was late, who is away | Playwright |
| ☐ | 9.4.2 | Answer a request for a fix | The day changes; the person is told | Playwright |
| ☐ | 9.4.3 | Mark a remote day | The day is not counted as missing | Playwright |
| ☐ | 9.4.4 | Change office hours, lateness and days off | The next day follows them | Playwright |
| ☐ | 9.4.5 | Add and remove a season with other hours | It works between its dates | Playwright |
| ☐ | 9.4.6 | Add a holiday, mark it optional, remove it | Staff see it in their leave page | Playwright |
| ☐ | 9.4.7 | Leave: add a kind of leave, change days per year, delete one | Staff see the new choice and the right number | Playwright |
| ☐ | 9.4.8 | Set hourly leave | Staff can ask for hours in the chosen steps | Playwright |
| ☐ | 9.4.9 | Approve and refuse leave | The balance is right | Playwright |

## 9.5 Evaluations

Signed in as: mother admin. Start at: /admin/evaluations. Playwright file: `e2e/frontend/09-cms-evaluations.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.5.1 | Add a criterion with a weight, change it | The total weight is clear | Playwright |
| ☐ | 9.5.2 | Score an employee | The total follows the weights | Playwright |
| ☐ | 9.5.3 | Add another marker with a share | The result is shared out right | Playwright |
| ☐ | 9.5.4 | Publish a score | The person sees it; before that they do not | Playwright |
| ☐ | 9.5.5 | Answer an appeal | The person sees the answer | Playwright |
| ☐ | 9.5.6 | Department ranking: break a tie, choose the winners | The order is right and explained | Playwright |

## 9.6 Payroll

Signed in as: mother admin. Start at: /admin/payroll. Playwright file: `e2e/frontend/09-cms-payroll.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.6.1 | Set a salary with a start date | The next run uses it | Playwright |
| ☐ | 9.6.2 | Add an extra item, switch it off | It is in the payslips, then not | Playwright |
| ☐ | 9.6.3 | Give an advance with monthly instalments | Each run takes one instalment | Playwright |
| ☐ | 9.6.4 | Work out payslips for a month | Everyone is listed; unpaid days are right | Playwright |
| ☐ | 9.6.5 | Add a one-off amount, plus and minus | The net changes by that amount | Playwright |
| ☐ | 9.6.6 | Send for approval, refuse, send again, approve | The state is always clear; numbers are locked when approved | Playwright |
| ☐ | 9.6.8 | Mark as paid, and cash handed over | Staff see their payslip | Playwright |
| ☐ | 9.6.9 | Ask to reopen a paid run | It needs a second person | Playwright |

## 9.7 Recruiting

Signed in as: mother admin. Start at: /admin/job-listings. Playwright file: `e2e/frontend/09-cms-recruiting.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.7.1 | Add, edit, switch off and delete a job | The career page follows | Playwright |
| ☐ | 9.7.2 | Open an application, download the CV | The right file | Playwright |
| ☐ | 9.7.3 | Delete an application | It asks first | Playwright |

## 9.8 Office lunch

Signed in as: mother admin, staff. Start at: /admin/meal-management. Playwright file: `e2e/frontend/09-cms-meals.spec.ts`

| Mark | Test | Steps | Must be true | Tool |
| :-: | --- | --- | --- | --- |
| ☐ | 9.8.1 | Set today's meal | Staff see it | Playwright |
| ☐ | 9.8.2 | Accept, then decline before the time ends | The count changes live | Playwright |
| ☐ | 9.8.3 | Try after the time has ended | It is closed and says when it was | Playwright |
| ☐ | 9.8.4 | Change opening and closing times | The next day follows them | Playwright |
| ☐ | 9.8.5 | Add a holiday and cancel a day with a reason | Staff see why there is no lunch | Playwright |
| ☐ | 9.8.6 | Change someone's choice | The password is asked for; it is noted who did it | Playwright |

## Left to manual testing

| Test | What | Why a script cannot do it |
| --- | --- | --- |
| 9.1.9 | Read the employee form from top to bottom | Judging the design |
| 9.3.5 | Make a letter from a template | Reading the PDF |
| 9.6.7 | Download the bank list | Opening it in Excel |
| 9.6.10 | Check one payslip with a calculator | Checking by hand |
| 9.8.7 | Export the report | Opening it in Excel |
