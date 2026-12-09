# Kidquill Phase 2.3 — Hosted acceptance

**Status: hosted deployment, real-account sync, RLS and deletion verified. Final acceptance remains open for email registration, confirmation and recovery.** The owner approved `xjnjusihusezvrkskvle` as the temporary acceptance target and `http://127.0.0.1:4174` as its application origin. The frontend is served on loopback.

## Database migration and inventory

Preflight matched the Phase 2.2 inventory. The scoped MCP endpoint and Dashboard confirmed the project; SQL returned zero Auth users, Storage buckets and objects, `public` relations and functions, and no app schema or migration history. Both approved files matched their reviewed SHA-256 digests before deployment.

Using the authenticated, project-scoped Dashboard SQL Editor, both migrations were applied in order in one guarded transaction. The two original files are unchanged. The standard `supabase_migrations.schema_migrations` ledger was created in the same transaction and locked to management access; both full source texts were stored and their hosted SHA-256 digests rechecked.

| Version | Hosted result |
| --- | --- |
| `20261205000100_kidquill_learning` | Applied; source digest `fec207a6d1409054f6add88d7ad303681651812820d867f49ac7b92d24735840` |
| `20261205000200_kidquill_question_keys` | Applied; source digest `fd79ec27c865f0dd5ae58282fe9ab68314114537c4bd2747278d00c32f17cf09` |

| Relation | Hosted columns and constraints |
| --- | --- |
| `public.kidquill_learning` | `user_id uuid`, `kind text`, `record_id text`, nullable `content jsonb`, `revision bigint`, `updated_at timestamptz`. Primary key `(user_id, kind, record_id)`, unique index `(user_id, revision)`, cascading FK to `auth.users`, plus record-kind, ID, revision and content checks. |
| `kidquill_private.admin_roles` | Primary key and cascading Auth FK `user_id uuid`; `assigned_at timestamptz`. Empty after migration. |
| `kidquill_private.question_keys` | Primary key `id text`; `language text`, `topic text`, `multiple boolean`, `option_ids text[]`, `correct_ids text[]`. Cardinality and option membership checks. **320 seed rows**. |
| `kidquill_private.lesson_sets` | Composite primary key on `language text`, `topic text`, `question_ids text[]`; nonempty bounded sets. **61 seed rows**. |

The four application tables have RLS and five indexes altogether. There are no app triggers. The owner-only `kidquill_read_own` policy applies to authenticated reads; the only client grants are authenticated `SELECT` and execution of `kidquill_write_learning` and `kidquill_is_admin`. Both public functions are `SECURITY DEFINER` with an empty `search_path`; the two private helpers are invoker functions with the same pinned path. Effective checks denied all three API roles direct writes and use of the private and migration schemas. [Live anonymous API checks](../artifacts/phase2.3/final/hosted-anonymous-api.json) independently denied table reads, inserts and both RPCs (`401/42501`) and rejected private and migration profile requests (`406/PGRST106`).

## Post-migration advisors

