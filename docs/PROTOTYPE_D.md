# Direction D · Professional Learning Workspace

Date: 2026-12-10
Status: **Approved by the owner with refinements. Implemented in v1.2.0; the dev-only prototype code has been removed.**

## 1. Skills and searches

Primary: `ui-ux-pro-max`. Supporting: `21st-ui-reference`, `21st-ui-explore`, `21st-ui-build`, `21st-ui-review`. The 21st.dev catalog is not authenticated in this environment, so reference research used the public product sources listed below, following the skills' documented fallback.

Additional UI UX Pro Max search for this direction (saved in `docs/design-direction-d.md`):

```
python .opencode/skill/ui-ux-pro-max/scripts/search.py "professional developer education learning workspace code practice" --design-system -p "Kidquill Direction D" -f markdown
```

**Actual output:** Pattern *Hero + Testimonials + CTA*; Style *Claymorphism*; primary `#4F46E5`, accent `#16A34A`, background `#EEF2FF`; no typography rows returned in the captured output.

**What was accepted:** the indigo primary `#4F46E5`, which matches the real Kidquill brand.

**What was rejected and why:**
- *Hero + Testimonials + CTA* is a marketing landing-page pattern and has no place in a learning workspace; the brief forbids dashboard heroes and fabricated testimonials.
- *Claymorphism* (chunky 3-4 px borders, double shadows, bubbly shapes) conflicts with the brief's anti-slop rules and with a professional academic workspace.
- The Skill's earlier UX rules were kept: sequential headings, skip links, complete keyboard access, visible focus, labelled form controls, TypeScript props.

The honest conclusion is that the design-system search is tuned for marketing pages and children's education; its structure was not used for this product. The UX and React rule sets were used.

## 2. Reference research

| Reference | Pattern studied | What Direction D takes |
| --- | --- | --- |
| **Exercism** | Exercise-centric pages with context (track, exercise, iteration), mentor discussion beside the work, track syllabus with difficulty and position, a clear split between concept and practice exercises | The lesson reader keeps the lesson index and related practice visible beside the article. The roadmap shows position and state without locking content. Practice is attached to the lesson it follows. |
| **Codecademy** | 288 px left navigation, three-column lesson environment (instructions / editor / output), "Course menu" as contextual syllabus, tools in the top-right, progress panels with an explicit next action, career-path syllabus as a roadmap | A top utility bar plus section tabs instead of a permanent left rail; a three-pane lesson workspace; explicit per-section progress; the Studio keeps a contextual outline. The dashboard is a work queue, not a promotional page. |
| **Frontend Masters** | Dark, dense professional course catalogue for developers | The dark theme is a first-class equal theme, not an afterthought; course content is treated as a professional asset. (Only the public catalogue surface was available from the search results; no product internals were copied.) |
| **Linear** | Quiet chrome, one accent, low-contrast hairlines, dense tables, command-menu-first navigation | The Studio: collapsible sidebar, command/search entry, dense table with an inspector, status colour reserved for meaning. The student shell keeps chrome quiet and content high-contrast. |

No branding, copy, illustration or layout was copied. Only functional patterns were studied.

## 3. What makes D structurally different

A, B and C were largely the same DOM restyled. D changes the component tree and the interaction model:

| Surface | Previous prototypes | Direction D |
| --- | --- | --- |
| Student shell | Left sidebar (A, C) or editorial masthead (B) | Top utility bar + section tabs + account menu; bottom navigation on mobile; no permanent sidebar |
| Dashboard | Card grid with hero/stat cards | Work queue: one next action, today's practice, an activity list, a course-progress list and one attention block. No hero, no stat cards, no duplicated continue action. |
| Roadmap | Card list / file tree | Collapsible syllabus table with per-section counts, inline Read/Practice actions, and a position panel |
| Quiz | Single centered column | Two-pane exam workspace with a question navigator, legend and persistent actions; navigator becomes a compact strip on mobile |
| Lesson reader | Not present in A/B/C | Three-pane reading workspace: lesson index, 68ch article with C code, on-this-page + related practice |
| Results | Not present in A/B/C | Summary strip + filterable question-review table + topic breakdown + next step |
| Admin Studio | Sidebar + table | Collapsible sidebar, command/search, metrics, dense table, and a row inspector panel |
| Quiz builder | Single long form (v1.0) / all-steps-visible (v1.1) | True wizard: step rail, only the active step rendered, sticky footer, interactive question selection, reordering, preview and publish confirmation |

