# Content versioning

The stable content identity is `(kind, content_id)`. A working version may be edited and uses a sequence number for optimistic concurrency. Validation, review and publication are separate server transitions. Only one version of a content identity can be currently published. Published payloads are immutable through Studio. Archive changes visibility; restoring copies a previously published payload to a new version and records the action.

A quiz version holds the complete set of question snapshots in display order. The stable bank question and version are copied into the snapshot, so later bank edits do not change it. Inline questions use the quiz release version. A quiz run pins the quiz and ordered question versions. Authorized signed-in runs can continue grading against their assigned version after replacement or archive. The server stores the first accepted answer and returns it on retry.

The browser maintains a current catalogue and retains earlier downloaded snapshots. Replacing the catalogue, including with an empty result, removes old versions from current discovery and preserves cached attempts. The guest backup schema still accepts v1 legacy files. New backups include snapshots referenced by published-quiz runs; restoration verifies order, versions, and grades and does not put old releases back in discovery.

Bundled C practice is unchanged and remains available without Studio. Dynamic releases appear in a separate published library. Bank edits do not silently change bundled lessons, old practice sets, adaptive evidence, or attempt scores.
