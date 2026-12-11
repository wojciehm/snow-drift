# `<snow-drift>`

<p align="center">
  <a href="https://www.npmjs.com/package/@wojcieh/snow-drift"><img src="https://img.shields.io/npm/v/%40wojcieh%2Fsnow-drift?style=for-the-badge&logo=npm&color=cb3837&cacheSeconds=300" alt="npm version" /></a>
  <a href="https://wojciehm.github.io/snow-drift/"><img src="https://img.shields.io/badge/Live_Playground-Interactive_Demo-38bdf8?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live Playground" /></a>
  <a href="https://github.com/wojciehm/snow-drift/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wojciehm/snow-drift/ci.yml?branch=main&style=for-the-badge&logo=github&label=Tests" alt="CI Tests" /></a>
  <a href="https://github.com/wojciehm/snow-drift/releases"><img src="https://img.shields.io/github/v/release/wojciehm/snow-drift?style=for-the-badge&logo=github&cacheSeconds=300" alt="GitHub Release" /></a>
  <img src="https://img.shields.io/badge/Size-43.8_KB_brotli-0284c7?style=for-the-badge" alt="43.8 KB brotli" />
  <img src="https://img.shields.io/badge/Dependencies-0-16a34a?style=for-the-badge" alt="Zero Dependencies" />
  <a href="https://antigravity.google"><img src="https://img.shields.io/badge/Built_with-Antigravity_%26_Gemini_4_Carbon-4f46e5?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Built with Google Antigravity and Gemini 4 Carbon" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wojciehm/snow-drift?style=for-the-badge" alt="MIT License" /></a>
</p>

`<snow-drift>` is a zero-dependency Web Component (`43.8 KB` brotli / `50.5 KB` gzip) that drops winter snowfall and 1D heightmap snowbanks onto real DOM elements. Cards, pills, circular avatars, and headline glyphs catch falling snow according to their actual CSS geometry, pile up until wind gusts trigger avalanches, and stay interactive without blocking clicks or links underneath.

One HTML tag works in Hugo, Astro, WordPress, Ghost, Vite, Next.js, React, Vue, Svelte, or plain HTML.

<p align="center">
  <a href="https://wojciehm.github.io/snow-drift/">
    <img src="assets/snow-drift-preview.webp?v=2" alt="snow-drift interactive demo showing the 360-degree radial effects wheel, icicles, smoking chimney, aurora, Santa sleigh convoy, and DOM snowbanks" width="100%" />
  </a>
</p>

<p align="center">
  <strong><a href="https://wojciehm.github.io/snow-drift/">Open the Live Playground</a></strong> · Running in production on <a href="https://www.wojcieh.net">wojcieh.net</a> and <a href="https://www.marusiak.pl">marusiak.pl</a>
</p>

---

## How It Works

Most snow scripts float sprites down a full-screen canvas and ignore the page. `<snow-drift>` measures matched DOM elements (`surfaces` and `text-surfaces`) inside `requestIdleCallback` and maintains a `5px`-bin 1D heightmap per surface:

