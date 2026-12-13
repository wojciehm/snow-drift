import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BIN_PX,
  MODES,
  MODE_CONFIGS,
  modeConfig,
  parseBorderRadiusPx,
  parseFloorHeightCap,
  classifySurfaceShape,
  ensureBinsArray,
  baseSurfaceY,
  sampleFloorSlope,
  sampleSurfaceSlope,
  slopeFactor,
  relaxRange,
  MAX_NEIGHBOR_SLOPE,
  depositOnSurface,
  depositBottom,
  findAvalanchePeak,
  shearAvalanche,
  applyScrollToSurface,
  isOccludedBySticky,
} from "../src/physics.js";

import {
  parseSantaSpeed,
  parseSantaInterval,
  normalizeSantaDefrost,
  getRudolphNoseCoords,
  getSleighTailX,
  createGiftObject,
  drawSantaGifts,
  createSantaFlight,
  rescheduleFlightGifts,
  stepSantaFlight,
  stepSantaDust,
} from "../src/santa.js";
import {
  SUPPORTED_LANGS,
  normalizeLangCode,
  registerLocale,
  resolveSnowLang,
  getLocaleDict,
  formatChipLabel,
} from "../src/i18n.js";
import {
  FLAKE_STYLES,
  normalizeFlakeStyle,
  pickFlakeKind,
} from "../src/flakes.js";
import {
  ensureElementIcicles,
  stepSurfaceCornicesAndCrust,
  stepIceAndThaw,
  shatterIciclesNear,
} from "../src/ice.js";
import { computeAlmanacPalette } from "../src/atmosphere.js";
import {
  isInteractiveTarget,
  SnowballManager,
  WinterBirdFlock,
} from "../src/world.js";
import { parseRgbLuminance } from "../src/snow-drift.js";
import { WinterAudioSynth } from "../src/audio.js";
import almanacWorker from "../examples/cloudflare-winter-almanac/worker.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

test("SSR safety: ESM and CJS bundles import cleanly in Node without DOM globals", async () => {
  const esmMod = await import("../dist/snow-drift.js");
  assert.equal(typeof esmMod.SnowDriftElement, "function");
  assert.equal(typeof esmMod.defineSnowDrift, "function");
  assert.deepEqual(esmMod.MODES, ["normal", "blizzard", "light", "off"]);

  const cjsMod = require("../dist/snow-drift.cjs");
  assert.equal(typeof cjsMod.SnowDriftElement, "function");
  assert.equal(typeof cjsMod.defineSnowDrift, "function");
  assert.equal(cjsMod.BIN_PX, 5);
});

test("parseBorderRadiusPx and parseFloorHeightCap handle px, percentages, vh, and failsafe mode", () => {
  assert.equal(parseBorderRadiusPx("50%", 80), 40);
  assert.equal(parseBorderRadiusPx("9999px", 80), 9999);
  assert.equal(parseBorderRadiusPx("24px 12px", 200), 24);
  assert.equal(parseBorderRadiusPx("0px", 100), 0);
  assert.equal(parseBorderRadiusPx("", 100), 0);

  // Failsafe buryActive=false clamps to ~68px even if max-floor-height is 80vh
  assert.ok(parseFloorHeightCap("80vh", 1000, false) <= 68);
  assert.equal(parseFloorHeightCap("40px", 1000, false), 40);
  // buryActive=true honors vh, %, and px up to viewportH
  assert.equal(parseFloorHeightCap("50vh", 1000, true), 500);
  assert.equal(parseFloorHeightCap("25%", 800, true), 200);
  assert.equal(parseFloorHeightCap("100vh", 900, true), 900);
  assert.equal(parseFloorHeightCap("", 900, true), 900);
});

test("classifySurfaceShape distinguishes circles, pills, flat cards, and explicit overrides", () => {
  assert.equal(classifySurfaceShape(88, 88, 44, 44), "circle");
  assert.equal(classifySurfaceShape(96, 92, 9999, 9999), "circle");
  assert.equal(classifySurfaceShape(180, 42, 999, 999), "pill");
  assert.equal(classifySurfaceShape(420, 220, 12, 12), "flat");
  assert.equal(classifySurfaceShape(300, 120, 8, 8, "circle"), "circle");
});

test("Circular surface geometry computes true upper arc and edge slope taper", () => {
  const radius = 50;
  const bins = ensureBinsArray(null, radius * 2, BIN_PX);
  const surf = {
    shape: "circle",
    top: 100,
    left: 40,
    radius,
    maxH: 16,
    bins,
    minBin: 2,
    maxBin: bins.length - 3,
  };

  const centerBin = Math.round(radius / BIN_PX); // xRel = 0 (12 o'clock)
  const flankBin = 2; // near left flank

  const yTop = baseSurfaceY(surf, centerBin, BIN_PX);
  const yFlank = baseSurfaceY(surf, flankBin, BIN_PX);
  assert.ok(Math.abs(yTop - 101.5) < 0.01, `Expected ~101.5 at apex, got ${yTop}`);
  assert.ok(yFlank > yTop + 18, `Expected circular arc to drop on flank (${yFlank} vs ${yTop})`);

  const sfCenter = slopeFactor(surf, centerBin, BIN_PX);
  const sfFlank = slopeFactor(surf, flankBin, BIN_PX);
  assert.equal(sfCenter, 1);
  assert.ok(sfFlank < 0.45, `Expected steep flank to have low retention, got ${sfFlank}`);
});

