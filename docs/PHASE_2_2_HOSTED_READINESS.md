# Kidquill Phase 2.2 — Hosted readiness

**Status:** Read-only hosted inspection completed. Hosted migration and live acceptance are pending approval and an isolated target. No hosted changes were made.

## Hosted inventory

Authenticated Supabase MCP returned `https://xjnjusihusezvrkskvle.supabase.co`, matching the supplied project reference. SQL executed successfully on database `postgres`, PostgreSQL 17.12, with `pg_is_in_recovery() = false` and `transaction_read_only = on`. Auth settings and PostgREST responded; Supabase health issue checks completed with no findings. The scoped connection does not expose the project display name, region, infrastructure status, or backup capabilities.

| Schema | Relations observed |
| --- | --- |
| `public`, `graphql`, `graphql_public`, `pgbouncer` | No tables, views, materialized views, or foreign tables |
| `auth` | 27 managed tables, including `users`, `identities`, `sessions`, and Auth migration history |
| `storage` | 10 managed tables, including `buckets`, `objects`, and Storage migration history |
| `realtime` | Partitioned `messages` and tables `subscription`, `schema_migrations` |
| `extensions` | Views `pg_stat_statements`, `pg_stat_statements_info` |
| `vault` | Table `secrets` and view `decrypted_secrets`; no contents queried |
| `kidquill_private`, `supabase_migrations` | Not present |

| Managed schema | Columns | Constraints | Foreign keys | Functions | Non-internal triggers | Indexes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `auth` | 275 | 110 | 24 | 4 | 0 | 112 |
| `extensions` | 51 | 0 | 0 | 55 | 0 | 0 |
| `graphql` | 0 | 0 | 0 | 0 | 0 | 0 |
| `graphql_public` | 0 | 0 | 0 | 1 | 0 | 0 |
| `pgbouncer` | 0 | 0 | 0 | 1 | 0 | 0 |
| `realtime` | 22 | 5 | 0 | 19 | 1 | 6 |
| `storage` | 91 | 26 | 6 | 24 | 11 | 27 |
| `vault` | 17 | 1 | 0 | 5 | 0 | 2 |

Exact counts: **0 Auth users, 0 storage buckets, 0 storage objects**. The estimated live-row inventory showed 85 Auth, 82 Storage, and 98 Realtime migration rows, with zero on the other counted tables. Managed migration histories are separate from app migration history: MCP returned **no project migrations** and SQL found no `supabase_migrations.schema_migrations` relation. MCP returned no development branches or Edge Functions.

<details>
<summary>Managed Auth and Storage table names</summary>

- `auth`: `audit_log_entries`, `custom_oauth_providers`, `flow_state`, `identities`, `instances`, `mfa_amr_claims`, `mfa_challenges`, `mfa_factors`, `mfa_recovery_code_sets`, `mfa_recovery_codes`, `oauth_authorizations`, `oauth_client_states`, `oauth_clients`, `oauth_consents`, `one_time_tokens`, `refresh_tokens`, `saml_providers`, `saml_relay_states`, `schema_migrations`, `scim_tokens`, `scim_users`, `sessions`, `sso_domains`, `sso_providers`, `users`, `webauthn_challenges`, `webauthn_credentials`.
- `storage`: `bucket_lifecycle_states`, `buckets`, `buckets_analytics`, `buckets_vectors`, `lifecycle_abandoned_artifacts`, `migrations`, `objects`, `s3_multipart_uploads`, `s3_multipart_uploads_parts`, `vector_indexes`.

</details>

The app schema has zero columns, constraints, indexes, triggers, and functions. `pg_policies` showed no policies; several managed tables have RLS enabled without client policies. The `anon`, `authenticated`, and `service_role` roles have schema `USAGE` but no schema `CREATE` on `public`, `graphql_public`, `auth`, and `storage`. Schema usage does not imply Data API exposure. Read-only PostgREST profile probes accepted `public` and `graphql_public` (missing table, `PGRST205`) and rejected `auth`, `extensions`, `graphql`, `pgbouncer`, `realtime`, `storage`, `vault`, and `kidquill_private` (`PGRST106`). The public `postgres` defaults grant `TRUNCATE`, `REFERENCES`, `TRIGGER`, and `MAINTAIN` on newly created tables to the client roles. The proposed app migration explicitly revokes all table grants before granting authenticated `SELECT`.

### Advisors and Auth

- Security and performance advisor endpoints each returned **zero lints**. The issues endpoint marked security, performance, and health complete with zero issues. This was a pre-migration scan; rerun after deployment to the isolated project.
- Auth settings returned email as the only enabled provider, signups permitted, and email autoconfirm disabled. Google, phone, SAML, anonymous users, and passkeys were disabled. The settings endpoint did not establish sender, SMTP delivery, redirect allowlist, Site URL, or production rate limits. No emails were sent and no test accounts were created.
- The server derives correctness from submitted option IDs. Offline practice necessarily bundles answer content; treat scores as practice progress, not as proof of unaided performance.

## Schema delta and migration order

Hosted-generated `public` types contain no tables, views, functions, or enums. Keep the local [application types](../src/services/cloud/database.types.ts), generated from both migrations; the hosted snapshot reflects the current empty schema.

