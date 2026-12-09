# C curriculum and validation

Phase 2 ships **320 authored C questions**, including all **51 original questions with their existing IDs and answer keys**. The additional 269 items are in [`src/data/questions/sets/`](../src/data/questions/sets/). The existing core lesson remains the first entry for each topic. Additional practice sets are grouped by difficulty and contain up to seven questions.

| Level | Topic | Core | New | Total |
| ---: | --- | ---: | ---: | ---: |
| 1 | Programming fundamentals | 6 | 14 | 20 |
| 2 | Variables and data types | 5 | 25 | 30 |
| 3 | Input and output | 5 | 25 | 30 |
| 4 | Operators | 5 | 35 | 40 |
| 5 | Conditional statements | 5 | 35 | 40 |
| 6 | Loops | 5 | 35 | 40 |
| 7 | Arrays | 5 | 25 | 30 |
| 8 | Strings | 5 | 25 | 30 |
| 9 | Functions | 5 | 25 | 30 |
| 10 | Pointers | 5 | 25 | 30 |
| | **Total** | **51** | **269** | **320** |

The bank retains all six formats: single choice, true/false, multiple answer, error identification, fill-in-the-code, and output prediction. New concept questions include declarations, input failures, integer conversion, short-circuiting, array bounds, string capacity, recursion, and allocation lifetime. New practice moves from recognition and short examples toward debugging and C17 edge cases. Fundamentals introduces beginner and intermediate items; the remaining topics also include advanced sets.

## What was checked

- Every item carries a stable ID, a topic and difficulty, a keyed answer, and a written explanation. Zod validates the shape and answer membership. Unit tests check all 320 records, exact topic counts, unique IDs, unique normalized prompt/code combinations and complete, disjoint practice-set membership.
- All **37 output snippets** (19 original, 18 new) were compiled and executed with **GCC 16.2, C17**. The test uses strict diagnostics for format strings, array bounds, uninitialized values and unsequenced operations, checks output per question, and bounds compile and execution time.
- Concept items were reviewed against C17 semantics. Undefined and implementation-defined behavior is identified explicitly in prompts about those rules, such as signed overflow and negative signed right shift. Such examples are conceptual and are not executed as output exercises.
- The duplicate test identifies normalized exact duplicates. The content review covered overlapping concepts and distractors; the automated test is not a semantic proof that no pair can be considered similar.
- Existing lesson and bookmark identities are unchanged. Integration tests round-trip original and new lesson sequences and reject an invented partial lesson. The production browser verifies a new practice set resumes, maintains progress, and updates distinct-question mastery.

[Regression output](../artifacts/test-reports/vitest.json) · [GCC test](../tests/unit/c-output.test.ts) · [Curriculum tests](../tests/unit/engine.test.ts)
