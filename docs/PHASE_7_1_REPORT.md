# Phase 7.1 — Production backend readiness and release preparation

Prepared 2026-12-09 for Kidquill v1.0.0.

Status: the local release candidate is built and locally verified. The hosted
Phase 7 migration, encrypted backup, restore rehearsal, first administrator,
live publishing acceptance, hosted authentication acceptance, repository
creation and deployment are **not done**. They are blocked on explicit owner
approval and, for some, on missing approved tooling. No hosted row, migration,
role or setting was changed.

## Scope

v1.0 ships the **C programming course only**: 340 questions, 65 practice sets and
14 lessons. The course registry and content architecture remain extensible, but
no other language curriculum, empty course card or coming-soon placeholder is
shown to learners. AI is permanently retired: no provider, credential flow,
broker, request path or AI control remains. No new learning feature was added in
this phase; changes are release-critical fixes, release configuration and
evidence.

## Changes

| Area | Change |
| --- | --- |
| Student scope | Removed the Learn page's “Beyond these lessons … Not yet available” placeholder and changed “All languages” to “All courses”. |
| Privacy | Added a Settings section that explains local guest data, optional signed-in sync, the absence of advertising trackers and AI requests, and account-deletion guidance. |
| Code highlighting | The shared code block now registers only the C grammar. Python and Java grammars were unused by v1.0 content and are no longer emitted; unknown languages fall back to a plain code block. |
| Repository | Added `.gitignore`, `.vercelignore`, `.nvmrc` and Node engine metadata; excluded build output, local env files, database dumps, encryption material and the pre-Phase 7 checkpoint archive. |
| Hosting | Added `vercel.json` with framework/output settings, CSP, HSTS, frame, referrer, permissions and cache rules. |
| Verification | Added `npm run db:check`, `npm run release:repo-secrets` and `npm run release:headers`, with `scripts/check-migrations.ts`, `scripts/check-repo-secrets.mjs` and `scripts/verify-release-headers.mjs`. |
| Operations | Added read-only hosted preflight, post-migration verification, forward-disable and first-administrator SQL, plus the release approval request. |
| Documents | Added [Deployment](DEPLOYMENT.md), [Email delivery](EMAIL_DELIVERY.md), [Release approval](RELEASE_APPROVAL.md) and this report; updated README, changelog, roadmap and Studio security references. |

## Hosted readiness (read-only inspection)

Inspected through the connected Supabase tooling on 2026-12-09. Values are
metadata and counts; no learner row content was read because none exists.

| Item | Observed |
| --- | --- |
| Project | `xjnjusihusezvrkskvle` (`https://xjnjusihusezvrkskvle.supabase.co`) |
| Database | PostgreSQL 17.12, 12 MB, Free plan |
| Applied migrations | `20261205000100`, `20261205000200`, `20261208000100`, `20261208000200` |
| Pending Phase 7 migration | `20261209000100_kidquill_publishing.sql` |
| Question keys / versions | 340 / 340 |
| Practice sets / readings | 65 / 14 |
| Auth users / identities | 0 / 0 (0 confirmed, 0 banned) |
| `kidquill_learning` / `kidquill_evidence` | 0 / 0 |
| Studio versions / audit / reports | 0 / 0 / 0 |
| Administrator roles | 0 |
| Edge Function | `delete-account` ACTIVE v1, `verify_jwt=false` as designed |
| API keys | Configured publishable key matches the project's default publishable key; legacy anon key remains enabled |
| Security advisors | 6 warnings (`authenticated_security_definer_function_executable`), 5 info (`rls_enabled_no_policy` on private tables) |
| Performance advisors | 3 info (unindexed Studio author/reviewer/actor foreign keys) |

The six definer warnings are the purpose-specific learning, evidence, report and
Studio RPCs; each is granted only to `authenticated` and checks ownership or an
administrator role in the database. The private tables have RLS enabled with no
policy because they expose no Data API grants at all. Phase 7 adds more
intentionally executable RPCs, so the advisor count will rise after migration.