test("Glyph-contour text surface follows per-bin ink baseline profile", () => {
  const baseProfile = new Float32Array([8, 8, 2, 2, 10, 10]);
  const surf = {
    shape: "text",
    top: 200,
    left: 50,
    baseProfile,
    bins: new Float32Array(6),
    minBin: 1,
    maxBin: 4,
  };

  assert.equal(baseSurfaceY(surf, 1, BIN_PX), 208.5);
  assert.equal(baseSurfaceY(surf, 2, BIN_PX), 202.5);
  assert.equal(baseSurfaceY(surf, 4, BIN_PX), 210.5);
});

test("ensureBinsArray preserves accumulated snow across responsive width changes", () => {
  const initial = ensureBinsArray(null, 200, BIN_PX);
  for (let i = 4; i < initial.length - 4; i++) initial[i] = 12;

  const resized = ensureBinsArray(initial, 320, BIN_PX);
  assert.ok(resized.length > initial.length);
  const midVal = resized[Math.floor(resized.length / 2)];
  assert.equal(midVal, 12);
});

test("depositOnSurface and depositBottom build smooth capped mounds without NaN", () => {
  const bins = ensureBinsArray(null, 240, BIN_PX);
  const surf = {
    shape: "flat",
    top: 150,
    left: 20,
    radius: 0,
    maxH: 20,
    bins,
    minBin: 2,
    maxBin: bins.length - 3,
  };

  for (let i = 0; i < 60; i++) {
    depositOnSurface(surf, 24, 2.5, modeConfig("blizzard").depositMult, BIN_PX);
  }

  for (let i = 0; i < bins.length; i++) {
    assert.ok(Number.isFinite(bins[i]) && bins[i] >= 0);
    assert.ok(bins[i] <= surf.maxH * 1.09);
  }
  assert.ok(bins[24] > 14, "Expected substantial snow mound around impact bin");
  assert.ok(bins[24] > bins[10], "Expected mound peak to exceed distant bins");

  const floor = ensureBinsArray(null, 300, BIN_PX);
  for (let i = 0; i < 20; i++) {
    depositBottom(floor, 30, 2.2, 48, 1.0);
  }
  assert.ok(floor[30] > 4);
});

test("Avalanche detection responds to wind gusts and shears overloaded snow slabs", () => {
  const bins = ensureBinsArray(null, 220, BIN_PX);
  const surf = {
    shape: "flat",
    top: 120,
    left: 40,
    radius: 0,
    maxH: 20,
    bins,
    minBin: 2,
    maxBin: bins.length - 3,
  };

  // At 17.4px (87% of maxH), calm air (0.93 threshold = 18.6px) stays stable,
  // while a strong wind gust (0.84 threshold = 16.8px) triggers an avalanche!
  for (let b = 12; b <= 24; b++) bins[b] = 17.4;

  assert.equal(findAvalanchePeak(surf, 0.1, BIN_PX), null);
  const gustHit = findAvalanchePeak(surf, 2.1, BIN_PX);
  assert.ok(gustHit !== null, "Strong wind gust should destabilize near-capacity drift");
  assert.ok(gustHit.ratio >= 1.0);

  const beforePeak = bins[gustHit.peakIdx];
  const chunks = shearAvalanche(surf, gustHit.peakIdx, 2.1, BIN_PX, 60, () => 0.5);
  assert.ok(chunks.length > 0, "Avalanche should emit falling snow chunks");
  assert.ok(bins[gustHit.peakIdx] < beforePeak * 0.5, "Peak height should drop after shear");
});

test("relaxRange smooths narrow spikes symmetrically without left/right directional bias", () => {
  const n = 41;
  const arr = new Float32Array(n);
  arr[20] = 90; // sharp narrow spike in the middle

  for (let p = 0; p < 30; p++) {
    relaxRange(arr, 0, n - 1, 500);
  }

  assert.ok(arr[20] < 35, `Expected spike to slump horizontally, got ${arr[20]}`);
  // Symmetry check around bin 20
  assert.ok(
    Math.abs(arr[15] - arr[25]) < 0.25,
    `Expected symmetric relaxation (${arr[15]} vs ${arr[25]})`
  );
  for (let i = 0; i < n - 1; i++) {
    assert.ok(
      Math.abs(arr[i] - arr[i + 1]) <= MAX_NEIGHBOR_SLOPE + 0.05,
      `Neighbor slope exceeded angle of repose at bin ${i}`
    );
  }
});

