# Phase 5 hosted acceptance continuation

## Completed on the hosted project — read-only

On 2026-12-08, `get_project_url` returned `https://xjnjusihusezvrkskvle.supabase.co`; database queries ran as `supabase_read_only_user` with `transaction_read_only=on`. The ledger contains exactly:

| Version | Name |
| --- | --- |
| `20261205000100` | `kidquill_learning` |
| `20261205000200` | `kidquill_question_keys` |
| `20261208000100` | `learning_evidence` |
| `20261208000200` | `kidquill_studio` |

There are **340 grading keys, 340 version-1 keys, 65 ordered sets and 14 reading records**. Legacy-to-version-1 metadata differences: **0**. Auth users, Auth sessions, administrators, learning rows, evidence rows, Studio versions, audit rows and question reports were all **0**. No migration was reapplied and there were no disposable identities or records to clean up.

All ten application tables checked have RLS enabled, no anonymous table SELECT grant and no authenticated direct INSERT, UPDATE or DELETE grant. Authenticated SELECT on `kidquill_question_reports.reporter_id` is denied at the column level. These are read-only grant checks; signed-in cross-account visibility and report workflows still require the test identities below.

The ordered inventory digests match the current bundled bank: grading rows `4b1434e4d7657156ddf8bfbb6b80af80`; set rows `ba0c227f4fa0e63e68a1edac53f4653a`. The set digest orders by language, topic and the full ordered ID array (the earlier rollout digest did not specify a tie-breaker between sets in a topic).

The [read-only grader sweep](../supabase/operations/phase5-grade-readonly.sql) called the actual hosted `canonical_session` for **130 completed sessions** across **all 65 sets**, including **340 correct and 340 incorrect answers**. Every payload deliberately lied about its own correctness; the grader returned **zero grading, ordering or shape mismatches**. It returned counts only. The MCP role cannot call `adaptive_session` directly; matching the version registry is an inventory check, not hosted execution of the adaptive grader.

`delete-account` is **ACTIVE v1**. The actual endpoint returned **204** for allowed-origin CORS preflight (`http://127.0.0.1:4174`), **403** for an unapproved origin and **401** (`Sign in required`) for both a missing bearer and an invalid bearer with a nonexistent fixture UUID. Retrieved source confirms that `verify_jwt=false` delegates bearer verification to `auth.getUser(token)` in the handler. It requires a verified caller, exact matching `owner_id` and `DELETE` confirmation before calling the privileged deletion service. No deletion was attempted against an identity.

## Owner-gated bootstrap and test identities

1. Obtain separate approval to provision the test accounts and run the named write/cleanup scenarios. Use owner-controlled disposable inboxes; if the default mail service will not deliver to them, test with configured verified custom SMTP. Keep email confirmation on. Leave signup/confirmation/resend/expired link/recovery acceptance open until actual inboxes and links are exercised.
2. Record an explicit allowlist: one dedicated **Studio test administrator**, two distinct **student fixtures A and B**, and optionally a separate **fresh non-admin grading fixture** (or use A for grading before other work). Record UUIDs outside public reports, use independent browser profiles for administrator, A device 1, A device 2, and B, and never reuse personal accounts. Record run-specific Studio IDs, report IDs and audit IDs before eventual cleanup.
3. Use a read-only query scoped to the owner-confirmed UUID to verify it exists in `auth.users`, `email_confirmed_at is not null`, and the role is not already assigned. Confirm the exact UUID and project with the owner. **Require a separate admin-grant approval naming that UUID**. The reviewed [`phase5-bootstrap.sql`](../supabase/operations/phase5-bootstrap.sql) has SHA-256 `ed75b91e6fee4085ec4b70f3682319191c3119680c3c075f73bb97617fd8ff82` before substitution. The placeholder prevents accidental execution. After approval, the owner substitutes only the UUID and checks that the exact role exists and `kidquill_is_admin` returns true for that account and false for students. The bootstrap has not been run.
4. Use a separate loopback build/profile with the confirmed project URL, publishable key, and `VITE_KIDQUILL_EVIDENCE_SYNC=true` **only after that configuration is approved for hosted tests**. Port 4174 passed the deletion CORS probe; if a different origin is used, verify it separately. Keep the normal flag false; the example sets false and neither the current process nor `.env.local` enables it. Destroy the isolated browser profiles after testing; do not save browser storage state or bearer/refresh tokens in QA artifacts.

Read-only bootstrap preflight, with the owner-confirmed UUID bound as `$1`:

```sql
select email_confirmed_at is not null as confirmed,
  exists (select 1 from kidquill_private.admin_roles r where r.user_id = u.id) as already_admin
from auth.users u where u.id = $1::uuid;
```

### Signed-in execution matrix — pending approval and identities

