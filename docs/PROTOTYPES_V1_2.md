# Kidquill v1.2 design prototypes

> Superseded: the owner reviewed A, B and C, rejected all three, and approved Direction D (Professional Learning Workspace) with refinements. See [PROTOTYPE_D.md](PROTOTYPE_D.md).

Date: 2026-12-10
Status: **Awaiting owner approval. Nothing has been rebuilt in the production UI yet.**

## 1. Skills and searches

Loaded:
- `ui-ux-pro-max` (`.opencode/skill/ui-ux-pro-max/SKILL.md`)
- `21st-ui-reference`, `21st-ui-explore`, `21st-ui-build`, `21st-ui-review`

21st.dev catalog access (CLI or MCP) is not authenticated in this environment, so the reference skills were followed through their documented fallback: research public references, define directions, build locally, review. UI UX Pro Max is fully local and ran normally.

Commands and saved outputs:

| Command | Saved output |
| --- | --- |
| `search.py "educational LMS programming student learning dashboard coding quiz" --design-system -p "Kidquill" -f markdown` | `docs/design-student.md` |
| `search.py "educational dashboard content management admin interface" --design-system -p "Kidquill Studio" -f markdown` | `docs/design-studio.md` |
| `search.py "navigation cognitive load accessibility responsive forms" --domain ux` | `docs/design-ux.md` |
| `search.py "component architecture responsive accessibility form validation" --stack react` | `docs/design-react.md` |

## 2. What the skill actually returned

**Student design system:** Pattern *Feature-Rich Showcase*; Style *Flat Design*; colours primary `#0D9488`, secondary `#2DD4BF`, accent `#D97706`, background `#F0FDFA`; typography *Baloo 2* / *Comic Neue*; effects "no gradients/shadows, simple hover, 150-200 ms transitions"; anti-patterns "hidden assignments, poor mobile, cluttered navigation".

**Studio design system:** Pattern *App Shell (Sidebar + Filterable Data Table + Detail Panel)*; Style *Dark Mode (OLED)*; primary `#1E293B`, accent `#22C55E`, background `#0F172A`; typography *Fira Code* / *Fira Sans*; anti-patterns "slow updates, no automation".

**UX rules:** sequential heading levels; a skip-to-content link; complete keyboard navigation with visible focus and no traps.

**React rules:** associate labels with inputs; `useFormStatus` belongs in a child of the form; validate props with TypeScript.

## 3. How the output influenced the prototypes

| Recommendation | Decision | Why |
| --- | --- | --- |
| Flat Design, no decorative shadows | **Adopted** in A and mostly in B; C uses a dark flat surface ladder | Matches the brief's anti-slop rules and keeps the interface legible. |
| Feature-Rich Showcase pattern for students | **Rejected for the app dashboard** | It is a marketing landing-page pattern (hero, feature grid, social proof, CTA). The brief explicitly forbids unnecessary heroes inside dashboards. It informs only the public/overview framing. |
| Teal `#0D9488` palette | **Rejected** | Kidquill's established brand is indigo (`#4F46E5`), and the task requires actual Kidquill branding. A teal rebrand would also invalidate existing brand assets and the PWA icon. |
| Baloo 2 / Comic Neue | **Rejected** | These are children's-app fonts. The brief targets a professional academic workspace, and adding fonts increases payload. Inter and JetBrains Mono are already self-hosted and were evaluated as the better fit. |
| App Shell + Filterable Data Table + Detail Panel | **Adopted** for Studio in all three directions | It matches how administrators actually work: scan, filter, act, inspect. |
| Dark Mode (OLED) for Studio | **Adopted as direction C's Studio** | A dark-first admin surface is credible for a developer tool. A and B keep light Studio variants so the owner can compare. |
| Fira Code / Fira Sans | **Rejected** | New font assets for a marginal gain; JetBrains Mono already handles code and Inter handles UI. |
| Heading hierarchy, skip link, keyboard navigation | **Adopted as acceptance criteria** | The shipped app already has a skip link; the prototypes keep sequential headings and visible focus. |
| Label every control, TypeScript props | **Adopted** | All prototype inputs are labelled; components are typed. |

