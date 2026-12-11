# Contributing to `@wojcieh/snow-drift`

Thanks for contributing to `<snow-drift>`. This guide covers local setup, the module layout, and the invariants our CI checks on every pull request.

---

## Development Setup

```bash
git clone https://github.com/wojciehm/snow-drift.git
cd snow-drift
npm install
npm test
npm run test:e2e
```

`npm run build` compiles ESM (`dist/snow-drift.js`), CommonJS (`dist/snow-drift.cjs`), minified IIFE (`dist/snow-drift.min.js`), and TypeScript declarations (`dist/snow-drift.d.ts`), and copies the browser bundle into `demo/`.

To test in a browser, serve the repository root with any static HTTP server (for example `npx serve .`) and open `/demo/index.html`.

---

## Architecture

| Module | Responsibility |
| :--- | :--- |
| `src/snow-drift.js` | `<snow-drift>` Custom Element, DOM surface scanner, pointer/touch handlers, lifecycle, and events |
| `src/physics.js` | 1D heightmap snowbank math, `border-radius` circular arcs, sticky scroll tracking, and avalanches |
| `src/radial-menu.js` | Shadow DOM 360° SVG Radial Effects Wheel, presets, and in-place chip updates |
| `src/i18n.js` | Built-in `EN` / `PL` / `DE` dictionaries, `<html lang>` resolution, and `registerLocale()` |
| `src/flakes.js` | Offscreen snowflake sprite atlas (`stellar`, `plate`, `sparkle`, `soft`, `dot`) |
| `src/ice.js` | Dripping/breakable icicles, leeward wind cornices, ice crust, and cursor/ambient thaw |
| `src/atmosphere.js` | Aurora Borealis curtains, Diamond Dust, `[data-snow-light]` cones, corner frost, and Almanac tint |
| `src/world.js` | Snowball packing/throwing, winter birds, and smoking `[data-snow-chimney]` targets |
| `src/santa.js` | Santa sleigh convoy (`1..9` reindeer, `0..5` elves, Mach cone) and falling wrapped gifts |
| `src/webgl-xray.js` | WebGL2 crystal storm shader, two-plane bokeh parallax canvas, and Physics X-Ray HUD |
| `src/audio.js` | Web Audio synthesizer (pink-noise wind, snow crunch, gift chimes, bird chirps, sleigh bells) |
| `src/snow-drift.d.ts` | Public TypeScript types, element interface, and `CustomEvent` definitions |

---

## Invariants Checked in CI

1. **Zero runtime dependencies:** `dependencies` in `package.json` stays empty. All physics, SVG UI, shaders, and audio synthesis use standard browser APIs.
2. **Bundle size budget (`< 52 KB` gzipped):** `npm test` checks the gzipped size of `dist/snow-drift.min.js`.
3. **Committed `dist/` matches `src/`:** CI runs `npm run build` and verifies `git diff --exit-code` on `dist/` and `demo/snow-drift.min.js` for contributor PRs, and runs the full Chromium Desktop + Mobile Touchscreen E2E suite (`tests/e2e/browser-e2e.mjs`) on every PR and dependency bump.
4. **SSR safety:** Importing `@wojcieh/snow-drift` in Node.js (Next.js, Astro, Nuxt, SvelteKit) must not read `window`, `document`, or `HTMLElement` at module evaluation time.
5. **Private property mangling (`mangleProps: /^_[^_]/`):** `scripts/build.mjs` mangles single-underscore properties (`_foo`) in `dist/snow-drift.min.js`. Public methods on `SnowDriftElement` and cross-module controller methods must not start with `_`. Expando properties on host DOM elements must start with double underscores (`__snow*`, such as `el.__snowDriftStore`).
6. **In-place UI updates and pointer pass-through:** Never wipe live interactive containers with `innerHTML = ""` during animation frames, because doing so breaks active `mousedown` -> `mouseup` clicks and drops keyboard focus. Keep `pointer-events: none` and `aria-hidden="true"` on all `<canvas>` elements, and keep `prefers-reduced-motion: reduce` working.

---

## Submitting a Pull Request

1. Branch from `main` and make your changes in `src/`.
2. Add or update unit tests in `tests/snow-drift.test.mjs`.
3. If you add or change HTML attributes, presets, events, or JS methods, update [`src/snow-drift.d.ts`](src/snow-drift.d.ts), [`README.md`](README.md), [`llms.txt`](llms.txt), and [`skills/snow-drift/SKILL.md`](skills/snow-drift/SKILL.md).
4. Run `npm test` so `dist/*` and `demo/*` rebuild cleanly, then commit the updated `dist/*` files with your changes.

---

## Monthly Bug Hunt for Open Source

If you find a reproducible bug in `<snow-drift>`, file a [Bug Report](https://github.com/wojciehm/snow-drift/issues/new?template=bug_report.yml) and link an open-source project you want backed. Once a month, I pick the best community bug catch and send a donation on GitHub Sponsors or Open Collective. (Rapid-clicking the gift button so presents fall without Santa on screen is an intentional Easter egg, so leave that one alone.)