Auth configuration (email confirmation, SMTP provider, rate limits, redirect
URLs, CAPTCHA) cannot be read by the available SQL/MCP tooling. The owner must
confirm it in the dashboard before activation. No setting was changed.

## Backup and restore

The Free plan has **no automatic backups and no point-in-time recovery**. The
pre-Phase 7 source checkpoint is:

- `artifacts/phase7/checkpoint/kidquill-pre-phase7-20261209-120956.zip`
- 550,092 bytes
- SHA256 `3E9AA0B25AD244345E63A4C6BA0408395836B6134B239D3FDC466AC960891768`

That archive is source code, not a database backup. No hosted `pg_dump` exists.

The backup/restore work is blocked because Supabase CLI, PostgreSQL client tools
and an encryption tool are absent. [Release approval](RELEASE_APPROVAL.md)
contains the exact install commands, the encrypted dump procedure, the isolated
restore rehearsal and the linked dry run. After approval the intended sequence is:

1. `pg_dump` the `public`, `kidquill_private` and `auth` schemas in custom format.
2. Record `pg_restore --list`, SHA256 and timestamp; encrypt with `age`; copy the
   encrypted dump and private key to owner-controlled off-host storage.
3. Decrypt a temporary copy and confirm the checksum matches.
4. Restore into a throwaway local PostgreSQL cluster, apply the pending migration
   there, and run `supabase/operations/phase7-verify.sql`.
5. Destroy the temporary cluster.

Known limitations, to be recorded with the evidence:

- A dump does not reproduce managed Auth service configuration, Edge Function
  deployment, SMTP settings, API keys, secrets or dashboard configuration.
- It is not the provider's managed restore path; it proves readability and that
  the migration applies to real data, not guaranteed disaster recovery.
- Writes after the dump would be lost in a restore unless separately reconciled.
- The Free plan's recovery guarantee remains limited; PITR requires a plan
  change, which is an owner decision.

## Migration review and runbooks

`20261209000100_kidquill_publishing.sql` is a single transaction and additive: it
extends the Studio kind constraint, adds the daily uniqueness index, adds
publication and private run tables, and creates purpose-specific catalogue,
start, grade and import functions with pinned `search_path` values and explicit
grants. It does not rewrite existing learning rows, question keys or versions.
The published-run foreign key uses the existing `(kind, content_id, version)`
primary key.

Reviewed SQL:

- `supabase/inspection/phase7-preflight-readonly.sql` — schema, counts, grants,
  policies and function presence before the change.
- `supabase/operations/phase7-verify.sql` — ledger, preserved counts, grants,
  catalogue privacy and administrator state after the change.
- `supabase/operations/phase7-disable.sql` — incident-only forward disable that
  revokes the Phase 7 RPCs and preserves every row.
- `supabase/operations/phase7-first-admin.sql` — refuses to run while the
  owner-approved UUID marker is intact.

The linked `migration list` and `db push --dry-run` have not run.

## Administrator and authentication status

- There are no Auth users and no administrator roles. Nothing was promoted.
- First-admin provisioning requires the owner's exact confirmed Auth UUID and a
  separate approval. The SQL fails if that identity is missing or unconfirmed.
- Revocation, direct-route denial, unauthorized RPC denial, session expiry,
  account switching and deletion have not been tested on the hosted project.
- Email confirmation has not been disabled and public registration has not been
  opened.

## Live publishing acceptance

Not run. The Phase 7 tables and RPCs do not exist on the hosted project. Local
integration tests use an isolated PostgreSQL fixture and cannot substitute for
hosted acceptance.

Still required, with disposable identities and no redeploy between steps:
manual quiz, JSON import, CSV import, validate/preview, save draft, publish,
guest discovery, signed-in completion, server grading, revised version, retained
old attempts, offline cache and archive.

## Email and public registration

The default Supabase mailer only delivers to project team addresses, is limited
to roughly two messages per hour and has no delivery SLA. It cannot support
public sign-up. Custom SMTP needs a verified sending domain. The zero-cost
comparison and acceptance checklist are in [Email delivery](EMAIL_DELIVERY.md).

