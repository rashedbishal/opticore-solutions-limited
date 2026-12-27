# Chapter 9: CMS: people (manual)

Phase D: CMS. [All chapters](../README.md) · [The same tests, automated](../automated/09-cms-people.md)

Marks: ☐ not run · ✅ passed · ❌ failed (add the fault number, for example `❌ F-012`) · ⏸ cannot be run now.
**Hand** in the last column: only a person can judge this one. Do these first when time is short.

## 9.1 Employees

Signed in as: mother admin. Start at: /admin/employees

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.1.1 | Add an employee with everything filled in | They are in the list and can sign in to the staff portal |  |
| ☐ | 9.1.2 | Save with required fields empty | Messages at the fields; the page goes to the first one; nothing is lost |  |
| ☐ | 9.1.3 | Edit job, department and leader | The organisation chart changes |  |
| ☐ | 9.1.4 | Add more departments and own days off | Attendance uses them |  |
| ☐ | 9.1.5 | Add a field for all employees | It appears on everyone's form |  |
| ☐ | 9.1.6 | Filter by department, search a name | The right people |  |
| ☐ | 9.1.7 | Suspend someone with a reason, switch them on again | They cannot sign in, then they can; the reason is kept |  |
| ☐ | 9.1.8 | View as an employee | Their portal opens, read only, with a clear way back |  |
| ☐ | 9.1.9 | Read the employee form from top to bottom | The groups make sense; you never wonder what a field is for | **Hand** |

## 9.2 Departments and set-up

Signed in as: mother admin. Start at: /admin/employee-setup

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.2.1 | Add, rename and delete a department, a job title and an employment type | Each change shows in the employee form |  |
| ☐ | 9.2.2 | Change notice days and festival bonus of an employment type | Leaving and payroll use them |  |
| ☐ | 9.2.3 | Delete one that is in use | Refused, saying who uses it |  |
| ☐ | 9.2.4 | Change the leaving checklist | New leaving processes use it |  |

## 9.3 Papers, warnings and leaving

Signed in as: mother admin. Start at: /admin/employees/documents

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.3.1 | Upload a document for someone, download it, remove it | The person sees it, then no longer |  |
| ☐ | 9.3.2 | Publish a policy | Staff are asked to agree; the CMS shows who has |  |
| ☐ | 9.3.3 | Write a warning | The person sees it and can answer once |  |
| ☐ | 9.3.4 | Withdraw a warning with a reason | It stays in the history as withdrawn |  |
| ☐ | 9.3.5 | Make a letter from a template | Names and dates are filled in; the PDF looks like company paper | **Hand** |
| ☐ | 9.3.6 | Answer a change request from staff | The new value is on their record |  |
| ☐ | 9.3.7 | Start a leaving process, tick the checklist | Progress shows; missing steps are named |  |
| ☐ | 9.3.8 | Enter the settlement and finish | They can no longer sign in; the record stays |  |
| ☐ | 9.3.9 | Cancel a leaving process | Everything is as before |  |

## 9.4 Attendance and leave

Signed in as: mother admin. Start at: /admin/attendance

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.4.1 | Choose another day | Who came, who was late, who is away |  |
| ☐ | 9.4.2 | Answer a request for a fix | The day changes; the person is told |  |
| ☐ | 9.4.3 | Mark a remote day | The day is not counted as missing |  |
| ☐ | 9.4.4 | Change office hours, lateness and days off | The next day follows them |  |
| ☐ | 9.4.5 | Add and remove a season with other hours | It works between its dates |  |
| ☐ | 9.4.6 | Add a holiday, mark it optional, remove it | Staff see it in their leave page |  |
| ☐ | 9.4.7 | Leave: add a kind of leave, change days per year, delete one | Staff see the new choice and the right number |  |
| ☐ | 9.4.8 | Set hourly leave | Staff can ask for hours in the chosen steps |  |
| ☐ | 9.4.9 | Approve and refuse leave | The balance is right |  |

## 9.5 Evaluations

Signed in as: mother admin. Start at: /admin/evaluations

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.5.1 | Add a criterion with a weight, change it | The total weight is clear |  |
| ☐ | 9.5.2 | Score an employee | The total follows the weights |  |
| ☐ | 9.5.3 | Add another marker with a share | The result is shared out right |  |
| ☐ | 9.5.4 | Publish a score | The person sees it; before that they do not |  |
| ☐ | 9.5.5 | Answer an appeal | The person sees the answer |  |
| ☐ | 9.5.6 | Department ranking: break a tie, choose the winners | The order is right and explained |  |

## 9.6 Payroll

Signed in as: mother admin. Start at: /admin/payroll

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.6.1 | Set a salary with a start date | The next run uses it |  |
| ☐ | 9.6.2 | Add an extra item, switch it off | It is in the payslips, then not |  |
| ☐ | 9.6.3 | Give an advance with monthly instalments | Each run takes one instalment |  |
| ☐ | 9.6.4 | Work out payslips for a month | Everyone is listed; unpaid days are right |  |
| ☐ | 9.6.5 | Add a one-off amount, plus and minus | The net changes by that amount |  |
| ☐ | 9.6.6 | Send for approval, refuse, send again, approve | The state is always clear; numbers are locked when approved |  |
| ☐ | 9.6.7 | Download the bank list | It opens in Excel with the right columns and Bangla names | **Hand** |
| ☐ | 9.6.8 | Mark as paid, and cash handed over | Staff see their payslip |  |
| ☐ | 9.6.9 | Ask to reopen a paid run | It needs a second person |  |
| ☐ | 9.6.10 | Check one payslip with a calculator | The sum is right to the last taka | **Hand** |

## 9.7 Recruiting

Signed in as: mother admin. Start at: /admin/job-listings

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.7.1 | Add, edit, switch off and delete a job | The career page follows |  |
| ☐ | 9.7.2 | Open an application, download the CV | The right file |  |
| ☐ | 9.7.3 | Delete an application | It asks first |  |

## 9.8 Office lunch

Signed in as: mother admin, staff. Start at: /admin/meal-management

| Mark | Test | Do this | You should see | |
| :-: | --- | --- | --- | --- |
| ☐ | 9.8.1 | Set today's meal | Staff see it |  |
| ☐ | 9.8.2 | Accept, then decline before the time ends | The count changes live |  |
| ☐ | 9.8.3 | Try after the time has ended | It is closed and says when it was |  |
| ☐ | 9.8.4 | Change opening and closing times | The next day follows them |  |
| ☐ | 9.8.5 | Add a holiday and cancel a day with a reason | Staff see why there is no lunch |  |
| ☐ | 9.8.6 | Change someone's choice | The password is asked for; it is noted who did it |  |
| ☐ | 9.8.7 | Export the report | It opens in Excel with the right totals | **Hand** |
