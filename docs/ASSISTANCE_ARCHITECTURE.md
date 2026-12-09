# Learning assistance architecture

Study assistance is authored-only. It reads an authored question, lesson or recorded attempt and returns an on-device card. It makes no model call, opens no network connection, stores no credential and never selects questions, grades attempts or changes mastery.

## Components

| File | Responsibility |
| --- | --- |
| `src/features/assistance/engine/cards.ts` | Five authored cards keyed by exact question ID: principle, distinction, three progressive hints, lesson and objective links, English/Hindi/Hinglish text |
| `src/features/assistance/engine/assistance.ts` | Authored-card selection, post-answer guard, deterministic similar-question selection and card validation |
| `src/features/assistance/engine/exercises.ts` | Five bounded C17 exercise templates for variables, operators and loops; the seed selects numbers, never wording |
| `src/features/assistance/AssistancePanel.tsx` | Learner panel for hints, mistake explanation, simplification, similar practice and template practice |

The application entry, quiz route and lesson route import no provider. The panel is available wherever authored content exists; there is no feature flag, preview server or capability probe.

## Behaviour

- **Hints** are requested in order (1 → 2 → 3), come from the authored card or question hint, and never contain the answer or a correct option ID. Opening a hint reuses the quiz's existing hint record and does not alter the attempt, score or mastery.
- **Mistake explanation** requires an actually incorrect selection. It returns the authored principle/distinction and any mapped misconception.
- **Simplification** accepts a graded selection and returns the authored explanation in the selected style.
- **Code explanation** returns the authored lesson takeaway.
- **Similar question** is deterministic: same topic, language and difficulty, not the current question, single-choice, at least one shared concept, unseen alternatives first, then concept overlap, then stable ID. It is unscored.
- **New practice example** generates a bounded template exercise with authored wording and deterministic distractors. It is explicitly unscored.

## Languages

English, Hindi and Hinglish cards are authored pairs, not machine translations. Code identifiers, operators, numbers and standard library names stay verbatim. When only English authored content exists, the response is labelled English.

## Correctness and abuse resistance

`validateAssistance` parses a candidate response and accepts it only if it serializes exactly to a prepared authored card. This remains as a defensive check even though no external candidate is accepted today. Raw HTML, link markup and unknown fields are not rendered. The panel renders React text nodes and ordered lists.

## Privacy

No learning content, attempt, identifier or transcript leaves the machine. Nothing is persisted by the assistance feature beyond the existing hint and attempt records. Studio and student databases are untouched.

## Known limits

- Five cards cover five questions; the rest of the bank relies on authored quiz hints and explanations.
- Template practice covers beginner variables, operators and beginner/advanced loops only.
- No model inference, model quality, latency or provider cost exists in this product.
- Hinglish coverage is limited to authored content; there is no translation service.
