# `<snow-drift>`

<p align="center">
  <a href="https://www.npmjs.com/package/@wojcieh/snow-drift"><img src="https://img.shields.io/npm/v/%40wojcieh%2Fsnow-drift?style=for-the-badge&logo=npm&color=cb3837" alt="npm version" /></a>
  <a href="https://wojciehm.github.io/snow-drift/"><img src="https://img.shields.io/badge/Live_Playground-Demo-38bdf8?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Playground" /></a>
  <a href="https://github.com/wojciehm/snow-drift/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wojciehm/snow-drift/ci.yml?branch=main&style=for-the-badge&logo=github&label=Tests" alt="CI Tests" /></a>
  <a href="https://github.com/wojciehm/snow-drift/releases"><img src="https://img.shields.io/github/v/release/wojciehm/snow-drift?style=for-the-badge&logo=github" alt="GitHub Release" /></a>
  <img src="https://img.shields.io/badge/Size-16.5_KB_brotli-0284c7?style=for-the-badge" alt="16.5 KB brotli" />
  <img src="https://img.shields.io/badge/Dependencies-0-16a34a?style=for-the-badge" alt="Zero Dependencies" />
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wojciehm/snow-drift?style=for-the-badge" alt="MIT License" /></a>
</p>

Zero-dependency **`<snow-drift>` Web Component** (`16.5 KB` brotli / `18.5 KB` gzip) that brings physical winter snowfall, multi-crystal ice sprites, 1D heightmap snowbanks, and an optional procedural **Santa sleigh convoy** (galloping reindeer, Rudolph, elves, towed toboggan, falling wrapped presents, and stardust wake) to real DOM elements. Drop a single HTML tag into Hugo, Astro, WordPress, Ghost, React, Vue, Next.js, or plain HTML.

<p align="center">
  <a href="https://wojciehm.github.io/snow-drift/">
    <img src="assets/snow-drift-preview.webp" alt="snow-drift interactive playground showing circular avatar snow cap, glyph-contour headline drifts, and staggered card snowbanks" width="100%" />
  </a>
</p>

<p align="center">
  <strong><a href="https://wojciehm.github.io/snow-drift/">Try the Interactive Playground</a></strong> · Live in production on <a href="https://www.wojcieh.net">wojcieh.net</a> &amp; <a href="https://www.marusiak.pl">marusiak.pl</a>
</p>

---

## What Makes `<snow-drift>` Different

