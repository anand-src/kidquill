# Content publication and student delivery

Phase 5 uses a **reviewed export and build-time release**. Studio approval does not change public content, cache contents or grading. The existing verified bundle remains the student's offline source of truth; Studio code is excluded from offline precaching and private Studio records are not stored in the student cache.

1. Validate and review each version, then approve it for publication export. Resolve inconsistent question/lesson/set associations first.
2. From Import and export, download the approved publication manifest. It includes stable IDs, approval versions, timestamps and review evidence. Run:

   ```sh
   npm run content:check-release -- /path/to/kidquill-publication.json
   ```

   The command checks the versioned envelope, associations, historical version increments, C scope and GCC evidence against the bundled catalog and prints a release digest. It does not compile imported text, mutate authoring records or apply migrations.

3. Integrate accepted additions or revisions as reviewed source changes. For replacements, retain old question content and scoped grading keys and add exact approved version identities and old/new set sequences before enabling the replacement in the app. If the current student loader cannot select the correct historical variant, hold the replacement instead of overwriting the existing bank. Register new grading keys and sets with a separate reviewed database migration. Never expose the key ledger through a public endpoint.
4. Re-run the production build, C17 tests, bank/set integrity tests, legacy session/backup restore and offline precache checks. The service worker installs an entire hashed student bundle before switching caches. No network access is required for already installed lessons or quizzes.

A remote update feed, automatic historical content selection when edited variants are delivered, and live manifest activation are outside this build-time workflow. No approved Studio records from fixture tests have been added to the shipped curriculum.
