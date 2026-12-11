# Kidquill v1.4.0 — Learn, Earn & Compete

Release candidate prepared locally on 2026-12-11. Production deployment and hosted database changes require separate owner approval.

## 1. Scope

This release adds a server-authoritative learning gamification layer on top of the existing Kidquill learning workspace:

- unique public usernames and learner profiles;
- verified competitive XP;
- levels;
- IST daily goals and streaks;
- weekly, monthly and lifetime leaderboards with overall, C and Python filters;
- achievements;
- opt-in public profiles;
- Studio moderation and audited XP corrections.

No C or Python curriculum content was changed. All 340 C questions, 100 Python questions, lesson sets, practice sets, revisions and assessments remain intact.

## 2. XP rules

Only server-verified learning activity earns competitive XP.

| Activity | XP |
|---|---:|
| Correct beginner question | 10 |
| Correct intermediate question | 15 |
| Correct advanced question | 20 |
| Daily goal completed (once per IST day) | 20 |
| 7-day streak milestone (each multiple of 7, excluding multiples of 30) | 50 |
| 30-day streak milestone (each multiple of 30) | 200 |
| Incorrect answer | 0 |
| Repeated correct answer to an already rewarded question | 0 |
| Signing in, opening a lesson, opening an achievement page | 0 |

Question XP is awarded once per stable question ID, across every practice set, lesson, revision, adaptive mode, mistake review, assessment and published quiz. An earlier incorrect answer does not block the later first correct answer. Question-version updates do not make an old question eligible again because eligibility is keyed to the question ID.

Difficulty is resolved on the server, in this order:

1. the published question version payload, when that version is registered in Studio;
2. the frozen difficulty registry generated from the real curriculum bank;
3. otherwise no question XP is awarded.

A student-supplied difficulty or correctness value is never read.

## 3. Levels

The level table is shared and versioned (`src/features/gamification/engine/levels.ts`, `LEVELS_VERSION = 1`) and mirrored by `kidquill_private.kq_level()`.

| Level | XP | Title |
|---:|---:|---|
| 1 | 0 | New Learner |
| 2 | 100 | Beginner |
| 3 | 250 | Explorer |
| 4 | 500 | Apprentice |
| 5 | 1,000 | Problem Solver |
| 6 | 1,500 | Programmer |
| 7 | 2,200 | Code Builder |
| 8 | 3,000 | Skilled Coder |
| 9 | 4,000 | Advanced Coder |
| 10 | 5,000 | Code Master |
| 11+ | +1,000 each | Level N Coder |

The client may display a level but cannot write one. An isolated PostgreSQL test compares the SQL and TypeScript results for 24 boundary values.

## 4. Daily goals and streaks

- Default goal: five distinct eligible questions attempted in one IST day, with at least one correct.
- Repeated attempts at the same question on the same day count once.
- All-incorrect attempts do not complete the goal.
- Opening the site, reading a lesson, restoring a backup, editing local storage or changing the device clock cannot complete the goal.
- A qualifying day is a day whose daily goal is completed.
- Missing a complete calendar day resets the current streak; the longest streak is preserved.
- Before today's deadline, yesterday's streak remains active.
- C and Python activity both count toward the same daily goal.
- Competition dates use server time in `Asia/Kolkata` (IST, UTC+5:30, no daylight saving). Weeks begin Monday 00:00 IST; months begin on day 1.

An offline answer accepted after midnight counts toward the server acceptance day. This is shown in the interface and is deliberate: a backdated device timestamp cannot earn historic competitive credit. Only sessions the server issued before the attempts arrived are competitive; a session created offline still saves all educational progress but earns no competitive XP.

## 5. Leaderboards

Ranking is by XP earned inside the selected timestamp period:

- weekly (default), monthly or all time;
- overall, C or Python.

Overall includes question XP and account-wide daily-goal/streak bonuses. C and Python boards include only verified question XP in that course, so global bonuses are never duplicated into both language boards.