test("Santa sleigh convoy spawns valid trajectories, gallops across viewport, and trails stardust", () => {
  assert.equal(parseSantaSpeed("chill"), 0.4);
  assert.equal(parseSantaSpeed("turbo"), 6.5);
  assert.equal(parseSantaSpeed("supersonic"), 16);
  assert.equal(parseSantaSpeed("2.25"), 2.25);
  assert.equal(parseSantaSpeed("99"), 25);
  assert.equal(parseSantaSpeed("0.01"), 0.2);

  assert.equal(parseSantaInterval("nonstop"), 0.6);
  assert.equal(parseSantaInterval("rare"), 60);
  assert.equal(parseSantaInterval("manual"), 0);
  assert.equal(parseSantaInterval("15"), 15);

  assert.equal(normalizeFlakeStyle("CRYSTALS"), "crystals");
  assert.equal(normalizeFlakeStyle("unknown"), "mixed");
  assert.ok(FLAKE_STYLES.includes("mixed"));
  assert.equal(pickFlakeKind("dots", 3.0, () => 0.1), "dot");
  assert.equal(pickFlakeKind("crystals", 3.0, () => 0.2), "stellar");

  const dust = [];
  const gifts = [];
  const flight = createSantaFlight(
    1280,
    720,
    { reindeer: 6, elves: 4, direction: "right", speed: 1.4, scale: 1.2, gifts: "rain", message: "Ho ho ho!" },
    () => 0.5
  );

  assert.equal(flight.dir, 1);
  assert.equal(flight.reindeer, 6);
  assert.equal(flight.elves, 4);
  assert.ok(flight.x < 0, "Rightward flight starts offscreen left");

  let steps = 0;
  while (stepSantaFlight(flight, dust, 200, () => 0.5, gifts, 28) && steps < 2000) {
    steps++;
  }
  assert.ok(flight.done, "Flight completes once past opposite edge");
  assert.ok(steps > 50 && steps < 1500);
  assert.ok(dust.length > 0, "Flight emits magic stardust trail");
  assert.ok(gifts.length >= 7, `Expected rain mode to drop >= 7 gifts, got ${gifts.length}`);

  const initialDust = dust.length;
  for (let i = 0; i < 120; i++) stepSantaDust(dust, 0.5);
  assert.ok(dust.length < initialDust, "Stardust particles fade and clean up");
});

test("v2.0.0 Ice, Cornices, Crust, and Thaw physics grow icicles, calve cornices, and melt snow", () => {
  const el = {};
  const bins = ensureBinsArray(null, 240, BIN_PX);
  for (let i = 3; i < bins.length - 3; i++) bins[i] = 10;

  const surf = {
    el,
    shape: "flat",
    left: 40,
    right: 280,
    top: 120,
    bottom: 200,
    width: 240,
    maxH: 24,
    bins,
    minBin: 2,
    maxBin: bins.length - 3,
    crust: 0,
    corniceL: 0,
    corniceR: 0,
  };

  const icicles = ensureElementIcicles(el, 240);
  assert.ok(icicles.length >= 4);

  const chunks = [];
  for (let t = 0; t < 120; t++) {
    stepSurfaceCornicesAndCrust([surf], 2.2, true, true, "off", chunks, 100);
  }
  assert.ok(surf.crust > 0.1, "Snowpack crust strengthens over time");
  assert.ok(surf.corniceR > 2.0, "Leeward right cornice overhangs in positive wind");

  const shards = [];
  const drips = [];
  const steam = [];
  const floor = ensureBinsArray(null, 400, BIN_PX);
  floor.fill(18);

  for (let t = 0; t < 160; t++) {
    stepIceAndThaw({
      surfaces: [surf],
      bottomBins: floor,
      maxBottomH: 200,
      viewportW: 400,
      viewportH: 500,
      iciclesOn: true,
      thawMode: "off",
      mouseX: -999,
      mouseY: -999,
      shards,
      drips,
      steam,
    });
  }
  assert.ok(icicles[0].len > 4, "Icicles grow beneath snow-covered cards");

  const broken = shatterIciclesNear([surf], surf.left + 240 * icicles[0].frac, 202, 24, shards);
  assert.ok(broken >= 1 && shards.length >= 1, "Shattering icicles spawns falling ice shards");

  const beforeFloor = floor[20];
  for (let t = 0; t < 30; t++) {
    stepIceAndThaw({
      surfaces: [surf],
      bottomBins: floor,
      maxBottomH: 200,
      viewportW: 400,
      viewportH: 500,
      iciclesOn: true,
      thawMode: "cursor",
      mouseX: 20 * BIN_PX,
      mouseY: 500 - floor[20],
      shards,
      drips,
      steam,
    });
  }
  assert.ok(floor[20] < beforeFloor - 4, "Warm cursor melts snowbank locally");
});

