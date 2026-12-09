## Summary

<!-- Briefly describe what this PR changes, fixes, or adds to <snow-drift>. -->

- **Related Issue:** Fixes #
- **Tested Browsers & Viewports:** <!-- e.g. Chromium 159 / Firefox / Safari · 1280×720 & 375×667 -->

## Checklist

- [ ] **Zero runtime dependencies** maintained (`dependencies` in `package.json` remains empty)
- [ ] **SSR-safe module import** preserved (no top-level `window`, `document`, or `HTMLElement` access at evaluation time)
- [ ] **`esbuild` property mangling respected** (`mangleProps: /^_[^_]/` — public methods have no leading `_`, host DOM expandos use `__snow*`)
- [ ] **Accessibility & pointer pass-through intact** (`prefers-reduced-motion` honored, `:focus-visible` & `aria-pressed` preserved, `<canvas>` keeps `pointer-events: none`)
- [ ] If adding/updating attributes, events, or methods: updated `src/snow-drift.d.ts`, `README.md`, `llms.txt`, and `skills/snow-drift/SKILL.md`
- [ ] `npm test` passes locally (including build outputs and gzip bundle budget check)
