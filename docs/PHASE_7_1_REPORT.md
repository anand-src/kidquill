# Phase 7.1 — Production backend readiness and release preparation

Prepared 2026-12-09 for Kidquill v1.0.0.

Status as of 2026-12-09: the local release candidate was built and locally
verified. The encrypted backup, restore rehearsal, live publishing acceptance
and deployment were **not done**.

Status as of 2026-12-10 (superseding re-inspection): the workspace became a Git
repository tracking `origin/master` at `anand-src/kidquill`, the hosted project
now contains the Phase 7 schema and three real learner accounts, and one
administrator role exists. The hosted migration **ledger does not list**
`20261209000100`, so the schema and ledger disagree. Backup, restore rehearsal,
live publishing acceptance, the disposable-learner lifecycle and deployment are
still **not done**. See [Hosted state reconciliation](#hosted-state-reconciliation--2026-12-10).
This agent changed no hosted row, migration, role or setting.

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
| Reconciliation | Added `supabase/operations/phase7-ledger-reconcile.sql`, which records the `20261209000100` ledger row only after proving every Phase 7 object exists, and fails closed otherwise. |
| Release hygiene | Removed the dead `.ai-*` stylesheet block left over from the retired AI panel, and added `.opencode/` to `.gitignore` so local agent tooling stays out of the repository. |
| Documents | Added [Deployment](DEPLOYMENT.md), [Email delivery](EMAIL_DELIVERY.md), [Release approval](RELEASE_APPROVAL.md) and this report; updated README, changelog, roadmap and Studio security references. |

## Hosted readiness (read-only inspection)

Inspected through the connected Supabase tooling on 2026-12-09, then re-inspected
read-only on 2026-12-10. Values are metadata and counts; no learner row content
was read.

| Item | Observed 2026-12-09 | Observed 2026-12-10 |
| --- | --- | --- |
| Project | `xjnjusihusezvrkskvle` | unchanged |
| Database | PostgreSQL 17.12, 12 MB, Free plan | unchanged |
| Applied migrations | 4 (`…000100` to `…000200`) | same 4 rows in the ledger |
| Phase 7 schema | absent | **present** (tables, RPCs, grants, index, constraints) |
| Ledger row for `20261209000100` | absent | **still absent → drift** |
| Question keys / versions | 340 / 340 | 340 / 340 |
| Practice sets / readings | 65 / 14 | 65 / 14 |
| Auth users / identities | 0 / 0 | **3 / 3, all email, all confirmed** |
| `kidquill_learning` / `kidquill_evidence` | 0 / 0 | **6 session rows / 0**, 3 distinct users |
| Studio versions / audit / reports | 0 / 0 / 0 | **0 / 0 / 0** |
| Published quiz runs | table absent | **0** |
| Administrator roles | 0 | **1, assigned 2026-12-09 13:36 UTC to a confirmed account** |
| Edge Function | `delete-account` ACTIVE v1 | unchanged |
| API keys | publishable key matches default | unchanged |
| Security advisors | 6 warnings, 5 info | unchanged set; private RLS and FK-index infos remain expected |
| Performance advisors | 3 info | unchanged |


The six definer warnings are the purpose-specific learning, evidence, report and
Studio RPCs; each is granted only to `authenticated` and checks ownership or an
administrator role in the database. The private tables have RLS enabled with no
policy because they expose no Data API grants at all. Phase 7 adds more
intentionally executable RPCs, so the advisor count will rise after migration.

Auth configuration (email confirmation, SMTP provider, rate limits, redirect
URLs, CAPTCHA) cannot be read by the available SQL/MCP tooling. The owner must
confirm it in the dashboard before activation. No setting was changed.

## Hosted state reconciliation — 2026-12-10

The workspace and the hosted project both changed outside this phase's control.
Verified read-only facts:

- `git` reports `master` tracking `origin/master` at `anand-src/kidquill`, HEAD
  `0bcc7e6` titled “v1.1.0 premium UI/UX redesign”. The repository therefore
  exists and has been pushed; this agent did not create, commit or push it.
- `package.json` is `1.1.0`, so the planned `v1.0.0` tag no longer matches the
  manifest. Tagging needs an owner decision before release.
- The hosted schema already contains every Phase 7 object: the three tables, the
  five public RPCs plus six private helpers, the kind and payload constraints,
  the `studio_one_daily_slot` index, RLS on `kidquill_private.published_quiz_runs`
  with no Data API grants, and the documented function grants. Spot checks of the
  C17 evidence guard, the daily catalogue filter, the ordered-answer guard and
  the "no longer available to start" guard all matched the reviewed migration.
- `supabase_migrations.schema_migrations` still holds only the four pre-Phase 7
  rows and their recorded statements. The Phase 7 objects were applied outside
  the migration tool, so `supabase db push` would try to re-run a migration whose
  `create table`, `create index` and `create function` statements are not
  idempotent and would fail.
- Three confirmed email accounts exist (created 2026-12-09 13:36, 18:15 and 19:53
  UTC). One holds the administrator role, assigned at 13:36:01 UTC. Six
  `session` learning rows across the three accounts were written up to 20:24 UTC,
  which shows signed-in sync working against the hosted project.
- No Studio version, audit row, report or published quiz run exists, so no live
  publishing acceptance has happened.

Consequences:

1. **Backup is now urgent.** Real learner rows exist and the Free plan has no
   automatic backup or PITR. An encrypted off-host `pg_dump` should be taken
   before any further hosted change.
2. **The ledger must be repaired before any `db push`.** The safe options are
   `supabase migration repair --status applied 20261209000100` against the linked
   project, or an explicit owner-approved insert into
   `supabase_migrations.schema_migrations`. Both are writes and need approval.
   The alternative — rolling the schema back and replaying the file — would
   rewrite a live schema and is not recommended.
3. The migration file itself should be made re-runnable (guarded `create table`,
   `create index` and `create or replace function`) so a future replay is safe.
   That is a code change and is not made here.
4. Hosted authentication acceptance is now partially evidenced: real confirmation
   and session sync happened. Administrator revocation, unauthorized RPC denial,
   session expiry and account deletion are still unverified, and no disposable
   account was exercised end to end.


## Backup and restore

The Free plan has **no automatic backups and no point-in-time recovery**. The
pre-Phase 7 source checkpoint is:

- `artifacts/phase7/checkpoint/kidquill-pre-phase7-20261209-120956.zip`
- 550,092 bytes
- SHA256 `3E9AA0B25AD244345E63A4C6BA0408395836B6134B239D3FDC466AC960891768`

That archive is source code, not a database backup. No hosted `pg_dump` exists.

The backup/restore work is still blocked: the Supabase CLI is now installed
(`supabase` on `PATH`), but the PostgreSQL client tools (`psql`, `pg_dump`,
`pg_restore`) and the `age` encryption tool are still absent, and the project is
not linked locally (`supabase/.temp` holds no project ref). [Release
approval](RELEASE_APPROVAL.md) contains the exact install commands, the encrypted
dump procedure, the isolated restore rehearsal and the linked dry run. After
approval the intended sequence is:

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
  owner-approved UUID marker is intact. It is now only a reference for recovery,
  because one administrator role already exists.
- `supabase/operations/phase7-ledger-reconcile.sql` — records the
  `20261209000100` ledger row only after proving the hosted schema is complete;
  idempotent and fails closed.

The linked `migration list` has not run from here, and `db push --dry-run` must
not run before the ledger row exists, because the migration file would be
reported as pending and a push would try to recreate existing objects.


## Administrator and authentication status

- Three confirmed email accounts exist and one holds the administrator role,
  assigned 2026-12-09 13:36 UTC. Provisioning therefore happened outside this
  agent; the exact UUID-to-owner mapping was not re-confirmed with the owner.
- Six learner `session` rows across the three accounts show signed-in sync
  working. Administrator revocation, direct-route denial, unauthorized RPC
  denial, session expiry, account switching and account deletion have not been
  tested on the hosted project.
- Email confirmation is enabled in the repository's local Supabase config. Hosted
  email confirmation, SMTP and public-registration state are not readable through
  SQL and still need dashboard confirmation.


## Live publishing acceptance

Not run. The Phase 7 tables and RPCs now exist on the hosted project, but there
are no Studio versions, no audit rows and no published quiz runs, so nothing has
been published or served from the hosted catalogue. Local integration tests use
an isolated PostgreSQL fixture and cannot substitute for hosted acceptance.

Still required, with disposable identities and no redeploy between steps:
manual quiz, JSON import, CSV import, validate/preview, save draft, publish,
guest discovery, signed-in completion, server grading, revised version, retained
old attempts, offline cache and archive.

## Email and public registration

The redesigned app now signs students in with a native Supabase email OTP
(`signInWithOtp`) and verifies signup, recovery and email codes through
`verifyOtp`. That makes the mailer a hard dependency for every new account, so the
limitation below is release-blocking rather than cosmetic.

The default Supabase mailer only delivers to project team addresses, is limited
to roughly two messages per hour and has no delivery SLA. It cannot support
public sign-up. Custom SMTP needs a verified sending domain. The zero-cost
comparison and acceptance checklist are in [Email delivery](EMAIL_DELIVERY.md).

Recommendation: use Resend Free (3,000/month, 100/day) with Brevo Free (300/day)
as standby **if the owner controls a domain**; otherwise keep email registration
closed and run a guest-first beta with administrator-only Studio access. Email
confirmation stays enabled. No paid service, domain or setting was changed.

## Local release verification

Final release-candidate run on **2026-12-10** against the v1.1.0 tree. The guest
build was produced with the local cloud environment moved aside and restored
afterwards.

| Gate | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm run test` | **71 / 71 tests in 25 files** |
| `npm run db:check` | 5 migrations apply to an isolated PostgreSQL; 340 keys, 340 versions, 65 sets, 14 readings; catalogue empty |
| `npm run build` (guest) | Pass; entry `index-ZiamQ6eX.js`, **407,002 B raw / 131.47 kB gzip**; stylesheet `index-PsPpVmg3.css`, 32,740 B / 8.32 kB gzip |
| Hosted project reference in guest bundle | Absent |
| `scripts/check-frontend-secrets.mjs dist` | 57 assets, 0 findings |
| `npm run release:repo-secrets` | 296 files, 0 findings |
| `npm run release:headers` | Pass; CSP/security/cache headers, five routes, C-only Learn copy and Settings privacy text |
| `npm run e2e` (guest) | **35 / 35 passed** |
| `npm run e2e:study` | 4 / 4 on 2026-12-09; not re-run in this pass |
| `npm run e2e:cloud` | 3 / 3 on 2026-12-09; not re-run in this pass |
| `npm run e2e:studio` | 12 / 12 on 2026-12-09; not re-run in this pass |

The 2026-12-10 guest pass is **71 Vitest + 35 browser = 106** verified scenarios.
The earlier 51 Vitest + 54 browser total is historical. The three hosted-facing
suites were not repeated here because they need the production cloud
configuration and disposable identities that this pass did not use.

**Concurrent work interrupted the final step.** While these gates ran, an
unrelated workstream added `src/features/design/Prototype.tsx` plus
`docs/design-*.md`. The first configured `npm run build` read that file while it
was still being written and failed with TS17002/TS1128 errors (a mismatched
`</h2>` inside a `<span>`). The file settled and now type-checks; the configured
build was re-run and passed, producing `index-Bk3xHeNC.js` at 407,595 raw /
131.79 kB gzip with the production Supabase reference present. Every gate in the
table above ran before that file appeared and passed on the tree without it. The
new prototype file and design notes are someone else's in-progress work and were
left untouched; they are unreferenced by the app router.



`release:repo-secrets` now scans tracked files; the 2026-12-09 count included
untracked evidence that the repository scan no longer walks.

`release:headers` failed twice during preparation for two defects in the checker
itself, not in the configuration: it escaped the `.*` wildcard in its header
matcher, and it only accepted relative `./assets/...` URLs although Vite emits
absolute `/assets/...` URLs with `base: '/'`. Both were corrected. The Vercel
configuration itself was never weakened.


The isolated database check also proves the pending migration applies cleanly to
a fresh schema. It does not prove hosted data compatibility.

## Performance

Measurements used Lighthouse 13.7.0 with Chrome against a loopback preview of the
guest build; service workers were blocked. Feedback timings used 20 cold contexts
at 390 × 844 with 4× CPU throttling.

### 2026-12-09 build (pre-redesign candidate)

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

### 2026-12-10 build (v1.1.0 redesign)

Three consecutive mobile runs on an idle machine, plus one desktop run, after the
dead AI stylesheet block was removed:

| Metric | Result | Target |
| --- | ---: | ---: |
| Mobile Lighthouse | **98 / 100 / 100 / 100** | ≥95 |
| Desktop Lighthouse | **100 / 100 / 100 / 100** | ≥95 |
| Mobile LCP | **2.409–2.458 s** | ≤2.5 s |
| Desktop LCP | **0.563 s** | ≤2.5 s |
| Mobile CLS | **0.0389** | ≤0.1 |
| Desktop CLS | **0.0239** | ≤0.1 |
| Mobile TBT | **0, 9, 0 ms** | — |
| Guest startup JS | **131.47 kB gzip** (407,002 B raw) | <200,000 bytes |
| Guest stylesheet | **8.32 kB gzip** (32,740 B raw) | — |

The redesign moved mobile LCP from 2.258–2.264 s to 2.409–2.458 s: still inside
the 2.5 s budget, but the margin fell from about 240 ms to 40–90 ms, and measured
main-thread work rose from 498 ms to 540/711/554 ms (script evaluation 150 → 169–235
ms, style and layout 108 → 118–159 ms). One earlier run taken while this machine
was busy with a build process reached **2.525 s** and **116 ms TBT**, which shows
the budget is now close enough that a noisy device can miss it. That earlier run
is kept as evidence rather than discarded.

The v1.1.0 changelog records mobile LCP **2.265 s** and TBT **46 ms** for this
build. Those figures were not reproducible here in any of four runs, so they
should not be treated as the current measurement without the original artifact.

Consequence: the mandatory Lighthouse score still passes at 98, but the LCP budget
should be treated as **at risk**, not comfortably met. The cheapest next steps, in
order, are to re-measure on a quieter device or CI runner, then to reduce
above-the-fold work in the redesigned shell (the sticky `backdrop-filter` top bar
and the larger token layer are the first suspects) before declaring release. None
of these were applied here beyond removing dead CSS.

Lighthouse 13.7 also reports an experimental `agentic-browsing` category at 50; it
is not a release criterion and does not affect the scored categories above.

The 2026-12-09 guest audits requested only the entry script, CSS and preloaded
font. That entry was `index-CgBDiv0X.js` (403,790 raw / 130,734 gzip) and
`index-lLzem7ZM.js` with the production cloud configuration (404,383 raw /
131,057 gzip). The signed-in fixture still loads the account SDK, validation
types and mode helpers and exceeds the preferred, non-mandatory total by
**9,358 bytes**. The 2026-12-10 v1.1.0 guest entry is `index-ZiamQ6eX.js`
(407,002 raw / 131,470 gzip). The signed-in fixture was not re-measured on the
v1.1.0 tree.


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
is no CAPTCHA before public registration; signed-in startup remains 9,358 bytes
above the preferred, non-mandatory 200,000-byte goal on the pre-redesign build
and was not re-measured on v1.1.0; and mobile LCP now sits 40–90 ms under the
budget instead of about 240 ms.

## GitHub and Vercel readiness

Repository state verified 2026-12-10; Vercel state documented only:

| Item | State |
| --- | --- |
| Repository | `anand-src/kidquill`, default branch `master`, HEAD `0bcc7e6`, `package.json` `1.1.0`; visibility to be confirmed in GitHub |
| Tag | none created by this agent; `v1.0.0` no longer matches the manifest |
| Vercel | not linked locally; documented as Vite preset, `npm ci`, `npm run build`, output `dist`, Node 22 |
| Clean-URL rewrites | `vercel.json` rewrites `/kq-studio-7x9m4v2p…`, `/account` and `/auth…` to `/index.html`; these are required because those routes use browser history |
| Production variables | public Supabase URL, publishable key, Google off, evidence sync off until acceptance, timezone `Asia/Kolkata` |
| Exclusions | `dist/`, local env files, `.vercel/`, `supabase/.temp/`, database dumps, encryption keys, checkpoint archive, browser traces, `.opencode/` |
| Pre-commit check | `npm run release:repo-secrets`, then owner review of `git status --short` |

History exists and has been pushed outside this agent. No commit, tag or
deployment was made here; any further one needs owner approval and a reviewed
staged file list.

## Mandatory blockers

1. Owner approval for PostgreSQL client tools and `age`, the encrypted backup,
   the isolated restore rehearsal and the linked read-only `migration list`
   ([Release approval](RELEASE_APPROVAL.md)).
2. A verified, encrypted off-host backup. This is now urgent because three real
   learner accounts and six learner rows exist on a Free-plan project without
   automatic backups.
3. Reconciling the `20261209000100` migration-ledger row so schema and ledger
   agree, then making the migration file re-runnable.
4. Hosted publishing acceptance and the disposable learner lifecycle, including
   grading across a revised version and account deletion.
5. Administrator revocation and unauthorized-access denial checks, and a recorded
   UUID-to-owner mapping for the existing administrator.
6. Hosted Auth acceptance for the new passwordless email OTP flow, which needs a
   custom SMTP decision; the built-in mailer cannot serve public registration.
7. Mobile LCP margin: 2.41–2.46 s against a 2.5 s budget after the redesign, with
   one contended run at 2.525 s.
8. Human review of educational cards, a manual screen-reader pass, physical
   device audio and field interaction measurements.
9. Owner approval to commit, tag and deploy; then verifying the deployed bundle,
   headers, rewrites and production redirect URLs.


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
- `artifacts/phase7.1/performance/2026-12-10/` and `2026-12-10b/` Lighthouse JSON
  for the v1.1.0 guest build, including the contended run that missed the LCP
  budget
- `artifacts/test-reports/` Vitest and Playwright JSON
- `artifacts/phase7/checkpoint/` pre-Phase 7 source archive

Hosted publishing acceptance, backup, restore, email and deployment results are
absent because those actions have not been performed. The only hosted evidence is
read-only inspection: schema presence, counts, grants, policies and advisors.