test("v2.0.0 Almanac solar palette, Snowball packing/splatter, and Bird startle work deterministically", () => {
  assert.equal(computeAlmanacPalette(true, false).phase, "default");
  assert.equal(
    computeAlmanacPalette(true, true, new Date("2026-12-07T07:30:00")).phase,
    "dawn"
  );
  assert.equal(
    computeAlmanacPalette(true, true, new Date("2026-12-07T16:15:00")).phase,
    "dusk"
  );
  assert.equal(
    computeAlmanacPalette(true, true, new Date("2026-12-07T23:30:00")).phase,
    "midnight"
  );

  // Interactive target guard prevents hijacking buttons/links
  const fakeBtn = { closest: (sel) => (sel.includes("button") ? {} : null) };
  assert.equal(isInteractiveTarget(fakeBtn), true);
  assert.equal(isInteractiveTarget(null), false);

  const floor = ensureBinsArray(null, 1000, BIN_PX);
  floor.fill(24);
  const sb = new SnowballManager();
  // Works even when clicking mid-screen (y=220, away from snowbanks!)
  const started = sb.tryStartPack(300, 220, null, false, [], floor, 500);
  assert.equal(started, true, "Packs snowball anywhere when snowballs mode is active");
  sb.movePack(520, 180);
  const ball = sb.releasePack(1000, 500, floor);
  assert.ok(ball && sb.balls.length === 1);

  const chunks = [];
  for (let t = 0; t < 120 && sb.balls.length > 0; t++) {
    sb.step({
      surfaces: [],
      bottomBins: floor,
      maxBottomH: 200,
      viewportW: 1000,
      viewportH: 500,
      windCurrent: 0,
      chunks,
      shards: [],
    });
  }
  assert.equal(sb.balls.length, 0, "Thrown snowball reaches target and splatters");
  assert.ok(chunks.length > 0, "Snowball splatter emits spray chunks");
  assert.ok(sb.splats.length === 1, "Leaves a temporary snow splat decal at impact");

  const flock = new WinterBirdFlock();
  const cardA = { el: { id: "a" }, shape: "flat", left: 80, top: 140, width: 240 };
  const cardB = { el: { id: "b" }, shape: "flat", left: 720, top: 340, width: 260 };
  flock.birds.push({
    state: "perched",
    surfaceEl: cardA.el,
    x: 150,
    y: 120,
    vx: 0,
    vy: 0,
    dir: 1,
    wingPhase: 0,
    spooks: 0,
  });
  // Relocates to far cardB on first spook, and instant direct cursor hit (150, 120)
  // immediately dashes the bird outside the 52px uncatchable bubble!
  flock.startleNear(150, 120, 140, [cardA, cardB], 1280, 720);
  assert.equal(flock.birds[0].state, "relocating");
  assert.equal(flock.birds[0].surfaceEl, cardB.el);
  assert.ok(
    Math.hypot(flock.birds[0].x - 150, flock.birds[0].y - 120) >= 52,
    "Bird dashes outside cursor catch radius even on direct hit"
  );
});

test("v2.0.1 Sticky toolbar scroll tracking & occlusion prevent detached floating snowbanks", () => {
  // Simulates .control-dock (`position: sticky; top: 16px`) starting at y=260..360
  const stickyBar = {
    el: { id: "control-dock" },
    shape: "flat",
    isSticky: true,
    elTop: 260,
    top: 260,
    bottom: 360,
    left: 100,
    right: 900,
    width: 800,
  };

  // Phase 1: Scroll down 100px (not yet stuck -> liveRect.top moves from 260 to 160)
  const dy1 = applyScrollToSurface(stickyBar, 100, { top: 160, left: 100, right: 900 });
  assert.equal(dy1, 100);
  assert.equal(stickyBar.top, 160);
  assert.equal(stickyBar.bottom, 260);

  // Phase 2: Scroll down 200px -> element clamps at sticky top: 16px (moves 144px, zero overshoot!)
  const dy2 = applyScrollToSurface(stickyBar, 200, { top: 16, left: 100, right: 900 });
  assert.equal(dy2, 144);
  assert.equal(stickyBar.top, 16);
  assert.equal(stickyBar.bottom, 116);

  // Phase 3: Scroll down another 150px while pinned at 16px -> stays rock-solid at 16px
  const dy3 = applyScrollToSurface(stickyBar, 150, { top: 16, left: 100, right: 900 });
  assert.equal(dy3, 0);
  assert.equal(stickyBar.top, 16);

  // Phase 4: Scroll all the way back to top (-450px) -> unpins smoothly back to y=260!
  const dy4 = applyScrollToSurface(stickyBar, -450, { top: 260, left: 100, right: 900 });
  assert.equal(dy4, -244);
  assert.equal(stickyBar.top, 260);
  assert.equal(stickyBar.bottom, 360);

  // Occlusion check when stickyBar is pinned at top=16..116
  stickyBar.top = 16;
  stickyBar.bottom = 116;
  const lowerCard = { el: { id: "card-1" }, isSticky: false };
  assert.equal(isOccludedBySticky(400, 60, lowerCard, [stickyBar]), true);
  assert.equal(isOccludedBySticky(400, 150, lowerCard, [stickyBar]), false);
  assert.equal(isOccludedBySticky(400, 16, stickyBar, [stickyBar]), false);
});

