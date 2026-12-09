# Smart revision

- A question enters the queue after its first recorded answer, due the next UTC calendar day. One item is derived per stable question ID.
- On a due day, a correct answer observed without a hint advances through 1, 3, 7, 14 and 30 days. Correct answers with a hint or unknown hint use stay at the current interval. Incorrect answers reset to a one-day interval and surface a link to focused practice. Correct repeats before the due day do not extend the interval.
- UTC midnight defines due today, overdue and upcoming. A due item is eligible throughout that UTC day. Formatting explicitly uses UTC even when daily quiz streaks and device dates use local time.
- Postponing moves a due item at least into the next UTC day. The postponement matches the latest attempt by date and session ID, so a later attempt can supersede it. Concurrent retries for the same attempt keep the later postponement. Restoring a v1 backup without postponements reconstructs the original queue from answers.
- Revision sessions use the normal quiz and completion flow. Scheduling is derived from saved answers, so each completed answer updates the queue even when the learner exits before finishing all questions.

The queue works offline with the downloaded bank and has no notification or hosted timer. Device clock changes affect the observed time; the phase does not attempt to verify historical clock accuracy.
