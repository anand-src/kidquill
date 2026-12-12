# Profile, leaderboard and question inventory

## Required profile

A signed-in student completes a profile once: display name (1–40 characters) and a
unique username (3–20 lowercase letters, numbers or underscores). Reserved
system/staff names are rejected by both the client and
`kidquill_private.reserved_usernames`. Uniqueness is checked by
`kidquill_check_username` and guaranteed by the unique index plus an advisory lock in
`kidquill_save_profile`. Username changes use a 30-day server-time cooldown.

The `/profile-setup` route is outside the learning shell. Accounts without a completed
profile are redirected there from the shell, except on `/account` and `/settings` so
recovery and sign-out remain reachable. If the profile service is unavailable, the setup
page offers retry and sign-out instead of trapping the learner. Offline learners are not
redirected.

## Leaderboard and visibility

Completing a profile enrolls a **new** learner automatically (`leaderboard_enabled =
true` while moderation is active). The manual join checkbox and the two hide toggles
were removed from the UI. For accounts created before this release, the existing
`leaderboard_enabled`, `hide_display_name` and `hide_stats` values are preserved.
`visibility_acknowledged_at` is null for those accounts; the public RPCs keep honoring
their old settings until the owner explicitly acknowledges the disclosure on the
Account page, which calls `kidquill_acknowledge_visibility()`. That call enables the
leaderboard and makes the display name and statistics public under the new model.

Public data after acknowledgement: username, display name, avatar, level, XP, join
date, unlocked achievement IDs, streak and per-language correct counts. Never public:
email address, auth/user ID, XP event details, private quiz history or admin data.
Moderation can still hide or suspend an account.

**Privacy compatibility:** the migration performs no update of existing profile rows.
A pre-release regression test applies the migrations in two stages to representative
accounts with hidden fields and a disabled leaderboard, then asserts that their
settings and public output are unchanged until acknowledgement.

## Profile photos

- Bucket `avatars`: public read, 2 MB object limit, `image/webp`, `image/jpeg`,
  `image/png` only.
- Storage RLS allows insert/update/delete only when the first path segment is the
  caller's random `avatar_folder` (never the auth user id). Anonymous users cannot
  write.
- The browser decodes the selected file, rejects non-images and extreme dimensions,
  centre-crops to a square, scales to 512 px, re-encodes as JPEG and drops metadata
  before upload. SVG and executable content are never uploaded.
- Objects use one owner path (`<avatar_folder>/avatar.jpg`) with upsert, so
  replacements do not create orphan files. `kidquill_set_avatar` accepts only the
  caller's own folder and is the only way the profile column changes. Removing a photo
  clears the reference first, then deletes the object; a failed cleanup never blocks
  the profile.
- The public URL is versioned by `avatar_updated_at` to avoid stale cached images.

## Question count semantics

`kidquill_question_inventory()` returns aggregate counts of **unique question IDs**:

- `practice` — bundled practice-bank questions (`kidquill_private.question_keys`).
- `published` — questions inside published quizzes that learners can open, excluding
  IDs already in `practice`. A standalone published question document is an
  administrative record and is not counted until a quiz exposes it.
- `total` — the union. A question placed in several quizzes is counted once.

Counts are grouped by language and by `language:topic`. The Home page shows `total` and
per-course counts; Practice shows the bundled count plus "N in published quizzes" per
topic; Learn shows practice counts. Placements are never counted as extra questions.
The client caches the last response and refreshes on focus/online, so newly accessible
content appears without clearing browser data.

## Migrations

- `20261213000100_kidquill_profile_identity.sql` — avatar columns and storage,
  `visibility_acknowledged_at` (existing choices preserved), avatar bucket/policies,
  `kidquill_set_avatar`, `kidquill_acknowledge_visibility`, updated
  leaderboard/public-profile RPCs.
- `20261213000200_kidquill_question_inventory.sql` — aggregate inventory RPC.

Rollback (frontend first):

```sql
-- 20261213000200
drop function if exists public.kidquill_question_inventory();

-- 20261213000100 (minimum: stop the new writes, then restore the old RPCs)
drop function if exists public.kidquill_set_avatar(text);
drop function if exists public.kidquill_acknowledge_visibility();
drop function if exists kidquill_private.kq_profile_json(uuid);
-- Re-apply kidquill_save_profile, kidquill_my_profile, kidquill_leaderboard and
-- kidquill_public_profile from 20261212000200_kidquill_gamification_api.sql.
-- The avatar bucket and columns may stay (unused) or be removed after the
-- previous frontend is live: delete from storage.buckets where id='avatars';
alter table public.kidquill_profiles
  drop column if exists visibility_acknowledged_at,
  drop column if exists avatar_folder,
  drop column if exists avatar_updated_at,
  drop column if exists avatar_path;
```

## Manual acceptance

1. Sign in with an account that has no profile: the setup page appears, display name is
   prefilled from the provider when available, and the username shows availability.
2. Confirm: a new account is enrolled in the leaderboard and no privacy/join controls
   remain. An existing account keeps its old visibility and leaderboard choice until it
   acknowledges the Account disclosure.
3. Reload: setup is not shown again.
4. Upload a photo, replace it, remove it; the header, menu, account page and leaderboard
   use the same image or fall back to initials.
5. Publish a question and place it in a published quiz, then refresh Home/Practice: the
   count increases once; a draft or an unplaced question changes nothing; archiving
   removes it when no published quiz still references it.
6. Schedule a Daily Quiz for today and tomorrow in `Asia/Kolkata`: only today appears.