test("v2.0.8 CSS Color 4 oklch/oklab/lab luminance & [data-snow-drift-wheel] snowball guard", () => {
  // oklch white (Tailwind v4 light background) must evaluate as bright (> 200), not null/dark
  const oklchWhite = parseRgbLuminance("oklch(0.984 0.003 247.858)");
  assert.ok(oklchWhite !== null && oklchWhite > 220, `Expected bright oklch, got ${oklchWhite}`);

  // oklch dark slate must evaluate as dark (< 60)
  const oklchDark = parseRgbLuminance("oklch(0.208 0.042 265.755)");
  assert.ok(oklchDark !== null && oklchDark < 40, `Expected dark oklch, got ${oklchDark}`);

  // CIE lab & standard rgba
  assert.ok(parseRgbLuminance("lab(96% 0 0)") > 220);
  assert.equal(parseRgbLuminance("oklch(0.98 0.01 240 / 0.05)"), null);
  assert.equal(parseRgbLuminance("transparent"), null);

  // [data-snow-drift-wheel] and [data-snow-drift-toggle] on plain <div> must block snowball packing
  const divWheel = {
    closest: (sel) => (sel.includes("[data-snow-drift-wheel]") ? {} : null),
  };
  const divToggle = {
    closest: (sel) => (sel.includes("[data-snow-drift-toggle]") ? {} : null),
  };
  assert.equal(isInteractiveTarget(divWheel), true);
  assert.equal(isInteractiveTarget(divToggle), true);
});

test("v2.1.0 Multi-language i18n (EN/PL/DE + registerLocale) & mid-flight gift rescheduling", () => {
  assert.deepEqual(SUPPORTED_LANGS.slice(0, 3), ["en", "pl", "de"]);
  assert.equal(resolveSnowLang({ attrLang: "pl-PL", docLang: "en" }), "pl");
  assert.equal(resolveSnowLang({ attrLang: "auto", docLang: "pl", navLang: "en-US" }), "pl");
  assert.equal(resolveSnowLang({ attrLang: "", docLang: "", navLang: "de-DE" }), "de");
  assert.equal(resolveSnowLang({ savedLang: "de", attrLang: "pl", docLang: "en" }), "de");
  assert.equal(resolveSnowLang({ attrLang: "unknown", docLang: "xx" }), "en");

  const pl = getLocaleDict("pl");
  assert.equal(pl.modeLabel.light, "Śnieg: Lekki");
  assert.equal(pl.modeLabel.normal, "Śnieg: Normalny");
  assert.equal(pl.chips["thaw-off"], "Odwilż: Wyłączona");
  assert.equal(pl.chips["drop-gifts"], "Zrzuć prezenty! 🎁");
  assert.equal(formatChipLabel("pl", "santa-gifts", pl.giftVals.rain), "Prezenty: deszcz");

  const de = getLocaleDict("de");
  assert.equal(de.modeLabel.light, "Schnee: Leicht");
  assert.equal(de.chips["drop-gifts"], "Geschenke abwerfen! 🎁");

  assert.equal(
    registerLocale("es", { modeLabel: { normal: "Nieve: Normal" } }),
    true
  );
  assert.equal(getLocaleDict("es-ES").modeLabel.normal, "Nieve: Normal");
  assert.equal(getLocaleDict("es").modeLabel.blizzard, "Snow: Blizzard");

  // Mid-flight gift rescheduling
  const flight = createSantaFlight(1280, 720, { direction: "right", gifts: "off" }, () => 0.4);
  flight.x = 300;
  assert.equal(flight.dropXs.length, 0);
  rescheduleFlightGifts(flight, "rain", () => 0.4);
  assert.ok(flight.dropXs.length >= 4, `Expected remaining rain drops, got ${flight.dropXs.length}`);
  assert.ok(flight.dropXs[0] > 270, "Scheduled drops lie ahead of current sleigh position");
  rescheduleFlightGifts(flight, "off");
  assert.equal(flight.dropXs.length, 0);
});

test("Dist artifacts exist and minified bundle stays under 58 KB gzip budget", async () => {
  const esmMod = await import("../dist/snow-drift.js");
  assert.ok(
    esmMod.SnowDriftElement.observedAttributes.includes("icicles") &&
      esmMod.SnowDriftElement.observedAttributes.includes("xray") &&
      esmMod.SnowDriftElement.observedAttributes.includes("snowballs") &&
      esmMod.SnowDriftElement.observedAttributes.includes("lang") &&
      esmMod.SnowDriftElement.observedAttributes.includes("santa-defrost") &&
      esmMod.SnowDriftElement.observedAttributes.includes("santa-audio-src") &&
      esmMod.SnowDriftElement.observedAttributes.includes("telemetry-endpoint") &&
      esmMod.SnowDriftElement.observedAttributes.includes("telemetry-gtag"),
    "All attributes including santa-defrost are registered on SnowDriftElement"
  );
  assert.equal(typeof esmMod.SnowDriftElement.registerLocale, "function");

  for (const rel of [
    "dist/snow-drift.js",
    "dist/snow-drift.cjs",
    "dist/snow-drift.min.js",
    "dist/snow-drift.d.ts",
    "demo/snow-drift.min.js",
  ]) {
    const p = resolve(root, rel);
    assert.ok(existsSync(p), `Missing build output: ${rel}`);
  }

  const minBytes = readFileSync(resolve(root, "dist/snow-drift.min.js"));
  const gzBytes = gzipSync(minBytes, { level: 9 });
  assert.ok(
    gzBytes.length < 58 * 1024,
    `Expected gzipped bundle < 58 KB, got ${gzBytes.length} bytes`
  );
});

