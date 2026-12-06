# Contributing to `snow-drift`

Contributions, bug reports, and physics improvements are welcome!

## Design Principles

1. **Zero runtime dependencies:** `snow-drift` ships as a self-contained Web Component without external packages.
2. **Small bundle budget:** Keep `dist/snow-drift.min.js` under `12 KB` gzipped (enforced by `npm test`).
3. **Zero layout shift & SSR safety:** Importing `snow-drift` in Node.js (Next.js, Astro, SvelteKit, Nuxt) must never access `window` or `document` at module evaluation time.
4. **Accessibility:** Always preserve `prefers-reduced-motion` support, keyboard operability on controls, and `aria-hidden="true"` on decorative canvas layers.

## Workflow

1. Fork the repository and create a feature branch from `main`.
2. Run `npm install` and make your changes in `src/physics.js` or `src/snow-drift.js`.
3. Add or update unit tests in `tests/snow-drift.test.mjs`.
4. Run `npm test` to rebuild `dist/` and verify all tests and bundle size checks pass.
5. Open a Pull Request with a concise description of the change.
