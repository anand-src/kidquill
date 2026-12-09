# Architecture

## App and features

`src/app/App.tsx` composes the routes and subscribes to the IndexedDB read model through Dexie LiveQuery. The layout provides desktop navigation and mobile bottom navigation. Quiz and result routes have a focused layout. Route modules, C content, Zod validation for non-empty histories, and Shiki highlighting load on demand. Shiki only highlights static text; the browser never compiles or runs the examples.

`src/data/curriculum.ts` defines languages with their topic roadmap and a lazy question loader. `src/data/schema.ts` defines the reusable question contract. Add a language with stable IDs, topic metadata, and a validated bank. `src/features/quiz/CodeBlock.tsx` falls back to plain text for languages without a registered Shiki grammar.

## Session lifecycle

1. `startSession` opens or resumes a lesson or review in an IndexedDB transaction.
2. The pure engine in `src/features/quiz/engine.ts` validates option IDs, grades by exact set match, and produces the next immutable session state. Options are deterministically shuffled per session.
3. The quiz presents optimistic feedback and disables continuation during the save. The write transaction re-reads the session and accepts an answer only for its current, unanswered question. It rejects duplicate transitions even if separate tabs click concurrently.
4. Continue requires the saved answer. Session completion and XP are derived from committed records. The current level and previous answers survive refresh.

## Local data and backup

Dexie database `codequiz-learning`, schema version **1**, stores sessions with embedded attempts and an independent bookmarks table. Stable session IDs, topic indexes, and one attempt per question allow stats to be derived without duplicated counters. No historical database version precedes v1. Future schema changes should use explicit Dexie migrations and preserve question identities.

Zustand owns preferences, with a validated LocalStorage read and storage-event synchronization. Browser storage failures are surfaced in the UI. Learning history and preferences are separate stores: backup validation completes before any write, then sessions and bookmarks are replaced in one IndexedDB transaction. Preferences are written independently to LocalStorage and report a failure if the browser blocks access.

`src/services/backup` checks the version, schema, references, and recomputed grades before allowing restore. It accepts the original lesson question sequences and the published Phase 2 practice sequences. The database and backup envelope are still v1. The curriculum adds a separate practice flag; the content version field is independent of lesson membership. Keep published question sequences stable, or retain an explicit compatibility manifest when reorganizing sets in a future release. A saved JSON backup is also the recovery path when the database cannot be read normally.

`src/services/audio` synthesizes seven cues through one lazily initialized Web Audio context, one persistent master gain and short-lived cue buses. A new cue releases the previous bus over 12 ms before starting. The quiz chooses a different completion cue when a learner completes the last outstanding published set for a topic. Topic mastery derives from the latest answer to each distinct question; lifetime accuracy and XP still count all committed attempts.

## Optional accounts and replication

The App selects one learning workspace at a time. Guest mode still reads the original Dexie database. An authenticated session selects an IndexedDB database and settings key scoped to project host and account ID. Scope changes remount the learning routes, and sync work is bound to the old scope until it is stopped. Guest records are never queued automatically. Copying them is an explicit account action that retains the original.

The Supabase client is code-split. `services/cloud/repository.ts` validates remote rows and reads only new revisions. The learning repositories enqueue a durable per-record write for each account session or bookmark modification; preference changes enqueue asynchronously and mirror to LocalStorage for theme startup. Sync retries with capped backoff and reconciles through a server RPC that determines grading, rejects incompatible edits, and returns canonical records. See the [database contract](DATABASE.md) for details.

## Offline and hosting

Vite creates a content-addressed precache list for the production service worker. It preloads the local app shell and published curriculum modules, serves navigation from the network with a cached fallback, and caches versioned assets for offline use. The browser activates a new worker after existing tabs controlled by the old one close. Device/browser storage may be cleared or evicted; export backups for portability.