test("Audit regressions: Object.prototype safety, partial registerLocale, parseRgbLuminance reset, Snowball cancelPack, and audio.destroy", () => {
  assert.equal(normalizeLangCode("constructor"), "");
  assert.equal(normalizeLangCode("toString"), "");
  assert.equal(resolveSnowLang({ attrLang: "constructor", docLang: "toString" }), "en");
  assert.equal(getLocaleDict("constructor"), getLocaleDict("en"));
  assert.equal(registerLocale("__proto__", { modeLabel: { normal: "Bad" } }), false);
  assert.equal(registerLocale("constructor", { modeLabel: { normal: "Bad" } }), false);
  assert.equal(registerLocale("prototype", { modeLabel: { normal: "Bad" } }), false);
  assert.equal(parseSantaSpeed("constructor", 1.5), 1.5);
  assert.equal(parseSantaSpeed("toString", 2), 2);
  assert.equal(parseSantaInterval("constructor", 24), 24);
  assert.equal(modeConfig("constructor"), MODE_CONFIGS.normal);

  const origPlNormal = getLocaleDict("pl").modeLabel.normal;
  try {
    assert.equal(registerLocale("pl", { modeLabel: { normal: "Śnieg: Własny" } }), true);
    const plAfter = getLocaleDict("pl");
    assert.equal(plAfter.modeLabel.normal, "Śnieg: Własny");
    assert.equal(plAfter.modeLabel.light, "Śnieg: Lekki");
    assert.equal(plAfter.chips["drop-gifts"], "Zrzuć prezenty! 🎁");
  } finally {
    registerLocale("pl", { modeLabel: { normal: origPlNormal } });
  }

  const origDocument = globalThis.document;
  try {
    let curFill = "rgba(0, 0, 0, 0)";
    const fakeCtx = {
      clearRect() {},
      fillRect() {},
      get fillStyle() {
        return curFill;
      },
      set fillStyle(val) {
        if (val === "rgba(0, 0, 0, 0)" || val === "color(display-p3 1 1 1)") {
          curFill = val;
        }
      },
      getImageData() {
        return {
          data:
            curFill === "color(display-p3 1 1 1)"
              ? new Uint8ClampedArray([255, 255, 255, 255])
              : new Uint8ClampedArray([0, 0, 0, 0]),
        };
      },
    };
    globalThis.document = {
      createElement() {
        return { width: 0, height: 0, getContext: () => fakeCtx };
      },
    };
    assert.equal(Math.round(parseRgbLuminance("color(display-p3 1 1 1)")), 255);
    assert.equal(parseRgbLuminance("not-a-valid-css-color"), null);
  } finally {
    if (origDocument === undefined) delete globalThis.document;
    else globalThis.document = origDocument;
  }

  const sb = new SnowballManager();
  assert.equal(sb.tryStartPack(100, 100, null, false, [], new Float32Array(40), 720), true);
  assert.equal(sb.dragged, false);
  assert.equal(sb.movePack(102, 102), false);
  assert.equal(sb.dragged, false);
  assert.equal(sb.movePack(120, 100), true);
  assert.equal(sb.dragged, true);
  sb.cancelPack();
  assert.equal(sb.packing, null);
  assert.equal(sb.dragged, false);
  assert.equal(sb.balls.length, 0);

  const audio = new WinterAudioSynth();
  let closed = false;
  audio.ctx = { close() { closed = true; } };
  audio.noiseBuf = {};
  audio.windGain = {};
  audio.windFilter = {};
  audio.lastCrunchTime = 14.5;
  audio.lastChirpTime = 9.2;
  audio.destroy();
  assert.equal(closed, true);
  assert.equal(audio.ctx, null);
  assert.equal(audio.lastCrunchTime, 0);
  assert.equal(audio.lastChirpTime, 0);
});

