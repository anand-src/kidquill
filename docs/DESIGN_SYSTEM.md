# Design system

## Visual identity (v1.5.0 Stitch integration)

Kidquill uses the Stitch **charcoal + VS Code blue** language: editor-like surfaces, compact two-tier navigation, rounded cards, hairline borders and one blue accent reserved for action and status. The quiz is the product, so the interface stays quiet around the question.

| Role | Light | Dark |
| --- | --- | --- |
| Header | `#FFFFFF` | `#181818` |
| Page | `#F3F3F3` | `#1E1E1E` |
| Card surface | `#FFFFFF` | `#252526` |
| Secondary surface | `#F8F8F8` | `#2A2D2E` |
| Elevated surface | `#EAEAEA` | `#333333` |
| Border | `#E5E5E5` | `#333333` |
| Accent text | `#005FB8` | `#3794FF` |
| Primary button | `#0078D4` | `#0078D4` |
| Primary text | `#1E1E1E` | `#CCCCCC` |
| Secondary text | `#595959` | `#9D9D9D` |
| Correct | `#0F766E` | `#4EC9B0` |
| Incorrect | `#CD3131` | `#F48771` |

The palette is centralized in [`src/styles/tokens.css`](../src/styles/tokens.css). Existing token names are preserved so every surface adopts the language through one file; semantic aliases (`--header`, `--accent-ink`, `--syn-*`, `--space-1…6`, `--radius-sm…xl`) were added for the new layouts. Dark-mode soft surfaces use `#172A40` rather than the reference `#1F334D` so `#3794FF` text keeps at least 4.5:1 contrast.

### Typography

The Stitch reference specifies Iosevka Charon, Instrument Sans and Iosevka Charon Mono. Those families are not bundled or licensed in this repository, so Kidquill keeps its locally hosted, optimized WOFF2 faces instead of adding broken external font requests: **Inter Variable** for UI and headings, **JetBrains Mono Variable** for code, line numbers and counters. The type scale follows the reference's sizes (28–36 px display headings, 20 px section headings, 17 px card titles, 14 px body, 12 px labels, 13 px code).

### Authentication surfaces

The full-page auth experience (`/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password`) is a standalone dark surface in both app themes. `AuthLayout` sets `data-theme="dark"` on the page, which scopes the dark token block to that subtree; the rest of the app keeps the learner's light/dark/system preference. The card uses the 24 px radius, `#252526` surface, `#333333` border, pill actions and the VS Code blue accent. Mobile drops to a 20 px card with 16 px gutters and keeps full-width controls.


## v1.1 direction and token ladder

The v1.1 redesign follows **Quiet Focus**: near-monochrome surfaces, one indigo accent reserved for action and status, hairline borders and hierarchy carried by type and space rather than boxes. References: Linear (quiet chrome, dimmer navigation), Vercel Geist (surface ladder, reserved status colour, 4 px spacing base), Brilliant (one predictable quiz submission, encouraging feedback) and Duolingo (visible learning path, bite-sized lessons). None of their brand assets, copy or illustrations are reused.

`tokens.css` defines `--surface`, `--surface-2` and `--surface-3` plus `--bg-sunken` for the ladder, `--shadow-xs` through `--shadow-lg` for elevation, `--focus-ring`, `--overlay`, `--skeleton-base`/`--skeleton-sheen`, `--progress-from`/`--progress-to`, and `--ease`/`--duration` for motion. Components consume these tokens only. `--border` is the default hairline; `--border-strong` is reserved for hover, scrollbars and high-contrast mode. The decisions are recorded in [`.21st/design.json`](../.21st/design.json).

## v1.2 direction: Professional Learning Workspace

Approved Direction D (2026-12-10) restructures the product rather than restyling it:

- **Student shell:** a top utility bar (brand, workspace, search, account/settings menu) with section tabs on desktop and a five-slot bottom navigation on mobile. No permanent sidebar.
- **Overview:** a compact work queue (next action, today's practice, course progress, needs-attention, recent activity) instead of a hero and stat-card grid. One continue action per screen.
- **Roadmap:** a collapsible syllabus grouped into five sections, with per-lesson Read/Practice actions and a position panel. Content is never locked.
- **Lesson reader:** a three-pane workspace (lesson index, 68ch article, lesson tools) with a persisted "Hide side panels" control.
- **Quiz:** the same one-question-per-screen flow with a read-only question map. The map is collapsed by default and opens for timed quizzes; it never allows jumping, so the linear navigation restriction is preserved.
- **Results:** a question-review table with a topic breakdown and retry actions, using the stored attempts joined to the question bank.
- **Studio:** collapsible sidebar with persisted state, 44 px table rows by default and a "Compact rows" toggle (32 px), plus an independent Studio theme preference (defaults to system).
- **Quiz builder:** a five-step wizard that renders only the active step; selections and edits survive stepping back and forward.

Surfaces are flat panels separated by hairlines. There are no decorative gradients, glass effects or badges. Inter stays the UI face; JetBrains Mono is limited to code, identifiers, counts and tabular figures. The real mini logo (`public/icon.svg`) is used in navigation, Studio, authentication surfaces and the PWA manifest.

## Layout and controls

- Dashboard width: up to 1280 px including gutters. Focused quiz content: up to 1040 px including the question map.
- Desktop uses a sticky two-tier header; tablet and mobile use bottom navigation. The quiz always uses a compact header.
- Cards use a 20 px radius (16 px for nested rows), buttons and inputs 10 px, dialogs 20 px. Interactive buttons and navigation have at least 48 px height. Settings rows give the checkbox label a full-row touch target.
- Code scrolls inside a named, keyboard-focusable region. Text wraps in cards and answer rows. At compact widths the roadmap drops repeated Beginner labels to make room for topic descriptions.

## Feedback and accessibility

Button and answer changes use CSS transitions. Question entry uses a 150 ms opacity and 3 px transform; incorrect choices keep their position while the status icon nudges by up to 2 px. Progress uses a 240 ms scale transform. The result emblem uses Motion's mini entry point, while dialogs and result counts use CSS. Reduced motion shortens or disables these effects without throttling controls.

Feedback combines a labeled icon, a textual result, and an explanation announced through a polite live region. A reserved explanation region and consistently placed action keep typical feedback from shifting the controls. Focus is visible on keyboard controls. Dialogs use the native modal element and support Escape. Sound adds separate selection, continue, quiz completion, and topic completion cues. Default volume is 35%; muting still leaves visual and accessibility-tree feedback available.
