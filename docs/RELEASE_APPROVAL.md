# Release approval request — Phase 7.1

Prepared 2026-12-09. This document lists the exact external actions that need the
release owner's explicit approval. None of them has been performed.

## Boundary

- The hosted project `xjnjusihusezvrkskvle` is unchanged. Only read-only SQL
  inspection and advisory checks have run.
- No software has been installed for Phase 7.1.
- No Git repository, GitHub repository or Vercel project exists.
- Nothing has been deployed, pushed or tagged.
- The pending migration `20261209000100_kidquill_publishing.sql` has not been
  applied, and its dry run has not been executed.

## A. Install local release tooling

Needed for an off-host backup, restore rehearsal and a linked migration dry run.
Docker is not required: the rehearsal uses a temporary local PostgreSQL cluster.

| Tool | Source | Why |
| --- | --- | --- |
| PostgreSQL 17 client tools | `winget` package `PostgreSQL.PostgreSQL.17` | `psql`, `pg_dump`, `pg_restore`, `initdb`, `pg_ctl`, `createdb` |
| `age` 1.4 | `winget` package `FiloSottile.age` | Encrypt the database dump before it leaves the machine |
| Supabase CLI | `npm install --save-dev supabase` (lockfile-tracked) | `migration list`, `db push --dry-run`, local state |

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --exact --accept-package-agreements --accept-source-agreements
winget install --id FiloSottile.age --exact --accept-package-agreements --accept-source-agreements
npm install --save-dev supabase
```

Installing PostgreSQL creates a local service and a `postgres` superuser unless
the installer is directed otherwise. I will keep the service stopped if the
installer does not offer that choice, and I will only start a separate throwaway
cluster for the rehearsal. No paid service is involved. Adding the Supabase CLI
updates `package.json` and `package-lock.json`; after installation I will re-run
the typecheck, lint, test and build gates before using it.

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
supabase db push --linked --dry-run
```

Expected: four applied versions (`20261205000100`, `20261205000200`,
`20261208000100`, `20261208000200`) and exactly one pending version
(`20261209000100`). The dry run must show no statement other than the reviewed
Phase 7 migration. I will stop there and present the output.

## E. Separate approval before any production write

After A–D pass, the following still need their own approval and will not run in
the same step:

1. `supabase db push --linked` for `20261209000100_kidquill_publishing.sql`.
2. `supabase/operations/phase7-verify.sql` and the security advisors.
3. First administrator provisioning with the owner's exact confirmed Auth UUID.
4. Hosted publishing and account acceptance with disposable identities.
5. Repository creation, first commit, tag, GitHub push and Vercel deployment.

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

- [ ] A — install PostgreSQL 17, age and the Supabase CLI
- [ ] B — create the encrypted off-host backup (owner supplies `DATABASE_URL`)
- [ ] C — run the isolated local restore rehearsal
- [ ] D — run the linked migration list and dry run
- [ ] F — email path: domain + SMTP, or guest-first beta

Items E remain blocked until A–D produce evidence.
