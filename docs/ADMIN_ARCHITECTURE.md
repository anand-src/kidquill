# Kidquill Studio architecture

Studio opens at `/#/admin` in the existing hash router. The route and editor stylesheet are lazy. The protected workspace loads the bundled catalog as its delivered baseline and combines it with separately fetched authoring versions. Published counters describe the actual student bundle; draft, review and report counters come from Studio queries. Archived and approved versions remain accessible in Version History. Settings manage draft editorial release notes and labels.

`src/features/studio/engine/content.ts` defines the import/editor document union. Stable identities are `(kind, id)` and history keys add a version. Curriculum records support multiple languages structurally, with topic order, objectives, allowed concepts and prerequisite links. The release checker only admits the current C curriculum. Question records adapt the existing six-type schema and add source references, linked objective, optional misconception mappings and review evidence.

Lessons use the same `LessonBody` component as student reading. The question preview uses the shared code block and shows option meaning for review. Set drafts store ordered IDs and support both explicit reorder controls and JSON editing.

Future generation provenance is a discriminated `manual`, `import` or `generated` value. Generated drafts require provider, model and template version, and use the exact same review lifecycle before approval. Private learner-generated quizzes would use learner-owned records, separate from Studio drafts and the delivered catalog. No provider connection or inference is implemented.
