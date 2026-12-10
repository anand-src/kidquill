# Roadmap and phase gates

1. Preserve the tested CodeQuiz baseline and historical record IDs.
2. Complete local Kidquill branding and cloud implementation. Verify migration behavior, account isolation, offline queue and recovery, and guest data preservation against isolated test fixtures.
3. Obtain the Kidquill project reference and a read-only schema inventory or approved access; confirm the existing region, permissions and deployment origins. Run end-to-end Auth, Data API and deletion checks on an approved **isolated** Supabase environment. Obtain owner approval before applying additive migrations or deploying the Edge Function to production.
4. Complete the [remaining Phase 2 email acceptance](PHASE_2_FINAL_ACCEPTANCE.md) on the approved target. With explicit owner authorization, proceed to the [Phase 3 lesson plan](PHASE_3_IMPLEMENTATION_PLAN.md). Later phases in the [master PRD](PRD.md) are gated separately.

The reported Tokyo configuration is from the brief, not independently verified. No region change or production operation was performed.

## Current status

- Phases 3, 4, 4.1 and 5 are implemented and locally verified. See the [Phase 3](PHASE_3_LOCAL_REPORT.md), [Phase 4](PHASE_4_LOCAL_REPORT.md) and [Phase 4.1/5](PHASE_5_LOCAL_REPORT.md) reports.
- Phase 5's two reviewed migrations were applied and verified on `xjnjusihusezvrkskvle` on 2026-12-08: 340 keys, 65 sets, 14 readings, 20/20 disposable RLS/evidence/deletion assertions, and no advisor errors.
- On 2026-12-09 the hosted project gained three confirmed email accounts, six learner rows and one administrator role; the Phase 7 schema was also applied outside the migration tool, so the ledger does not list `20261209000100`. No deployment has occurred from this workspace. See the [Phase 7.1 reconciliation](PHASE_7_1_REPORT.md#hosted-state-reconciliation--2026-12-10).
- Public release remains blocked on the [mandatory live email acceptance](PHASE_2_FINAL_ACCEPTANCE.md), the ledger repair, a verified off-host backup and owner release approval.
- Phase 7 supersedes the Phase 6 provider experiments. Study assistance uses authored cards and deterministic exercises. The [Phase 6.4.1 preflight](PHASE_6_4_1_PREFLIGHT_REPORT.md) is a historical record.
- [Phase 7](PHASE_7_REPORT.md) adds the local Studio publishing candidate: quiz and daily authoring, atomic JSON/CSV import, audit history, published-only catalogue delivery and version-pinned grading. The [backup and rollout runbook](STUDIO_SECURITY.md) requires owner approval and real administrator and learner acceptance before any hosted claim.
- [Phase 7.1](PHASE_7_1_REPORT.md) prepares the release: C-only student scope cleanup, privacy guidance, GitHub/Vercel configuration, repository secret scanning, hosted inspection, migration/preflight/rollback SQL and the zero-cost SMTP assessment. On 2026-12-10 the v1.1.0 tree re-verified **71 Vitest and 35 guest browser scenarios**, Lighthouse **98/100/100/100** mobile and **100** desktop, and a **131.5 kB** guest entry; mobile LCP ranged **2.287–2.525 s**, so the 2.5 s budget was met in two of three runs and missed once. Live publishing acceptance, the ledger repair, the encrypted backup and hosted email acceptance remain blocked.
