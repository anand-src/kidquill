# Phase 4.1 hosted readiness

See [Phase 5 hosted acceptance continuation](PHASE_5_HOSTED_ACCEPTANCE.md) for the current hosted inventory, exhaustive read-only grading results, administrator approval and signed-in test gates.

## Read-only inventory

Authenticated MCP connected to Kidquill `xjnjusihusezvrkskvle` with `transaction_read_only=on`. The migration ledger contained `20261205000100 kidquill_learning` and `20261205000200 kidquill_question_keys`. RLS was enabled on all four application tables. There were **320 keys**, **61 ordered sets**, **320 distinct set question IDs**, no broken or wrong-topic set references, and zero Auth users, learning rows or administrator assignments. No evidence or Studio tables were present.

`authenticated` could select its RLS-filtered `kidquill_learning` records, could not insert directly, and had no usage of `kidquill_private` or SELECT on its grading keys. The existing `kidquill_is_admin` and `kidquill_write_learning` routines used empty search paths and disallowed anonymous execution. `delete-account` was active at version 1; its existing application handler authenticates the user through Supabase Auth before deleting. The Phase 2 disposable-user acceptance is historical evidence; no delete or sign-in was attempted on the hosted project during this phase.

The read-only security advisor reported three intentional [private RLS tables with no policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) and two existing [authenticated definer warnings](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). Performance and health showed no findings. Post-migration advisors are recorded below.

## Rollout result (2026-12-08)

The owner authorized the two migrations subject to backup and dry-run verification. Both files were re-hashed immediately before execution and applied verbatim, in order, through the Supabase Dashboard SQL editor running as `postgres`. The connected MCP database tool is restricted to `supabase_read_only_user` and cannot perform DDL or DML. Migration-history rows were recorded for both versions so a later `supabase db push` does not reapply them.

- Pre-apply state matched the dry run exactly: **320 keys**, **61 sets**, **320 distinct set questions**, zero broken slots, zero Auth users, zero learning rows and zero administrators.
- Post-apply state: **340 keys**, **340 version-1 keys**, **65 ordered sets**, **14 reading records**, 340 distinct set questions, zero broken references, zero user rows and zero administrators.
- `phase5-verify.sql` executed with all three result sets: the inventory above; every application table with RLS enabled, no anonymous read and no authenticated direct insert; all six definer functions with empty search paths and no anonymous execute.
- Disposable acceptance: **20/20 assertions passed** for own-row RLS, cross-account read isolation, all five evidence kinds, hint-to-answer binding, cross-account and direct-write denial, invalid-objective rejection and Auth deletion cascade. Both disposable identities were deleted before commit and the temporary results table was dropped. See the [acceptance record](../artifacts/phase5/hosted-acceptance.json) and [apply log](../artifacts/phase5/hosted-migration-apply.json).
- Post-migration advisors: no errors. Security reported five intentional private-RLS tables and six intentional authenticated definer functions. Performance reported three informational unindexed Studio author/actor foreign keys; covering indexes would be a separate reviewed migration.
- `VITE_KIDQUILL_EVIDENCE_SYNC` remains **false**. No administrator was assigned, no content was published and no deployment occurred.

## Exact approval package

| Order | File | SHA-256 |
| --- | --- | --- |
| 1 | [`20261208000100_learning_evidence.sql`](../supabase/migrations/20261208000100_learning_evidence.sql) | `26002f3fdf873be4df0c74a139c625f28bfbcf1c8c54080e853da836be1f52c7` |
| 2 | [`20261208000200_kidquill_studio.sql`](../supabase/migrations/20261208000200_kidquill_studio.sql) | `dbfd2ed4b09d32fc1a7677b339d8d28c6d19145c94864ef3b763285fd1ed04c2` |
| Verify | [`phase5-verify.sql`](../supabase/operations/phase5-verify.sql) | `d53a04e940c75c2549555e29db165f28178c7560d029b079bed69b4d8c0217f1` |
| Separate owner assignment | [`phase5-bootstrap.sql`](../supabase/operations/phase5-bootstrap.sql) | `ed75b91e6fee4085ec4b70f3682319191c3119680c3c075f73bb97617fd8ff82` (before substituting the approved UUID) |
| Optional forward rollback | [`phase5-disable.sql`](../supabase/operations/phase5-disable.sql) | `e5029e60396a80e2f5b1e4320b175eaa2801f3b17f8960ca2e8c5e1f73773d9f` |

Approval was granted for the two files only. Both were applied in order to the exact reference above **after** a restorable logical backup and an isolated dry run, and both matched their published SHA-256 digests before execution. No administrator, data cleanup, feature-flag change or deployment was executed. Administrator assignment remains a separate approval for one owner-selected, already-confirmed Auth UUID; no email or password is needed in the SQL. Keep `VITE_KIDQUILL_EVIDENCE_SYNC=false` until the owner accepts hosted verification.

The post-apply verify file, advisors and disposable-identity acceptance are complete: **340** pinned keys, **340** v1 keys, **65** sets, **14** reading records, zero administrators before bootstrap, no direct student writes, and **20/20** RLS/evidence/deletion assertions. Remaining rollout steps are the separately reviewed bootstrap for an owner-confirmed UUID, a signed-in Studio acceptance with that administrator, both browser profiles, every new graded set, legacy and adaptive sessions, offline reconnect, concurrent objectives and reports. Mandatory live confirmation/recovery mail acceptance is tracked in [Phase 2](PHASE_2_FINAL_ACCEPTANCE.md).

## Preservation and conflict resolution

- The existing owner-scoped v1 session/backup protocol is not replaced. The grading registry snapshots `(question ID, version)` and the adaptive grader checks the version bound to each question position. Existing four supplemental sets are additive; the original 320 keys and 61 ordered sets are retained.
- A separate owner-scoped table keeps new records away from existing clients. Per-owner transaction locking makes revision cursors commit-ordered. Adaptive sessions and supplemental sessions merge by immutable session identity and accepted answer prefix; incompatible answers keep the accepted copy.
- Reading visits merge by latest timestamp. Each objective reconciles independently by timestamp, with unchecked winning equal-time conflicts. Completion is derived only when all required objectives are checked. A v1 historical reading only backfills positive known checks and actual visits.
- A hint matches the accepted session, question, answer time and selected option IDs. An observed `true` wins over `false`, and omission remains unknown. Postponements take the latest UTC date for that accepted attempt identity. Original answers remain the revision history and source for mastery and misconception projections. The server never accepts an authoritative mastery percentage.
- Workspace-local pending evidence and accepted projections are written in IndexedDB. The client flushes standard practice before sending dependent hints, verifies the response owner, and never transfers guest evidence without the existing explicit copy action.

For rollback, first disable the client flag and withdraw the Studio entry build. If approved, apply the forward revoke file without dropping schema or evidence. Continue serving the compatible student build and preserve data for reconciliation and any later re-enable review.
