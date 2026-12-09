# Kidquill Phase 2.1 — Hosted acceptance

**Hosted acceptance: blocked.** The read-only inspection blocker described below was resolved in [Phase 2.2](PHASE_2_2_HOSTED_READINESS.md). No hosted DDL, application-data writes, outbound test emails, account deletions, or project changes were made. Phase 3 remains gated.

## 1. Hosted inspection

The owner supplied the name **Kidquill**, reference `xjnjusihusezvrkskvle`, and URL `https://xjnjusihusezvrkskvle.supabase.co`. The configured MCP endpoint targets the same reference. Unauthenticated HTTPS probes returned `404` for the project root, `401` for its Data API, and `401` for the MCP endpoint. This establishes endpoint reachability and authentication requirements; it does not establish ownership, the display name, region, project health, or an authorized MCP session.

No authenticated `supabase` tool was available to this OpenCode session, and `.env.local` was absent at inspection. Hosted schemas, migration history, data estimates, policies, grants, functions and security/performance advisors are therefore **unverified**. A publishable key is used for app testing and does not authorize management inspection.

The [read-only inventory SQL](../supabase/inspection/phase21-readonly.sql) is ready for the verified project. It reads catalog metadata and estimated row counts without returning learner rows. Run it via an authorized read-only connection. Get migration history and security and performance advisor results through Supabase management access. Confirm the actual exposed schemas in Data API settings; Postgres session settings alone are not sufficient.

## 2. Schema comparison

Both tracked migrations applied successfully to fresh PGlite. The [local catalog artifact](../artifacts/phase2.1/local-catalog.json) is the comparison input, not a hosted dump.

| Object or migration | Local expectation | Hosted |
| --- | --- | --- |
| `20261205000100` | Creates the account sync tables, helpers, grants and policies | Not inspected |
| `20261205000200` | Seeds 320 answer keys and 61 published set sequences | Not inspected |
| `public.kidquill_learning` | Owner-scoped reads only, composite key, unique revision per owner; no direct client writes | Not inspected |
| `kidquill_private` | Protected `question_keys`, `lesson_sets`, and `admin_roles`; RLS enabled and no guest/student schema access | Not inspected |
| `kidquill_write_learning` and `kidquill_is_admin` | Authenticated-only execution; private grading and role checks | Not inspected |
| Edge Function `delete-account` | Auth verifies the bearer token; deletes only the confirmed caller | Hosted deployment and config not inspected |

Do not treat either migration as missing until the hosted history and catalog are compared. If a migration version exists without matching objects, or an object exists without matching migration history, stop and reconcile the discrepancy rather than replaying the migration or marking it applied.

## 3. Migration and rollback plan

1. Verify the project reference, inventory, API-exposed schemas, effective/default privileges, existing row estimates and advisor findings. Confirm whether either migration or similarly named object already exists.
2. Agree on an isolated project or branch and safe test inboxes. Apply the two migrations and deploy the deletion function **only after explicit approval for that target**. Run the read-only inventory again and compare with the local contract and generated types.
3. After isolated acceptance, review the identified production diff, backup/restore options and dry-run against the explicitly verified production target. Obtain separate owner approval before any production change.
4. Roll back by removing frontend cloud configuration, disabling the deletion endpoint and, if approved, using a reviewed forward migration to revoke the Kidquill API grants. Retain tables, local guest data, and account records. Never use a production reset, drop tables, or rewrite existing migration history as a rollback shortcut.

## 4. Authentication and synchronization

