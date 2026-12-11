## Summary

<!-- Describe what this PR changes, fixes, or adds to <snow-drift>. -->

- Related issue: Fixes #
- Tested browsers and viewports: <!-- e.g. Chromium 159 / Firefox / Safari · 1280x720 & 393x852 -->

## Checklist

- [ ] `dependencies` in `package.json` stays empty (zero runtime dependencies)
- [ ] Module imports cleanly in Node without touching `window`, `document`, or `HTMLElement` at evaluation time
- [ ] Private property mangling respected (`mangleProps: /^_[^_]/`: public methods do not start with `_`, host DOM expandos use `__snow*`)
- [ ] Accessibility and click pass-through intact (`prefers-reduced-motion` works, `:focus-visible` and `aria-pressed` stay synced, `<canvas>` keeps `pointer-events: none`)
- [ ] Updated `src/snow-drift.d.ts`, `README.md`, `llms.txt`, and `skills/snow-drift/SKILL.md` if attributes, events, or methods changed
- [ ] Ran `npm test` locally and committed the rebuilt `dist/` files
