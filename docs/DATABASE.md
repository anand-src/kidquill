# Database, migrations and rollback

## Local and cloud data

Guest storage keeps `codequiz-learning`, `codequiz.preferences.v1`, v1 backup payloads and the existing service-worker cache prefix. Account databases add a durable outbox, per-record revisions and an incremental cursor. Account preferences have a separate LocalStorage mirror. Session, bookmark and question identifiers survive rebranding.

`public.kidquill_learning` stores per-account session documents, bookmark tombstones, and one preference record. This deliberately mirrors the existing session model: account/record identity is enforced by a composite primary key; attempts are append-only within each session. No additional content authoring, AI or mastery tables were introduced. Current topic mastery and XP are derived from the accepted attempts. `kidquill_private.question_keys` and `lesson_sets` are the versioned migration snapshots used by the grading function. `admin_roles` is protected and read through a boolean self-check; it grants no access to student progress.

The RPC binds each request to the signed-in owner, bounds payloads, validates session positions and published question sets, and recomputes correctness. Replays of the same record do not create a revision. Incompatible attempts keep the cloud copy and report a conflict. Bookmarks and preferences are conditional on the record revision, so stale edits cannot silently resurrect a deleted bookmark. Writes take a per-owner transaction lock; account reads page by the resulting monotonic revisions. Server time and device time are not used to measure ability. Device-reported attempt timing is not a high-trust analytics source.

## Local reproduction

- `npm run test` installs the migration SQL into a fresh PGlite PostgreSQL engine via `scripts/isolated-postgres.ts`. It exercises database grants and RLS, not a hosted GoTrue/PostgREST deployment.
- `npm run e2e:cloud` exercises the official frontend SDK against isolated HTTP fixtures. It does not send email or contact a hosted provider.
- `npm run cloud:types` generates the frontend database contract from the checked-in migrations in isolated PostgreSQL. After linking an approved target, compare with `supabase gen types typescript --local` (or `--project-id <verified-ref>` for an authorized target).
- With an official Supabase CLI and Docker on a development machine, run `supabase start`, using the tracked local config. Use Mailpit to verify confirmation and recovery without sending real email. `supabase/config.toml` is a **local** project configuration; do not substitute a production ref for `kidquill-local`. The Windows npm CLI wrapper in this workspace could not locate its platform binary; neither Docker nor an existing CLI was available.

## Before any hosted writes

The project reference `xjnjusihusezvrkskvle` and its URL were verified through authenticated read-only inspection. See the [Phase 2.2 hosted inventory and migration plan](PHASE_2_2_HOSTED_READINESS.md) for the findings and approval gates, and the [Phase 2.1 acceptance report](PHASE_2_1_HOSTED_ACCEPTANCE.md#4-authentication-and-synchronization) for the remaining live tests.

The owner subsequently approved this project for temporary acceptance. Both versions are recorded in its migration ledger; see the [Phase 2.3 hosted report](PHASE_2_3_HOSTED_ACCEPTANCE.md) before planning any further migration.

1. Ask the project owner for the project reference, URL, publishable key, approved application origin, and read-only schema/migration inventory or authorized read-only access. Confirm the reference and region belong to Kidquill. Resolve any existing names/grants before applying migrations.
2. Inspect schemas, grants and migration history read-only. Back up the project with the owner and confirm what restore procedures are available for its plan. Test both migrations and the Edge Function on a separate approved Supabase environment.
3. Review the SQL diff and `supabase db push --dry-run` against the explicitly verified ref. Run no production reset. Apply only after owner review and approval. Confirm that the Data API exposes `public`, and does not expose `kidquill_private`.
4. Configure exact approved redirect URLs for `?kidquill_auth=confirm`, `recovery`, and `oauth`, email confirmation/SMTP, and optional Google OAuth. Put approved app origins into the Edge Function secret `KIDQUILL_ORIGINS`. Deploy `delete-account` with the tracked function config only after approval. The function verifies user tokens with Auth before any delete.
5. Add the trusted project URL and **publishable** key to the frontend build environment. Enable the Google flag only after verifying provider configuration. Never send server credentials to Vite or paste them in chat.

The normal email flows use SDK PKCE on the browser that initiated the link. If verification must work on another device, configure Supabase's email templates to use the token hash flow with the approved application base URL: `?kidquill_auth=confirm&token_hash={{ .TokenHash }}` for confirmation and `?kidquill_auth=recovery&token_hash={{ .TokenHash }}` for recovery. Verify both paths with isolated test accounts before enabling the templates.

## Rollback

To withdraw cloud access without losing records, remove the frontend cloud configuration and redeploy the guest-capable build. The browser still reads the existing guest DB on the same origin. Previously synced records remain in PostgreSQL and scoped caches; export them from a verified account before shutting down access. Do not drop tables as a rollback shortcut. If hosted rollback is approved, use a reviewed forward migration to revoke the RPC/SELECT grants and disable the Edge Function while preserving tables. Restore code locally from [`source-before-rebrand.tar.gz`](../artifacts/kidquill-baseline/source-before-rebrand.tar.gz) into a **separate directory** if needed.

## Phase 4.1 and Phase 5 local additions

Dexie account schema v5 adds a pending evidence table and per-objective replica register. Guest persistence and backup layout are unchanged. The authenticated client uses the separate `kidquill_evidence` protocol when `VITE_KIDQUILL_EVIDENCE_SYNC=true`; the default continues to use the existing hosted protocol. Supabase uses an owner revision index, RLS, and an authenticated, owner-bound write RPC. The new private grading registry retains version 1 for all 340 questions. Studio versions and audit events use separate administrator RLS and operations; reports keep the reporter column private.

### Phase 7 publishing

The additive `20261209000100_kidquill_publishing.sql` migration stores quizzes and daily schedules in the existing version registry, adds atomic validation/import functions, a published-only catalogue RPC, and a private `published_quiz_runs` table with assignment and grading RPCs. Student browsers cache the published catalogue in Dexie v6 (`publishedContent`, `contentSync`, `importHistory`) and never read Studio drafts, audit rows or private runs. See [content versioning](CONTENT_VERSIONING.md) and [Studio security](STUDIO_SECURITY.md).

The [Phase 4.1 inventory and approval package](PHASE_4_1_HOSTED_READINESS.md) includes exact files, hashes, preservation strategy, verification SQL and a forward revoke. The hosted project still uses its two Phase 2 migrations. Generate the combined frontend type contract with `npm run cloud:types`; exercise browser-to-database behavior with `npm run e2e:studio`.
