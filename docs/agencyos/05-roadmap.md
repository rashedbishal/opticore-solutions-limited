# 5. Phased roadmap

This follows the PDF's nine phases (§21) with two deliberate changes: the company-tenancy core of M1 moves into Phase 1, because every later table needs `company_id`, and the client ordering screens ship with Phase 3 so quotes can be tested by real clients early. Phase 6 then completes the portal instead of starting it. Each phase ends with the PDF's definition of done: server-side permissions, audit, notifications, tests for normal, edge and unauthorized cases, and owner acceptance. Q7 is answered (4 developers, no target launch date), so phases are sequenced but not dated. With 4 developers, work can run in parallel streams after Phase 1, for example one pair on Phases 2 and 3 while another pair starts Phase 4 once the Phase 1 foundations are merged.

Foundation first: audit, approvals and tenancy gate every later phase (Phase 1 is the critical one).

| Phase | Name | Modules | Exit gate |
| --- | --- | --- | --- |
| 0 | Decisions | Answer Q1 to Q9, ERD, permission matrix | Requirements baseline approved |
| 1 | **Foundation** | M15 audit, M21 approvals, M1 tenancy, roles, i18n | Tenancy and permission tests pass in CI |
| 2 | Super Admin and organization | M11 control center, M8 employees and departments | Admin configures the org structure safely |
| 3 | Services and quotations | M4 catalogue and forms, M5 quotes, pricing, ServiceOrder | Approved quote creates a ServiceOrder |
| 4 | Projects and tasks | M6 projects, M7 templates and assignment, M3 project room | Order becomes a reviewable project with tasks |
| 5 | Employee operations | M9 attendance and leave, M10, M19 payroll, M18 chat | Attendance to payslip works end to end |
| 6 | Client portal | M1 OTP and approval, M2, M3 AI and human, M16 shell | Client runs the full lifecycle in company roles |
| 7 | Finance and automation | M12 finance, M20 billing, M14 AI and rules, M13 meetings | Finance reconciles; rules obey approval gates |
| 8 | Quality and launch | Security review, load tests, backups, training | Security, backup and UAT checks pass |