- **Real CSS geometry:** Flat cards build smooth snowbanks, pill buttons taper at rounded corners, `border-radius: 50%` avatars get `sqrt(R² - x²)` circular snow caps that shed snow down steep flanks, and `text-surfaces` scans word ink baselines so snow settles along individual letters.
- **360-degree Radial Effects Wheel:** Visitors can open a 7-sector SVG wheel (`Snow`, `Ice`, `Thaw`, `Sky`, `Santa`, `World`, `Lab`) with 1-click presets (`Cozy`, `Wonderland`, `Arctic`, `Minimal`) and live `EN` / `PL` / `DE` language switching.
- **Ice, wind, and winter optics:** Cards grow dripping icicles (`icicles`) that shatter when touched or hit by a snowball. Wind gusts sculpt overhanging lips (`cornices`), aged snow glazes over (`crust`), and opt-in `thaw` melts drifts into steam. You can also turn on Northern Lights (`aurora`), corner fern frost (`frost`), warm light cones (`lights`), and dawn/dusk snow tinting (`almanac`).
- **Snowballs, birds, chimneys, and Santa:** Visitors can pack and throw parabolic snowballs (`snowballs`), startle bullfinches and blue tits perched on snowy cards (`birds`), add smoking brick chimneys (`chimneys`), and summon a `1..9` reindeer + `0..5` elf sleigh convoy (`santa`) that drops wrapped presents you can tap or hover to unwrap.
- **GPU storm shader and Web Audio:** Optional extras include a 1,200 to 2,400 crystal WebGL2 storm layer (`renderer="webgl"`), two-plane bokeh parallax (`parallax`), procedural Web Audio wind/crunch/chimes/sleigh bells (`audio`), mobile tilt wind (`gyro`), `sessionStorage` page continuity (`persist`), physical card sag under snow weight (`css-vars`), and a live wireframe HUD (`xray`).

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

Classic `<script defer>` via jsDelivr:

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

