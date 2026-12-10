# AgencyOS × Opticore — Gap Analysis & Development Plan

- **As of:** 2026-11-24 (repo at commit `aa8d7ea`)
- **Source blueprint:** `AgencyOS_Complete_Developer_Blueprint.pdf` (v1.0, prepared 23 Nov 2026)
- **Origin:** exported from the shared doc https://claude.ai/artifact/Uqd3qv7E5w7uuCfqSKSfhR. **These files are now the source of truth**; tick off questions and update statuses here.

## Current phase

**Phase 0 (Decisions).** Still open: Q6, five owner decisions (#1, #2, #4, #8, #10), the ERD and the permission matrix. See [05-roadmap.md](05-roadmap.md) and [06-decisions-and-risks.md](06-decisions-and-risks.md). A deep review (2026-11-29) found 32 problems and 456 open questions, collected in a workbook for management and the development team leads to decide together: see [09-plan-review.md](09-plan-review.md) and [09-phase0-decision-workbook.xlsx](09-phase0-decision-workbook.xlsx). Nothing in it is decided yet. Tier 0 answers come before the ERD.

**2026-12-07:** the draft proposals in the workbook were reset; all tiers are to be answered with management. The draft [ERD](10-erd-draft.md) and [permission matrix](11-permission-matrix-draft.md) are based on the old proposals and are outdated.

## Documents

| File | Contents |
| --- | --- |
| [01-module-map.md](01-module-map.md) | 1. Verdict on ChatGPT's 3 sections / 16 modules, mapping to the PDF, added modules M17–M21 |
| [02-current-state.md](02-current-state.md) | 2. What Opticore already has, and what is confirmed absent |
| [03-gap-matrix.md](03-gap-matrix.md) | 3. Gap matrix for all 21 modules, per section |
| [04-architecture.md](04-architecture.md) | 4. Architecture decisions D1–D7 and integration points |
| [05-roadmap.md](05-roadmap.md) | 5. Phased roadmap (Phases 0–8) |
| [06-decisions-and-risks.md](06-decisions-and-risks.md) | 6. Blocking questions Q1–Q9, owner decisions (PDF §22), risks |
| [implemented/07-cms-sections.md](implemented/07-cms-sections.md) | 7. CMS scaffolding: three sections for the mother admin (implemented) |
| [implemented/08-section-sidebar.md](implemented/08-section-sidebar.md) | 8. Section-separated sidebar (implemented) |
| [implemented/09-built-modules.md](implemented/09-built-modules.md) | Map of the modules built in December 2026: screens, code, scheduled jobs, settings |
| [09-plan-review.md](09-plan-review.md) | 9. Deep plan review: 32 problems found, how to use and return the decision workbook, remaining Phase 0 steps |
| [09-phase0-decision-workbook.xlsx](09-phase0-decision-workbook.xlsx) | 9. Decision workbook: all 456 open questions with options and examples, problems, previously recorded decisions, glossary (Tiers 0–3 to be filled in) |
| [10-erd-draft.md](10-erd-draft.md) | 10. **Draft** ERD: tables per database, key fields, cross-database references, design choices to review |
| [11-permission-matrix-draft.md](11-permission-matrix-draft.md) | 11. **Draft** permission matrix: roles × actions × scope, approval chains, migration of today's access, open questions |

Section numbers are kept from the original single document so earlier references (for example "section 7") still match.
