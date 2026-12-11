# Kidquill

Kidquill is a local-first **C and Python** programming quiz app. **v1.5.0 — Quiz First** includes 440 bundled questions, topic practice, adaptive quizzes, mistake review, spaced revision and mock tests. Guest practice requires no account. Published quizzes deliver reviewed content from Kidquill Studio.

## Run locally

```sh
npm ci
npm run dev
```

Open the localhost URL Vite prints. Build and preview the release:

```sh
npm run build
npm run preview
```

The production build is in [`dist/`](dist/). Serve it with any static host over HTTPS, or on localhost. Hash-based routes work without server rewrites. The production service worker caches the app and curriculum for offline use after the first online visit and cache installation. `npm run build` loads `.env.local`; for a guest-only artifact, keep both Supabase values blank in that file (or move the file aside) before building, then restore it. Empty shell variables do not reliably override a populated `.env.local`.

## How progress works

- Check your answer, read the explanation and continue when ready. Server-verified correct answers can earn **10, 15 or 20 XP** by difficulty, once per question; personal practice XP is separate.
- Leave and resume at the same question, including its explanation if you already answered.
- Save questions during a quiz. Practice them from **Saved**, or retry mistakes from **Results**.
- Progress separates overall and first-attempt accuracy from estimated mastery. Mastery is based on distinct first answers, with a minimum sample and adjustment for hint use.
- Themes, sound, volume, and motion are adjustable in **Settings**. Settings also exports and restores JSON backups. Restore replaces the current local data after confirmation.

Guest learning data belongs to the current browser profile and site origin. The rebrand preserves the existing storage names and backup format.

## Optional Supabase accounts

Copy [`.env.example`](.env.example) to `.env.local` and supply the verified project's URL and **publishable** key. Leave both blank for guest-only operation. Never put a service-role key in `VITE_*`. Account setup, migration commands, and rollback are in [Database](docs/DATABASE.md) and [Security](docs/SECURITY.md). Hosted Supabase was not linked or changed in this workspace.

Sign in through **Account**. Supported guest practice and bookmarks are copied only after explicit transfer confirmation. A transfer never removes the guest copy. Published quizzes use a separate, version-pinned grading protocol; see [Content versioning](docs/CONTENT_VERSIONING.md).

Open **Practice → Published quizzes** to see Studio releases. Owners use [Kidquill Studio](docs/STUDIO_ADMIN_GUIDE.md) to import, review and publish. The 34 authored lessons are archived; old lesson links open the corresponding topic in Practice, and historical records remain compatible with older backups. See [Quiz First release notes](docs/RELEASE_V1_5_0.md).

## Release preparation

The repository (`anand-src/kidquill`, branch `master`) and the proposed Vercel project are documented in [Deployment](docs/DEPLOYMENT.md). The app is a static Vite build; `vercel.json` sets the framework, output, Clean-URL rewrites, cache and security headers. `.gitignore` excludes local environment files, build output, private database backups, the pre-Phase 7 checkpoint archive and local agent tooling. `.vercelignore` keeps evidence and backend files out of uploads.

Production must be built with the public Supabase URL and publishable key so dynamic publishing and accounts work. A guest-only build is intentional only for previews or offline demos. Never put a service-role key, secret key or database password in a `VITE_*` variable.

Public email registration still needs an approved custom SMTP provider and a verified sending domain. See [Email delivery](docs/EMAIL_DELIVERY.md). Do not disable email confirmation as a workaround.

## Verification

```sh
npm run typecheck
npm run lint
npm run test
npm run build
npm run db:check
npm run release:repo-secrets
npm run release:headers
npm run e2e:install
npm run e2e
npm run e2e:cloud
npm run e2e:studio
npm run e2e:study
npm run cloud:types
```

Set `CC` to a GCC-compatible C compiler if `gcc` is not on PATH. If no compiler is found, Vitest skips controlled C execution. To use an installed Chrome for Playwright, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path.

## Project documents

- [PRD](docs/PRD.md) · [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md) · [Design system](docs/DESIGN_SYSTEM.md)
- [Database](docs/DATABASE.md) · [Security](docs/SECURITY.md) · [Curriculum](docs/CURRICULUM.md) · [Changelog](docs/CHANGELOG.md)
- [Studio guide](docs/STUDIO_ADMIN_GUIDE.md) · [Question imports](docs/QUESTION_IMPORT_SCHEMA.md) · [Phase 7 report](docs/PHASE_7_REPORT.md) · [Phase 7.1 release preparation](docs/PHASE_7_1_REPORT.md)
- [Deployment](docs/DEPLOYMENT.md) · [Email delivery](docs/EMAIL_DELIVERY.md) · [Studio security](docs/STUDIO_SECURITY.md)
- [Question bank validation](docs/QUESTION_BANK.md) · [QA report and limitations](docs/QA_REPORT.md) · [Performance report](docs/PERFORMANCE.md)
- [Screenshots](artifacts/screenshots/) · [Vitest results](artifacts/test-reports/vitest.json) · [Playwright results](artifacts/test-reports/playwright.json)
- [Previous CodeQuiz visual and browser verification](docs/PHASE_2_QA.md) · [Previous animation and performance report](docs/PHASE_2_PERFORMANCE.md)