| Scope | Local evidence | Hosted status |
| --- | --- | --- |
| Email registration, verification, sign-in and recovery | SDK fixture tests exercise registration requests and recovery callback; no email delivery | Requires approved isolated project, controlled inboxes and Auth/SMTP configuration |
| Invalid credentials, session restoration, logout and Google | Fixture covers session restoration and logout; Google UI is conditional | Hosted credential failures and actual Google authorization not run |
| Account deletion | Local handler and fixture verify explicit self-delete; no real account deleted | Requires deployed function and dedicated disposable accounts in isolated project |
| Guest transfer, cross-profile restoration, offline queue and reconnection | Playwright fixtures verify explicit transfer, a separate context, duplicate prevention and reconnection | Requires two real identities and separate browser profiles against an approved isolated project |
| Bookmark and preference replication | Tombstones and revision checks inspected in local SQL | Each requires a cross-profile hosted test, including deletion and a conflicting preference edit |

For hosted tests, create only dedicated Student A and Student B accounts in the approved environment. Confirm each inbox, preserve separate browser storage, compare stable IDs and attempt counts after repeat sync, test offline submission and reconnection, check bookmarks and preferences in both profiles, then test revocation/deletion on the dedicated deletion account.

## 5. Security verification

The existing isolated PostgreSQL tests cover read/write separation, denied student role assignment, no direct score writes, server regrading, idempotency, immutable attempts, and bookmark tombstones. The deletion handler tests caller, origin and explicit confirmation. These are not tests of the live JWT gateway.

On the isolated hosted target, use real A/B tokens to verify B cannot read A's rows or submit writes as A; verify ordinary users cannot insert roles, alter scored records directly, access private keys, or replace immutable attempts with malformed payloads. Verify exposed schemas and effective grants separately from RLS; a result of zero rows alone does not establish that the API surface is configured correctly. Verify rejected and successful deletion paths with dedicated accounts only.

The [guest build credential scan](../artifacts/phase2.1/frontend-secret-scan.json) found no Supabase secret key or privileged JWT pattern. Run `node scripts/check-frontend-secrets.mjs` again on the actual configured build before release. The scanner never prints matched values. This is a static, pattern-based check and does not inspect a deployment environment.

## 6. Regression and performance evidence

Type checking, lint and the production build passed. **52 automated tests passed**, matching Phase 2: [20 Vitest](../artifacts/phase2.1/vitest.json), [29 production Playwright](../artifacts/phase2.1/playwright.json) and [3 account fixture Playwright](../artifacts/phase2.1/cloud-browser.json). The bank remains at 320 questions; all 37 C17 output checks passed. The [browser matrix](../artifacts/phase2.1/matrix.json) passed at all nine required widths in both themes on Chrome, Edge, Firefox and Playwright WebKit, plus 200% Chromium zoom.

The [performance report](PERFORMANCE.md#phase-21-regression-check) records both mobile runs. Mobile Lighthouse fell from 98 to 93 and 84 on repeat, and answer feedback exceeded its local target in both runs. Mobile LCP, CLS and initial JavaScript remained within target; desktop scored 100. The initial JS asset was unchanged, and Lighthouse reported a lower CPU benchmark index in both reruns. The timing regressions remain open.

## 7. Owner actions required

1. In OpenCode, complete `/mcps` → **supabase** OAuth using the authorized Kidquill account, or provide an approved read-only catalog, migration history and advisor export. Do not paste management tokens or database passwords into chat.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. For write acceptance, use the **approved isolated project URL and key** rather than the production pair.
3. Provide the isolated project reference and explicitly approve its migration/deletion-fixture scope and application origin. Configure exact Auth redirect URLs, a controlled SMTP inbox, and `KIDQUILL_ORIGINS` for the Edge Function. Enable Google only if the provider and callback are configured and approved for that project.

For email, enable confirmation, configure a sender and test SMTP delivery to the controlled inboxes, and allow the app's exact confirm and recovery callback URLs as described in the [database runbook](DATABASE.md). For Google, register the callback shown by the isolated project's Google provider page (normally `https://<isolated-ref>.supabase.co/auth/v1/callback`) in Google Cloud, then authorize the app's origin and its separate `?kidquill_auth=oauth` return URL in Supabase. Keep the Google client secret in the provider configuration. See [Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google).
