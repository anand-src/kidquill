# AGENTS.md — Kidquill project rules

## Mission
Build a production-grade, local-first programming quiz app. Do not ship placeholder features, fake statistics, or unverified claims.

## Stack (do not swap without a documented reason)
React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Zustand + Dexie/IndexedDB + Zod + Web Audio API.
Tests: Vitest + Testing Library + fake-indexeddb + Playwright.

## Architecture rules
- Feature-based folders under `src/features`; shared primitives under `src/components`.
- Business logic must be pure and testable in `src/features/*/engine` or `src/lib`.
- Persistence lives only in `src/services/database`. UI never talks to IndexedDB directly.
- Audio lives only in `src/services/audio`.
- Options are shuffled by stable option IDs, never by array position.
- One answer is recorded per question per session; repeated clicks must never duplicate XP.
- Keep guest practice local-first. Load the optional Supabase account client separately. Never ship service credentials, run production resets, or add runtime AI ahead of its phase.
- Question banks are loaded lazily via dynamic imports.

## Content rules
- Every question needs an accurate answer + beginner-friendly explanation.
- C output questions must avoid undefined/implementation-defined behaviour.
- Validate every bank against the Zod schema in tests; IDs must be globally unique.
- Do not add a question unless the answer can be defended.

## UI rules
- Apply the `anti-ai-ui-design` skill (`.opencode/skill/anti-ai-ui-design/SKILL.md`) to all UI build/redesign/review work and audit against its 10 rules before delivery. Where it conflicts with the Kidquill rules below (48px targets, tokens-only, reduced motion, icon+text feedback), the Kidquill rules win.
- Design tokens only (CSS variables); no ad-hoc hex values in components.
- Inter for UI, JetBrains Mono for code. Code blocks scroll horizontally inside their own container.
- One question per screen. Never auto-advance; the learner controls Continue.
- Feedback must not rely on colour alone (icon + text always).
- Minimum 48px touch targets. Visible focus rings.
- Respect `prefers-reduced-motion` and the user's motion setting.
- Mobile bottom nav, desktop sidebar, focused quiz layout.

## Quality gates (all must pass before "done")
```
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e
```
Plus browser verification at 320/360/390/430/768/1024/1366/1440/1920 and both themes.

## Safety
- Never run remote scripts or install packages without inspecting intent.
- Do not touch unrelated files or personal browser tabs.
- Cloud calls go only to the configured Supabase project and require the appropriate account. Do not silently transfer guest records.
