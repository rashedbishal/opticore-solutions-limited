# 9. Plan review and Phase 0 decision workbook

- **As of:** 2026-11-29 (repo at commit `c40625c`)
- **Status: AWAITING DECISIONS. Nothing in this review is decided.**
- **Workbook:** [09-phase0-decision-workbook.xlsx](09-phase0-decision-workbook.xlsx) holds every open question (456), with options, an easy example and why it matters. It is the only copy of the questions; this file does not repeat them.
- **Inputs:** every file in this folder, the full blueprint PDF (37 pages, re-read twice), and the relevant code (checked where a question depends on it).

## 9.1 Why a workbook

The aim of Phase 0 is to find every question and decision up front, so that management and the development team leads can decide them **together**, instead of developers hitting them mid-build. Answers given informally in the question rounds of 28–29 November 2026 were **cancelled at the owner's request**. Those questions are back in the workbook, unanswered, with their earlier IDs listed under "Related / formerly". Decisions recorded *before* this review (Q1–Q5, Q7–Q9, owner decisions #3, #5, #6, #7, #9) are **not** cancelled. They appear on the workbook's "Previously decided" sheet so the meeting can keep, change or re-discuss them.

## 9.2 What the workbook contains

| Sheet | Contents |
| --- | --- |
| Start here | Purpose, how to fill it in, colour legend, tier meanings, one example row showing the format |
| Questions | 456 questions in 28 areas. Columns: ID, area, module, tier, topic, plain question, easy example, why it matters, options A–E, the development team's suggestion where a question is technical (**not a decision**), blueprint section, related/former IDs, then the five yellow columns to fill (chosen option, details, decided by, date, follow-up) |
| Problems found | 32 problems in the current plan (P1–P32), each mapped to the questions that resolve it |
| Previously decided | Decisions recorded before this review, with a keep / change / discuss column |
| Summary | Questions and answers per area and per tier, updated automatically |
| Glossary | Every term used, in plain language |

**Tiers.** Tier 0 (95 questions) comes before the ERD and permission matrix. Tier 1 (169) comes before Phase 1–3 work starts, Tier 2 (153) before Phase 4–5, and Tier 3 (39) before Phase 6–8. Later tiers can be decided while earlier phases are built.

**Areas (question count):** Governance 13 · Architecture 22 · Security 18 · Organisation 21 · Roles & permissions 18 · Super Admin 23 · Client accounts 27 · Portfolio 5 · Client communication 20 · Internal communication 7 · Catalogue 19 · Quotations 26 · Projects 25 · Templates 11 · HR 25 · Attendance & leave 32 · Performance 13 · Payroll 15 · Finance 16 · Billing 19 · Notifications & meetings 13 · AI 15 · Audit 12 · UI & language 12 · Existing features 9 · Data & go-live 6 · Non-functional 9 · Roadmap 5.

## 9.3 Problems found (summary)

The full list, with "why it matters" and the resolving questions, is on the workbook's "Problems found" sheet.

| # | Problem | Resolved by |
| --- | --- | --- |
| P1 | "Super Admin" means two different things (current CMS vs blueprint §14) | ORG-01–03 |
| P2 | The employee portal has no place in the plan | ORG-03, ORG-04 |
| P3 | Q9 contradicts confirmed blueprint requirements (phone OTP, calls, voice/transcription) | COM-01, COM-03–05, INT-04 |
| P4 | Architecture decisions D3–D7 never confirmed | ARC-16, ARC-17, ARC-22, CAT-01, UX-01, AI-01 |
| P5 | Phase order has dependency inversions | RM-01 |
| P6 | Cross-database design (audit, approvals, two-database actions) missing | AUD-01, AUD-02, ARC-06 |
| P7 | Two production pipelines (instant checkout vs quoted orders) | CLI-13, CLI-14, CAT-02, PRJ-07 |
| P8 | Plan merges permission systems while Q6 is open | PRM-11, EXI-01 |
| P9 | Meal Management overlaps with HR holidays and leave | ATT-28 |
| P10 | Every push to `main` deploys to production; no staging | ARC-01–03 |
| P11 | File limits and storage unfit for video work; files not backed up | ARC-08–11 |
| P12 | "API-first" for the mobile app undefined | ARC-05 |
| P13 | Size estimates disagree (9 XL modules, not 6); ~180–200 developer-weeks | RM-02, RM-04, GOV-10 |
| P14 | Blueprint items with no owner (time tracking, skills, shifts, settings, numbering…) | see workbook |
| P15 | ERD and permission matrix depend on Tier 0 answers | all Tier 0 |
| P16 | No self-service password recovery for staff | SEC-08 |
| P17 | Monthly retainer services not modelled | QUO-23 |
| P18 | Internal projects not modelled | PRJ-03 |
| P19 | Client delays and client-caused revisions would count against employees | PRJ-12, PERF-06 |
| P20 | Several legal entities (if any) not considered | SA-18 |
| P21 | Go-live data (employees, balances, ongoing projects) not planned | DATA-01–05 |
| P22 | No UI/UX designer or design process named | UX-05, UX-06 |
| P23 | No named decision-maker, product owners, UAT or change control | GOV-01–06 |
| P24 | Field-level protection of salary, cost and margin missing | PRM-13 |
| P25 | Self-approval and missing-approver cases unhandled | PRM-17, PRM-18 |
| P26 | No malware scanning of uploads | SEC-14, SEC-15 |
| P27 | Existing chat Offers vs new Quotations undecided | EXI-03 |
| P28 | Bangladesh-specific HR, payroll and VAT practices not covered | PAY-02, ATT-06, ATT-18, ATT-29, BIL-04, QUO-04 |
| P29 | Portfolio client names may breach confidentiality | POR-02 |
| P30 | No non-functional targets (scale, backups, availability, speed) | NFR-01–04 |
| P31 | A per-message "internal" switch risks leaking internal talk | COM-14 |
| P32 | Super Admin concurrent-edit rule has no scope or time limit | SA-05–07 |

## 9.4 Returning the workbook

1. Fill only the yellow columns. On "Questions" pick an option in column R and add details in S; on "Previously decided" use columns D–E.
2. Return the file (any name), all at once or tier by tier.
3. The answers are then copied into the plan: decisions into [06-decisions-and-risks.md](06-decisions-and-risks.md), and changes into the affected topic files (module map, gap matrix, architecture, roadmap). Anything unclear or contradictory between answers is raised as a follow-up question, never assumed.

## 9.5 Proposed order for the rest of Phase 0 (for approval)

| Step | Deliverable | Needs |
| --- | --- | --- |
| 0.1 | Tier 0 answers recorded in [06-decisions-and-risks.md](06-decisions-and-risks.md) | Workbook |
| 0.2 | **ERD**: one diagram per database (main, `admin`; `meal` unchanged), cross-database references marked | 0.1 |
| 0.3 | **Permission matrix**: roles × actions × scope, per module | 0.1, 0.2 |
| 0.4 | Workflow catalogue: every state machine and approval chain | 0.2 |
| 0.5 | Notification event catalogue and settings catalogue (every "configurable" rule with its default) | 0.4 |
| 0.6 | Re-sequenced roadmap, per-phase backlog and work streams for 4 developers | RM-01–05 |
| 0.7 | Tier 1 answers, then the Phase 1 detailed spec (tables, routes, tests) | 0.1–0.6 |
