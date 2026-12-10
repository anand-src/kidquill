# Kidquill v1.3.0 · UI refinement preview and language assessment

Date: 2026-12-10
Status: **Awaiting visual approval. Nothing committed or pushed. The dev-only preview route is temporary.**

## 1. Skills and actual search output

Primary `ui-ux-pro-max` plus `21st-ui-reference`, `21st-ui-build`, `21st-ui-review`. The 21st.dev catalog is not authenticated here, so no 21st components were fetched; its documented fallback was used.

| Search | Saved output |
| --- | --- |
| design system: "professional programming education platform multi language learning workspace typography" | `docs/design-v13-system.md` |
| typography: "professional readable modern sans serif educational interface" | `docs/design-v13-typography.md` |
| style: "subtle glassmorphism professional application navigation" | `docs/design-v13-style.md` |
| ux: "accessible icon buttons typography navigation dropdown contrast" | `docs/design-v13-ux.md` |
| react stack: "responsive navigation accessible components performance" | `docs/design-v13-react.md` |

**Accepted:** Flat Design, the indigo brand colour (`#4F46E5`), no-shadow/150-200 ms interaction guidance, semantic labels, visible focus, reduced motion.

**Rejected with reasons:** Claymorphism and children's fonts (conflict with the established professional workspace identity); any palette that replaces Kidquill indigo; dark-mode avoidance (the product supports light, dark and system equally); heavy glass (the brief allows only floating surfaces, so blur is limited to menus, popovers, toasts and modal backdrops).

## 2. Audit of the current interface

**Header** (`AppShell.tsx`): brand, "C programming" label, theme button, sound button, settings icon, account icon, profile menu. Volume and settings duplicate the profile menu and the settings page. On mobile the settings/account icons are hidden, leaving no mobile path to Settings or Account. No course switcher exists.

**Typography** (`tokens.css`, `global.css`): body 15 px, article text 15 px, headings clamped 30-40 px, many one-off sizes in feature CSS (`11px`, `11.5px`, `12.5px`, `13.5px`), weights 500-760. Uppercase eyebrows appear on nearly every page. Muted text is `#5B6779` on light and `#9AA6B8` on dark (both pass AA at body size, but small 11 px labels use the same muted colour and feel weak).

**Buttons**: `.button` (48 px), `.icon-button`, `.primary`, `.secondary`, `.quiet`, `.danger`, `.segmented button`, plus Studio-specific controls. Sizes are inconsistent across features (48 px global, 40 px Studio, 30 px pagination). States exist for hover/active/disabled, but there is no loading convention and no documented size scale.

**Icons**: Lucide throughout, mixed sizes (13-26 px), some decorative icon containers (`.stat-icon`, `.language-mark`, `.level-number`) with no shared rule.

**Language schema**: `languages` is already an array of courses with `id`, `name`, `mark`, `description`, `topics`, `load()`; questions, lessons, topics, sets and quizzes all carry a `language` field, and Studio exposes it. The real blockers are hard-coded single-course use: `languages[0]` in `use-learning-model`, `AdaptivePage`, `DashboardRecommendations`, `Progress`, `AssistancePanel` and the Studio catalog; the C-only `cLessons` index used by Dashboard, Learn, LessonPage and Studio; `isHostedPractice` filtering legacy rows by `language === 'c'`; and a `learn/c/...` URL shape baked into links.

**Validation and publishing**: Zod document schemas plus `validateDocument` cover references, duplicates and language/topic consistency; Studio enforces draft → validated → reviewed → published with an audit log and server-side admin checks. Python can use the same pipeline unchanged if its documents use `language: 'python'`.

**Offline and performance**: the service worker precaches the student shell and excludes Studio/AdminLogin. Mobile LCP measured 2.79-2.81 s in v1.2.1 (above the 2.5 s target) while the performance score stayed at 95-96; desktop is 100 with LCP 0.63 s. The intermittent Studio sync test is timing-sensitive under full-suite load (fails 2 of 5 full runs, passes alone and in the latest full run).

## 3. Font evaluation

Only **Inter Variable** and **JetBrains Mono Variable** are installed locally. **Geist** and **Manrope** are not present, and the npm registry is unreachable in this environment, so they could not be downloaded or compared honestly. The preview compares Inter against the system UI fallback and keeps JetBrains Mono for code.

Recommendation: keep **Inter** (self-hosted, variable, excellent at small sizes, already licensed and cached) unless the owner supplies licensed Geist or Manrope WOFF2 files. A remote font request would add a render dependency and is against the self-hosted rule.

## 4. Proposed typography tokens

