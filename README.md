# `<snow-drift>`

<p align="center">
  <a href="https://www.npmjs.com/package/@wojcieh/snow-drift"><img src="https://img.shields.io/npm/v/%40wojcieh%2Fsnow-drift?style=for-the-badge&logo=npm&color=cb3837&cacheSeconds=300" alt="npm version" /></a>
  <a href="https://wojciehm.github.io/snow-drift/"><img src="https://img.shields.io/badge/Live_Playground-v2.0_Sandbox-38bdf8?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Playground" /></a>
  <a href="https://github.com/wojciehm/snow-drift/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wojciehm/snow-drift/ci.yml?branch=main&style=for-the-badge&logo=github&label=Tests" alt="CI Tests" /></a>
  <a href="https://github.com/wojciehm/snow-drift/releases"><img src="https://img.shields.io/github/v/release/wojciehm/snow-drift?style=for-the-badge&logo=github&cacheSeconds=300" alt="GitHub Release" /></a>
  <img src="https://img.shields.io/badge/Size-43.7_KB_brotli-0284c7?style=for-the-badge" alt="43.7 KB brotli" />
  <img src="https://img.shields.io/badge/Dependencies-0-16a34a?style=for-the-badge" alt="Zero Dependencies" />
  <a href="https://antigravity.google"><img src="https://img.shields.io/badge/Built_with-Antigravity_%26_Gemini_4_Carbon-4f46e5?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Built with Google Antigravity and Gemini 4 Carbon" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wojciehm/snow-drift?style=for-the-badge" alt="MIT License" /></a>
</p>

Zero-dependency **`<snow-drift>` v2.1 Web Component** (`43.7 KB` brotli / `50.4 KB` gzip) that brings a complete interactive winter physics sandbox to real DOM elements: 1D heightmap snowbanks, `border-radius` circular snow caps, glyph-contour headline drifts, a **360-degree SVG Radial Effects Wheel** with built-in **EN / PL / DE** localization (`lang`), dripping/breakable icicles, leeward wind cornices, Aurora Borealis, window fern frost, winter birds, smoking chimneys, throwable snowballs, a procedural **Santa sleigh convoy** with falling wrapped presents, optional WebGL2 crystal storm acceleration, and a zero-asset Web Audio synthesizer. Drop a single HTML tag into Hugo, Astro, WordPress, Ghost, React, Vue, Next.js, or plain HTML.

<p align="center">
  <a href="https://wojciehm.github.io/snow-drift/">
    <img src="assets/snow-drift-preview.webp?v=2" alt="snow-drift v2.0 interactive winter sandbox showing 360-degree radial effects wheel, icicles, smoking chimney, aurora, Santa sleigh convoy, and DOM snowbanks" width="100%" />
  </a>
</p>

<p align="center">
  <strong><a href="https://wojciehm.github.io/snow-drift/">Try the Interactive v2.0 Playground</a></strong> · Live in production on <a href="https://www.wojcieh.net">wojcieh.net</a> &amp; <a href="https://www.marusiak.pl">marusiak.pl</a>
</p>

---

## What Makes `<snow-drift>` v2.0 Different