- [Security Advisor](https://supabase.com/dashboard/project/xjnjusihusezvrkskvle/advisors/security): the refreshed Dashboard showed **0 errors, 2 database warnings, and 3 informational findings**. The authenticated `get_issues` check also flagged one Auth warning: [leaked password protection is disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). The two database warnings are for [authenticated public `SECURITY DEFINER` RPCs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). That access is deliberate: the functions bind operations to `auth.uid()` and preserve private grading and role data. The three [RLS without client policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) findings are on private tables, consistent with their closed API surface.
- [Performance Advisor](https://supabase.com/dashboard/project/xjnjusihusezvrkskvle/advisors/performance): **0 errors, warnings or suggestions** after refresh, confirmed by the completed MCP issue check.

## Application and authentication

`.env.local` contains the verified project URL and publishable key. The Dashboard persisted the Site URL `http://127.0.0.1:4174/` and the exact `?kidquill_auth=confirm` and `?kidquill_auth=recovery` return URLs. Email confirmation remains required. Google is disabled in both project and frontend. A fresh browser on the configured production preview reached live Supabase Auth and displayed the expected error for `400 invalid_credentials`; [browser probe](../artifacts/phase2.3/final/hosted-browser-auth-probe.json).

**Email acceptance is blocked.** Custom SMTP was off in the Dashboard, and no owner-controlled inboxes were provided. [Supabase’s default SMTP](https://supabase.com/docs/guides/auth/auth-smtp) only supports pre-authorized project team addresses and is rate-limited. For dedicated non-team inboxes, configure a verified sender, SMTP host, port, username and password in [Auth → SMTP Settings](https://supabase.com/dashboard/project/xjnjusihusezvrkskvle/auth/smtp). Provide two controlled test inboxes and access to their confirmation and recovery links. No global Auth setting was changed to skip verification. Dashboard-created disposable fixtures were used separately for real session and data tests; they do not validate registration or mail delivery.

## Edge Function

`delete-account` was deployed through the Dashboard using the two reviewed source files; a subsequent MCP download matched both normalized local SHA-256 digests. `KIDQUILL_ORIGINS` is limited to `http://127.0.0.1:4174`, and the legacy gateway JWT switch is off as specified by `supabase/config.toml`; the handler checks the real bearer token with Auth. [Live function probes](../artifacts/phase2.3/final/edge-probes.json) returned `204` for the approved preflight, `403` for an unapproved origin, `401` for missing and rejected tokens, and `405` for an unsupported method.

The [hosted acceptance script](../scripts/verify-hosted-acceptance.mjs) targets only the approved project and loopback origin. It requires separate reserved-domain disposable fixtures supplied through `KIDQUILL_TEST_EMAIL_A/B` and `KIDQUILL_TEST_PASSWORD_A/B`, along with the public app configuration, Chrome executable, local Lighthouse CLI path (`KIDQUILL_LIGHTHOUSE_CLI`) and an approved temporary directory (`KIDQUILL_TEST_TEMP`). It attempts deletion of both fixtures during cleanup. Never run it with a real account. A new run requires new disposable users.

## Hosted test results and cleanup

The [final hosted acceptance run](../artifacts/phase2.3/final/hosted-acceptance.json) passed these checks against Supabase:

| Area | Result |
| --- | --- |
| Authentication | Real wrong-password response, successful password sign-in with pre-confirmed fixtures, session restoration on reload, and logout. Email registration, delivery, verification and recovery were not exercised. |
| Guest import and sync | No rows before consent; repeated transfer did not duplicate the record. A separate browser profile restored the answered session. An offline attempt showed feedback immediately and synced on reconnect. Bookmark and theme changes reached the second profile. |
| Concurrent updates | Two writes at the same revision produced one winner and one conflict. Identical replay preserved the winning revision. |
| Hosted RLS | With real JWTs and records for both students, each could read their own rows and neither could read or write the other's. Account switching kept the first account's session private. Direct record updates and role insertion were rejected; each student got `false` from the admin-check RPC. |
| Deletion | Cross-account deletion and incorrect confirmation were rejected. Confirmed UI deletion preserved original guest progress and left the other test account intact. The deleted identity failed Auth user lookup and refresh. An already issued JWT could still reach PostgREST before expiry, but got an empty result after the associated rows were removed. |
| Cleanup | Both rounds' disposable accounts were removed. A final hosted SQL count verified **0 Auth users, identities or sessions; 0 learning or admin rows**. The 320 grading keys and 61 lesson sets remain. |

The [first hosted run](../artifacts/phase2.3/final/hosted-acceptance-first-run.json) timed out during the account switch. The rerun waited for logout to finish before signing in as the other student, checked the hosted token response, and passed. OpenCode's project-scoped MCP configuration was restored to read-only and confirmed with `transaction_read_only = on`.

## Local regression and performance

Type checking, lint, the production build, [20 Vitest tests](../artifacts/phase2.3/final/vitest.json), [29 Playwright guest tests](../artifacts/phase2.3/final/playwright.json), and [3 cloud fixture tests](../artifacts/phase2.3/final/cloud-browser.json) passed. The [browser matrix](../artifacts/phase2.3/final/matrix.json) passed. All **320 C questions** and **37 C17 output checks** were preserved. The [configured bundle scan](../artifacts/phase2.3/final/frontend-secret-scan.json) found no privileged Supabase credential patterns across 24 assets. See [Phase 2.3 performance measurements](PERFORMANCE.md#phase-23-guest-and-hosted-build).
