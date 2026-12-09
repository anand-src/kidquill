# Kidquill — master PRD v2.0

Kidquill evolves the existing CodeQuiz application. Core learning remains usable as a guest and offline. Cloud accounts are optional. Model-provider AI is not part of the product; study assistance is authored and runs on device. No phase can skip its release or security gates.

| Master phase | Scope | Status |
| --- | --- | --- |
| 1 | Local C quiz, feedback, settings, backups, revision, bookmarks | Existing implementation independently verified; actual baseline is 320 questions |
| 2 | Brand, Supabase accounts, RLS, local-first synchronization | Hosted schema, sync, isolation and deletion verified; [live email acceptance pending](PHASE_2_FINAL_ACCEPTANCE.md) |
| 3 | Original lessons, W3Schools coverage map, objectives and references | Owner authorized local implementation; [curriculum audit](PHASE_3_CURRICULUM_AUDIT.md). Public release remains blocked on Phase 2 email acceptance. |
| 4 | Deterministic mastery, personalized practice and spaced revision | Locally implemented and verified; [local report](PHASE_4_LOCAL_REPORT.md). |
| 5 | Role-protected content administration | Locally implemented and verified; the two reviewed migrations are applied and verified on the hosted project. First-admin assignment awaits separate owner approval. [report](PHASE_5_LOCAL_REPORT.md) |
| 6 | Optional bounded AI practice | Retired in [Phase 7](PHASE_7_REPORT.md). No provider, credential flow or generated-question path ships; authored assistance and deterministic exercises remain. |
| 7 | Incremental language expansion | Deferred |
| 8 | Production release and owner approval | Deferred |

Phase 2 requires consistent branding, existing data continuity, guest access, email lifecycle, configured Google OAuth, self-deletion, private account sync, explicit guest transfer, negative permission tests, documentation and browser verification. See [Roadmap](ROADMAP.md), [Database](DATABASE.md), [Security](SECURITY.md) and [QA](QA_REPORT.md). The project reference, actual region, schema inventory and owner authorization must be verified before any hosted migration. This workspace has no production connection.
