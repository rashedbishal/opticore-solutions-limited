# AgencyOS × Opticore — Gap Analysis & Development Plan

- **As of:** 2026-11-24 (repo at commit `aa8d7ea`)
- **Source blueprint:** `AgencyOS_Complete_Developer_Blueprint.pdf` (v1.0, prepared 23 Nov 2026)
- **Origin:** exported from the shared doc https://claude.ai/artifact/Uqd3qv7E5w7uuCfqSKSfhR. **These files are now the source of truth**; tick off questions and update statuses here.

## Current phase

**Built, deployed and manually tested; not yet in real use (2026-12-27).** All 456 planning questions are answered (sheets `12` to `15`), everything buildable without an outside account or a decision is built, and it went to the production server on 2026-12-14. The manual test run finished on 2026-12-27: 349 of 443 cases pass, 44 fail, and its exit criteria are **not met** (3 S1 and 10 S2 bugs open, see [testing/BUGS.md](testing/BUGS.md) and [testing/STATUS.md](testing/STATUS.md)). Left: those bugs, a staging site and off-server backup (need a server), a native mobile app and a few open decisions. The frontend redesign is tracked separately in [../frontend-redesign/PROGRESS.md](../frontend-redesign/PROGRESS.md).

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
| [16-progress-report.md](16-progress-report.md) | What is built, quality checks, risks and the history of updates |
| [17-decision-check.md](17-decision-check.md) | All 456 decisions marked against the code |
| [18-blueprint-comparison.md](18-blueprint-comparison.md) | The blueprint PDF against the code: built, changed by your decision, still open |
| [19-blueprint-audit.md](19-blueprint-audit.md) | Section-by-section audit of the PDF, the 13 gaps it found and how each was fixed |
| [21-manual-test-plan.md](21-manual-test-plan.md) | Manual test plan; results in [testing/](testing/) |
| [20-staging-deploy-checklist.md](20-staging-deploy-checklist.md) | Step-by-step checklist for the first staging deploy: server, environment, migrations, click-through, rollback, go/no-go |

Section numbers are kept from the original single document so earlier references (for example "section 7") still match.