Omit `controls` to wire up your own header or sidebar buttons:
- `data-snow-drift-toggle` cycles `Normal -> Blizzard -> Light -> Off` and updates `[data-snow-drift-label]`.
- `data-snow-drift-wheel` opens the 360-degree Radial Effects Wheel anchored to that button.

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
| `lang` | `"auto"` | UI language (`"auto"`, `"en"`, `"pl"`, `"de"`, or custom locale via `SnowDriftElement.registerLocale`). `"auto"` checks `<html lang>` then `navigator.language`; visitors can switch live via `🌐` in the 360° Wheel. |
| `flake-style` | `"mixed"` | Snowflake sprites: `"mixed"`, `"crystals"`, `"soft"`, or `"dots"`. |
| `surfaces` | `""` | CSS selector for cards, pills, and avatars where snowdrifts build up. |
| `text-surfaces` | `""` | CSS selector for headings where snow settles along per-word glyph contours. |
| `controls` | *unset* | `"radial"` / `""` / `"true"` renders the Shadow DOM pill + 360° Wheel trigger; `"pill"` hides the wheel dial; `"false"` hides built-in controls. |
| `controls-position` | `"bottom-right"` | `"bottom-right"`, `"bottom-left"`, `"top-right"`, or `"top-left"`. |
| `floor` | `"true"` | Build a snowbank along the bottom edge of the viewport (`"true"` or `"false"`). |
| `bury` | `"blizzard"` | Floor cap failsafe: `"blizzard"` (only in Blizzard), `"always"`, or `"off"` (clamps floor snow to `~68px`). |
| `max-floor-height` | `"100vh"` | Ceiling for floor snowdrifts (`px`, `%`, or `vh`, e.g. `"50vh"`, `"64px"`). |
| `icicles` | `"false"` | Grow dripping icicles under DOM cards that snap on cursor sweep or snowball impact. |
| `thaw` | `"off"` | Melt drifts with rising steam wisps: `"off"`, `"cursor"` (warm pointer), or `"ambient"`. |
| `cornices` | `"false"` | Sculpt overhanging leeward snow lips on card edges during wind gusts. |
| `crust` | `"false"` | Age settled drifts into a specular ice glaze. |
| `frost` | `"false"` | Draw fractal fern frost in viewport corners that wipes clear under the pointer. |
| `lights` / `light-sources` | `"false"` | Draw warm light cones around `[data-snow-light]` elements and Santa's sleigh lantern. |
| `aurora` | `"false"` | Draw Northern Lights curtains and mid-air Diamond Dust glints. |
| `scroll-physics` | `"true"` | Apply scroll inertia to falling flakes and trigger avalanches on fast scroll jolts. |
| `snowballs` | `"false"` | Pack snowballs by dragging on snowbanks (or anywhere when enabled) and throw them across the page. |
| `gyro` / `haptics` | `"false"` | Steer wind by tilting a phone, shake to trigger avalanches, and fire short `navigator.vibrate` pulses. |
| `birds` | `"false"` | Spawn bullfinches and blue tits that perch on snowy cards and dart away from the cursor. |
| `chimneys` | `"false"` | Add smoking brick chimneys on `[data-snow-chimney]` (or a CSS selector) targeted by Santa's gifts. |
| `css-vars` | `"false"` | Sag compact cards downward under snow load (`translate`) and set `--snow-load` (`0..1`), `--snow-drift-px`, and `--snow-wind`. |
| `persist` | `"false"` | Save the floor snowbank and falling flakes in `sessionStorage` across page navigations. |
| `almanac` | `"false"` | Tint snowdrifts by local time of day (dawn, daylight, dusk, midnight). |
| `audio` | `"false"` | Synthesize wind gusts, snow crunch, chimes, a warm celesta *Jingle Bells* music-box, organic brass sleigh-bell jingles, reindeer hooves, and Rudolph defrost foley via the Web Audio API (no external audio files required). |
| `parallax` | `"false"` | Render two depth planes of out-of-focus bokeh snow orbs that shift on scroll and pointer movement. |
| `renderer` | `"2d"` | `"2d"` or `"webgl"` (adds 1,200 to 2,400 GPU 6-arm crystal sprites via WebGL2). |
| `xray` / `debug` | `"false"` | Draw heightmap stress bars, baseline curves, and a live FPS/engine HUD. |
| `santa` | *unset* | `"on"` (~28s), `"frequent"` (~11s), or `"off"`. |
| `santa-interval` | `"28"` | Seconds (`"0.6"`..`"3600"`) or `"nonstop"`, `"frequent"`, `"normal"`, `"rare"`, `"manual"`. |
| `santa-reindeer` | `"3"` | `1` to `9` reindeer led by Rudolph. |
| `santa-elves` | `"2"` | `0` to `5` elves (`>= 3` attaches a towed wooden toboggan). |
| `santa-speed` | `"1"` | `"0.2"`..`"25"` or `"chill"`, `"cozy"`, `"normal"`, `"fast"`, `"turbo"`, `"supersonic"`. |
| `santa-gifts` | `"normal"` | `"normal"`, `"rain"`, `"rare"`, or `"off"`. |
| `santa-defrost` | `"off"` | Rudolph's warm nose defrost mode: `"off"`, `"plow"` (thermal snowplow melting drifts from above), or `"tunnel"` (mole tunnel through buried snow with collapsing snow ceiling behind the sleigh). |
| `santa-audio-src` | `""` | Optional URL/path to a custom `.opus`, `.mp3`, or `.wav` Santa flyby recording (replaces the built-in *Jingle Bells* synth while Santa crosses the screen, with automatic stereo L→R panning, distance fade-in/out, and graceful fallback). |
| `santa-scale` / `santa-message` | `"1"` / `""` | Convoy scale (`0.45..2.2`) and speech callout text. |
| `theme` / `z-index` / `storage-key` | `"auto"` / `"9990"` | Theme mode, overlay `z-index`, and `localStorage` key (`"none"` disables storage). |
| `telemetry-endpoint` / `telemetry-gtag` | `""` / `"false"` | Optional cookie-free `sendBeacon` URL (see [`examples/cloudflare-winter-almanac/`](examples/cloudflare-winter-almanac/)) and GA4 `snow_drift_summary` event on page exit. |

### Optional Custom Santa Audio (`santa-audio-src`)

By default, enabling `audio` synthesizes a zero-asset winter soundscape (wind gusts, snow crunch, chimes, a warm celesta *Jingle Bells* music-box, organic brass sleigh-bell jingles, and soft hooves) with zero network requests.

If you want to drop in your own recorded sleigh bells or holiday jingle on a site (for example a 3–6 second loopable `.opus` or `.mp3` clip hosted under `/audio/` or `/static/audio/`):

```html
<snow-drift
  surfaces="article, .card"
  santa
  audio
  santa-audio-src="/audio/sleigh-bells.opus"
  controls="radial"
></snow-drift>
```

