# Design system

## Visual identity

Kidquill pairs a quill mark and a restrained indigo accent with a slate workspace. Its tagline is “Learn. Code. Grow.” The Overview hero uses an illustrated `hello.c` terminal to introduce the curriculum. The focused quiz puts the question before the tools, with no persistent navigation competing for attention.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#F8FAFC` | `#0B0D12` |
| Surface | `#FFFFFF` | `#161A23` |
| Text | `#111827` | `#F1F5F9` |
| Secondary text | `#53647C` | `#A4B1C5` |
| Border | `#E2E8F0` | `#303541` |
| Accent text | `#4F46E5` | `#A5ACFF` |
| Correct | `#15803D` | `#4ADE80` |
| Incorrect | `#B91C1C` | `#FDA4A4` |

The palette is centralized in [`src/styles/tokens.css`](../src/styles/tokens.css). Muted text is darkened in light mode and brightened in dark mode for legibility. Inter Variable is used for UI, JetBrains Mono Variable for code, line numbers, and compact counters. Both Latin WOFF2 resources are self-hosted. Display text is 30–40 px, quiz titles 22–27 px, body 15 px, and code 13 px.

## Layout and controls

- Dashboard width: up to 1280 px including gutters. Focused quiz content: up to 720 px.
- Desktop uses a sticky sidebar; tablet and mobile use bottom navigation. The quiz always uses a compact header.
- Cards use a 16 px radius, buttons 12 px, and dialogs 20 px. Interactive buttons and navigation have at least 48 px height. Settings rows give the checkbox label a full-row touch target.
- Code scrolls inside a named, keyboard-focusable region. Text wraps in cards and answer rows. At compact widths the roadmap drops repeated Beginner labels to make room for topic descriptions.

## Feedback and accessibility

Button and answer changes use CSS transitions. Question entry uses a 150 ms opacity and 3 px transform; incorrect choices keep their position while the status icon nudges by up to 2 px. Progress uses a 240 ms scale transform. The result emblem uses Motion's mini entry point, while dialogs and result counts use CSS. Reduced motion shortens or disables these effects without throttling controls.

Feedback combines a labeled icon, a textual result, and an explanation announced through a polite live region. A reserved explanation region and consistently placed action keep typical feedback from shifting the controls. Focus is visible on keyboard controls. Dialogs use the native modal element and support Escape. Sound adds separate selection, continue, quiz completion, and topic completion cues. Default volume is 35%; muting still leaves visual and accessibility-tree feedback available.
