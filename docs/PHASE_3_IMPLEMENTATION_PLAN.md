# Kidquill Phase 3 implementation plan

**Locally authorized.** The owner approved Phase 3 implementation before hosted email acceptance. Phase 2 email verification remains a public-release blocker. See the [curriculum audit](PHASE_3_CURRICULUM_AUDIT.md) for the expanded scope and the decisions made while preserving the existing curriculum.

## Curriculum to reuse

Use `src/data/curriculum.ts` for topic identity and ordering, the existing lazy-loaded C bank for question content, and `src/data/practice.ts` for set construction. The hosted grading snapshot currently has these totals:

| Topic ID | Existing sets | Existing questions |
| --- | ---: | ---: |
| `fundamentals` | 4 | 20 |
| `variables` | 6 | 30 |
| `io` | 6 | 30 |
| `operators` | 7 | 40 |
| `conditions` | 7 | 40 |
| `loops` | 7 | 40 |
| `arrays` | 6 | 30 |
| `strings` | 6 | 30 |
| `functions` | 6 | 30 |
| `pointers` | 6 | 30 |
| **Total** | **61** | **320** |

A read-only hosted join verified 320 set positions, 320 distinct question IDs, and no missing or wrong-topic references.

## Proposed sequence

1. **Inventory and map coverage.** Generate the local set inventory from the existing bank and `practiceSets`; compare each ordered question sequence to the versioned database snapshot. Map current topics and questions to verified W3Schools C reference pages by concept. Record missing, partial, and covered areas with links and short rationales. Verify URL destinations and C behavior before claiming coverage.
2. **Pilot an original lesson.** Start with fundamentals. Add objectives, original explanations and runnable C17 examples as lesson metadata keyed by the existing topic ID. Link each practice objective to the order-preserving existing question IDs; keep the current Start/Continue and review entry points. Review the lesson and mapping with the owner before expanding.
3. **Extend across the other nine topics.** Publish lessons in the existing roadmap order; show references and matched practice sets on each lesson. Keep lesson content lazy-loaded and available offline through the existing application build. Link to external references rather than copying their prose or depending on them at runtime.
4. **Verify preservation.** Validate lesson metadata and reference links, compile C17 examples, and verify that each reference to a question or set resolves. Run the complete regression suite, including restore of existing sessions and backups, the 37 C17 validations, and all 320 questions and 61 sequences. Check mobile and desktop lesson navigation, keyboard use, reduced motion, and offline access.

The proposed Phase 3 baseline needs no duplicate question records, new grading tables, or changes to existing question IDs or ordered session sequences. Report coverage gaps for owner review before proposing any new content that would change that baseline.