1. **360-Degree Radial Effects Wheel (`controls="radial"`):** Visitors can click the radial dial beside the snow pill (or any `[data-snow-drift-wheel]` button) to open an auto-clamped 7-sector SVG command wheel (`Snow`, `Ice`, `Thaw`, `Sky`, `Santa`, `World`, `Lab`) with 1-click presets (`Cozy Blog`, `Wonderland`, `Arctic Storm`, `Minimal`).
2. **Automatic CSS `border-radius` & Glyph-Contour Geometry:** Flat cards get smooth snowbanks, pill buttons get rounded corner tapers, circular avatars (`border-radius: 50%`) receive true `sqrt(R² - x²)` snow caps, and `text-surfaces` settles snow along individual word ascender contours.
3. **Ice, Cornices, Specular Crust & Opt-In Thaw:** Cards grow dripping icicles underneath (`icicles`) that snap into spinning shards when touched by the cursor or hit by a snowball. Wind gusts sculpt overhanging leeward lips (`cornices`), aged drifts glaze over (`crust`), and opt-in `thaw="cursor | ambient"` melts drifts into rising steam wisps.
4. **Aurora, Window Fern Frost, Volumetric Lights & Winter Almanac:** Render undulating Northern Lights + Diamond Dust (`aurora`), fractal corner frost that wipes clear under a warm cursor (`frost`), warm Tyndall cones around `[data-snow-light]` elements (`lights`), and dawn/dusk alpenglow snow tinting (`almanac`).
5. **Throwable Snowballs, Winter Birds, Chimneys & Santa Sleigh:** Pack and throw parabolic snowballs from real drifts (`snowballs`), watch bullfinches and blue tits hop across snowy cards (`birds`), attach smoking brick chimneys (`chimneys` / `[data-snow-chimney]`) targeted by Santa's falling gifts, and summon a configurable `1..9` reindeer + `0..5` elf sleigh up to `supersonic` Mach 2 speed.
6. **WebGL2 Storm Shader, Web Audio Synth, Mobile Gyro & Physics X-Ray:** Toggle a 1,600-flake GPU storm layer (`renderer="webgl"`), procedural pink-noise wind/crunch/chimes/Doppler sleigh bells (`audio`), mobile tilt wind + shake avalanches (`gyro`), cross-page `sessionStorage` continuity (`persist`), CSS `--snow-load` card sag (`css-vars`), and a live telemetry wireframe (`xray`).

| Package | License | Framework | DOM Drifts | `border-radius` Arcs & Glyph Text | Icicles, Birds & Snowballs | 360° Radial Effects UI |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`@wojcieh/snow-drift` v2** | **MIT** | **Any (Web Component)** | ✅ | ✅ | ✅ | ✅ |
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

Prefer a classic `<script defer>` tag via jsDelivr?

```html
<script
  defer
  src="https://cdn.jsdelivr.net/npm/@wojcieh/snow-drift@2/dist/snow-drift.min.js"
></script>
<snow-drift surfaces=".card, .avatar" controls="radial"></snow-drift>
```

### 2. npm / Bundlers (Vite, Next.js, Astro, SvelteKit, Nuxt, React, Vue)

```bash
npm install @wojcieh/snow-drift
```

```js
import "@wojcieh/snow-drift";
```

### 3. Binding Custom Navbar Toggle & 360° Wheel Buttons

Omit `controls` if you want to bind your own header buttons:
- `data-snow-drift-toggle` cycles `Normal -> Blizzard -> Light -> Off` (updating `[data-snow-drift-label]`).
- `data-snow-drift-wheel` opens the 360-degree Radial Effects Wheel anchored directly to your button!

```html
<button type="button" data-snow-drift-toggle>
  ❄️ <span data-snow-drift-label>Snow: Normal</span>
</button>
<button type="button" data-snow-drift-wheel aria-label="Winter Effects">
  ◎ Effects
</button>

<snow-drift surfaces="article, .widget, .site-logo"></snow-drift>
```

---

## HTML Attributes