| Role | Token | Mobile / desktop | Weight |
| --- | --- | --- | --- |
| Page title | `--type-page` | 26 / 32-34 px | 680 |
| Section title | `--type-section` | 20 / 22 px | 640 |
| Card heading | `--type-card` | 17 / 18 px | 600 |
| Lesson article | `--type-article` | 16 / 17 px | 400 |
| Body | `--type-body` | 16 / 16 px | 400 |
| Navigation | `--type-nav` | 13 / 14 px | 500 |
| Supporting | `--type-support` | 14 / 14 px | 400 |
| Metadata | `--type-meta` | 12 / 12.5 px | 450 |
| Code | `--type-code` | 13 / 14 px mono | 400 |

Line heights: headings 1.25, body 1.6, lesson 1.72, code 1.6, metadata 1.45. All tokens are rem-based and scale down at 760 px.

## 5. Multi-language architecture assessment

| Area | Current state | Change needed |
| --- | --- | --- |
| Course registry | `languages` array, C only | Add the Python course with `id: 'python'`, its topics and lazy `load()` |
| Lesson index | C-only `cLessons` | Language-keyed lesson index (e.g. `lessonsByLanguage`) without renaming C IDs |
| Engines | `languages[0]` in adaptive/practice/progress/assistance | Resolve the active course from session or preference; never mix mastery across languages |
| URLs | `/learn/c/...` | Keep `/learn/c/...` and add `/learn/python/...`; existing deep links must keep working |
| Progress | Session language already stored | Filter by language for course views; keep a labelled account total |
| Practice | Modes already per session | Pass the selected language into question selection |
| Studio | Language field exists | Filter topic/lesson selectors by language; add the Python option to the catalog |
| Database | `language` columns exist | No migration expected; confirm constraints in an isolated Supabase before any hosted change |
| Backups | Document-based JSON | New backups naturally include both languages; test a legacy C-only restore |

No schema migration is planned. If an isolated check finds a C-only constraint, I will stop and present a migration plan before pushing anything that depends on it.

## 6. Python curriculum plan

20 lessons in 6 sections exactly as specified in the PRD (Getting Started, Variables and Data, Control Flow, Strings and Collections, Reusable Programs, Practical Python), using Python 3.13 as the baseline. CPython **3.13.17** is available locally for executable validation.

Content pipeline after approval:
1. Author each lesson with objectives, definitions, syntax, original examples, expected output, explanation, common mistakes, takeaways, practice links and prev/next navigation.
2. Author 100 questions (70 beginner, 25 intermediate, 5 challenge) across the supported formats, with stable IDs prefixed `py-`, language `python`, topic, difficulty, explanation and provenance.
3. Validate every document with the existing Zod schema and `validateDocument`.
4. Execute every code-output and lesson example with CPython 3.13.17 and compare the exact expected output; record the interpreter version.
5. Build 20 lesson practice sets, 6 section revision sets and 1 final assessment.
6. Publish only through Studio's draft → validated → reviewed → published lifecycle.

Targets are delivery targets, not a reason to add filler. If a question cannot be defended, it stays in draft and is reported.

## 7. Previews

Dev-only route (removed before release): `http://127.0.0.1:5173/#/__v13/{surface}?theme=dark&chrome=0`.

| Surface | URL |
| --- | --- |
| Header (signed-in + guest) | `/#/__v13/header` |
| Profile menu + guest menu | `/#/__v13/menu` |
| Typography | `/#/__v13/type` |
| Buttons and states | `/#/__v13/buttons` |
| Glass surfaces + solid fallback | `/#/__v13/glass` |
| C and Python learning paths | `/#/__v13/courses` |
| Lesson reader | `/#/__v13/lesson` |

Screenshots: `artifacts/redesign-v1.3.0/ui-preview/` - 28 genuine captures (7 surfaces × light/dark × desktop 1440 / mobile 390).

## 8. Preview verification

- 28 captures: no horizontal overflow and no console errors at 1440 and 390.
- Programmatic WCAG AA contrast check on all 14 theme/surface combinations: passes (after correcting a preview-only CSS specificity issue on primary buttons).
- The header removes the standalone volume and settings buttons; sound is in the profile menu and settings remains in the tab row, the profile menu and the mobile More sheet.
- `npm run typecheck` and `npm run lint` pass. The header refinement is implemented in the working tree (uncommitted) and the existing student e2e suite passes after updating the account-route assertion.

## 9. Open questions for approval

1. Typography: keep Inter (recommended) or supply Geist/Manrope WOFF2 files for a real comparison?
2. Header: is the consolidated bar (theme + profile / theme + Sign in + Sign up) approved, with Settings moved to the tab row and the mobile More sheet?
3. Glass: are menus, popovers, toasts and modal backdrops the right scope, with everything else solid?
4. Course switching: a header course switcher plus language cards on Learn, with per-course progress and a labelled account total?
5. Python: confirm the 100-question / 20-lesson targets and that section revision sets and the final assessment are required for the first Python release.
6. Should the Python curriculum be published progressively (sections as they validate) or all at once after the full validation pass?

Reply with approval or changes. I will then implement the full release, validate the Python content with CPython 3.13.17, run every gate and only commit/push after verification.
