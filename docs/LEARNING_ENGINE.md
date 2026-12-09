# Learning engine

`src/features/adaptive/engine/` contains pure evidence, mastery, difficulty, misconception, practice, revision, recommendation, and context modules. The UI supplies the workspace snapshot, lazily loaded C bank, and clock. The existing quiz uses optimistic feedback and commits the answer with its observation atomically. Derivations run on the dashboard, progress, and personalized practice routes; none are invoked by quiz submission. The learning hook memoizes on source changes and refreshes UTC day status at midnight or on focus.

## Evidence and estimates

- Sort a question's attempts by recorded timestamp and break ties with stable IDs. Use the earliest retained response for mastery and first-attempt accuracy. Later responses affect revision and recent errors. Imported history cannot establish an omitted earlier response.
- Hint observation matches session, question, timestamp and selected option IDs. Phase 4 records the bank version on submission. Missing historical hint/version data stays unknown. The old session wire shape is still sufficient to regrade hosted legacy attempts.
- Sample up to 20 distinct first attempts per topic/concept; known obsolete question versions are excluded from estimates. Historical unknown versions remain eligible because those published questions are unchanged. A correct answer weights 1.0 without a hint, 0.7 with one, or 0.85 when hint use is unknown. Incorrect scores 0. Below five qualifying responses, the estimate remains unavailable. Thresholds (0.50, 0.70, 0.85) are configurable heuristics.
- Reading completion is self-reported by checking the authored objectives. It informs recommendations, never grades a quiz or establishes mastery. Response time is not an input.
- Misconceptions are grouped by distinct latest incorrect questions. An authored distractor mapping identifies the option's meaning, not the learner's reasoning. Tag-derived matches are explicitly possible patterns. Both provide a targeted explanation and a reading link. Coverage is partial.

A corrected repeat can clear a recent mistake signal and advance revision, but it cannot replace the initial mastery observation. A learner who has exhausted the independent questions for a topic needs new validated items before that topic's first-answer score can change.

## Storage and cloud boundary

Dexie v4 adds one postponement per question and a temporary hint-open record keyed by session/question. The latter clears when the attempt is recorded; drafts are excluded from backups. v1 backups accept optional lesson records, observations and postponements. Scoped account deletion removes the local database. Adaptive sessions and structures/files records remain local, while legacy quiz sessions, bookmarks and preferences keep their existing Supabase contract.

[`supabase/drafts/20261207000100_kidquill_evidence.sql`](../supabase/drafts/20261207000100_kidquill_evidence.sql) prepares a typed append-only protocol. The isolated PostgreSQL tests cover authenticated ownership, anonymous denial, append-only replay/conflicts, payload checks and account deletion cascade. It is intentionally outside automatic migrations. It stores personal study events only, with no authoritative scores or grading data. Each retry uses the same UUID; a conflicting replay cannot replace the first event.

Before hosted rollout, wire the durable event outbox and reconciliation into a separately gated client release. Reconcile per-objective events by observed time and event ID for ties; accept hint data only when it matches an authoritative attempt; retain the maximum postponement for the same attempt identity. Treat invalid lesson IDs, question IDs, and orphaned events as unusable when projecting. Add authenticated cloud grading for adaptive and supplemental sessions before replicating them; existing grading must stay authoritative. The draft and tests provide the transport contract, not live cross-device availability.
