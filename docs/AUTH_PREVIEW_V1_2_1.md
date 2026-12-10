# Kidquill v1.2.1 · Authentication, profile and onboarding preview

Date: 2026-12-10
Status: **Design previews delivered for owner approval. No production authentication code changed, nothing committed or pushed.**

## 1. Skills and actual search output

Loaded: `ui-ux-pro-max` (primary), `21st-ui-reference`, `21st-ui-build`, `21st-ui-review`. The 21st.dev catalog is not authenticated in this environment, so its documented fallback (public reference research) was used.

| Command | Saved output |
| --- | --- |
| `search.py "educational programming learning platform passwordless authentication onboarding student profile" --design-system -p "Kidquill Auth" -f markdown` | `docs/design-auth-system.md` |
| `search.py "OTP verification authentication onboarding accessibility form errors mobile" --domain ux` | `docs/design-auth-ux.md` |
| `search.py "authentication forms session state accessible inputs" --stack react` | `docs/design-auth-react.md` |

**What the engine returned:** pattern *Feature-Rich Showcase*; style *Claymorphism*; indigo `#4F46E5` with an orange CTA; Baloo 2 / Comic Neue; dark modes listed as an anti-pattern.

**Accepted:** the indigo brand colour (it is Kidquill's real `#4F46E5`) and the UX rules (accessible authentication must allow paste, targets need labels, onboarding needs Skip and Back).

**Rejected, with reasons:** Claymorphism, the children's fonts and "avoid dark modes" conflict with the established Professional Learning Workspace identity, the existing Inter/JetBrains Mono stack and the requirement for equal light/dark themes. The Feature-Rich Showcase landing pattern does not belong inside an authentication flow.

**React guidance applied:** controlled inputs, local `useState` for form state.

## 2. Reference research

**GeeksforGeeks C tutorial (primary reference, studied, not copied):** the C page organizes content into a persistent topic tree (Basics, Functions, Arrays and Strings, Pointers, User-defined types, Memory, File handling, Error handling, Advanced) alongside a long-form tutorial body with a table of contents and "Important Links" / "What's Next". Applicable patterns for Kidquill: keep the existing topic-wise curriculum structure, make tutorials and quizzes equally discoverable, and keep beginner-to-advanced ordering explicit. No GfG content, question bank, text or layout was imported, and the C curriculum is unchanged in this release.

Supporting references (Exercism, Codecademy, Linear, GitHub) were used in the earlier direction research: focused exercise context, a contextual course menu, quiet form design, and functional account settings.

## 3. Audit of v1.2.0 behaviour (before changes)

| Area | Existing behaviour | Issue |
| --- | --- | --- |
| Account discovery | The only entry is an icon link labelled "Account" in the header | A visitor cannot tell that registration exists |
| Account route | `/account` (clean BrowserRouter path) renders `AccountGate`, which renders `Account` when Supabase is configured | One page mixes sign-in, sync, transfer and deletion |
| Signed-out account | "Continue with email" OTP form, Google button if enabled, "Continue as guest" | No distinction between creating an account and signing in |
| Signed-in account | "Signed in", email, sync status, sync now, sign out, guest transfer, account data | No display name, verification status, preferences or profile identity |
| Verification | `VerifyEmail` already has six-box `OtpInput` (paste, arrows, backspace, `one-time-code`), resend with 60 s cooldown, change email | No dedicated route, no resend cooldown from the server limit, no help block |
| Auth service | One Supabase client; `sendEmailOtp` uses `signInWithOtp` with `shouldCreateUser: true`; `verifyEmailOtp` uses `verifyOtp`; pending email+purpose in `sessionStorage`; the code is never persisted | Sign-up and sign-in are not separated |
| Session restore | `initializeCloud()` runs after first render; `useAccount.ready` starts `false` when configured | Guest controls can flash before the session is restored |
| Guest transfer | `stageGuestLearning` behind a review dialog; guest records are kept | Copy is technical; no post-sign-in prompt |
| Sync | Statuses connecting / syncing / synced / offline / retrying, pending count, last sync, conflicts | Presented as technical rows, not user states |
| Offline | Service worker pre-caches the student shell but excludes Studio/AdminLogin | Auth needs a clear offline message |
| Tests | 71 Vitest, 35 student Playwright, 3 Chrome Studio scenarios | The Studio sync scenario is intermittent under full-suite load |

## 4. Proposed implementation (after approval)

- **Routes** (hash routes in the existing router): `/#/sign-up`, `/#/sign-in`, `/#/verify-email`, `/#/welcome`; keep `/#/account` and the existing clean `/account` URL working. Auth screens render in the no-learning-data branch, like the current auth/admin routes. Redirect an authenticated visitor away from sign-up/sign-in to `/account`.
- **Shared components:** `AuthLayout`, `AuthEmailForm`, `ProfileMenu`, `StudentProfile`, `EditProfileDialog`, `GuestAccountPrompt`, `SyncStatus`, reusing `OtpInput` and the existing `account.ts` operations.
- **Sign-up vs sign-in:** both use `signInWithOtp`; sign-up allows account creation, sign-in sets `shouldCreateUser: false` (confirmed against the installed Supabase JS v2 API during implementation). Both return generic messages to prevent account enumeration. No passwords.
- **OTP:** the existing six-box input; the pending email and purpose stay in `sessionStorage`, never the code. Resend cooldown follows the real server limit; no expiry time is invented.
- **Display name:** stored in Supabase user metadata through `auth.updateUser({ data: { display_name } })`, trimmed, Unicode, max 80, control characters rejected. No new table and no migration in this release. Metadata is never used for roles or authorization; the admin role stays server-side.
- **Avatar:** initials from the display name or email. No uploads.
- **Onboarding:** `/welcome` after a first successful verification, with a per-account local completion flag, so the route alone never marks someone as new. Skippable, optional name, returns to the safe destination.
- **Guest prompts:** a compact dismissible overview message, a local-storage note on Progress, and an offer after results. Dismissals persist; no automatic popups and no prompt during an active quiz.
- **Preferences:** the profile links to the existing Settings; no second preference system.

## 5. Previews

Dev-only route: `http://127.0.0.1:5173/#/__auth/{surface}` with `?theme=dark` for dark mode and `?chrome=0` to hide the switcher.

| Surface | URL |
| --- | --- |
| Guest header · desktop | `/#/__auth/header-desktop` |
| Guest header · mobile | `/#/__auth/header-mobile` |
| Sign up | `/#/__auth/sign-up` |
| Sign in | `/#/__auth/sign-in` |
| OTP verification | `/#/__auth/verify` |
| Welcome | `/#/__auth/welcome` |
| Student profile | `/#/__auth/profile` |
| Profile menu | `/#/__auth/menu` |

Screenshots: `artifacts/redesign-v1.2.1/auth-preview/` - 32 genuine captures (8 surfaces × light/dark × desktop 1440 / mobile 390). The identity is a fixture ("Ananya Learner", `ananya@example.com`), not a real student.

## 6. Preview verification

- 32 captures: no horizontal overflow and no console errors at 1440 and 390.
- Programmatic WCAG AA contrast check of every visible text node across all 8 surfaces in both themes: passes after correcting the brand-dot colour in dark mode.
- Touch targets: primary actions are 44-46 px; inline footer links use the WCAG inline-text exception.
- The previews are isolated under `import.meta.env.DEV`; a production build contains no preview code.

## 7. Open questions for approval

1. Is the sign-up / sign-in split with identical OTP mechanics approved, keeping the generic "code sent" message?
2. Is storing the display name in Supabase user metadata acceptable for this release (no migration), or should a profile table be planned separately?
3. Should the welcome step appear once per account on this device (proposed), or be dismissible globally?
4. Where should the guest "keep your progress" prompt appear: overview only, or overview + results?
5. Profile layout: is the two-column panel grid right, or should it be a single settings column?

Reply with approval or changes. On approval I will implement the routes, forms, OTP page, onboarding and profile, run the full gates, and only then prepare the v1.2.1 release.