test("Cloudflare Winter Almanac worker validates CORS, body limits, JSON object shape, routing, and canonical cache keys", async () => {
  const origCaches = globalThis.caches;
  const cacheStore = new Map();
  let batchCalls = 0;
  let shouldFailDb = false;

  const mockEnv = {
    DB: {
      prepare(sql) {
        return {
          sql,
          args: [],
          bind(...args) {
            this.args = args;
            return this;
          },
        };
      },
      async batch(stmts) {
        batchCalls++;
        if (shouldFailDb) throw new Error("D1 down");
        if (stmts[0].sql.startsWith("SELECT")) {
          return [
            {
              results: [
                {
                  site: "wojcieh.net",
                  pageviews: 10,
                  active_views: 8,
                  active_seconds: 120,
                  flakes_landed: 400,
                  gifts_dropped: 4,
                  gifts_unwrapped: 3,
                  snowballs_thrown: 2,
                  santa_hits: 1,
                  santa_flights: 2,
                  birds_spooked: 1,
                  avalanches: 1,
                  icicles_shattered: 2,
                  wheel_opens: 3,
                },
              ],
            },
            { results: [{ site: "wojcieh.net", day: "2026-12-11", pageviews: 10 }] },
          ];
        }
        return [{ success: true }, { success: true }];
      },
    },
  };

  const pending = [];
  const mockCtx = {
    waitUntil(p) {
      pending.push(p);
    },
  };

  globalThis.caches = {
    default: {
      async match(req) {
        const hit = cacheStore.get(req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req, resp) {
        cacheStore.set(req.url, resp.clone());
      },
    },
  };

  try {
    const noOriginPost = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac", {
        method: "POST",
        body: JSON.stringify({ pageviews: 1 }),
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(noOriginPost.status, 403);
    assert.equal(noOriginPost.headers.get("Access-Control-Allow-Origin"), null);

    const evilPost = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac", {
        method: "POST",
        headers: { Origin: "https://evil.example" },
        body: JSON.stringify({ pageviews: 1 }),
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(evilPost.status, 403);
    assert.equal(evilPost.headers.get("Access-Control-Allow-Origin"), null);

    for (const badBody of ["null", "[]", '"hello"']) {
      const badJson = await almanacWorker.fetch(
        new Request("https://almanac.example/api/winter-almanac", {
          method: "POST",
          headers: { Origin: "https://wojcieh.net" },
          body: badBody,
        }),
        mockEnv,
        mockCtx
      );
      assert.equal(badJson.status, 400);
    }

    const hugeStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("x".repeat(5000)));
        controller.close();
      },
    });
    const tooLarge = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac", {
        method: "POST",
        headers: { Origin: "https://wojcieh.net" },
        body: hugeStream,
        duplex: "half",
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(tooLarge.status, 413);

    const okPost = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac", {
        method: "POST",
        headers: { Origin: "https://wojcieh.net", "CF-Connecting-IP": "198.51.100.1" },
        body: JSON.stringify({ pageviews: 1, flakesLanded: 42 }),
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(okPost.status, 204);
    assert.equal(okPost.headers.get("Access-Control-Allow-Origin"), "https://wojcieh.net");
    await Promise.all(pending.splice(0));
    assert.equal(batchCalls, 1);

    const notFound = await almanacWorker.fetch(
      new Request("https://almanac.example/other", { method: "GET" }),
      mockEnv,
      mockCtx
    );
    assert.equal(notFound.status, 404);

    const badSite = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac?site=evil.example", { method: "GET" }),
      mockEnv,
      mockCtx
    );
    assert.equal(badSite.status, 400);

    batchCalls = 0;
    const get1 = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac?site=wojcieh.net&cb=111", {
        method: "GET",
        headers: { Origin: "https://wojcieh.net" },
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(get1.status, 200);
    assert.equal(get1.headers.get("Access-Control-Allow-Origin"), "https://wojcieh.net");
    await Promise.all(pending.splice(0));
    assert.equal(batchCalls, 1);
    assert.equal(cacheStore.has("https://almanac.example/api/winter-almanac?site=wojcieh.net"), true);

    const get2 = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac?site=wojcieh.net&cb=999", {
        method: "GET",
        headers: { Origin: "https://evil.example" },
      }),
      mockEnv,
      mockCtx
    );
    assert.equal(get2.status, 200);
    assert.equal(get2.headers.get("Access-Control-Allow-Origin"), null);
    assert.equal(batchCalls, 1);

    cacheStore.clear();
    shouldFailDb = true;
    const dbErr = await almanacWorker.fetch(
      new Request("https://almanac.example/api/winter-almanac", { method: "GET" }),
      mockEnv,
      mockCtx
    );
    assert.equal(dbErr.status, 503);
  } finally {
    if (origCaches === undefined) delete globalThis.caches;
    else globalThis.caches = origCaches;
  }
});