| Area | Run and record |
| --- | --- |
| Studio | Verified admin opens Studio. On run-prefixed new content only, exercise draft/preview, validation, review, approval for export, history, archive/restore, ordered sets and import/export. Reject stale sequences, invalid transitions and well-formed RPC requests from student or the wrong owner. Verify direct writes fail, the audit entries exist, and no student sees drafts. Do not release the export. |
| Hosted grading RPCs | `npm run phase5:grade` already passed locally: **164 sessions and 1,360 graded attempts** using answers from the bundled bank (65 ordered sets × two outcomes, plus 17 adaptive groups × two). `npm run phase5:grade -- --hosted` uses the real RPCs only after `PHASE5_HOSTED_GRADING_APPROVED=xjnjusihusezvrkskvle` and the approved fresh non-admin `PHASE5_DISPOSABLE_UUID`, `PHASE5_DISPOSABLE_EMAIL`, `PHASE5_DISPOSABLE_PASSWORD`, exact `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are injected into the local process. It writes `p5-accept-*` sessions into the disposable account, never an administrator or existing workspace. It does not delete the account. |
| Evidence and isolation | With A in two real device profiles, record a reading visit, objective checks, matched hint, adaptive attempt and revision postponement. Go offline, answer and check an objective, reload, then reconnect and verify the accepted server revision and other-device restoration. Update different objectives concurrently; both must survive. For the same objective check later-time wins and unchecked wins an exact timestamp tie. Verify the newer projection does not overwrite a diverging accepted attempt prefix. B must not see A's rows and must be denied when supplying A's owner UUID. |
| Reports | Student A reports one published question. Verify duplicate report ID replay, rate limiting and denial of student resolution. Administrator can see and resolve it with an audit entry; no authenticated role can select `reporter_id`. Verify private reports/drafts do not leak through normal student queries. |
| Stale sessions | After owner-approved role revocation, reuse the disposable administrator's still-valid session and confirm `is_admin=false`, Studio reads filtered and privileged RPCs denied. Exercise expiry, global sign-out/refresh revocation, account switch and hard deletion as separate cases. Supabase documents that signed-out **access tokens stay valid until expiry**; the owner-bound RPCs do not check the active Auth session table. Immediate server rejection of a signed-out but unexpired token for the same live owner is therefore not established and would require separately reviewed changes if mandatory. See [Supabase sign-out semantics](https://supabase.com/docs/guides/auth/signout). |
| Hosted deletion and cleanup | With A signed in, test wrong confirmation and attempts against B's UUID before the positive case. Delete only a named, authorized disposable identity through the real Edge Function; check Auth lookup, refresh, evidence/learning/report cascade, retained-token rejection for deleted records and B's surviving records. After cleanup approval, remove only the remaining named accounts and exact test content/audit IDs. Studio versions and audit rows survive account deletion with author/reviewer/actor references cleared. Do not delete by timestamp, prefix alone, or emptied actor reference. Verify counts and report unauthorized or unresolved rows without deleting them. |

## SECURITY DEFINER and advisors

Read-only catalog inspection confirmed all six are `postgres`-owned, executable by `authenticated` only among the checked API roles (`anon` and `service_role` have no execute), and have empty `search_path`. Each definition digest matches the four local migrations replayed in isolated PostgreSQL. The local revocation fixture also checks that a retained caller claim does not preserve revoked Studio permissions or recreate a deleted user's evidence rows. These results do not substitute for real signed-in hosted authorization tests.

| Function | Authorization and scope reviewed |
| --- | --- |
| `kidquill_is_admin` | Returns membership in the private roles table for `auth.uid()`; does not trust editable Auth metadata. |
| `kidquill_write_learning` | Requires `owner_id = auth.uid()`; validates payload, server-grades sessions and serializes per owner. Direct client table writes are denied. |
| `kidquill_write_evidence` | Same owner binding and serialization, with versioned grades, pinned attempt identity for hints, and deterministic merge rules. |
| `kidquill_studio_change` | Requires current role and matching owner, checks version/sequence and state transitions, and records mutations. The DB checks bounds and structural envelope, not the full educational validity of content. Review/export tooling remains mandatory. |
| `kidquill_report_question` | Receives no client-selected reporter; derives the caller, checks question/version, validates fields and limits reports per caller. |
| `kidquill_resolve_report` | Rechecks matching caller and current administrator membership; audits actual resolutions. |

Security advisor: **six [authenticated definer warnings](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)** and **five [private RLS/no-policy INFO notices](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)**. The RPCs are intended entry points; private tables use deny-by-default RLS. There were no advisor errors. Performance advisor: **three [unindexed foreign keys](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)** as optimization candidates:

- `public.kidquill_studio_audit.actor_id`
- `public.kidquill_studio_versions.author_id`
- `public.kidquill_studio_versions.reviewer_id`

Covering indexes may reduce lookup work during Auth deletion (`ON DELETE SET NULL`) as Studio history grows. Measure before proposing a separately approved migration; none was added.