## 4. Design rules applied

- One accent (indigo), reserved for action, current state and focus. Red, amber and green are status only.
- Light and dark are defined as equal token sets in `direction-d.css`; nothing is hard-coded to one theme.
- No gradients, glass effects or decorative animation. The only transitions are 140 ms colour/border changes.
- Sentence-case headings. Uppercase is limited to table column headers, which are conventional scannable labels.
- No redundant badges: the quiz header states "no time limit" once; there is no timer chip.
- No fabricated XP or recommendations in production. The prototype uses sample data and labels every surface "Sample data · not production"; the production implementation will read only stored sessions, lessons and bookmarks.
- Inter for UI; JetBrains Mono only for code, IDs, counts and tabular figures.
- The real Kidquill mini logo (`public/icon.svg`) is used in the student bar, the lesson reader and the Studio sidebar.

## 5. Surfaces and preview URLs

Dev server: `npm run dev` (port 5173). The route is development-only.

```
http://127.0.0.1:5173/#/__design/d/dashboard
http://127.0.0.1:5173/#/__design/d/roadmap
http://127.0.0.1:5173/#/__design/d/quiz
http://127.0.0.1:5173/#/__design/d/lesson
http://127.0.0.1:5173/#/__design/d/results
http://127.0.0.1:5173/#/__design/d/studio
http://127.0.0.1:5173/#/__design/d/builder
```

- Add `&theme=dark` (after a surface with no other query) to open in dark mode, e.g. `http://127.0.0.1:5173/#/__design/d/dashboard?theme=dark`.
- Add `?chrome=0` to hide the prototype switcher.
- The account menu includes an Appearance light/dark switch; the wizard steps and the quiz answers are interactive.
- A production build was checked: `dist/` contains no prototype chunk or prototype string.

## 6. Screenshots

28 genuine captures in `artifacts/redesign-v1.2/prototypes/`:

`d-{dashboard,roadmap,quiz,lesson,results,studio,builder}-{light,dark}-{desktop,mobile}.png`

## 7. Verification of the prototype

- **Layout:** no horizontal overflow and no console errors in all 28 captures at 1440×1000 and 390×844.
- **Contrast:** programmatic WCAG AA check of every visible text node in all 7 surfaces × 2 themes, desktop and mobile: **passes**.
- **Touch targets:** after the mobile pass, the only controls under 44 px are checkbox inputs (16-21 px) that sit inside labels at least 48 px high; the label is the real target. All buttons, links and menu items are 44-48 px on mobile.
- **Keyboard:** tab order follows the visual order; the account menu supports Escape and outside click; the wizard steps are real buttons with `aria-current="step"`; the quiz options are a labelled group with `aria-pressed`.
- These are prototype-level checks. Final product verification (full Playwright, Lighthouse, auth and Studio workflows) happens after approval.

## 8. Open questions for approval

1. Shell: top tabs (D) versus the current left sidebar? D uses tabs because the brief asked for a genuinely different structure and mobile bottom navigation.
2. Density: the Studio table is deliberately dense (34 px rows on desktop). Is that right for the administrators who use it daily?
3. Reading width: 68ch for lessons, with the index and practice panes visible. Should the practice pane collapse for long lessons?
4. Theme default: light for students, dark available everywhere. Should Studio default to dark?
5. Quiz: the navigator is visible on desktop. Keep it always, or only for timed/published quizzes?

Reply with approval or changes. After approval I will rebuild the real UI on this direction, run the full quality gates, and only then commit and push.
