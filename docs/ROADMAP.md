# Roadmap and phase gates

1. Preserve the tested CodeQuiz baseline and historical record IDs.
2. Complete local Kidquill branding and cloud implementation. Verify migration behavior, account isolation, offline queue and recovery, and guest data preservation against isolated test fixtures.
3. Obtain the Kidquill project reference and a read-only schema inventory or approved access; confirm the existing region, permissions and deployment origins. Run end-to-end Auth, Data API and deletion checks on an approved **isolated** Supabase environment. Obtain owner approval before applying additive migrations or deploying the Edge Function to production.
4. Complete the [remaining Phase 2 email acceptance](PHASE_2_FINAL_ACCEPTANCE.md) on the approved target. With explicit owner authorization, proceed to the [Phase 3 lesson plan](PHASE_3_IMPLEMENTATION_PLAN.md). Later phases in the [master PRD](PRD.md) are gated separately.

The reported Tokyo configuration is from the brief, not independently verified. No region change or production operation was performed.

## Current status

- Phases 3, 4, 4.1 and 5 are implemented and locally verified. See the [Phase 3](PHASE_3_LOCAL_REPORT.md), [Phase 4](PHASE_4_LOCAL_REPORT.md) and [Phase 4.1/5](PHASE_5_LOCAL_REPORT.md) reports.
- Phase 5's two reviewed migrations were applied and verified on `xjnjusihusezvrkskvle` on 2026-12-08: 340 keys, 65 sets, 14 readings, 20/20 disposable RLS/evidence/deletion assertions, and no advisor errors. First-administrator assignment still needs separate approval; no deployment or role assignment has occurred.
- Public release remains blocked on the [mandatory live email acceptance](PHASE_2_FINAL_ACCEPTANCE.md) and owner release approval.
- Phase 7 supersedes the Phase 6 provider experiments. Study assistance uses authored cards and deterministic exercises. The [Phase 6.4.1 preflight](PHASE_6_4_1_PREFLIGHT_REPORT.md) is a historical record.
- [Phase 7](PHASE_7_REPORT.md) adds the local Studio publishing candidate: quiz and daily authoring, atomic JSON/CSV import, audit history, published-only catalogue delivery and version-pinned grading. Verified locally with **51 Vitest, 35 student, 12 Studio, 4 study and 3 account** scenarios. The [backup and rollout runbook](STUDIO_SECURITY.md) requires owner approval and real administrator and learner acceptance before any hosted claim.
- [Phase 7.1](PHASE_7_1_REPORT.md) prepares the v1.0 release: C-only student scope cleanup, privacy guidance, GitHub/Vercel configuration, repository secret scanning, read-only hosted inspection, migration/preflight/rollback SQL and the zero-cost SMTP assessment. The local candidate re-verified **51 Vitest and 54 browser scenarios**, mobile Lighthouse **99/100/100**, a **2.264 s** maximum LCP and a **130.7 kB** guest entry. The pending Phase 7 migration, backup, first administrator, live publishing and hosted email acceptance are still blocked on owner approval and missing local client tools.