Equal XP shares the same displayed rank (1, 1, 3). Tied rows are ordered by username for display only; no account UUID is exposed. Period results are calculated live from the indexed ledger, so a new period starts automatically with no scheduled job and lifetime XP is never deleted.

Only accounts with a valid username, leaderboard consent and active moderation status appear. Guests can view the board. The top 25 load initially, with bounded pagination.

## 6. Achievements

Fifteen definitions are seeded: first quiz, 10/50/100 correct answers, 3/7/30/100-day streaks, 1,000/5,000 XP, C and Python bank completion, a perfect assessment, a finalized weekly championship and dual-language learning.

Unlocks are automatic, timestamped, unique per user and achievement, and evaluated only inside server reward paths. Course achievements use frozen, versioned inventories so later curriculum expansion does not revoke an earned badge. Ended weekly periods are finalized deterministically and idempotently by a private worker that runs lazily from leaderboard and summary reads (bounded to the last eight weeks), so no paid scheduler is needed; an administrator can also finalize a specific week. The Champion badge is never granted for the current, unfinished week, and shared first place awards every tied champion. Opening the achievement screen grants nothing.

## 7. Privacy

- Leaderboard participation and public profiles are opt-in. Existing accounts remain unlisted until they join.
- A username is the minimum public identity.
- Public profiles show only: username, optionally the display name, avatar, level, verified lifetime XP, unlocked achievement IDs, and optionally streak and per-course correct counts.
- Email addresses, account UUIDs, private quiz history, bookmarks, session tokens and administrator information are never published.
- Display name, optional statistics and profile visibility can be hidden independently.
- Moderation status excludes profiles from public reads.
- Account deletion cascades through profiles, XP events, daily activity and user achievements. Weekly period records store only a date and timestamp, never usernames.
- No legal-compliance claim is made; privacy text has not been reviewed by counsel.

## 8. Anti-cheat and its limits

Prevented by construction:

- fabricated or imported sessions earning XP: a competitive reward requires a server-issued session grant whose ordered question IDs and versions match the accepted attempts, and the grant is consumed exactly once;
- replayed learning evidence (accepted attempts cannot advance a grant twice);
- editing XP in local storage or IndexedDB (the ledger is server-side only);
- direct XP inserts or updates (RLS and revoked grants; verified in tests);
- client-supplied difficulty, correctness, points or question identity;
- mixed-language sessions;
- repeated-question farming;
- duplicate multi-device submissions (unique idempotency key plus a per-user advisory lock);
- backdated competition credit (server acceptance date);
- username races (advisory lock plus database unique constraint);
- administrator impersonation (existing `kidquill_is_admin()` authorization and reserved names).

Not prevented, and not claimed:

- a learner who already knows the answer can still answer correctly;
- question banks are readable by learners and answers can be shared;
- server grading proves that the submitted answer matched the stored key, not that learning occurred independently;
- no device fingerprinting or surveillance is used.

## 9. Database migration

Three additive migrations:

- `20261212000050_kidquill_gamification_seed.sql` (generated: difficulty registry and frozen inventories);
- `20261212000100_kidquill_gamification.sql` (tables, indexes, RLS, reward engine, hooks in existing RPCs);
- `20261212000200_kidquill_gamification_api.sql` (public profile, leaderboard, history, achievements, moderation).

No existing table, row, policy, key or function signature is removed or weakened. `kidquill_write_learning`, `kidquill_write_evidence` and `kidquill_grade_published` are replaced with the same arguments and compatible return shapes; the published answer gains an extra `reward` field that the v1.3 client strips.

Local verification (already run):

```bash
npm run db:check
npx vitest run tests/integration/gamification.test.ts
```

Hosted application requires explicit owner approval:

```bash
# After approval only, with the project linked and credentials available:
supabase db push
```

Do not apply these migrations to hosted Supabase in this release candidate.

### Verification queries

