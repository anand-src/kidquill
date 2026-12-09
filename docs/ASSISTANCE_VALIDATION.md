# Assistance validation

Assistance is validated by deterministic code checks. There is no live model, human model-card review or provider benchmark because the provider path was retired in Phase 7.

## Automated coverage

`tests/unit/assistance.test.ts` contains **5 cases** in the current 51-case Vitest suite:

| Area | What is checked |
| --- | --- |
| Authored cards | Hints, mistakes, simplification and code return authored cards in English, Hindi and Hinglish without a provider |
| Exact-card validation | Every prepared choice round-trips through the strict schema and serialized comparison |
| Hint restriction | Hint context contains no authored explanation, selected answer or answer ID |
| Hint ladder | Levels 1, 2 and 3 are distinct; a stronger card cannot be replayed for a weaker level; rewritten answers, altered IDs, lesson IDs and extra fields are rejected |
| Mistake guard | A mistake request throws for a correct selection |
| Similar question | Same topic, language and difficulty; avoids recent alternatives; deterministic and unscored |
| Fallback | A question without an authored card returns its authored explanation and no choices |

`tests/unit/c-output.test.ts` compiles and executes every C output question and every worked lesson example under GCC C17. The former cross-checks of AI-generated rules were retired with the generator.

## Rendering and safety

The panel renders React text nodes and ordered lists, never HTML. Imported lesson Markdown is handled by the separate bounded `LessonMarkdown` renderer, which keeps raw HTML and links as text. Tests do not need to simulate prompt injection because no prompt or external response exists.

## Independence from grading

Assistance imports the ordinary quiz grader only to reject a mistake request for a correct answer. It does not call `saveAnswer`, mutate a session, award XP or change mastery. Template and similar questions are marked unscored and write no attempt.

## What is not proven

- Learning benefit from the authored cards or templates has not been measured in a controlled study.
- Coverage beyond five cards and three template topics is absent by design.
- A manual screen-reader review of the panel remains outstanding across the product.
- There is no model quality, latency, memory or cost result to report, because no model is used.
