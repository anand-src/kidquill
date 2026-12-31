# Deployment and release configuration

Kidquill v1.0 is a C-only, local-first web app. It is a static Vite build. Supabase supplies optional accounts and the Phase 7 published-content backend. No server-side application process is deployed.

Nothing in this document has been deployed by this agent. As of 2026-12-10 a Git
repository exists locally and tracks `origin/master` at
`https://github.com/anand-src/kidquill.git`, with HEAD `0bcc7e6`
(“v1.1.0 premium UI/UX redesign”). Repository visibility and any Vercel project
could not be verified from this machine; `vercel` is installed but the workspace
is not linked.

## GitHub repository

| Setting | Actual / proposed value |
| --- | --- |
| Repository | `anand-src/kidquill` |
| Visibility | Private was intended; confirm in GitHub (not verifiable here) |
| Default branch | `master` (the earlier plan said `main`) |
| Release tag | `v1.1.0` — `package.json` is `1.1.0`, so `v1.0.0` no longer matches |
| Framework | Vite |
| Package manager | npm with `package-lock.json` |
| Node | 22 LTS (`.nvmrc`, `engines ^22.12.0`) |

History already exists and has been pushed. Any further commit, tag or push needs
owner approval. `npm run release:repo-secrets` must pass on the exact staged file
list before each of them.


### Before each future commit

```sh
git add <reviewed files>
npm run release:repo-secrets
git status --short
git commit -m "<summary>"
```

`npm run release:repo-secrets` scans tracked files. It fails on private
environment files, Supabase secret keys, privileged JWTs, private key blocks,
database URLs with passwords, SMTP passwords and email-provider API keys. The
pre-Phase 7 checkpoint archive, database dumps, encrypted backups, browser traces
and test output are excluded by `.gitignore`; `.opencode/` is now excluded too
because it holds per-machine agent tooling.


## Vercel project

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Production branch | `master` (current remote default) |
| Node version | 22.x |

`vercel.json` sets the framework, install/build/output settings, Clean-URL
rewrites and response headers. Student pages use hash routing, but the
administrator portal (`/kq-studio-7x9m4v2p…`), `/account` and the auth callbacks
(`/auth…`) use browser-history URLs, so those paths must rewrite to
`/index.html` or a refresh returns 404. Do not add a catch-all rewrite that
hides missing static assets.

### Environment variables

Vite inlines every `VITE_*` value into the browser bundle. These values are public. Never add a service-role key, secret key, database password, SMTP password or GitHub token to a `VITE_*` variable.

| Variable | Production value | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `https://xjnjusihusezvrkskvle.supabase.co` | Required for accounts and dynamic publishing. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The project publishable key (`sb_publishable_…`) | Public by design. Never use a secret key. |
| `VITE_SUPABASE_GOOGLE_ENABLED` | `false` | Set `true` only after Google OAuth is configured and verified for the production redirect URLs. |
| `VITE_GOOGLE_CLIENT_ID` | The public Google Web client ID | Enables One Tap when Supabase Auth is configured. Blank keeps One Tap off. See [Google One Tap](GOOGLE_ONE_TAP.md). |
| `VITE_GOOGLE_ONE_TAP_ENABLED` | `true` (default) | Optional pause switch for One Tap. |
| `VITE_KIDQUILL_EVIDENCE_SYNC` | `false` until Phase 5 hosted acceptance; then `true` | Enables signed-in evidence sync. Do not enable before acceptance. |
| `VITE_KIDQUILL_PUBLICATION_TIMEZONE` | `Asia/Kolkata` | IANA timezone used for daily-quiz eligibility. |

Preview deployments must not silently write to production. For previews, either leave both Supabase variables blank (guest-only preview) or use a separate staging project and add its origin to the `connect-src` policy. Production must include both values. A guest-only production build would remove dynamic publishing and account access, so verify the deployed bundle after the build.

### Build verification

```sh
npm run build
npm run release:headers
npm run release:repo-secrets
```

`release:headers` serves `dist/` with the exact `vercel.json` headers, checks the CSP and cache headers, loads the main student routes in Chrome, verifies the C-only Learn page and the Settings privacy guidance, and fails on browser console or request errors. It is a local header check, not a Vercel deployment.

Confirm the expected public Supabase configuration in the built bundle. The project URL and publishable key may appear; a `service_role` JWT, `sb_secret_…` key or database URL must not.

## Security headers

`vercel.json` sets:

- `Content-Security-Policy`: self-hosted scripts, self-hosted fonts, inline styles required by the rendered code highlighter, Supabase HTTPS/WSS connections, no frames, no objects, no form posts off-origin.
- `Strict-Transport-Security`: one year, subdomains, preload. Only enable preload after the final domain is confirmed.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` and `frame-ancestors 'none'`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: camera, microphone, geolocation, payment and USB disabled.

If the Supabase project changes, update the `connect-src` host in `vercel.json`. The Google OAuth redirect needs no extra `connect-src` entry, but Google One Tap loads the official SDK from `accounts.google.com`, so `script-src`, `frame-src`, `img-src`, `style-src` and `connect-src` include that origin and `font-src` includes `fonts.gstatic.com`. The Supabase redirect allowlist must be updated separately.

## Authentication redirects

The app redirects Auth emails and OAuth back to the current origin and path with `?kidquill_auth=confirm`, `recovery` or `oauth`.

In Supabase Auth URL Configuration, set:

- Site URL: the final production origin, for example `https://kidquill.example`.
- Additional redirect URLs: `https://kidquill.example/**`, the exact Vercel production URL, and `http://localhost:5173/**` for local development.
- Add Vercel preview origins only if preview authentication is intentionally enabled. Prefer guest-only previews.

Do not disable email confirmation to work around SMTP problems. Do not add a wildcard redirect to an unrelated domain.

## PWA update and rollback

The build writes `sw.js` with a content-derived cache name (`codequiz-<hash>`). The worker:

- Pre-caches the shell, CSS, fonts and student assets. Studio chunks are excluded from student pre-cache.
- Uses network-first navigation with the cached `index.html` as the offline fallback.
- Serves precached assets cache-first.
- Deletes older `codequiz-*` caches on activation.

`/sw.js` and `/index.html` are served `no-cache, no-store, must-revalidate`; hashed `/assets/*` are immutable. Deploying a new build changes the worker hash and cache name.

To roll back a frontend release, redeploy the previous reviewed build. Do not restore the database to roll back frontend code. If a backend change must be disabled, roll back the frontend first, then use the reviewed forward-disable SQL in `supabase/operations/phase7-disable.sql`; preserve learning, version, run and audit rows. Never reset production.

## Release checklist

1. Owner approves the repository, Vercel project and production domain.
2. Hosted migration, backup and first-administrator runbooks in [Studio security](STUDIO_SECURITY.md) are complete.
3. Hosted publishing and authentication acceptance pass with disposable accounts.
4. `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npm run e2e`, `npm run e2e:study`, `npm run e2e:cloud` and `npm run e2e:studio` pass on the release candidate.
5. Lighthouse and startup budgets pass on the final build.
6. `npm run release:repo-secrets` and `npm run release:headers` pass.
7. `.env.local` is not committed; Vercel production variables contain only public values.
8. The deployed bundle includes the Supabase URL and publishable key, and dynamic publishing is verified.
9. The owner approves the tag, push and production deployment.
