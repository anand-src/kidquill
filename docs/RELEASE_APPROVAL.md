# Release approval request — Phase 7.1

Prepared 2026-12-09; re-checked 2026-12-10. This document lists the exact
external actions that need the release owner's explicit approval.

## Boundary

- This agent has made no hosted write. Only read-only SQL inspection and advisory
  checks have run from here.
- The hosted project now **already contains the Phase 7 schema**, three confirmed
  learner accounts, six learner rows and one administrator role. Those changes
  were made outside this agent.
- `supabase_migrations.schema_migrations` does **not** contain
  `20261209000100`, so schema and ledger disagree. See
  `supabase/operations/phase7-ledger-reconcile.sql` and the reconciliation
  section of [the Phase 7.1 report](PHASE_7_1_REPORT.md).
- A Git repository exists and tracks `origin/master` at `anand-src/kidquill`,
  with `1.1.0` in `package.json`. No commit, tag, push or deployment has been
  made by this agent.
- The Supabase CLI is installed (`supabase 3.5.0`). PostgreSQL client tools and
  `age` are not.
- Because real learner rows now exist and the Free plan has no automatic backup,
  item B is the most urgent request.

## A. Install the remaining local release tooling

Needed for an off-host backup and the isolated restore rehearsal. Docker is not
required: the rehearsal uses a temporary local PostgreSQL cluster.

| Tool | Source | Why |
| --- | --- | --- |
| PostgreSQL 17 client tools | `winget` package `PostgreSQL.PostgreSQL.17` | `psql`, `pg_dump`, `pg_restore`, `initdb`, `pg_ctl`, `createdb` |
| `age` 1.4 | `winget` package `FiloSottile.age` | Encrypt the database dump before it leaves the machine |

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --exact --accept-package-agreements --accept-source-agreements
winget install --id FiloSottile.age --exact --accept-package-agreements --accept-source-agreements
```

Installing PostgreSQL creates a local service and a `postgres` superuser unless
the installer is directed otherwise. I will keep the service stopped if the
installer does not offer that choice, and I will only start a separate throwaway
cluster for the rehearsal. No paid service is involved.


## B. Create and verify the off-host backup (reads production)

The owner supplies the connection URI outside this conversation, for example by
setting `$env:DATABASE_URL` in a trusted terminal. Do not paste the database
password into chat, a document or a build variable. The URI must use the session
pooler on port 5432 with SSL required.

```powershell
New-Item -ItemType Directory -Force artifacts/phase7/backup | Out-Null
pg_dump --format=custom --no-owner --no-privileges `
  --schema=public --schema=kidquill_private --schema=auth `
  --file=artifacts/phase7/backup/kidquill-pre-phase7.dump $env:DATABASE_URL
pg_restore --list artifacts/phase7/backup/kidquill-pre-phase7.dump |
  Set-Content artifacts/phase7/backup/kidquill-pre-phase7.inventory
age-keygen -o artifacts/phase7/backup/kidquill-backup.key
$recipient = age-keygen -y artifacts/phase7/backup/kidquill-backup.key
age --encrypt --recipient $recipient `
  --output artifacts/phase7/backup/kidquill-pre-phase7.dump.age `
  artifacts/phase7/backup/kidquill-pre-phase7.dump
Get-FileHash artifacts/phase7/backup/kidquill-pre-phase7.dump, `
  artifacts/phase7/backup/kidquill-pre-phase7.dump.age -Algorithm SHA256
```

Then decrypt to a temporary path and compare SHA256 values, and copy the
encrypted dump plus the private key to owner-controlled off-host storage. The
unencrypted dump and private key stay out of Git; `artifacts/phase7/backup/` is
explicitly ignored. Run `npm run release:repo-secrets` after creation to confirm.

Limitations to record with the backup:

- The Free plan has no automatic backups and no point-in-time recovery.
- A `pg_dump` is readable and restorable into PostgreSQL, but it is not the
  provider's managed restore path; it does not reproduce the Auth service,
  Edge Function deployment, SMTP settings, API keys, secrets or dashboard
  configuration.
- Any writes between the dump and a future restore would be lost unless a
  separate recovery plan exists.
- Managed Auth internals can change; the dump is evidence, not a promise of
  provider-supported disaster recovery.

## C. Rehearse the restore in isolation (local only)

Start a temporary cluster under the approved temp directory, restore the dump,
apply the pending migration, run the read-only verification SQL, then stop and
delete the cluster.

