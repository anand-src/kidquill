# Phase 7 implementation plan

1. Preserve a copy of the pre-change workspace, then remove the local model integrations and test harnesses. Keep authored C assistance, deterministic templates, adaptive practice and the offline course.
2. Extend the Studio version registry in an additive migration. Retain existing content and evidence rows. Restrict authoring to the existing database admin role; expose reviewed student content through a separate catalogue RPC.
3. Add explicit quiz and daily-schedule authoring, ordered version-pinned snapshots, import previews with transactional confirmation, audit history, and course and lesson delivery in the published library.
4. Keep bundled C practice available with no database connection. Cache downloaded versions independently of current discovery. Assign signed-in quiz runs and persist grades on the server. Never let a client submit correctness or XP.
5. Verify migrations and roles in isolated PostgreSQL; exercise administration and learner delivery in separate local browser profiles. Measure the guest build and document the scope of the fixture.
6. After owner approval only, follow the [backup, rollout and first-admin runbook](STUDIO_SECURITY.md). Require a real administrator and a separate learner to finish the hosted lifecycle.

See the [implementation report](PHASE_7_REPORT.md) for verified results and open items.