Recommendation: use Resend Free (3,000/month, 100/day) with Brevo Free (300/day)
as standby **if the owner controls a domain**; otherwise keep email registration
closed and run a guest-first beta with administrator-only Studio access. Email
confirmation stays enabled. No paid service, domain or setting was changed.

## Local release verification

Final release-candidate run on 2026-12-09. The guest build was produced with the
local cloud environment moved aside and restored afterwards.

| Gate | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm run test` | **51 / 51 tests in 18 files** |
| `npm run db:check` | 5 migrations apply to an isolated PostgreSQL; 340 keys, 340 versions, 65 sets, 14 readings; catalogue empty |
| `npm run build` (guest) | Pass; entry `index-CgBDiv0X.js`, **403.79 kB raw / 130.73 kB gzip** |
| Hosted project reference in guest bundle | Absent |
| `check-frontend-secrets.mjs` | 51 assets, 0 findings |
| `npm run release:repo-secrets` | 631 files, 0 findings |
| `npm run release:headers` | Pass; CSP/security/cache headers, five routes, C-only Learn copy and Settings privacy text |
| `npm run e2e` | **35 / 35 passed** |
| `npm run e2e:study` | **4 / 4 passed** (Chrome, Edge, Firefox, WebKit) |
| `npm run e2e:cloud` | **3 / 3 passed** |
| `npm run e2e:studio` | **12 / 12 passed** (Chrome, Edge, Firefox, WebKit) |

Together that is **51 Vitest + 54 browser = 105 passing automated scenarios**,
matching the preserved pre-release count.

`release:headers` initially failed because the verification server escaped the
`.*` wildcard in its own header matcher. The matcher was corrected; the Vercel
configuration itself was not weakened.

The isolated database check also proves the pending migration applies cleanly to
a fresh schema. It does not prove hosted data compatibility.

## Performance

The final release-candidate repeat passed every mandatory budget. Measurements
used Lighthouse 13.7.0 with Chrome 158 against a loopback preview of the guest
build; feedback used 20 cold contexts at 390 × 844 with 4× CPU throttling and
service workers blocked.

| Metric | Phase 7 | Phase 7.1 | Target |
| --- | ---: | ---: | ---: |
| Mobile Lighthouse (performance / accessibility / best practices / SEO) | 98 / 99 / 98 | **99 / 100 / 100 / 100** | ≥95 |
| Desktop Lighthouse | 100 | **100 / 100 / 100 / 100** | ≥95 |
| Mobile LCP | 2.466 s | **2.264 s** (2.258–2.264, 3 runs) | ≤2.5 s |
| Desktop LCP | 0.550 s | **0.537 s** | ≤2.5 s |
| Mobile / desktop CLS | 0.0389 / 0.0240 | **0.0389 / 0.0240** | ≤0.1 |
| Feedback p95 | 60.6 ms | **37.5 ms paint proxy**, 13.1 ms commit | ≤100 ms |
| Guest startup JS | 131,014 bytes | **131,057 bytes configured** (130,734 guest-only) | <200,000 bytes |
| Signed-in fixture startup | 209,318 bytes | **209,358 bytes** | <200,000 preferred |

Mobile total blocking time was 0 ms in all three runs; desktop total blocking
time was 0 ms. Feedback samples ranged from 20.8 to 37.9 ms. Lighthouse 13.7 also
reports an experimental `agentic-browsing` category at 50; it is not a release
criterion and does not affect the scored categories above.

The guest audits requested only the entry script, CSS and preloaded font. The
entry is `index-CgBDiv0X.js` in the guest build (403,790 raw / 130,734 gzip) and
`index-lLzem7ZM.js` with the production cloud configuration (404,383 raw /
131,057 gzip). The signed-in fixture still loads the account SDK, validation
types and mode helpers and exceeds the preferred, non-mandatory total by
**9,358 bytes**. It made one intercepted learning-data pull and contacted no
hosted identity.

These are local lab numbers. They are not field INP, real-user data, physical
device audio or a screen-reader result.

## Security review

- No service-role key, secret key or database password appears in a `VITE_*`
  variable, the guest bundle or the intended repository file set.
- The deployed page sets a self-only script policy, denies framing and objects,
  disables camera/microphone/geolocation/payment/USB, and permits Supabase
  HTTPS/WSS connections only.
- RLS and grants keep private keys, drafts, audit rows and runs away from
  `anon`/`authenticated`; catalogue and grading are purpose-specific RPCs.
- Guest answer keys are extractable by design for offline grading. Published
  quizzes are low-stakes practice, not secret exams; documented in
  [Studio security](STUDIO_SECURITY.md).
- The app has no advertising or analytics trackers and makes no AI requests.
- Account deletion calls the existing Edge Function; the client holds only the
  public publishable key.

Residual risks: `style-src` allows inline styles for the rendered highlighter;
HSTS preload should only be submitted after the final domain is confirmed; there
is no CAPTCHA before public registration; and signed-in startup remains 9,358
bytes above the preferred, non-mandatory 200,000-byte goal.

## GitHub and Vercel readiness

Proposed and documented, not created:

| Item | Proposed |
| --- | --- |
| Repository | private `kidquill`, default branch `main`, tag `v1.0.0` |
| Vercel | Vite preset, `npm ci`, `npm run build`, output `dist`, Node 22 |
| Production variables | public Supabase URL, publishable key, Google off, evidence sync off until Phase 5 acceptance, timezone `Asia/Kolkata` |
| Exclusions | `dist/`, local env files, `.vercel/`, `supabase/.temp/`, database dumps, encryption keys, checkpoint archive, browser traces |
| Pre-commit check | `npm run release:repo-secrets`, then owner review of `git status --short` |

No `git init`, commit, push, tag or Vercel deployment has happened. An initial
commit must wait for the owner to review the staged file list.

## Mandatory blockers

1. Owner approval for tool installation, encrypted backup, isolated restore
   rehearsal and the linked dry run ([Release approval](RELEASE_APPROVAL.md)).
2. A verified, encrypted off-host backup and a readable restore rehearsal.
3. Applying `20261209000100_kidquill_publishing.sql` after a separate approval,
   then passing `phase7-verify.sql` and reviewing the new advisors.
4. Provisioning the first administrator with the owner's exact confirmed UUID,
   then testing revocation and unauthorized denial.
5. Hosted publishing acceptance and the disposable learner lifecycle.
6. Hosted Auth acceptance, which needs a custom SMTP decision; public email
   registration stays closed until then.
7. Human review of educational cards, a manual screen-reader pass, physical
   device audio and field interaction measurements.
8. Owner approval to create the repository, commit, push, tag and deploy; then
   verifying the deployed bundle, headers and production redirect URLs.

## Optional post-release improvements

- Move to a paid Supabase plan for managed backups/PITR.
- Add covering indexes for the three Studio foreign keys.
- Reduce signed-in startup below 200,000 bytes by splitting account-only code.
- Add CAPTCHA or another bot control before opening public registration.
- Add uptime and error monitoring that respects the no-tracker privacy stance.
- Evaluate a second SMTP provider after the first production delivery record.
- Add repository CI once the GitHub repository exists.

## Evidence

- [Phase 7 report](PHASE_7_REPORT.md) · [QA report](QA_REPORT.md) ·
  [Performance](PERFORMANCE.md)
- [Deployment](DEPLOYMENT.md) · [Email delivery](EMAIL_DELIVERY.md) ·
  [Studio security](STUDIO_SECURITY.md) · [Release approval](RELEASE_APPROVAL.md)
- `artifacts/phase7/` browser, Studio and performance captures
- `artifacts/test-reports/` Vitest and Playwright JSON
- `artifacts/phase7/checkpoint/` pre-Phase 7 source archive

Hosted acceptance, backup, restore, email and deployment results are absent
because those actions have not been performed.
