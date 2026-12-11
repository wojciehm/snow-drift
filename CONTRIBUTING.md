# Contributing to `@wojcieh/snow-drift`

Thank you for helping improve `<snow-drift>` — the zero-dependency interactive winter physics Web Component!

---

## Development Setup

```bash
git clone https://github.com/wojciehm/snow-drift.git
cd snow-drift
npm install
npm test
```

- `npm run build` compiles ESM (`dist/snow-drift.js`), CommonJS (`dist/snow-drift.cjs`), minified IIFE (`dist/snow-drift.min.js`), TypeScript declarations (`dist/snow-drift.d.ts`), and syncs `demo/snow-drift.min.js`.
- To test interactively in a browser, serve the repository root over any static HTTP server (e.g. `npx serve .`) and open `/demo/index.html`.

---

## Architecture Overview

| Module | Responsibility |
| :--- | :--- |
| `src/snow-drift.js` | `<snow-drift>` Custom Element orchestrator, DOM surface scanner, lifecycle & event delegation |
| `src/physics.js` | Pure 1D heightmap snowbank math, `border-radius` circular arcs, sticky scroll tracking & avalanches |
| `src/radial-menu.js` | Shadow DOM 360° SVG Radial Effects Wheel, master presets & non-destructive chip reconciliation |
| `src/i18n.js` | Built-in `EN` / `PL` / `DE` dictionaries, `<html lang>` resolution & `registerLocale()` API |
| `src/flakes.js` | Procedural offscreen sprite atlas (`stellar`, `plate`, `sparkle`, `soft`, `dot`) |
| `src/ice.js` | Dripping/shattering icicles, leeward wind cornices, specular ice crust & warm cursor/ambient thaw |
| `src/atmosphere.js` | Aurora Borealis ribbons, Diamond Dust, volumetric `[data-snow-light]` cones, corner fern frost & Almanac |
| `src/world.js` | Ballistic snowball packing/splatter, uncatchable winter birds & smoking `[data-snow-chimney]` targets |
| `src/santa.js` | Procedural Santa sleigh convoy (`1..9` reindeer, `0..5` elves, Mach cone) & falling wrapped gifts |
| `src/webgl-xray.js` | Optional WebGL2 GPU storm shader, depth-of-field parallax canvas & Physics X-Ray telemetry HUD |
| `src/audio.js` | Zero-asset Web Audio synthesizer (pink-noise wind, snow crunch, gift chimes, bird chirps, sleigh bells) |
| `src/snow-drift.d.ts` | Public TypeScript types, element interface & `CustomEvent` definitions |

---

## Engineering & Safety Invariants (Required for All PRs)

1. **Zero runtime dependencies:**  
   `dependencies` in `package.json` must remain empty. All physics, SVG UI, shaders, and audio synthesis are procedural vanilla JS/Web APIs.
2. **Bundle size budget (`< 52 KB` gzipped):**  
   `npm test` enforces the minified bundle ceiling on `dist/snow-drift.min.js`.
3. **SSR & framework hydration safety:**  
   Importing `@wojcieh/snow-drift` in Node.js (Next.js, Astro, Nuxt, SvelteKit) must never reference `window`, `document`, or `HTMLElement` at module evaluation time.
4. **Respect `esbuild` private property mangling (`mangleProps: /^_[^_]/`):**  
   In `scripts/build.mjs`, single-underscore properties (`_foo`) are mangled in `dist/snow-drift.min.js`:
   - Public methods/properties on `SnowDriftElement` and cross-boundary controller APIs must **not** start with `_`.
   - Custom expando properties attached to host DOM elements must use **double underscores** (`__snow*`, e.g. `el.__snowDriftStore`), which are preserved unmangled.
5. **Non-destructive UI & Accessibility:**  
   - Never wipe live interactive containers with `innerHTML = ""` during animation ticks (which breaks in-flight `mousedown` → `mouseup` clicks and drops keyboard focus).
   - Keep `pointer-events: none` and `aria-hidden="true"` on all `<canvas>` layers, and preserve `prefers-reduced-motion: reduce` behavior.

---

## Submitting a Pull Request

1. Create a feature or fix branch from `main`.
2. Add or update unit tests in `tests/snow-drift.test.mjs` covering pure physics/state logic and edge cases.
3. If adding or changing HTML attributes, presets, or JS methods, update:
   - [`src/snow-drift.d.ts`](src/snow-drift.d.ts)
   - [`README.md`](README.md) & [`llms.txt`](llms.txt)
   - [`skills/snow-drift/SKILL.md`](skills/snow-drift/SKILL.md)
4. Run `npm test` locally and confirm all unit tests and bundle checks pass before opening your PR.

---

## Monthly Bug Hunt for Open Source

If you find a reproducible bug in `<snow-drift>`, file a [Bug Report](https://github.com/wojciehm/snow-drift/issues/new?template=bug_report.yml) and name an open-source project you want backed. Each month, Wojciech picks the best community bug catch and donates to a cool open-source project on GitHub Sponsors or Open Collective. (Rapid-clicking the gift button to make presents fall without Santa on screen is an intentional Easter egg, so keep that one.)