Anti-patterns carried into the work: no hidden assignments, cluttered navigation, poor mobile, emojis as icons, gradients or glass as decoration, slow updates or missing automation in Studio.

## 4. The three directions

All three are implemented in `src/features/design/Prototype.tsx` and `prototype.css`, rendered only when `import.meta.env.DEV` is true. They share the same realistic content (the real C course, lesson titles and topics) so only the design changes.

### A · Minimal Academic
- **Idea:** a calm university worksheet. Serif display headings, hairline rules, square corners, no shadows, a compact sidebar.
- **Strengths:** fastest to scan, lowest visual risk, very accessible, closest to the existing brand.
- **Trade-offs:** can still read as "generic dashboard"; low warmth; weak sense of delight.
- **Best for:** conservative academic users and the Studio.

### B · Modern Editorial Learning
- **Idea:** a learning magazine. Warm paper surface, large serif headlines, a horizontal masthead, generous reading width, chapter-numbered syllabus.
- **Strengths:** excellent reading experience, distinctive and human, strong roadmap storytelling.
- **Trade-offs:** lower information density, weakest fit for admin work, more layout work at 320-390 px, larger type can hurt long quiz pages.
- **Best for:** lesson reading and the learning roadmap.

### C · Developer Learning Workspace
- **Idea:** a professional C workspace. Dark-first surfaces, mono metadata, a compact icon-led sidebar, code-forward quiz, dense GitHub-style Studio table and a wizard builder.
- **Strengths:** most differentiated and most credible for "learn C"; unifies student and Studio under one engineering identity; matches the Studio MCP recommendation.
- **Trade-offs:** dark-first is harder for young learners and long reading; needs a carefully designed light theme; density can overwhelm beginners if not paced.
- **Best for:** the target learner who wants to become a programmer, and the admin Studio.

## 5. Screenshots and preview URLs

30 captures in `artifacts/redesign-v1.2/prototypes/` (5 surfaces × 3 directions × desktop 1440 / mobile 390):

`a-dashboard-desktop.png`, `a-dashboard-mobile.png`, … `c-builder-mobile.png`

Local preview URLs (dev server on port 5173):

```
http://127.0.0.1:5173/#/__design/a/dashboard
http://127.0.0.1:5173/#/__design/a/roadmap
http://127.0.0.1:5173/#/__design/a/quiz
http://127.0.0.1:5173/#/__design/a/studio
http://127.0.0.1:5173/#/__design/a/builder
```

Swap `a` for `b` or `c` to compare directions, and `dashboard` for `roadmap`, `quiz`, `studio` or `builder`. Append `?chrome=0` to hide the prototype switcher, for example `http://127.0.0.1:5173/#/__design/c/quiz?chrome=0`.

The prototypes are also reachable through the same dev-only route while `npm run dev` is running. A production build was checked: `dist/` contains no prototype chunk or prototype strings.

## 6. Prototype verification

- 30 captures at 1440 × 1000 and 390 × 844: **no horizontal overflow, no console errors**.
- WCAG AA contrast checked programmatically on representative screens (A dashboard, B dashboard, C dashboard, A Studio, B builder, C quiz): **all visible text passes**, after darkening the muted table-header and small-text colours.
- Touch targets in prototypes are 40-54 px; the final implementation keeps the project's 48 px minimum.

## 7. Recommendation

**Direction C · Developer Learning Workspace**, with two borrowings:
1. B's comfortable reading column and lesson typography for the lesson reader.
2. A's restraint in forms, so density does not become noise.

Reasoning: Kidquill teaches C, and its learners aspire to be developers. C gives the product a specific identity instead of a generic "learning dashboard", it matches the professional Studio the brief asks for, and it is the only direction that feels intentionally designed for both sides of the product. The known risk (dark-first) is handled by making the student surface default to light with C's density and keeping dark as an equal theme.

Second choice: A, if the priority is maximum accessibility and minimum risk. B is the strongest reading experience but the weakest admin system.

## 8. Approval gate

Per the brief, I am stopping here. No production UI has been rebuilt, and nothing has been committed or pushed. Reply with the chosen direction (or a requested mix), and the rebuild, verification, commit and push will follow.
