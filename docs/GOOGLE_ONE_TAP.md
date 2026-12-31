# Google One Tap sign-in

Kidquill uses Google Identity Services (GIS) One Tap on top of the existing
Supabase Auth session. It is additive: email/password, the "Continue with
Google" OAuth button, account registration, recovery and guest practice all
remain available when One Tap is blocked, dismissed or unconfigured.

## How it works

1. `OneTapSignIn` waits for Supabase session restoration, for the entrance
   animation to finish, for a signed-out user, and for an eligible route
   (never the quiz player, results, auth callback/recovery or Studio).
2. It loads `https://accounts.google.com/gsi/client` once, generates a random
   nonce, SHA-256 hashes it, and calls `google.accounts.id.initialize()` with
   the hash and `use_fedcm_for_prompt: true`.
3. Google's own prompt returns an ID token credential.
4. The raw nonce plus the credential go to
   `supabase.auth.signInWithIdToken({ provider: 'google', … })`. Supabase
   verifies the token and nonce; the existing `onAuthStateChange` path accepts
   the session and syncs the account workspace.
5. No route change is forced and guest records are never transferred without
   the existing confirmation on the Account page.

An explicit sign-out calls `disableAutoSelect()` and suppresses One Tap for
30 minutes in that tab, so signing out is not immediately undone.

## Google Cloud setup

1. Open **Google Cloud Console → APIs & Services → Credentials** for the
   project that owns the OAuth consent screen.
2. Create (or reuse) an **OAuth client ID → Web application**.
3. **Authorized JavaScript origins** (no path, no trailing slash):
   - `https://learn-kidquill.vercel.app` (production)
   - `http://localhost:5173` (local Vite dev)
   - `http://localhost:4173` (local production preview, used by the Playwright config)
   - any approved preview origin, e.g. `https://<preview>.vercel.app`
4. **Authorized redirect URIs**: keep the existing Supabase callback used by
   the "Continue with Google" button:
   `https://xjnjusihusezvrkskvle.supabase.co/auth/v1/callback`
   One Tap itself does not redirect.
5. Configure the OAuth consent screen (app name, support email, privacy and
   terms links, `openid`, `email`, `profile` scopes) and publish it when the
   audience is ready.

## Supabase setup

1. **Authentication → Providers → Google**: enable the provider.
2. Paste the same Web client ID and its client secret. The secret stays in
   Supabase and is never a `VITE_*` value.
3. If you use a second client ID for One Tap, add it under the provider's
   authorized client IDs. Using one Web client ID for both flows is simplest.
4. Keep the existing Site URL and redirect allowlist entries for
   `?kidquill_auth=confirm`, `recovery` and `oauth`.

## Frontend environment

| Variable | Value | Notes |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | `…apps.googleusercontent.com` | Public client ID. Blank disables One Tap. |
| `VITE_GOOGLE_ONE_TAP_ENABLED` | `true` (default) or `false` | Optional pause switch. |

Set these in `.env.local` for development and in **Vercel → Project Settings →
Environment Variables** for deployments. Restart Vite after changing them.

## Content Security Policy

`vercel.json` allows the official SDK while keeping everything else closed:

- `script-src`, `style-src`, `img-src`, `frame-src`, `connect-src` include
  `https://accounts.google.com`
- `font-src` includes `https://fonts.gstatic.com`
- `frame-ancestors 'none'` and `object-src 'none'` remain unchanged

Update both `vercel.json` and the expected policy in
`scripts/verify-release-headers.mjs` if this ever changes.

## Verifying

Without credentials (what automated tests cover):

```sh
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e
```

With credentials (manual, requires the owner's Google project):

1. Signed-out first visit: the One Tap prompt appears after the entrance.
2. Accept it with a Google account that has a Supabase user (or allowed signup)
   and confirm the route does not change and the welcome toast shows the name.
3. Dismiss it and confirm it stays dismissed for the tab.
4. Block `accounts.google.com` in DevTools and confirm the app still works and
   the email/OAuth options remain.
5. Sign out and confirm One Tap does not immediately sign you back in.

## Limitations

- One Tap is controlled by Google and the browser. FedCM support, third-party
  cookie settings, Google session state, consent-screen status and Google's own
  throttling can all suppress it; the app treats every one of those as a
  normal "not shown".
- Real Google credential exchange cannot be verified in this workspace without
  an owner-supplied client ID and a hosted Supabase project.