| Order | File | Expected changes and checks |
| --- | --- | --- |
| 1 | [`20261205000100_kidquill_learning.sql`](../supabase/migrations/20261205000100_kidquill_learning.sql) | Creates `public.kidquill_learning` and three private tables (`question_keys`, `lesson_sets`, `admin_roles`). The two `user_id` foreign keys reference `auth.users` with cascade on account deletion. Adds primary keys, including `(user_id, kind, record_id)`, and the `(user_id, revision)` unique index for pull pagination. Enables RLS on all four tables; `kidquill_read_own` restricts reads, and writes go through the authenticated `kidquill_write_learning` RPC. Adds the authenticated `kidquill_is_admin` RPC and two private helpers. No app triggers. |
| 2 | [`20261205000200_kidquill_question_keys.sql`](../supabase/migrations/20261205000200_kidquill_question_keys.sql) | Seeds 320 versioned grading keys and 61 published set sequences. No student or admin data is seeded. |
| After SQL | [`delete-account`](../supabase/functions/delete-account/) | Deploy with approved origins and server-side Auth administration only; validate on dedicated accounts in isolation. |

Both versioned files are missing hosted and already form the exact proposed SQL. No name collision or data conversion was identified, and no replacement migration is needed. The indexes and owner RLS policy are absent because the app table does not exist yet. The [post-migration SQL](../supabase/inspection/phase22-post-migration.sql) checks history, seed counts, RLS, grants, pinned search paths, and indexes. Repeat the [read-only catalog inventory](../supabase/inspection/phase21-readonly.sql), profile probes, type generation, and advisor checks on the approved target.

Reviewed SHA-256 digests:

- `20261205000100`: `fec207a6d1409054f6add88d7ad303681651812820d867f49ac7b92d24735840`
- `20261205000200`: `fd79ec27c865f0dd5ae58282fe9ab68314114537c4bd2747278d00c32f17cf09`

The [disposable PostgreSQL check](../artifacts/phase2.2/migration-readiness.json) ran both migrations with simulated permissive table defaults, then verified seed counts, four RLS-enabled tables, and restricted effective grants. The rollback denied authenticated access while preserving a fixture record. The [local guest bundle scan](../artifacts/phase2.2/final/frontend-secret-scan.json) found no privileged Supabase key patterns in 24 assets; repeat against the configured build.

## Execution, preservation, and rollback

1. Confirm a **separate approved** Supabase project/branch, its exact ref, public URL, application origin, and test inboxes. Use an authorized operator with target management privileges for deployment, and the approved database migration role (`postgres` or equivalent with ownership/schema, Auth FK reference, policy, and grant permissions). Keep database credentials and function secrets outside Vite and chat.
2. Before any approval-gated migration, refresh the inventory and migration history on that target, verify backup availability, timestamp and restore path, and record the current Auth/Data API and function configuration. Confirm a usable restore point with the owner before any production rollout. Review the dry-run for exactly the two tracked versions; if an unexpected version or conflict appears, stop for reconciliation.
3. Apply the two migrations in order only after explicit approval for the target. They are additive; there is no backfill or change to guest storage, question IDs, existing managed schemas, or backup format. Verify the catalog and run the configured build against that isolated target. Complete real Auth, two-identity RLS, separate-profile offline sync, and self-deletion acceptance before review of any production rollout.
4. If rollback is approved, allow pending account exports or sync where possible before restoring the guest-only frontend and disabling the deletion function. The [revoke script](../supabase/inspection/phase22-disable-cloud.sql) closes direct access to the Kidquill table and RPCs without dropping data or rewriting migration history. Use it as a separately reviewed forward migration if needed. After a fix and renewed acceptance, re-enable the API with the original three grants (`SELECT` on `kidquill_learning`, `EXECUTE` on both RPCs, all to `authenticated`).

## Remaining owner actions

1. Provide the isolated project/branch reference and explicitly approve deploying the two migrations and deletion function there, creating disposable users, and deleting a dedicated test account. Production remains read-only.
2. Provide the approved application origin and controlled test inboxes. Configure Site URL, exact confirmation/recovery return URLs, SMTP sender and delivery, and `KIDQUILL_ORIGINS`. Google stays disabled unless separately requested and configured.
3. Set the isolated target’s `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Once the target is ready, real Auth, cross-device sync, and hosted RLS still need acceptance. See the [Phase 2.1 test matrix](PHASE_2_1_HOSTED_ACCEPTANCE.md#4-authentication-and-synchronization) and [performance report](PERFORMANCE.md).

## Regression results

The final build, type checking, lint, [20 Vitest tests](../artifacts/phase2.2/final/vitest.json), [29 production Playwright tests](../artifacts/phase2.2/final/playwright.json), and [3 account fixture tests](../artifacts/phase2.2/final/cloud-browser.json) passed. The bank still contains 320 questions and all 37 C17 output validations passed. The [browser matrix](../artifacts/phase2.2/final/matrix.json) passed in both themes at all required widths on Chrome, Edge, Firefox, and Playwright WebKit, plus 200% Chromium zoom. All local performance targets passed; see the [final benchmark and repeat control](PERFORMANCE.md#final-build-and-confirmation).