```powershell
$pg = "$env:TEMP\kidquill-restore-20261209"
initdb -D $pg -U postgres --auth=trust --encoding=UTF8 --no-locale
pg_ctl -D $pg -o "-p 55432 -c listen_addresses=127.0.0.1" -l "$pg/server.log" start
createdb -h 127.0.0.1 -p 55432 -U postgres kidquill_restore
psql -h 127.0.0.1 -p 55432 -U postgres -d kidquill_restore -v ON_ERROR_STOP=1 -c @"
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  `$`$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid `$`$;
grant usage on schema auth to anon, authenticated;
"@
pg_restore -h 127.0.0.1 -p 55432 -U postgres --no-owner --no-privileges `
  --schema=public --schema=kidquill_private `
  --dbname kidquill_restore artifacts/phase7/backup/kidquill-pre-phase7.dump
psql -h 127.0.0.1 -p 55432 -U postgres -d kidquill_restore `
  -v ON_ERROR_STOP=1 -f supabase/migrations/20261209000100_kidquill_publishing.sql
psql -h 127.0.0.1 -p 55432 -U postgres -d kidquill_restore `
  -v ON_ERROR_STOP=1 -f supabase/operations/phase7-verify.sql
pg_ctl -D $pg stop
Remove-Item -Recurse -Force $pg
```

The dump contains Supabase-specific roles, extensions, managed Auth internals
and service objects that cannot be faithfully recreated outside the platform.
The rehearsal therefore restores the two application schemas into a minimal
local Auth stub with the same `auth.uid()` contract used by the existing tests,
and applies the migration to that restored copy. It verifies dump readability,
row preservation and migration compatibility; it is not a full Auth-service
restore. If the application schemas need more compatibility work than this, I
will stop and report instead of editing the dump.

## D. Linked read-only migration check

Requires an owner-supplied `SUPABASE_ACCESS_TOKEN` and the database password for
the link step. Both stay in the operator's environment and are never written to
the repository.

```powershell
supabase link --project-ref xjnjusihusezvrkskvle
supabase migration list --linked
```

Expected today: four applied versions (`20261205000100`, `20261205000200`,
`20261208000100`, `20261208000200`) and exactly one "pending" version
(`20261209000100`) whose objects nonetheless already exist. **Do not run
`supabase db push --dry-run` before the ledger is reconciled**, because the file
would be reported as pending and a push would try to recreate existing objects.
After the owner-approved ledger repair in
`supabase/operations/phase7-ledger-reconcile.sql` (or
`supabase migration repair --status applied 20261209000100`), the list should show
five applied and zero pending versions.

## E. Separate approval before any production write

These still need their own approval and will not run in the same step:

1. Ledger reconciliation for `20261209000100` (a write to
   `supabase_migrations.schema_migrations` only).
2. A durable fix that makes `20261209000100_kidquill_publishing.sql` re-runnable
   (`if not exists` guards and `create or replace function`).
3. Hosted publishing and account acceptance with a disposable identity, including
   grading against a revised version and account deletion.
4. Administrator revocation and unauthorized-access denial checks.
5. Making the first administrator's UUID-to-owner mapping explicit and recorded.
6. Tagging a release — `package.json` is `1.1.0`, so `v1.0.0` no longer matches —
   and any further push or Vercel deployment.


## F. Email registration decision

The default Supabase mailer cannot serve public sign-up. Two zero-cost paths:

- **Owner owns a domain:** approve Resend Free (3,000/month, 100/day) or Brevo
  Free (300/day), add SPF/DKIM/DMARC, configure custom SMTP with confirmation
  enabled, then run hosted Auth acceptance. See [Email delivery](EMAIL_DELIVERY.md).
- **No domain:** keep email registration closed and run a guest-first beta with
  administrator-only Studio access. Public accounts wait.

No paid email service, domain purchase or verification-setting change will occur
without a separate decision.

## Reply needed

Approve or reject each item explicitly:

- [ ] A — install PostgreSQL 17 client tools and `age` (Supabase CLI is already present)
- [ ] B — create the encrypted off-host backup (owner supplies `DATABASE_URL`)
- [ ] C — run the isolated local restore rehearsal
- [ ] D — link the CLI and run the read-only `migration list`
- [ ] E1 — reconcile the `20261209000100` ledger row
- [ ] E2 — make the migration file re-runnable
- [ ] F — email path: domain + SMTP, or guest-first beta

Items E2–E6 remain blocked until A–D produce evidence.