```sql
-- Trusted registries
select count(*) from kidquill_private.question_difficulty;                 -- 440
select id, version, cardinality(question_ids) from kidquill_private.course_inventories order by id;
select * from kidquill_private.feature_flags;                               -- gamification_rewards = true

-- RLS and grants
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and tablename like 'kidquill_%' order by tablename;
select proname, proacl from pg_proc
 where proname in ('kidquill_check_username','kidquill_leaderboard','kidquill_admin_adjust_xp');

-- Ledger integrity
select count(*) from public.kidquill_xp_events where points = 0 and event_type <> 'adjustment'; -- 0
select idempotency_key, count(*) from public.kidquill_xp_events group by 1 having count(*) > 1;   -- none
```

### Backup and recovery

- Take a hosted backup or confirm point-in-time recovery before applying anything.
- Forward recovery: re-run the three migrations; they are additive and replay-safe for seeds (`on conflict do nothing`).
- Rollback (only with owner approval): disable rewards first, then drop the new functions, tables and indexes in reverse dependency order. Existing learning tables are untouched.
- Feature disable without a deploy:

```sql
update kidquill_private.feature_flags
   set enabled = false, updated_at = clock_timestamp()
 where name = 'gamification_rewards';
```

This stops new rewards immediately while keeping existing XP readable. Re-enable by setting it back to `true`.

## 10. Compatibility with existing data

- No existing learning row, session, bookmark, question key or version is rewritten.
- Profile rows are created lazily; accounts without one keep learning normally.
- Local practice XP is derived from attempts and is unchanged; it is labelled "Practice XP" and never enters the competitive ledger.
- Competitive XP begins from verified activity after the reward engine is enabled. No retroactive reward is granted from old sessions or backups.
- Backup files cannot write the XP ledger. Restored sessions still have to pass server validation, and rewards use the server acceptance date.

## 11. Verification performed

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run test` - 152 tests in 39 files passed, including 22 isolated PostgreSQL gamification tests and 10 gamification engine tests.
- `npm run build` — passed; leaderboard, achievements, public profile and XP history are separate lazy chunks (3–7 kB each).
- Student Playwright suite - 55 scenarios passed, including 16 new gamification scenarios at 320, 390, 768 and 1440 px in light and dark themes with mocked backend responses (no hosted database writes).
- Studio Playwright suite - 44 scenarios passed across Chrome, Edge, Firefox and WebKit (moderated Studio fixtures, no hosted writes).
- Isolated migration harness (`npm run db:check`) — 11 migrations, 440 question keys, 440 versions, 85 lesson sets, 34 reading objectives.
- Lighthouse is not installed in this environment, so no throttled Lighthouse score is claimed. No unthrottled local measurement is presented as a Lighthouse result.

## 12. Screenshots

Captured with isolated mocked data in `artifacts/v1.4.0/`:

- `leaderboard-390-light.png`, `leaderboard-390-dark.png`
- `leaderboard-1440-light.png`, `leaderboard-1440-dark.png`
- `leaderboard-empty-390-light.png`
- `leaderboard-signed-in-1440-dark.png`
- `public-profile-390-light.png`
- `dashboard-1440-light.png`
- `account-390-dark.png`
- `achievements-390-light.png`
- `xp-history-390-light.png`

Quiz XP feedback, results recap and Studio moderation were verified by integration/type checks but are not all represented in the screenshot set; this is stated rather than implied.

## 13. Genuine limitations

- Hosted migration, production deployment and real-account end-to-end acceptance were not performed; they require owner approval and the hosted project.
- Weekly finalization runs lazily on leaderboard/summary reads for the last eight weeks; older weeks require an administrator action.
- Course-completion achievements use the frozen v1.4 inventory. Later curriculum expansion needs a new inventory version if those achievements should cover new questions.
- Published-quiz sessions earn XP synchronously; lesson/adaptive sessions earn XP when evidence synchronization accepts a server-issued session. Offline or restored sessions keep their progress but show no competitive reward.
- No Lighthouse score could be produced in this environment.
- Public profiles and moderation preserve only the data described above; no claim of legal compliance is made.