test("Gift slope physics, buried-snow bird avoidance, and Rudolph defrost modes (plow & mole tunnel)", () => {
  // 1. Floor & surface slope sampling (positive slope = slopes downward to the right)
  const floorBins = new Float32Array(20);
  for (let i = 0; i < 20; i++) floorBins[i] = 60 - i * 2;
  const rightSlope = sampleFloorSlope(floorBins, 10, BIN_PX);
  assert.ok(rightSlope > 0.35, `Expected positive right-downward slope, got ${rightSlope}`);

  const circleSurf = {
    shape: "circle",
    top: 100,
    radius: 50,
    minBin: 0,
    maxBin: 20,
    bins: new Float32Array(21),
  };
  assert.ok(sampleSurfaceSlope(circleSurf, 4, BIN_PX) < -0.1, "Left flank of circle slopes left");
  assert.ok(sampleSurfaceSlope(circleSurf, 16, BIN_PX) > 0.1, "Right flank of circle slopes right");

  // 2. Rudolph defrost normalization & nose/tail geometry
  assert.equal(normalizeSantaDefrost(null), "off");
  assert.equal(normalizeSantaDefrost("plow"), "plow");
  assert.equal(normalizeSantaDefrost("heat"), "plow");
  assert.equal(normalizeSantaDefrost("tunnel"), "tunnel");
  assert.equal(normalizeSantaDefrost("kret"), "tunnel");
  assert.equal(normalizeSantaDefrost("constructor"), "off");

  const skyFlight = createSantaFlight(
    1280,
    720,
    { direction: "right", defrost: "off", maxFloorSnow: 500, reindeer: 4, elves: 3 },
    () => 0.5
  );
  assert.ok(skyFlight.baseY <= 720 - 500 - 40, `Expected off-defrost flight above snow, got y=${skyFlight.baseY}`);
  assert.equal(skyFlight.drawOverFloor, false);

  const tunnelFlight = createSantaFlight(
    1280,
    720,
    { direction: "right", defrost: "tunnel", maxFloorSnow: 600, reindeer: 4, elves: 3 },
    () => 0.5
  );
  assert.ok(tunnelFlight.baseY > 720 - 600 + 30, `Expected tunnel flight inside snowbank, got y=${tunnelFlight.baseY}`);
  assert.equal(tunnelFlight.drawOverFloor, true);

  const nose = getRudolphNoseCoords(tunnelFlight);
  const tailX = getSleighTailX(tunnelFlight);
  assert.ok(nose && nose.x > tunnelFlight.x, "Rightbound Rudolph nose leads sleigh");
  assert.ok(tailX < tunnelFlight.x - 80, "Towed toboggan tail trails sleigh");

  // 3. WinterBirdFlock refuses buried cards and evacuates when snow overtakes perched bird
  const flock = new WinterBirdFlock();
  const buriedBins = new Float32Array(260).fill(680); // 680px of snow on 720px viewport
  const card = {
    el: { id: "buried-card" },
    shape: "flat",
    left: 200,
    right: 500,
    width: 300,
    top: 320,
    minBin: 0,
    maxBin: 60,
    bins: new Float32Array(61),
  };
  flock.nextSpawnTimer = 1;
  flock.step(true, [card], 1280, 720, -999, -999, null, [], null, buriedBins);
  assert.equal(flock.birds.length, 0, "No birds spawn when all cards are buried under snow");

  // Perched bird flees upward when rising snow reaches its card
  flock.birds.push({
    species: "bullfinch",
    state: "perched",
    x: 350,
    y: 320,
    vx: 0,
    vy: 0,
    dir: 1,
    wingPhase: 0,
    surfaceEl: card.el,
    localX: 150,
    perchTimer: 400,
    hopVy: 0,
    hopOffset: 0,
    headTilt: 0,
    spooks: 0,
    jukeSign: 1,
  });
  flock.step(true, [card], 1280, 720, -999, -999, null, [], null, buriedBins);
  assert.equal(flock.birds[0].state, "leaving", "Perched bird evacuates buried card");
  assert.ok(flock.birds[0].vy < 0, "Evacuating bird climbs upward");

  // 4. i18n labels for Rudolph defrost in EN/PL/DE
  assert.equal(formatChipLabel("en", "santa-defrost", getLocaleDict("en").defrostVals.tunnel), "Rudolph: mole tunnel");
  assert.equal(formatChipLabel("pl", "santa-defrost", getLocaleDict("pl").defrostVals.plow), "Rudolf: pług 🔥");
  assert.equal(formatChipLabel("pl", "santa-defrost", getLocaleDict("pl").defrostVals.tunnel), "Rudolf: tunel (kret)");
  assert.equal(formatChipLabel("de", "santa-defrost", getLocaleDict("de").defrostVals.plow), "Rudolph: Pflug 🔥");

  // 5. WinterAudioSynth custom santa-audio-src lifecycle & safe destroy
  const synth = new WinterAudioSynth();
  synth.setSantaAudioSrc("/audio/sleigh-bells.opus");
  assert.equal(synth._customSrcUrl, "/audio/sleigh-bells.opus");
  synth.setSantaAudioSrc("  ");
  assert.equal(synth._customSrcUrl, "");
  synth.destroy();
  assert.equal(synth.ctx, null);

  // 6. Buried gifts are skipped during drawSantaGifts once fully submerged under snow
  const buriedGift = createGiftObject(100, 400, 0, 0, 1, () => 0.2);
  buriedGift.landed = true;
  buriedGift.burial = buriedGift.size * 1.25;
  let drawCalls = 0;
  const mockCtx = {
    save: () => { drawCalls++; },
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    ellipse: () => {},
    rect: () => {},
    fill: () => {},
    fillRect: () => {},
    stroke: () => {},
  };
  drawSantaGifts(mockCtx, [buriedGift], true);
  assert.equal(drawCalls, 0, "Completely buried gift is not drawn on top of snow");

  buriedGift.burial = buriedGift.size * 0.4; // peeking out of snow!
  drawSantaGifts(mockCtx, [buriedGift], true);
  assert.equal(drawCalls, 1, "Partially buried gift still renders so top & bow peek out of snow");

  buriedGift.burial = 0;
  buriedGift.snowCap = 1.0; // snowed-over on a capped 50vh drift or card!
  drawSantaGifts(mockCtx, [buriedGift], true);
  assert.equal(drawCalls, 1, "Completely snowed-over gift (snowCap=1) is hidden into the drift");
});