- **Lazy loading:** The file is fetched and decoded once via `fetch()` + `AudioContext.decodeAudioData()` only after `audio` is enabled and unlocked by a user interaction — zero bytes downloaded when audio is off.
- **Spatial playback:** `<snow-drift>` automatically loops/trims the sample to Santa's flight, smoothly fades volume in/out at screen edges, and pans stereo left-to-right (or right-to-left) with the sleigh.
- **Recommended file:** Mono or stereo `.opus` (or `.mp3`), 3–6 seconds, normalized to around `-14 LUFS`, ~20–45 KB, served from the same origin (or with `Access-Control-Allow-Origin` and matching `connect-src` CSP).
- **Automatic fallback:** If the file is missing, blocked by CSP, or still decoding, `<snow-drift>` seamlessly plays the built-in celesta *Jingle Bells* + sleigh-bell synth instead.

### Per-Element HTML Overrides

- `data-snow-shape="circle | pill | flat"`: Override automatic `border-radius` shape detection.
- `data-snow-max-height="16"`: Cap snowdrift height in CSS pixels on one element.
- `data-snow-no-sag`: Skip automatic vertical sag on this element when `css-vars` is enabled.
- `data-snow-chimney`: Attach a smoking brick chimney when `chimneys` is enabled.
- `data-snow-light` (optional `data-snow-light-color="251, 191, 36"`): Emit a warm light cone when `lights` is enabled.
- `data-snow-ignore`: Skip snow accumulation on a matched element.

---

## JavaScript API & Events

```js
const snow = document.querySelector("snow-drift");

// 360-degree Radial Effects Wheel, language, and presets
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

// Events: snow-drift:change, :lang, :avalanche, :santa, :gift, :stats
console.log(snow.stats); // { flakesLanded, giftsUnwrapped, snowballsThrown, ... }
snow.addEventListener("snow-drift:gift", (e) => {
  console.log("Gift:", e.detail.action, e.detail.x, e.detail.y);
});
```

---

## AI Coding Agents (`npx skills` & `llms.txt`)

`snow-drift` includes an agent skill ([`skills/snow-drift/SKILL.md`](skills/snow-drift/SKILL.md)) and [`llms.txt`](https://wojciehm.github.io/snow-drift/llms.txt):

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
npm run test:e2e
```

---

## Community & Contributing

Pull requests for physics tweaks, new winter effects, translations (`src/i18n.js`), and framework integration fixes are welcome. Every PR runs automated Node 20/22/24 build, bundle-sync, zero-dependency, and unit tests before review.

### Find a Bug, Fund Open Source

Spot a physics glitch, rendering edge case, or mobile quirk in `<snow-drift>`? Open a reproducible [Bug Report](https://github.com/wojciehm/snow-drift/issues/new?template=bug_report.yml) and include a link to an open-source project you care about. Once a month, I pick the best bug catch from the issue tracker and send a donation or GitHub Sponsorship to an open-source maintainer or project in your honor.

*(Known non-bug: mashing the present button until wrapped gifts rain out of an empty sky with no Santa in sight stays in on purpose.)*

- Contributing Guide & Architecture: [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Code of Conduct: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)
- Accessibility Statement: [`ACCESSIBILITY.md`](ACCESSIBILITY.md)
- Security Policy & Private Reporting: [`SECURITY.md`](SECURITY.md)
- Issues & Feature Proposals: [GitHub Issue Forms](https://github.com/wojciehm/snow-drift/issues/new/choose)

### Contributors

<p align="center">
  <a href="https://github.com/wojciehm/snow-drift/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=wojciehm/snow-drift" alt="snow-drift Contributors" />
  </a>
</p>

- [`@wojciehm`](https://github.com/wojciehm): Project author and maintainer

---

## License

MIT License. Copyright (c) 2026 [Wojciech Marusiak](https://www.wojcieh.net). Built with [Google Antigravity](https://antigravity.google) &amp; Gemini 4 Carbon.
