# Design system

## Visual identity

Kidquill pairs a quill mark and a restrained indigo accent with a slate workspace. Its tagline is “Learn. Code. Grow.” The Overview hero uses an illustrated `hello.c` terminal to introduce the curriculum. The focused quiz puts the question before the tools, with no persistent navigation competing for attention.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#F6F7F9` | `#0A0B0F` |
| Surface | `#FFFFFF` | `#12141A` |
| Text | `#0F172A` | `#EEF1F6` |
| Secondary text | `#5B6779` | `#A2AEC0` |
| Border | `#E4E7EE` | `#252A33` |
| Accent text | `#4F46E5` | `#A5ACFF` |
| Correct | `#15803D` | `#4ADE80` |
| Incorrect | `#B91C1C` | `#FDA4A4` |

The palette is centralized in [`src/styles/tokens.css`](../src/styles/tokens.css). Muted text is darkened in light mode and brightened in dark mode for legibility. Inter Variable is used for UI, JetBrains Mono Variable for code, line numbers, and compact counters. Both Latin WOFF2 resources are self-hosted. Display text is 30–40 px, quiz titles 22–27 px, body 15 px, and code 13 px.

## v1.1 direction and token ladder

The v1.1 redesign follows **Quiet Focus**: near-monochrome surfaces, one indigo accent reserved for action and status, hairline borders and hierarchy carried by type and space rather than boxes. References: Linear (quiet chrome, dimmer navigation), Vercel Geist (surface ladder, reserved status colour, 4 px spacing base), Brilliant (one predictable quiz submission, encouraging feedback) and Duolingo (visible learning path, bite-sized lessons). None of their brand assets, copy or illustrations are reused.

`tokens.css` defines `--surface`, `--surface-2` and `--surface-3` plus `--bg-sunken` for the ladder, `--shadow-xs` through `--shadow-lg` for elevation, `--focus-ring`, `--overlay`, `--skeleton-base`/`--skeleton-sheen`, `--progress-from`/`--progress-to`, and `--ease`/`--duration` for motion. Components consume these tokens only. `--border` is the default hairline; `--border-strong` is reserved for hover, scrollbars and high-contrast mode. The decisions are recorded in [`.21st/design.json`](../.21st/design.json).

## Layout and controls

- Dashboard width: up to 1280 px including gutters. Focused quiz content: up to 720 px.
- Desktop uses a sticky sidebar; tablet and mobile use bottom navigation. The quiz always uses a compact header.
- Cards use a 16 px radius, buttons 12 px, and dialogs 20 px. Interactive buttons and navigation have at least 48 px height. Settings rows give the checkbox label a full-row touch target.
- Code scrolls inside a named, keyboard-focusable region. Text wraps in cards and answer rows. At compact widths the roadmap drops repeated Beginner labels to make room for topic descriptions.

## Feedback and accessibility

Button and answer changes use CSS transitions. Question entry uses a 150 ms opacity and 3 px transform; incorrect choices keep their position while the status icon nudges by up to 2 px. Progress uses a 240 ms scale transform. The result emblem uses Motion's mini entry point, while dialogs and result counts use CSS. Reduced motion shortens or disables these effects without throttling controls.

Feedback combines a labeled icon, a textual result, and an explanation announced through a polite live region. A reserved explanation region and consistently placed action keep typical feedback from shifting the controls. Focus is visible on keyboard controls. Dialogs use the native modal element and support Escape. Sound adds separate selection, continue, quiz completion, and topic completion cues. Default volume is 35%; muting still leaves visual and accessibility-tree feedback available.