| Attribute | Default | Description |
| :--- | :--- | :--- |
| `mode` | `"normal"` | Weather preset: `"normal"`, `"blizzard"`, `"light"`, or `"off"`. |
| `flake-style` | `"mixed"` | Snowflake morphology: `"mixed"`, `"crystals"`, `"soft"`, or `"dots"`. |
| `surfaces` | `""` | CSS selector for cards, pills, and avatars where snowdrifts accumulate. |
| `text-surfaces` | `""` | CSS selector for headings where snow settles along per-word glyph contours. |
| `controls` | *unset* | `"radial"` / `""` / `"true"` renders the Shadow DOM dock + 360° Radial Wheel button; `"pill"` hides the wheel dial; `"false"` hides Shadow DOM controls. |
| `lang` | `"auto"` | UI language (`"auto"`, `"en"`, `"pl"`, `"de"`, or custom locale via `SnowDriftElement.registerLocale`). `"auto"` reads `<html lang>` then `navigator.language`, and visitors can switch live via `🌐` in the 360° Wheel. |
| `controls-position` | `"bottom-right"` | `"bottom-right"`, `"bottom-left"`, `"top-right"`, or `"top-left"`. |
| `floor` | `"true"` | Accumulate a snowbank along the bottom edge of the viewport (`"true"` or `"false"`). |
| `bury` | `"blizzard"` | Failsafe switch: `"blizzard"` (only in Blizzard), `"always"`, or `"off"` (never buries page). |
| `max-floor-height` | `"100vh"` | Hard ceiling for floor snowdrifts (`px`, `%`, or `vh`, e.g. `"50vh"`, `"64px"`). |
| `icicles` | `"false"` | Grow dripping, cursor-breakable icicles under DOM cards (`#1`). |
| `thaw` | `"off"` | Opt-in melting with rising steam wisps (`#2`): `"off"`, `"cursor"` (warm pointer), or `"ambient"`. |
| `cornices` | `"false"` | Sculpt overhanging leeward snow lips on card edges during wind gusts (`#3`). |
| `crust` | `"false"` | Age settled drifts into a stronger specular ice glaze (`#4`). |
| `frost` | `"false"` | Render fractal fern frost in viewport corners that wipes away under the cursor (`#5`). |
| `lights` / `light-sources` | `"false"` | Render warm volumetric light cones around `[data-snow-light]` elements + Santa's headlight (`#6`). |
| `aurora` | `"false"` | Render undulating Northern Lights curtains + mid-air Diamond Dust glints (`#7`). |
| `scroll-physics` | `"true"` | Shaken snow-globe scroll inertia + heavy scroll avalanche jolts (`#8`). |
| `snowballs` | `"false"` | Pack snowballs by dragging on snowbanks (or `Alt+Drag`) and throw them with splatter (`#9`). |
| `gyro` / `haptics` | `"false"` | Mobile tilt-to-wind, shake-to-avalanche, and throttled `navigator.vibrate` micro-haptics (`#10`, `#18`). |
| `birds` | `"false"` | Procedural winter bullfinches & blue tits landing and hopping on snowy cards (`#11`). |
| `chimneys` | `"false"` | Smoking brick chimneys on `[data-snow-chimney]` (or CSS selector) targeted by Santa gifts (`#12`). |
| `css-vars` | `"false"` | Physically sag compact cards under snow weight (`translate`) and expose `--snow-load` (`0..1`), `--snow-drift-px`, and `--snow-wind` CSS variables (`#14`). |
| `persist` | `"false"` | Persist floor snowbank & airborne flakes across multi-page navigations via `sessionStorage` (`#15`). |
| `almanac` | `"false"` | Subtle dawn/dusk/midnight solar alpenglow tinting on snowdrifts (`#16`). |
| `audio` | `"false"` | Zero-file Web Audio API synthesizer: wind gusts, crunch, chimes & Doppler sleigh bells (`#17`). |
| `parallax` | `"false"` | Multi-depth out-of-focus camera bokeh snow layer with 3D scroll & pointer parallax (`#19`). |
| `renderer` | `"2d"` | `"2d"` or `"webgl"` (adds a 1,200–2,400-flake WebGL2 6-arm crystal & vortex storm layer, `#20`). |
| `xray` / `debug` | `"false"` | Live physics wireframe showing heightmap stress bars, geometry curves & FPS HUD (`#21`). |
| `santa` | *unset* | `"on"`, `"frequent"`, or `"off"`. |
| `santa-interval` | `"28"` | Seconds (`"0.6"`..`"3600"`) or `"nonstop"`, `"frequent"`, `"normal"`, `"rare"`, `"manual"`. |
| `santa-reindeer` | `"3"` | `1` to `9` galloping reindeer led by Rudolph. |
| `santa-elves` | `"2"` | `0` to `5` elves (`>= 3` attaches a towed wooden mini-toboggan). |
| `santa-speed` | `"1"` | `"0.2"`..`"25"` or `"chill"`, `"cozy"`, `"normal"`, `"fast"`, `"turbo"`, `"supersonic"`. |
| `santa-gifts` | `"normal"` | `"normal"`, `"rain"`, `"rare"`, or `"off"`. |
| `santa-scale` / `santa-message` | `"1"` / `""` | Convoy scale (`0.45..2.2`) and floating banner text. |
| `theme` / `z-index` / `storage-key` | `"auto"` / `"9990"` | Theme detection, overlay z-index, and `localStorage` mode key (`"none"` disables). |
| `telemetry-endpoint` / `telemetry-gtag` | `""` / `"false"` | Optional cookie-free `sendBeacon` URL (see [`examples/cloudflare-winter-almanac/`](examples/cloudflare-winter-almanac/)) and/or GA4 `snow_drift_summary` flush on page exit. |

