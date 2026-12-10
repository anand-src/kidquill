# Studio security and hosted rollout

Studio authorization uses `kidquill_private.admin_roles`; each write checks the signed-in identity and role in the database. No client metadata grants access. RLS and grants keep drafts and audit rows away from students. Student catalogue and grading are purpose-specific RPCs with pinned search paths and explicit execute grants. The private run table stores account-owned first answers; it has no Data API table grants. The grader accepts a run ID, question ID and option IDs. Correctness is computed from the assigned snapshot.

Guest offline quizzes need answer keys to grade on device. A learner can inspect them in a public catalogue response, cached IndexedDB, or a backup. Signed-in grading is authoritative for recorded selections, but published quizzes are low-stakes practice, not secure exams with secret keys. Signed-in submissions need a connection. Account results displayed on a device derive from returned grades; the browser does not send aggregate XP.

References reviewed: Supabase [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database functions](https://supabase.com/docs/guides/database/functions), and [database backups](https://supabase.com/docs/guides/platform/backups).

## Owner approval and backup

Do this only after the owner approves this migration, a rollout window and separate first-admin provisioning. The exact approval boundary is recorded in [Release approval](RELEASE_APPROVAL.md). Review existing migrations and check the intended project's reference in the Dashboard; record its current migration versions, backups/PITR availability, and counts for the learning, evidence and Studio tables. The read-only spot check is `supabase/inspection/phase7-preflight-readonly.sql`. Use a disposable restore or fresh equivalent for end-to-end verification and a same-database multi-connection concurrency check before the hosted rollout.

Using PostgreSQL client tools on a trusted machine with the direct or session-pooler connection URI loaded from a secret store, create and verify an encrypted off-host backup:

```sh
pg_dump --format=custom --no-owner --file=kidquill-pre-phase7.dump "$DATABASE_URL"
pg_restore --list kidquill-pre-phase7.dump > kidquill-pre-phase7.inventory
```

Confirm that the dump covers application schemas and recoverable Auth identities; arrange separately for any managed Auth configuration, grants/roles or service settings outside the dump. Rehearse recovery on a disposable Supabase project using the provider-supported restore workflow. Record the backup checksum, timestamp and restore evidence. Do not expose the URI or the dump to browser bundles, Git, or shared artifacts.

## Apply and verify

Use an approved migration runner for the verified project. In a separately linked CLI workspace, list all pending migrations and confirm that the only Phase 7 change is `20261209000100_kidquill_publishing.sql`:

```sh
supabase migration list --linked
supabase db push --linked --dry-run
# Only after owner approval and a matching dry run:
supabase db push --linked
supabase migration list --linked
```

**Known drift on 2026-12-10.** The Phase 7 objects are already present on the
hosted project while the ledger still lists only four migrations. A dry run will
therefore report `20261209000100` as pending and a push would try to recreate
existing tables, the index and the functions. Reconcile the ledger first with
`supabase/operations/phase7-ledger-reconcile.sql`, which records the version only
after checking that every Phase 7 object exists, then re-run
`supabase migration list --linked`.


Verify preserved counts, retained attempts, RLS/grants, and student denial on draft tables. Confirm that the catalogue excludes private data. The reviewed read-only checks are in `supabase/operations/phase7-verify.sql`. Publish a reviewed test quiz and verify discovery and grading with a separate verified learner, including a revised release and removal from discovery. Do not declare hosted acceptance from a local fixture.

## First-admin bootstrap

1. Have the owner verify the intended email via the app and explicitly approve the exact account UUID. A trusted operator confirms the UUID, email and verified status from `auth.users` or the Auth dashboard.
2. In the trusted database console, after checking the exact UUID matches the verified user, provision only that UUID. The reviewed transaction is `supabase/operations/phase7-first-admin.sql`; it fails while the marker UUID is intact.

   ```sql
   insert into kidquill_private.admin_roles(user_id)
   values ('<owner-approved-auth-user-uuid>'::uuid)
   on conflict (user_id) do nothing;
   ```

3. Verify the expected account can open Studio and a separate normal account cannot. Confirm revoking the role on a disposable identity stops writes immediately. Record who approved and performed provisioning. Do not alter email-verification settings.

## Recovery

The migration is transactional: SQL failure before commit should leave it unapplied. Confirm the migration ledger before retrying. After commit, prefer rolling back the frontend and disabling the Phase 7 endpoints with the reviewed forward-disable SQL in `supabase/operations/phase7-disable.sql`. Preserve private runs, historical versions and audit rows. Restore production from the verified backup only as a separately approved incident operation; account for any writes since the backup before cutover. Never reset production.
