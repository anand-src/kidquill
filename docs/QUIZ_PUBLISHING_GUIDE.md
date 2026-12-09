# Quiz publishing

1. In **Studio → Quizzes**, add a quiz. Set a stable ID, title, description, course, topic, difficulty, type of practice and an optional time limit in minutes.
2. Add existing questions from the published bank, or use **Write an inline question** to supply a prompt, correct answer, distractor and explanation. **Mixed** and **revision** quizzes can use several topics from the same course. Reorder or remove items with the ordering controls. C output questions must first be published in the bank with review evidence.
3. Use **Preview content** to check the displayed order and answer keys. Save the draft, mark it structurally validated, record the educational review, and select **Publish to learners → Confirm publish**.
4. In a separate browser workspace, open **Learn → Published library and Daily Quiz**. The catalogue refreshes on page entry and connection changes. The update requires no frontend rebuild.
5. To revise a quiz, open a new working version from the published one. To remove it from discovery, archive the published version. To roll back, restore an archived published version; Studio creates a new published version using that content. Both paths preserve the original attempts.

## Daily Quiz

In **Daily quizzes**, select a published quiz, use the current date for immediate visibility or a future date for scheduling, and publish after review. The database serves a Daily assignment only during its calendar day in the configured IANA timezone (default `Asia/Kolkata`); it does not expose the upcoming assignment. The selected quiz is also available independently in the main library. For timing or version-sensitive activities, confirm the current quiz release in the student view. Archive past assignments from Studio when needed.
