# Kidquill v1.2.1 release report

Date: 2026-12-10
Release: Authentication, student profile and onboarding (approved Direction D refinement)

## 1. Release summary

Passwordless student entry is now discoverable and split into dedicated routes. Guests see explicit **Sign in** and **Sign up** actions on desktop and mobile; signed-in students get an accessible profile menu instead. The account route became a real student profile with an initials avatar, verified email, editable display name, human-readable sync states, consented guest transfer, preference links, data controls and session management. Email verification, optional onboarding and destination preservation were added around the existing Supabase OTP service.

## 2. Commit

Pushed to `origin/master` as **Kidquill v1.2.1**. The exact SHA is reported in the final chat summary and can be read with `git log origin/master -1`.

## 3. Changed files

- `src/app/App.tsx` - dedicated auth routes
- `src/components/layout/AppShell.tsx` - auth-aware header and profile menu
- `src/components/ui.tsx` - shared brand mark uses the real logo
- `src/features/auth/AuthPages.tsx` (new) - AuthLayout, email form, sign-up, sign-in, verify and welcome pages
- `src/features/auth/destination.ts` (new) - validated post-auth destinations
- `src/features/auth/VerifyEmail.tsx` - embedded mode, restored verification, help copy
- `src/features/account/Account.tsx` - student profile
- `src/features/account/GuestAccountPrompt.tsx` (new) - dismissible discovery
- `src/features/shared/identity.ts` (new) - initials avatar
- `src/features/dashboard/Dashboard.tsx`, `learn/Learn.tsx`, `learn/LessonPage.tsx`, `quiz/Quiz.tsx`, `results/Results.tsx`, `progress/Progress.tsx`, `studio/Studio.tsx`, `studio/StudioEditor.tsx` - Direction D implementation
- `src/lib/profile.ts` (new) - display-name validation
- `src/services/cloud/account.ts` - OTP modes, metadata profile fields, session-ready state
- `src/styles/tokens.css`, `src/styles/global.css`
- `tests/unit/profile.test.ts` (new), `tests/e2e/*`, `tests/studio-browser/publishing.spec.ts`
- `docs/DESIGN_SYSTEM.md`, `docs/CHANGELOG.md`, this report, the auth preview and design-search documents

## 4. Skills actually used

- `ui-ux-pro-max` (primary): three searches executed for this release; outputs saved in `docs/design-auth-system.md`, `docs/design-auth-ux.md`, `docs/design-auth-react.md`.
- `21st-ui-reference`, `21st-ui-build`, `21st-ui-review`: loaded. The 21st.dev catalog is not authenticated here, so no components were fetched; their reference/implementation/review guidance was applied.

## 5. Reference research

The GeeksforGeeks C tutorial was studied for its topic-wise curriculum tree, tutorial/quiz adjacency and beginner-to-advanced ordering. No content, question bank, text or layout was copied or scraped, and the C curriculum did not change. Exercism, Codecademy, Linear and GitHub informed the focused exercise, onboarding, form and account-settings patterns.

## 6. Design decisions

- The Pro Max engine recommended Claymorphism, children's fonts and avoiding dark modes. Those were rejected because they conflict with Kidquill's established identity, its Inter/JetBrains Mono stack and the equal light/dark requirement. Its indigo brand colour and UX rules were kept.
- Authentication uses a single focused column (440 px) on the Direction D surface ladder, with no gradients or nested cards.
- The header keeps the Direction D top navigation on desktop and the bottom bar on mobile; auth actions are text buttons, never icon-only.
- The profile is a two-column panel grid on desktop and one column on mobile.

## 7. Authentication behaviour

- **Sign up:** `signInWithOtp` with account creation allowed.
- **Sign in:** `signInWithOtp` with `shouldCreateUser: false`; an unknown address cannot create an account.
- **Verification:** the existing `verifyOtp` flow; the six-box input supports paste, arrows, backspace, leading zeros, `one-time-code` and screen readers. Codes are never persisted or placed in URLs.
- **Resend:** uses the pending request's original mode; the 60 s UI cooldown stays within Supabase's server limit. No expiry duration is invented.
- **Generic responses:** both email flows show the same public message; non-actionable errors still advance to verification so existence is not disclosed.
- **Destination:** only validated internal student routes are stored in `sessionStorage`; external, protocol-relative, auth-loop and malformed paths are rejected (unit-tested).
- **Redirects:** an authenticated visitor to sign-up/sign-in is redirected to their destination or profile.