### Per-Element HTML Overrides

- `data-snow-shape="circle | pill | flat"`: Override automatic `border-radius` shape classification.
- `data-snow-max-height="16"`: Cap maximum snowdrift height (in CSS pixels) on a specific element.
- `data-snow-chimney`: Attach a smoking winter chimney to this card when `chimneys` is enabled.
- `data-snow-light` (and optional `data-snow-light-color="251, 191, 36"`): Emit a warm volumetric light cone when `lights` is enabled.
- `data-snow-ignore`: Exclude a matched element from snow accumulation.

---

## JavaScript API & Events

```js
const snow = document.querySelector("snow-drift");

// Open/close the 360-degree Radial Effects Wheel, switch language, or apply a preset
snow.openMenu();
snow.lang = "pl"; // "auto" | "en" | "pl" | "de" (or snow.cycleLang())
snow.applyPreset("wonderland"); // "cozy" | "wonderland" | "arctic" | "minimal"

// Mode & snowdrift controls
snow.mode = "blizzard";
snow.cycleMode();
snow.seedDrifts(0.75);
snow.triggerAvalanche("all");
snow.clearDrifts();
snow.refresh();

// Santa sleigh & wrapped presents
snow.flySanta({
  wake: true,
  reindeer: 6,
  elves: 4,
  speed: "turbo",
  gifts: "rain",
});
snow.dropGift({ wake: true, count: 3 });

// Events: snow-drift:change, :avalanche, :santa, :gift, :stats
console.log(snow.stats); // { flakesLanded, giftsUnwrapped, snowballsThrown, ... }
snow.addEventListener("snow-drift:gift", (e) => {
  console.log("Gift:", e.detail.action, e.detail.x, e.detail.y);
});
```

---

## AI Coding Agents (`npx skills` & `llms.txt`)

`snow-drift` ships with an official Agent Skill ([`skills/snow-drift/SKILL.md`](skills/snow-drift/SKILL.md)) and machine-readable [`llms.txt`](https://wojciehm.github.io/snow-drift/llms.txt):

```bash
npx skills add wojciehm/snow-drift
```

---

## Development & Tests

```bash
git clone https://github.com/wojciehm/snow-drift.git
cd snow-drift
npm install
npm test
```

---

## Community & Contributing

Contributions, physics improvements, new winter effects, and framework integration notes are very welcome!

### Find a Bug, Fund Open Source

Spot a genuine physics glitch, rendering edge case, or weird mobile quirk in `<snow-drift>`? Open a reproducible [Bug Report](https://github.com/wojciehm/snow-drift/issues/new?template=bug_report.yml) and drop a link to an open-source project you care about. Once a month, I pick the best bug catch from the issue tracker and send a donation or GitHub Sponsorship to an open-source maintainer or project in your honor.

*(Known non-bug: mashing the present button until wrapped gifts rain out of an empty sky with no Santa in sight stays in on purpose.)*

- **Contributing Guide & Architecture:** [`CONTRIBUTING.md`](CONTRIBUTING.md)
- **Code of Conduct:** [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)
- **Accessibility Statement:** [`ACCESSIBILITY.md`](ACCESSIBILITY.md)
- **Security Policy & Private Reporting:** [`SECURITY.md`](SECURITY.md)
- **Open an Issue or Feature Proposal:** [GitHub Issue Forms](https://github.com/wojciehm/snow-drift/issues/new/choose)

### Contributors

<p align="center">
  <a href="https://github.com/wojciehm/snow-drift/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=wojciehm/snow-drift" alt="snow-drift Contributors" />
  </a>
</p>

- **[`@wojciehm`](https://github.com/wojciehm)** — Project creator, 1D DOM snowdrift physics engine, 360° Radial Effects Wheel & v2.0 winter sandbox

---

## License

MIT License. Copyright (c) 2026 [Wojciech Marusiak](https://www.wojcieh.net). Built with [Google Antigravity](https://antigravity.google) &amp; Gemini 4 Carbon.
