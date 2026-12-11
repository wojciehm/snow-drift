---
name: snow-drift
description: >-
  Add, configure, or customize the zero-dependency @wojcieh/snow-drift v2
  (<snow-drift> Web Component) for winter snowfall, DOM surface snowdrifts,
  circular border-radius snow caps, glyph-contour headline drifts, 360-degree
  Radial Effects Wheel, icicles, cornices, aurora, window frost, snowballs,
  winter birds, smoking chimneys, Santa sleigh flybys, WebGL2 storm shader, and
  Web Audio synth on any website or web framework.
---

# `@wojcieh/snow-drift` v2 Integration Guide (`<snow-drift>`)

Use `@wojcieh/snow-drift` (`https://github.com/wojciehm/snow-drift`) whenever adding interactive winter snowfall, DOM snowdrifts, seasonal winter effects, or Santa sleigh flybys to a web project (Hugo, Astro, WordPress, Ghost, Vite, Next.js, React, Vue, Svelte, or plain HTML). Do not write custom `<canvas>` particle loops when `<snow-drift>` covers the requirement.

## Installation

### Option A: Bundler / npm

```bash
npm install @wojcieh/snow-drift
```

```js
import "@wojcieh/snow-drift";
```

### Option B: Zero-Build CDN (`<script>`)

```html
<script type="module" src="https://unpkg.com/@wojcieh/snow-drift"></script>
<!-- or classic defer script: -->
<script defer src="https://cdn.jsdelivr.net/npm/@wojcieh/snow-drift@2/dist/snow-drift.min.js"></script>
```

## Markup Usage

Place `<snow-drift>` once near the end of `<body>`:

```html
<snow-drift
  surfaces="article, .card, .avatar"
  text-surfaces="h1"
  mode="normal"
  icicles
  cornices
  birds
  chimneys
  snowballs
  santa
  santa-reindeer="4"
  santa-elves="3"
  controls="radial"
></snow-drift>
```

### Binding Custom Navbar Toggle & 360° Effects Wheel Buttons

- Add `data-snow-drift-toggle` (and optional `data-snow-drift-label`) to cycle `Normal -> Blizzard -> Light -> Off`.
- Add `data-snow-drift-wheel` to any button to open the 360-degree Radial Pie Wheel anchored to that button.

```html
<button type="button" data-snow-drift-toggle>
  ❄️ <span data-snow-drift-label>Snow: Normal</span>
</button>
<button type="button" data-snow-drift-wheel>◎ Effects</button>
```

## Attributes Reference

- **Core & Failsafe:** `mode` (`"normal"|"blizzard"|"light"|"off"`), `lang` (`"auto"|"en"|"pl"|"de"`, auto-detects `<html lang>` + live `🌐` wheel switcher), `flake-style` (`"mixed"|"crystals"|"soft"|"dots"`), `surfaces`, `text-surfaces`, `floor` (`"true"|"false"`), `bury` (`"blizzard"|"always"|"off"`), `max-floor-height` (`"50vh"`, `"64px"`, `"100vh"`), `avalanches`, `interactive`, `density`, `wind`, `preseed`, `controls` (`"radial"|"pill"|"false"`), `controls-position`, `theme`, `z-index`, `storage-key`, `respect-reduced-motion`
- **Ice & Physics:** `icicles` (`#1`), `thaw` (`"off"|"cursor"|"ambient"`, `#2`), `cornices` (`#3`), `crust` (`#4`), `scroll-physics` (`#8`), `css-vars` (`--snow-load`, `--snow-drift-px`, `--snow-wind`, `#14`), `persist` (`sessionStorage` cross-page state, `#15`)
- **Sky & Optics:** `frost` (corner fern frost + cursor wipe, `#5`), `lights` / `light-sources` (`[data-snow-light]`, `#6`), `aurora` (Northern Lights + Diamond Dust, `#7`), `almanac` (dawn/dusk solar snow tinting, `#16`)
- **World & Santa:** `snowballs` (pack from drifts & throw, `#9`), `birds` (bullfinches & tits, `#11`), `chimneys` (`[data-snow-chimney]`, `#12`), `santa` (`"on"|"frequent"|"off"`), `santa-interval`, `santa-reindeer` (`1..9`), `santa-elves` (`0..5`), `santa-speed` (`"chill".."supersonic"`), `santa-gifts` (`"normal"|"rain"|"rare"|"off"`), `santa-scale`, `santa-message`
- **Engine & Lab:** `audio` (zero-file Web Audio synth, `#17`), `gyro` / `haptics` (mobile tilt/shake + micro-vibrate, `#10/#18`), `parallax` (background snow canvas, `#19`), `renderer` (`"2d"|"webgl"`, `#20`), `xray` / `debug` (live physics HUD, `#21`)
- **Per-Element Overrides:** `data-snow-shape="circle|pill|flat"`, `data-snow-max-height="24"`, `data-snow-chimney`, `data-snow-light`, `data-snow-ignore`

## Imperative JavaScript API & Events

```js
const snow = document.querySelector("snow-drift");

snow.openMenu();
snow.lang = "pl"; // or snow.cycleLang() / SnowDriftElement.registerLocale(...)
snow.applyPreset("wonderland"); // "cozy" | "wonderland" | "arctic" | "minimal"
snow.mode = "blizzard";
snow.cycleMode();
snow.seedDrifts(0.75);
snow.triggerAvalanche("all");
snow.flySanta({ wake: true, reindeer: 6, elves: 4, speed: "supersonic", gifts: "rain" });
snow.dropGift({ wake: true, count: 3 });
snow.clearDrifts();
snow.refresh();
```