## 8. Profile storage

The optional display name and onboarding completion live in Supabase **user metadata** (`display_name`, `welcome_completed`) through `auth.updateUser`. No table or migration was added. Metadata is never read for roles or permissions; administrator access remains the server-side `kidquill_is_admin()` check. Names are trimmed, Unicode-safe, limited to 80 characters and reject control characters.

## 9. Database changes

None. No migration, schema change, RLS policy change or database record was touched.

## 10. Before-and-after screenshots

- Before (v1.2.0 from the previous commit): `artifacts/redesign-v1.2.1/before/`
- After (v1.2.1 visual run): `artifacts/redesign-v1.2.1/after/`
- Approved auth previews (fixture identity, dev-only, since removed): `artifacts/redesign-v1.2.1/auth-preview/`
- Tracked responsive set: `artifacts/screenshots/`

## 11. Test results

| Gate | Result |
| --- | --- |
| Typecheck | Pass |
| ESLint | Pass |
| Vitest | **75/75** in 26 files |
| Student Playwright | **37/37** |
| Visual matrix 320-1920 px, light/dark | Pass, no horizontal overflow, 48 px controls |
| Studio browser suite, Chrome | **3/3** in the latest full run |
| Studio browser suite, Edge/Firefox/WebKit | Not run |
| Production build | Pass |
| Secret scan | 311 files, **0 findings** |
| Accessibility | Lighthouse accessibility 100 (mobile and desktop); programmatic WCAG AA text contrast on the preview surfaces |

## 12. Performance

Lighthouse 13.7.0, headless Chromium, production build on the local preview server:

| Run | Performance | LCP | CLS | TBT |
| --- | --- | --- | --- | --- |
| Mobile, first run | 91 | 2.807 s | 0.039 | 239 ms |
| Mobile, repeat 1 | **95** | 2.788 s | - | 74 ms |
| Mobile, repeat 2 | **96** | 2.799 s | - | 22 ms |
| Desktop | **100** | 0.632 s | 0.024 | 0 ms |

Mobile reaches the 95+ score target but **misses the 2.5 s LCP budget** (2.79-2.81 s). The v1.2.0 baseline measured 2.41 s, so this is a measured regression or machine variance that was not resolved in this release. Desktop meets every target.

## 13. Accessibility findings

- Guest auth actions remain visible at 320 px with no horizontal overflow.
- Focus rings, labelled controls, menu Escape handling and focus return were implemented.
- OTP entry allows paste (WCAG 2.2 accessible authentication) and announces errors with `role="alert"`.
- Inline footer links use the WCAG inline-text exception for target size; primary actions are at least 44 px.
- The profile menu is a labelled `menu` with an `aria-expanded` trigger and a status row for sync.

## 14. Security verification

- No OTP, token or password is stored, logged or placed in a URL. Only the pending email and purpose live in `sessionStorage`.
- External redirects are rejected; metadata is never an authorization source.
- The private admin prefix, administrator login/recovery and server-side role checks are unchanged.
- Brevo SMTP settings, Supabase credentials, RLS policies and records were not modified.
- No secret was committed; the repository secret scan found 0 issues.

## 15. Remaining limitations

- Hosted production authentication and real email delivery were **not** tested. Verification used local Supabase fixtures only.
- Edge, Firefox and WebKit Studio runs were not executed.
- The intermittent Studio sync scenario failed twice under full-suite load and passed alone and in the latest full run. It is not claimed as fixed; the evidence points to timing under load rather than a deterministic defect.
- Mobile LCP misses the 2.5 s target.
- Email change, avatar upload and a separate profile table are out of scope.

## 16. Production acceptance checklist (owner-run)

- [ ] Register a new student and receive the Brevo OTP email
- [ ] Sign in with an existing account and confirm no duplicate account is created
- [ ] Verify OTP, complete or skip onboarding, and land on the intended lesson
- [ ] Edit the display name, refresh and confirm it persists
- [ ] Review and transfer guest progress, then decline and confirm local data remains
- [ ] Sign out and switch accounts without seeing the previous student's data
- [ ] Confirm administrator login, recovery and the private Studio routes still work
- [ ] Confirm the deployed PWA updates without clearing storage