1. **Automatic CSS `border-radius` Geometry:** Reads `getComputedStyle(el)` automatically. Flat cards get smooth snowbanks, pill buttons get rounded corner tapers, and circular avatars (`border-radius: 50%` or `9999px`) receive a true circular `sqrt(R² - x²)` snow cap that sheds snow along steep flanks.
2. **Glyph-Contour Typography (`text-surfaces`):** Scans real character bounding boxes and Canvas `measureText()` ascender metrics so snow settles along individual word contours, resting higher on capitals and ascenders than lowercase x-height.
3. **Wind Gusts & Chain-Reaction Avalanches:** Snowfall arrives in organic density waves with periodic directional wind gusts. When a snowbank exceeds its slope stability threshold (or gets pushed by a gust), a slab shears off, slumps naturally, and tumbles down onto lower DOM cards.
4. **Tactile Pointer Snow-Clearing:** Sweeping a mouse or finger repels airborne flakes and carves valleys through settled snow off cards, circular badges, headlines, and deep Blizzard snowbanks.
5. **Configurable Vector Santa Convoy (`santa`):** Optional procedural Canvas 2D sleigh with `1..9` galloping reindeer (led by Rudolph's glowing red nose), `0..5` pointy-hat elves (with a towed wooden mini-toboggan when `santa-elves >= 3`), catenary golden reins, glowing prow lantern, shimmering stardust trail, and aerodynamic slipstream that swirls snowflakes and nudges rooftop avalanches.
6. **100/100 Lighthouse & SSR Safe:** Boots inside `requestIdleCallback`, renders on a single `pointer-events: none` Shadow DOM `<canvas>` (`0 CLS`), tracks `position: sticky` without scroll layout thrashing, pauses when `document.hidden` is `true` (`0%` background CPU), respects `prefers-reduced-motion`, and imports cleanly in Node.js SSR.

| Package | License | Framework | DOM Drifts | Circular `border-radius` Arcs | Headline Glyph Contours | Chain Avalanches |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`@wojcieh/snow-drift`** | **MIT** | **Any (Web Component)** | ✅ | ✅ | ✅ | ✅ |
| `@zachleat/snow-fall` | MIT | Any (Web Component) | ➖ | ➖ | ➖ | ➖ |
| `@hdcodedev/snowfall` | MIT | React only | ✅ | ➖ | ➖ | ➖ |
| `@elementalfx/weather` | MIT | Vanilla JS (multi-FX) | ✅ | ➖ | ➖ | ➖ |
| `@fluritheme/fluri` | Proprietary | Commercial script | ✅ | ➖ | ➖ | ➖ |

---

## Quickstart

### 1. CDN / Static Sites (Hugo, Astro, WordPress, Ghost, Plain HTML)

```html
<script type="module" src="https://unpkg.com/@wojcieh/snow-drift"></script>

<snow-drift
  surfaces="article, .card, .avatar"
  text-surfaces="h1"
  santa
  santa-reindeer="4"
  santa-elves="3"
  santa-speed="1.2"
  santa-message="Ho ho ho!"
  controls
></snow-drift>
```

Prefer a classic `<script defer>` tag via jsDelivr?

```html
<script defer src="https://cdn.jsdelivr.net/npm/@wojcieh/snow-drift@1/dist/snow-drift.min.js"></script>
<snow-drift surfaces=".card, .avatar" controls></snow-drift>
```

### 2. npm / Bundlers (Vite, Next.js, Astro, SvelteKit, Nuxt, React, Vue)

```bash
npm install @wojcieh/snow-drift
```

```js
import "@wojcieh/snow-drift";
```

Then render `<snow-drift>` anywhere in your layout:

```html
<snow-drift surfaces=".card, .bento-tile, .avatar" text-surfaces=".hero-title"></snow-drift>
```

### 3. Binding Your Own Navbar or Sidebar Toggle Button

Omit `controls` if you want to use your own site button instead of the built-in floating pill. Add `data-snow-drift-toggle` to any button or link (and `data-snow-drift-label` to update the text automatically as the user cycles `Normal -> Blizzard -> Light -> Off`):

```html
<button type="button" data-snow-drift-toggle>
  ❄️ <span data-snow-drift-label>Snow: Normal</span>
</button>

<snow-drift surfaces="article, .widget, .site-logo"></snow-drift>
```

`<snow-drift>` automatically sets `aria-pressed="true|false"`, `data-snow-active="true|false"`, and `data-snow-mode="normal|blizzard|light|off"` on bound toggle elements so you can style active states (for example spinning your snowflake icon in `blizzard` mode).

---

## HTML Attributes

| Attribute | Default | Description |
| :--- | :--- | :--- |
| `mode` | `"normal"` | Initial weather preset: `"normal"`, `"blizzard"`, `"light"`, or `"off"`. Overridden by saved `localStorage` preference when `storage-key` is enabled. |
| `flake-style` | `"mixed"` | Snowflake morphology: `"mixed"` (natural blend of 6-arm dendrites, hex star plates, frost sparkles, soft bokeh, and powder), `"crystals"`, `"soft"`, or `"dots"`. |
| `surfaces` | `""` | CSS selector for cards, containers, pills, and avatars where snowdrifts accumulate. |
| `text-surfaces` | `""` | CSS selector for headings or badges where snow settles along per-word glyph contours. |
| `floor` | `"true"` | Accumulate a snowbank along the bottom edge of the viewport (`"true"` or `"false"`). |
| `bury` | `"blizzard"` | Failsafe switch controlling whether the floor snowbank can bury the page: `"blizzard"` (only during Blizzard mode), `"always"` / `"true"` (in all modes), or `"off"` / `"false"` (never bury, stays at a safe ~64px footer trim). |
| `max-floor-height` | `"100vh"` | Hard ceiling for how high floor snowdrifts can grow when `bury` is active (`px`, `%`, or `vh`, for example `"50vh"`, `"35%"`, `"120px"`, or `"100vh"`). |
| `avalanches` | `"true"` | Enable automatic wind and overload slab avalanches (`"true"` or `"false"`). |
| `interactive` | `"true"` | Enable pointer flake repulsion and cursor snowbank brushing (`"true"` or `"false"`). |
| `controls` | *unset* | Boolean attribute. Renders the built-in floating toggle pill inside Shadow DOM. |
| `controls-position` | `"bottom-right"` | Corner for the built-in pill: `"bottom-right"`, `"bottom-left"`, `"top-right"`, or `"top-left"`. |
| `toggle-selector` | `""` | Additional CSS selector for custom toggle buttons in your page DOM (`[data-snow-drift-toggle]` is bound automatically). |
| `theme` | `"auto"` | `"auto"`, `"dark"`, or `"light"`. In `"auto"` mode, observes root theme attributes/classes (`data-theme`, `data-scheme`, `.dark`, `.light`), background luminance, and `prefers-color-scheme`. |
| `density` | `"1"` | Multiplier (`0.15` to `4`) applied to viewport-scaled snowflake count. |
| `wind` | `"1"` | Multiplier (`0` to `4`) applied to wind gust intensity. |
| `preseed` | *unset* | Optional fraction (`0.05` to `1`, e.g. `preseed="0.5"`) to pre-populate snowdrifts immediately on load. |
| `santa` | *unset* | Enable periodic Santa sleigh flybys: boolean `santa` / `"on"` (every ~28s), `"frequent"` (every ~11s), or `"off"`. |
| `santa-interval` | `"28"` | Seconds between automatic Santa flybys (`"0.6"`..`"3600"`, `"0"`/`"manual"` disables timer) or preset: `"nonstop"` (`0.6s`), `"often"` (`5s`), `"frequent"` (`8s`), `"normal"` (`18s`), `"chill"` (`35s`), `"rare"` (`60s`), `"epic"` (`180s`). |
| `santa-reindeer` | `"3"` | Number of galloping reindeer pulling the sleigh (`1` to `9`, with Rudolph always in the lead). |
| `santa-elves` | `"2"` | Number of elves riding along (`0` to `5`; setting `3` or more attaches a towed wooden mini-toboggan behind the sleigh). |
| `santa-speed` | `"1"` | Flight speed multiplier (`0.2` to `25`, e.g. `"0.4"`, `"12"`) or preset name: `"slow"` / `"chill"` (`0.4x`), `"cozy"` (`0.7x`), `"normal"` (`1x`), `"fast"` (`2.5x`), `"turbo"` (`6.5x` with afterburner streaks), `"supersonic"` (`16x` Mach cone + vapor ring). Updating this attribute adjusts active flybys in real time. |
| `santa-scale` | `"1"` | Visual scale multiplier (`0.45` to `2.2`) for the sleigh convoy. |
| `santa-gifts` | `"normal"` | Wrapped presents tossed from the sleigh that land on DOM snowbanks and pop into golden stardust on cursor hover: `"normal"` (`2-3` per flyby), `"rain"` (`7-10`), `"rare"` (`0-1`), or `"off"`. |
| `santa-message` | `""` | Optional callout badge text floating above the sleigh (for example `"Ho ho ho!"`). |
| `z-index` | `"9990"` | CSS `z-index` for the fixed canvas overlay. |
| `storage-key` | `"snow-drift-mode"` | `localStorage` key used to persist user mode selection. Pass `"none"` to disable persistence. |
| `respect-reduced-motion` | `"true"` | Defaults to `"off"` when `prefers-reduced-motion: reduce` matches (unless the user explicitly selects an active mode). |

### Per-Element HTML Overrides

You can fine-tune individual matched elements in your markup:

- `data-snow-shape="circle | pill | flat"`: Override automatic `border-radius` shape classification.
- `data-snow-max-height="16"`: Cap maximum snowdrift height (in CSS pixels) on a specific element.
- `data-snow-ignore`: Exclude a matched element from snow accumulation.

---

## JavaScript API & Events

```js
const snow = document.querySelector("snow-drift");

// Switch mode programmatically ("normal" | "blizzard" | "light" | "off")
snow.mode = "blizzard";

// Cycle to the next mode in sequence
snow.cycleMode();

// Pre-pack snowdrifts across visible surfaces (0..1)
snow.seedDrifts(0.75);

// Trigger an avalanche on the fullest surface, a specific element, or "all"
snow.triggerAvalanche();
snow.triggerAvalanche(document.querySelector(".avatar"));
snow.triggerAvalanche("all");

// Summon an immediate Santa sleigh flyby with optional per-flight overrides
snow.flySanta({
  wake: true,
  reindeer: 6,
  elves: 4,
  direction: "right",
  scale: 1.15,
  gifts: "rain",
  message: "Ho ho ho!",
});

// Drop a wrapped present immediately from the sleigh or sky
snow.dropGift({ wake: true });

// Clear all accumulated drifts immediately
snow.clearDrifts();

// Re-scan DOM surfaces after dynamic SPA route or layout changes
snow.refresh();

// Listen for mode changes and avalanches
snow.addEventListener("snow-drift:change", (e) => {
  console.log("Mode:", e.detail.mode, "Active:", e.detail.active);
});

snow.addEventListener("snow-drift:avalanche", (e) => {
  console.log("Avalanche sheared off:", e.detail.element, e.detail.shape);
});

snow.addEventListener("snow-drift:santa", (e) => {
  console.log("Santa flyby:", e.detail.direction, e.detail.reindeer, e.detail.elves);
});
```

TypeScript declarations (`dist/snow-drift.d.ts`) are bundled out of the box, including `HTMLElementTagNameMap` and typed `CustomEvent` definitions.

---

## AI Coding Agents (`npx skills` & `llms.txt`)

`snow-drift` ships with an official Agent Skill ([`skills/snow-drift/SKILL.md`](skills/snow-drift/SKILL.md)) and machine-readable [`llms.txt`](https://wojciehm.github.io/snow-drift/llms.txt) for AI coding assistants (Google Antigravity, Claude Code, Cursor, Gemini CLI, Windsurf):

```bash
npx skills add wojciehm/snow-drift
```

Or point any LLM directly at `https://wojciehm.github.io/snow-drift/llms.txt`.

---

## Development & Tests

```bash
git clone https://github.com/wojciehm/snow-drift.git
cd snow-drift
npm install
npm test
```

Open `demo/index.html` over any local static server (for example `npx serve demo` or `python3 -m http.server --directory demo 8080`) to experiment with the interactive physics bench.

---

## License

MIT License. Copyright (c) 2026 [Wojciech Marusiak](https://www.wojcieh.net).
