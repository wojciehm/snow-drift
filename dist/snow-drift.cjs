/*! @wojcieh/snow-drift v1.0.1 | MIT License | (c) 2026 Wojciech Marusiak (https://www.wojcieh.net) */
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/snow-drift.js
var snow_drift_exports = {};
__export(snow_drift_exports, {
  BIN_PX: () => BIN_PX,
  MODES: () => MODES,
  SnowDriftElement: () => SnowDriftElement,
  classifySurfaceShape: () => classifySurfaceShape,
  defineSnowDrift: () => defineSnowDrift,
  parseBorderRadiusPx: () => parseBorderRadiusPx
});
module.exports = __toCommonJS(snow_drift_exports);

// src/physics.js
var BIN_PX = 5;
var MAX_NEIGHBOR_SLOPE = 1.15;
var MODES = ["normal", "blizzard", "light", "off"];
var MODE_CONFIGS = {
  blizzard: {
    minMult: 2.3,
    maxMult: 3.3,
    speedMult: 1.9,
    depositMult: 1.75,
    gustMinWait: 90,
    gustMaxWait: 240,
    gustStrengthMin: 1.5,
    gustStrengthMax: 3.4
  },
  light: {
    minMult: 0.28,
    maxMult: 0.52,
    speedMult: 0.75,
    depositMult: 0.14,
    gustMinWait: 560,
    gustMaxWait: 1200,
    gustStrengthMin: 0.3,
    gustStrengthMax: 0.85
  },
  normal: {
    minMult: 0.5,
    maxMult: 1.1,
    speedMult: 0.9,
    depositMult: 0.28,
    gustMinWait: 360,
    gustMaxWait: 880,
    gustStrengthMin: 0.5,
    gustStrengthMax: 1.75
  }
};
function modeConfig(mode) {
  return MODE_CONFIGS[mode] || MODE_CONFIGS.normal;
}
function parseBorderRadiusPx(rawValue, referenceSize) {
  if (!rawValue || typeof rawValue !== "string") return 0;
  const firstToken = rawValue.trim().split(/\s+/)[0] || "";
  const num = parseFloat(firstToken);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (firstToken.endsWith("%")) {
    return num / 100 * Math.max(0, referenceSize);
  }
  return num;
}
function classifySurfaceShape(width, height, topLeftRadiusPx, topRightRadiusPx, explicitShape = "") {
  const clean = String(explicitShape || "").trim().toLowerCase();
  if (clean === "circle" || clean === "pill" || clean === "flat") {
    return clean;
  }
  const minDim = Math.min(width, height);
  if (minDim <= 0) return "flat";
  const avgR = (Math.min(topLeftRadiusPx, width * 0.5) + Math.min(topRightRadiusPx, width * 0.5)) * 0.5;
  const aspect = width / Math.max(1, height);
  if (minDim >= 36 && aspect >= 0.78 && aspect <= 1.28 && avgR >= minDim * 0.42) {
    return "circle";
  }
  if (avgR >= height * 0.36) {
    return "pill";
  }
  return "flat";
}
function ensureBinsArray(prev, width, binPx = BIN_PX) {
  const n = Math.max(8, Math.ceil(width / binPx) + 1);
  if (prev instanceof Float32Array && Math.abs(prev.length - n) <= 2) {
    return prev;
  }
  const next = new Float32Array(n);
  if (prev && prev.length > 0) {
    for (let i = 0; i < n; i++) {
      const oldIdx = Math.min(
        prev.length - 1,
        Math.floor(i / n * prev.length)
      );
      next[i] = prev[oldIdx];
    }
  }
  return next;
}
function baseSurfaceY(surf, binIdx, binPx = BIN_PX) {
  if (surf.shape === "circle") {
    const xRel = binIdx * binPx - surf.radius;
    const clamped = Math.max(
      -surf.radius * 0.92,
      Math.min(surf.radius * 0.92, xRel)
    );
    const dyArc = Math.sqrt(
      Math.max(0, surf.radius * surf.radius - clamped * clamped)
    );
    return surf.top + surf.radius - dyArc + 1.5;
  }
  if (surf.baseProfile) {
    const idx = Math.max(0, Math.min(surf.baseProfile.length - 1, binIdx));
    return surf.top + surf.baseProfile[idx] + 0.5;
  }
  return surf.top + 1;
}
function slopeFactor(surf, binIdx, binPx = BIN_PX) {
  if (surf.shape === "circle") {
    const nx = (binIdx * binPx - surf.radius) / Math.max(1, surf.radius);
    const c = Math.max(0, 1 - nx * nx * 1.35);
    return Math.pow(c, 0.75);
  }
  if (binIdx - surf.minBin < 3) return (binIdx - surf.minBin + 1) * 0.28;
  if (surf.maxBin - binIdx < 3) return (surf.maxBin - binIdx + 1) * 0.28;
  return 1;
}
function relaxRange(arr, startIdx, endIdx, maxCap, maxSlope = MAX_NEIGHBOR_SLOPE) {
  for (let i = startIdx; i < endIdx; i++) {
    const diff = arr[i] - arr[i + 1];
    if (diff > maxSlope) {
      const move = (diff - maxSlope) * 0.48;
      arr[i] -= move;
      arr[i + 1] = Math.min(maxCap, arr[i + 1] + move);
    } else if (diff < -maxSlope) {
      const moveBack = (-diff - maxSlope) * 0.48;
      arr[i + 1] -= moveBack;
      arr[i] = Math.min(maxCap, arr[i] + moveBack);
    }
  }
  for (let j = endIdx - 1; j >= startIdx; j--) {
    const diff = arr[j] - arr[j + 1];
    if (diff > maxSlope) {
      const move = (diff - maxSlope) * 0.48;
      arr[j] -= move;
      arr[j + 1] = Math.min(maxCap, arr[j + 1] + move);
    } else if (diff < -maxSlope) {
      const moveBack = (-diff - maxSlope) * 0.48;
      arr[j + 1] -= moveBack;
      arr[j] = Math.min(maxCap, arr[j] + moveBack);
    }
  }
}
function depositOnSurface(surf, localBinFloat, radius, mult = 1, binPx = BIN_PX) {
  if (surf.maxBin <= surf.minBin) return;
  const arr = surf.bins;
  const c = Math.max(surf.minBin, Math.min(surf.maxBin, Math.round(localBinFloat)));
  const shapeBoost = surf.shape === "circle" ? 0.72 : surf.baseProfile ? 0.56 : 0.64;
  const amount = radius * shapeBoost * mult;
  for (let k = -4; k <= 4; k++) {
    const idx = c + k;
    if (idx < surf.minBin || idx > surf.maxBin) continue;
    const sf = slopeFactor(surf, idx, binPx);
    const cap = surf.maxH * 1.08 * Math.max(0.22, sf);
    const weight = Math.exp(-(k * k) / 6.5) * sf;
    arr[idx] = Math.min(cap, arr[idx] + amount * weight);
  }
  const sStart = Math.max(surf.minBin + 1, c - 6);
  const sEnd = Math.min(surf.maxBin, c + 6);
  relaxRange(arr, sStart, sEnd, surf.maxH * 1.08);
  for (let s = sStart; s < sEnd; s++) {
    arr[s] = (arr[s - 1] + arr[s] * 2.4 + arr[s + 1]) / 4.4;
  }
  arr[surf.minBin] *= 0.35;
  arr[surf.maxBin] *= 0.35;
}
function depositBottom(bottomBins, localBinFloat, radius, maxH, mult = 1) {
  const minBin = 0;
  const maxBin = bottomBins.length - 1;
  if (maxBin <= minBin) return;
  const c = Math.max(minBin, Math.min(maxBin, Math.round(localBinFloat)));
  const amount = radius * 0.62 * mult;
  for (let k = -4; k <= 4; k++) {
    const idx = c + k;
    if (idx < minBin || idx > maxBin) continue;
    const weight = Math.exp(-(k * k) / 6.5);
    bottomBins[idx] = Math.min(maxH, bottomBins[idx] + amount * weight);
  }
  const sStart = Math.max(minBin, c - 8);
  const sEnd = Math.min(maxBin, c + 8);
  relaxRange(bottomBins, sStart, sEnd, maxH);
  for (let s = Math.max(minBin + 1, c - 5); s < Math.min(maxBin, c + 5); s++) {
    bottomBins[s] = (bottomBins[s - 1] + bottomBins[s] * 2.4 + bottomBins[s + 1]) / 4.4;
  }
}
function findAvalanchePeak(surf, windCurrent = 0, binPx = BIN_PX) {
  const gustPush = Math.abs(windCurrent) > 1.35 ? 0.84 : 0.93;
  const threshold = surf.maxH * gustPush;
  let bestIdx = -1;
  let bestRatio = 0;
  for (let b = surf.minBin + 1; b < surf.maxBin; b++) {
    const localCap = Math.max(
      4.5,
      surf.maxH * Math.max(0.32, slopeFactor(surf, b, binPx))
    );
    const ratio = surf.bins[b] / (localCap * gustPush);
    if (surf.bins[b] >= Math.min(threshold, localCap * gustPush) && ratio > bestRatio) {
      bestRatio = ratio;
      bestIdx = b;
    }
  }
  if (bestIdx === -1) return null;
  return { peakIdx: bestIdx, ratio: bestRatio };
}
function shearAvalanche(surf, peakIdx, windCurrent = 0, binPx = BIN_PX, chunkBudget = 80, rng = Math.random) {
  const arr = surf.bins;
  const span = surf.shape === "circle" ? 10 : Math.min(
    26,
    Math.max(11, Math.round((surf.maxBin - surf.minBin) * 0.32))
  );
  const sBin = Math.max(surf.minBin, peakIdx - span);
  const eBin = Math.min(surf.maxBin, peakIdx + span);
  const midBin = (surf.minBin + surf.maxBin) * 0.5;
  let slideDir = 0;
  if (surf.shape === "circle") {
    if (Math.abs(peakIdx - midBin) > 1.5) slideDir = peakIdx > midBin ? 1 : -1;
    else {
      slideDir = Math.abs(windCurrent) > 0.25 ? windCurrent > 0 ? 1 : -1 : rng() < 0.5 ? -1 : 1;
    }
  } else {
    if (peakIdx - surf.minBin < 9) slideDir = -1;
    else if (surf.maxBin - peakIdx < 9) slideDir = 1;
    else {
      slideDir = Math.abs(windCurrent) > 0.35 ? windCurrent > 0 ? 0.65 : -0.65 : -0.35 + rng() * 0.7;
    }
  }
  const spawned = [];
  for (let b = sBin; b <= eBin; b++) {
    const hVal = arr[b];
    if (hVal < 2.2) continue;
    const distRatio = 1 - Math.abs(b - peakIdx) / (span + 1);
    const shedFraction = Math.max(0.25, Math.min(0.86, 0.85 * distRatio + 0.12));
    const shedH = hVal * shedFraction;
    arr[b] = hVal - shedH;
    const numChunks = Math.min(3, Math.max(1, Math.round(shedH / 4.2)));
    const baseY = baseSurfaceY(surf, b, binPx);
    const xPos = surf.left + b * binPx;
    for (let c = 0; c < numChunks; c++) {
      if (spawned.length >= chunkBudget) break;
      spawned.push({
        x: xPos + (-2 + rng() * 4),
        y: baseY - rng() * hVal * 0.8 + 2,
        r: 1.5 + rng() * 2.5,
        vx: slideDir * (0.45 + rng() * 1.15) + windCurrent * 0.22 + (-0.25 + rng() * 0.5),
        vy: 0.35 + rng() * 1.05,
        alpha: 0.68 + rng() * 0.26,
        originEl: surf.el || null
      });
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const start = Math.max(surf.minBin + 1, sBin - 2);
    const end = Math.min(surf.maxBin, eBin + 2);
    for (let s = start; s < end; s++) {
      arr[s] = (arr[s - 1] + arr[s] * 2 + arr[s + 1]) * 0.25;
    }
  }
  return spawned;
}

// src/snow-drift.js
var DEFAULT_STORAGE_KEY = "snow-drift-mode";
var MAX_POOL = 360;
var MAX_CHUNKS = 280;
var MODE_LABELS = {
  normal: "Snow: Normal",
  blizzard: "Snow: Blizzard",
  light: "Snow: Light",
  off: "Snow: Off"
};
var SNOWFLAKE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93"/><path d="m10 4 2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2"/></svg>`;
function parseBoolAttr(val, fallback) {
  if (val === null || val === void 0) return fallback;
  const v = String(val).trim().toLowerCase();
  if (v === "" || v === "true" || v === "1" || v === "yes" || v === "on") return true;
  if (v === "false" || v === "0" || v === "no" || v === "off") return false;
  return fallback;
}
function parseNumAttr(val, fallback, min, max) {
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
function parseRgbLuminance(cssColor) {
  if (!cssColor || cssColor === "transparent") return null;
  const m = cssColor.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/i
  );
  if (!m) return null;
  const alpha = m[4] !== void 0 ? parseFloat(m[4]) : 1;
  if (alpha < 0.15) return null;
  const r = parseFloat(m[1]);
  const g = parseFloat(m[2]);
  const b = parseFloat(m[3]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function detectFixedOrSticky(el) {
  let cur = el;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const pos = window.getComputedStyle(cur).position;
    if (pos === "fixed" || pos === "sticky") return true;
    cur = cur.parentElement;
  }
  return false;
}
var BaseElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {
};
var SnowDriftElement = class extends BaseElement {
  static get observedAttributes() {
    return [
      "mode",
      "surfaces",
      "text-surfaces",
      "floor",
      "bury",
      "avalanches",
      "interactive",
      "controls",
      "controls-position",
      "toggle-selector",
      "theme",
      "density",
      "wind",
      "z-index",
      "storage-key",
      "respect-reduced-motion",
      "preseed"
    ];
  }
  constructor() {
    super();
    if (typeof window === "undefined") return;
    this._shadow = this.attachShadow({ mode: "open" });
    this._w = 0;
    this._h = 0;
    this._bottomBins = new Float32Array(0);
    this._visibleSurfaces = [];
    this._trackedElements = /* @__PURE__ */ new Set();
    this._flakes = [];
    this._chunks = [];
    this._rafId = null;
    this._idleHandle = null;
    this._usingIdleCallback = false;
    this._frameCounter = 0;
    this._lastScrollY = 0;
    this._mouseX = -9999;
    this._mouseY = -9999;
    this._densityWaveFactor = 1;
    this._densityTargetFactor = 1;
    this._nextDensityShiftFrame = 180;
    this._windCurrent = 0;
    this._windTarget = 0;
    this._gustFramesLeft = 0;
    this._nextGustFrame = 240;
    this._currentMode = "normal";
    this._isDark = true;
    this._boundExternalToggles = /* @__PURE__ */ new Map();
    this._themeObserver = null;
    this._connected = false;
    this._didPreseed = false;
    this._onScroll = this._handleScroll.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
    this._tickBound = this._tick.bind(this);
    this._renderShadowDOM();
  }
  _renderShadowDOM() {
    this._shadow.innerHTML = `<style>:host{display:contents}canvas{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none}.sd-toggle{position:fixed;z-index:calc(var(--snow-drift-z,9990) + 1);display:none;align-items:center;gap:8px;min-height:38px;padding:7px 13px;border-radius:999px;border:1px solid rgba(148,163,184,.26);background:rgba(15,23,42,.82);color:#e2e8f0;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font:500 13px/1.2 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.01em;cursor:pointer;user-select:none;box-shadow:0 6px 20px rgba(2,6,23,.24);transition:transform .18s cubic-bezier(.23,1,.32,1),background-color .18s ease,border-color .18s ease,color .18s ease}.sd-toggle[data-visible=true]{display:inline-flex}.sd-toggle[data-pos=bottom-right]{right:18px;bottom:18px}.sd-toggle[data-pos=bottom-left]{left:18px;bottom:18px}.sd-toggle[data-pos=top-right]{right:18px;top:18px}.sd-toggle[data-pos=top-left]{left:18px;top:18px}.sd-toggle[data-light=true]{background:rgba(255,255,255,.88);color:#1e293b;border-color:rgba(100,116,139,.25);box-shadow:0 6px 20px rgba(15,23,42,.08)}.sd-toggle:hover{border-color:rgba(56,189,248,.55);color:#38bdf8}.sd-toggle[data-light=true]:hover{border-color:rgba(2,132,199,.45);color:#0284c7}.sd-toggle:active{transform:scale(.97)}.sd-toggle:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}.sd-toggle svg{width:16px;height:16px;flex-shrink:0;opacity:.78;transition:transform .22s cubic-bezier(.23,1,.32,1),opacity .2s ease}.sd-toggle[data-snow-active=true] svg{opacity:1;color:#38bdf8}.sd-toggle[data-light=true][data-snow-active=true] svg{color:#0284c7}.sd-toggle[data-snow-mode=blizzard] svg{animation:sd-spin 3.2s linear infinite}@keyframes sd-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.sd-toggle[data-snow-mode=blizzard] svg{animation:none}}@media print{canvas,.sd-toggle{display:none!important}}</style><canvas part="canvas" aria-hidden="true"></canvas><button type="button" class="sd-toggle" part="toggle" aria-pressed="true">${SNOWFLAKE_SVG}<span class="sd-label" part="label">Snow: Normal</span></button>`;
    this._canvas = this._shadow.querySelector("canvas");
    this._ctx = this._canvas ? this._canvas.getContext("2d") : null;
    this._builtinBtn = this._shadow.querySelector(".sd-toggle");
    this._builtinLabel = this._shadow.querySelector(".sd-label");
    if (this._builtinBtn) {
      this._builtinBtn.addEventListener("click", () => this.cycleMode());
    }
  }
  connectedCallback() {
    if (typeof window === "undefined" || !this._ctx) return;
    this._connected = true;
    this._syncZIndex();
    this._syncControlsVisibility();
    this._resolveInitialMode();
    this._updateThemeState();
    this._bindExternalToggles();
    window.addEventListener("scroll", this._onScroll, { passive: true });
    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    window.addEventListener("resize", this._onResize, { passive: true });
    document.addEventListener("visibilitychange", this._onVisibility);
    if (typeof MutationObserver !== "undefined") {
      this._themeObserver = new MutationObserver(() => this._updateThemeState());
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-scheme", "data-color-mode", "data-bs-theme", "style"]
      });
      if (document.body) {
        this._themeObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ["class", "data-theme", "data-scheme", "style"]
        });
      }
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (this._connected && this.active && this._w > 0) {
          this.refresh();
        }
      }).catch(() => {
      });
    }
    if (typeof window.requestIdleCallback === "function") {
      this._usingIdleCallback = true;
      this._idleHandle = window.requestIdleCallback(() => {
        this._idleHandle = null;
        if (!this._connected) return;
        this._handleResize();
        this._syncModeState(true);
        this._applyInitialPreseed();
      });
    } else {
      this._usingIdleCallback = false;
      this._idleHandle = window.setTimeout(() => {
        this._idleHandle = null;
        if (!this._connected) return;
        this._handleResize();
        this._syncModeState(true);
        this._applyInitialPreseed();
      }, 120);
    }
  }
  disconnectedCallback() {
    this._connected = false;
    if (typeof window === "undefined") return;
    if (this._idleHandle !== null) {
      if (this._usingIdleCallback && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(this._idleHandle);
      } else {
        clearTimeout(this._idleHandle);
      }
      this._idleHandle = null;
    }
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    window.removeEventListener("scroll", this._onScroll);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("resize", this._onResize);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._themeObserver) {
      this._themeObserver.disconnect();
      this._themeObserver = null;
    }
    this._unbindExternalToggles();
  }
  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal || !this._connected) return;
    switch (name) {
      case "mode":
        if (newVal && MODES.includes(newVal) && newVal !== this._currentMode) {
          this._setModeInternal(newVal, false, false);
        }
        break;
      case "z-index":
        this._syncZIndex();
        break;
      case "controls":
      case "controls-position":
        this._syncControlsVisibility();
        break;
      case "toggle-selector":
        this._bindExternalToggles();
        this._syncToggleAttributes();
        break;
      case "theme":
        this._updateThemeState();
        break;
      case "surfaces":
      case "text-surfaces":
        this.refresh();
        break;
      case "floor":
        if (!this._floorEnabled) this._bottomBins.fill(0);
        break;
      default:
        break;
    }
  }
  // --- Public Properties & Methods ---
  get mode() {
    return this._currentMode;
  }
  set mode(nextMode) {
    const clean = String(nextMode || "").trim().toLowerCase();
    if (!MODES.includes(clean)) return;
    this._setModeInternal(clean, true, true);
  }
  get active() {
    return this._currentMode !== "off";
  }
  cycleMode() {
    const idx = MODES.indexOf(this._currentMode);
    const next = MODES[(idx + 1) % MODES.length];
    this._setModeInternal(next, true, true);
    return next;
  }
  clearDrifts() {
    this._bottomBins.fill(0);
    this._chunks.length = 0;
    for (const el of this._trackedElements) {
      if (el && el.__snowDriftStore) {
        const store = el.__snowDriftStore;
        for (const key of Object.keys(store)) {
          if (store[key] instanceof Float32Array) {
            store[key].fill(0);
          }
        }
      }
    }
  }
  /**
   * Pre-fills drifts across visible surfaces and floor (0..1 fraction of max height).
   */
  seedDrifts(fraction = 0.65) {
    const f = Math.max(0.05, Math.min(1, Number(fraction) || 0.65));
    if (this._w === 0) this._handleResize();
    else this.refresh();
    for (let i = 0; i < this._visibleSurfaces.length; i++) {
      const surf = this._visibleSurfaces[i];
      const textScale = surf.shape === "text" ? 0.52 : 1;
      for (let b = surf.minBin; b <= surf.maxBin; b++) {
        const sf = slopeFactor(surf, b, BIN_PX);
        const wave = 0.78 + 0.22 * Math.sin(b * 0.28 + i * 1.7);
        surf.bins[b] = Math.max(surf.bins[b], surf.maxH * f * textScale * sf * wave);
      }
      surf.bins[surf.minBin] *= 0.35;
      surf.bins[surf.maxBin] *= 0.35;
    }
    if (this._floorEnabled && this._bottomBins.length > 2) {
      const seedCap = Math.min(68, Math.max(30, this._h * 0.075));
      for (let b = 0; b < this._bottomBins.length; b++) {
        const wave = 0.72 + 0.28 * Math.sin(b * 0.14 + 0.8);
        this._bottomBins[b] = Math.max(
          this._bottomBins[b],
          seedCap * f * 0.55 * wave
        );
      }
    }
  }
  /**
   * Triggers a snow avalanche on a specific element, all loaded surfaces ("all"),
   * or the single fullest visible surface when omitted.
   */
  triggerAvalanche(target) {
    if (!this.active) return 0;
    this.refresh();
    let candidates = [];
    if (target === "all" || target && target.all === true) {
      candidates = this._visibleSurfaces.filter((s) => this._surfaceMaxSnow(s) > 2.4);
    } else if (typeof HTMLElement !== "undefined" && target instanceof HTMLElement) {
      candidates = this._visibleSurfaces.filter((s) => s.el === target);
    } else {
      let best = null;
      let bestScore = 2.4;
      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        const s = this._visibleSurfaces[i];
        const maxSnow = this._surfaceMaxSnow(s);
        if (maxSnow > bestScore) {
          bestScore = maxSnow;
          best = s;
        }
      }
      if (best) candidates = [best];
    }
    let triggered = 0;
    for (const surf of candidates) {
      let peakIdx = Math.round((surf.minBin + surf.maxBin) * 0.5);
      let peakVal = -1;
      for (let b = surf.minBin; b <= surf.maxBin; b++) {
        if (surf.bins[b] > peakVal) {
          peakVal = surf.bins[b];
          peakIdx = b;
        }
      }
      if (peakVal > 2.2) {
        this._runAvalancheOnSurface(surf, peakIdx);
        triggered++;
      }
    }
    return triggered;
  }
  refresh() {
    if (typeof window === "undefined" || !this._ctx) return;
    this._lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const list = [];
    const textSel = (this.getAttribute("text-surfaces") || "").trim();
    if (textSel) {
      let textNodes = [];
      try {
        textNodes = document.querySelectorAll(textSel);
      } catch (_) {
      }
      for (let t = 0; t < textNodes.length; t++) {
        const el = textNodes[t];
        if (el.hasAttribute("data-snow-ignore")) continue;
        this._trackedElements.add(el);
        this._collectWordSurfaces(el, list);
      }
    }
    const surfSel = (this.getAttribute("surfaces") || "").trim();
    if (surfSel) {
      let nodes = [];
      try {
        nodes = document.querySelectorAll(surfSel);
      } catch (_) {
      }
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.hasAttribute("data-snow-ignore")) continue;
        if (el.offsetParent === null && window.getComputedStyle(el).position !== "fixed") {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 48 || r.height < 18) continue;
        if (r.top < -50 || r.top > this._h + 90) continue;
        this._trackedElements.add(el);
        const cs = window.getComputedStyle(el);
        const tlRad = parseBorderRadiusPx(cs.borderTopLeftRadius, Math.min(r.width, r.height));
        const trRad = parseBorderRadiusPx(cs.borderTopRightRadius, Math.min(r.width, r.height));
        const shape = classifySurfaceShape(
          r.width,
          r.height,
          tlRad,
          trRad,
          el.getAttribute("data-snow-shape")
        );
        const bins = this._ensureElementBins(el, "main", r.width);
        let padPx = 8;
        let defaultMaxH = 20;
        if (shape === "circle") {
          padPx = r.width * 0.12;
          defaultMaxH = Math.min(24, Math.max(12, r.width * 0.2));
        } else if (shape === "pill") {
          padPx = Math.min(20, r.height * 0.4);
          defaultMaxH = 14;
        } else {
          padPx = Math.max(5, Math.min(16, Math.max(tlRad, trRad) * 0.65 || 8));
          defaultMaxH = r.height < 44 ? 14 : Math.min(40, Math.max(20, Math.round(r.width * 0.07)));
        }
        const customMaxH = parseFloat(el.getAttribute("data-snow-max-height"));
        const maxH = Number.isFinite(customMaxH) && customMaxH > 2 ? customMaxH : defaultMaxH;
        const padBins = Math.max(1, Math.round(padPx / BIN_PX));
        const maxBin = Math.max(padBins, bins.length - 1 - padBins);
        if (maxBin <= padBins + 1) continue;
        if (el.__snowStickyCached === void 0 || this._frameCounter % 120 === 0) {
          el.__snowStickyCached = detectFixedOrSticky(el);
        }
        list.push({
          el,
          shape,
          isSticky: Boolean(el.__snowStickyCached),
          left: r.left,
          right: r.right,
          top: r.top,
          width: r.width,
          radius: shape === "circle" ? r.width * 0.5 : 0,
          maxH,
          bins,
          baseProfile: null,
          minBin: padBins,
          maxBin,
          cooldownUntil: el.__snowCooldown || 0
        });
      }
    }
    list.sort((a, b) => a.top - b.top);
    this._visibleSurfaces = list;
  }
  // --- Internal Helpers ---
  get _floorEnabled() {
    return parseBoolAttr(this.getAttribute("floor"), true);
  }
  get _avalanchesEnabled() {
    return parseBoolAttr(this.getAttribute("avalanches"), true);
  }
  get _interactiveEnabled() {
    return parseBoolAttr(this.getAttribute("interactive"), true);
  }
  get _densityMultiplier() {
    return parseNumAttr(this.getAttribute("density"), 1, 0.15, 4);
  }
  get _windMultiplier() {
    return parseNumAttr(this.getAttribute("wind"), 1, 0, 4);
  }
  get _storageKey() {
    const raw = this.getAttribute("storage-key");
    if (raw === null) return DEFAULT_STORAGE_KEY;
    const clean = raw.trim();
    if (!clean || clean === "none" || clean === "false") return null;
    return clean;
  }
  get _buryEnabled() {
    const raw = (this.getAttribute("bury") || "blizzard").trim().toLowerCase();
    if (raw === "true" || raw === "1" || raw === "always") return true;
    if (raw === "false" || raw === "0" || raw === "never") return false;
    return this._currentMode === "blizzard";
  }
  _maxBottomHeight() {
    if (this._buryEnabled) return Math.max(68, this._h);
    return Math.min(68, Math.max(30, this._h * 0.075));
  }
  _surfaceMaxSnow(surf) {
    let m = 0;
    for (let b = surf.minBin; b <= surf.maxBin; b++) {
      if (surf.bins[b] > m) m = surf.bins[b];
    }
    return m;
  }
  _ensureElementBins(el, key, width) {
    if (!el.__snowDriftStore) el.__snowDriftStore = {};
    const bins = ensureBinsArray(el.__snowDriftStore[key], width, BIN_PX);
    el.__snowDriftStore[key] = bins;
    return bins;
  }
  _collectWordSurfaces(el, outList) {
    const elRect = el.getBoundingClientRect();
    if (elRect.width < 48 || elRect.height < 18) return;
    if (elRect.top < -60 || elRect.top > this._h + 80) return;
    const cs = window.getComputedStyle(el);
    this._ctx.save();
    this._ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const range = document.createRange();
    const words = [];
    let currentWord = null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let textNode;
    while (textNode = walker.nextNode()) {
      const text = textNode.nodeValue || "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (/\s/.test(ch)) {
          currentWord = null;
          continue;
        }
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const r = range.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        let inkOffset;
        const m = this._ctx.measureText(ch);
        if (typeof m.fontBoundingBoxAscent === "number" && typeof m.actualBoundingBoxAscent === "number" && typeof m.fontBoundingBoxDescent === "number" && m.fontBoundingBoxAscent > 0) {
          const fontBoxH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
          const halfLeading = Math.max(0, (r.height - fontBoxH) * 0.5);
          inkOffset = halfLeading + Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent);
        } else {
          const isTall = /[A-Z0-9bdfhkltijĄĆĘŁŃÓŚŹŻÄÖÜß]/.test(ch);
          inkOffset = r.height * (isTall ? 0.17 : 0.34);
        }
        const charInfo = {
          left: r.left,
          right: r.right,
          top: r.top,
          inkY: r.top + inkOffset
        };
        if (!currentWord || Math.abs(r.top - currentWord.lineTop) > r.height * 0.45) {
          currentWord = { lineTop: r.top, chars: [charInfo] };
          words.push(currentWord);
        } else {
          currentWord.chars.push(charInfo);
        }
      }
    }
    this._ctx.restore();
    if (el.__snowStickyCached === void 0 || this._frameCounter % 120 === 0) {
      el.__snowStickyCached = detectFixedOrSticky(el);
    }
    for (let wi = 0; wi < words.length; wi++) {
      const chars = words[wi].chars;
      if (chars.length === 0) continue;
      let left = Infinity;
      let right = -Infinity;
      let top = Infinity;
      for (let c = 0; c < chars.length; c++) {
        if (chars[c].left < left) left = chars[c].left;
        if (chars[c].right > right) right = chars[c].right;
        if (chars[c].top < top) top = chars[c].top;
      }
      const width = right - left;
      if (width < 22 || top < -40 || top > this._h + 80) continue;
      const bins = this._ensureElementBins(el, `word_${wi}`, width);
      const n = bins.length;
      const profile = new Float32Array(n);
      profile.fill(-1);
      for (let c = 0; c < chars.length; c++) {
        const ch = chars[c];
        const bStart = Math.max(0, Math.floor((ch.left - left) / BIN_PX));
        const bEnd = Math.min(n - 1, Math.ceil((ch.right - left) / BIN_PX));
        const relY = ch.inkY - top;
        for (let b = bStart; b <= bEnd; b++) {
          if (profile[b] < 0 || relY < profile[b]) {
            profile[b] = relY;
          }
        }
      }
      let lastValid = 0;
      for (let b = 0; b < n; b++) {
        if (profile[b] >= 0) lastValid = profile[b];
        else profile[b] = lastValid;
      }
      const smoothed = new Float32Array(n);
      smoothed[0] = profile[0];
      smoothed[n - 1] = profile[n - 1];
      for (let b = 1; b < n - 1; b++) {
        smoothed[b] = (profile[b - 1] + profile[b] * 2 + profile[b + 1]) * 0.25;
      }
      const minBin = 1;
      const maxBin = Math.max(minBin, n - 2);
      if (maxBin <= minBin + 1) continue;
      const fontPx = parseFloat(cs.fontSize) || 48;
      const textMaxH = Math.min(10.5, Math.max(5.5, fontPx * 0.145));
      outList.push({
        el,
        shape: "text",
        isSticky: Boolean(el.__snowStickyCached),
        left,
        right,
        top,
        width,
        radius: 0,
        maxH: textMaxH,
        bins,
        baseProfile: smoothed,
        minBin,
        maxBin,
        cooldownUntil: el.__snowCooldown || 0
      });
    }
  }
  _syncZIndex() {
    const z = parseInt(this.getAttribute("z-index") || "9990", 10);
    this.style.setProperty("--snow-drift-z", String(Number.isFinite(z) ? z : 9990));
  }
  _syncControlsVisibility() {
    if (!this._builtinBtn) return;
    const hasControls = this.hasAttribute("controls") && parseBoolAttr(this.getAttribute("controls"), true);
    const posRaw = (this.getAttribute("controls-position") || "bottom-right").trim().toLowerCase();
    const pos = ["bottom-right", "bottom-left", "top-right", "top-left"].includes(posRaw) ? posRaw : "bottom-right";
    this._builtinBtn.setAttribute("data-visible", String(hasControls));
    this._builtinBtn.setAttribute("data-pos", pos);
  }
  _resolveInitialMode() {
    const respectRM = parseBoolAttr(this.getAttribute("respect-reduced-motion"), true);
    const prefersReduced = respectRM && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let saved = null;
    const key = this._storageKey;
    if (key) {
      try {
        saved = localStorage.getItem(key);
      } catch (_) {
      }
    }
    const attrMode = (this.getAttribute("mode") || "").trim().toLowerCase();
    if (saved && MODES.includes(saved)) {
      this._currentMode = saved;
    } else if (prefersReduced) {
      this._currentMode = "off";
    } else if (MODES.includes(attrMode)) {
      this._currentMode = attrMode;
    } else {
      this._currentMode = "normal";
    }
  }
  _applyInitialPreseed() {
    if (this._didPreseed || !this.active) return;
    const raw = this.getAttribute("preseed");
    if (raw === null) return;
    this._didPreseed = true;
    const frac = raw.trim() === "" ? 0.55 : parseNumAttr(raw, 0.55, 0.05, 1);
    this.seedDrifts(frac);
  }
  _updateThemeState() {
    const explicit = (this.getAttribute("theme") || "auto").trim().toLowerCase();
    if (explicit === "dark") {
      this._isDark = true;
    } else if (explicit === "light") {
      this._isDark = false;
    } else {
      this._isDark = this._detectPageDark();
    }
    if (this._builtinBtn) {
      this._builtinBtn.setAttribute("data-light", String(!this._isDark));
    }
  }
  _detectPageDark() {
    const docEl = document.documentElement;
    const body = document.body;
    const checkAttrs = ["data-theme", "data-scheme", "data-color-mode", "data-bs-theme"];
    for (const node of [docEl, body]) {
      if (!node) continue;
      for (const attr of checkAttrs) {
        const val = (node.getAttribute(attr) || "").toLowerCase();
        if (val.includes("light")) return false;
        if (val.includes("dark")) return true;
      }
      if (node.classList.contains("light") || node.classList.contains("theme-light")) {
        return false;
      }
      if (node.classList.contains("dark") || node.classList.contains("theme-dark")) {
        return true;
      }
    }
    for (const node of [body, docEl]) {
      if (!node) continue;
      const lum = parseRgbLuminance(window.getComputedStyle(node).backgroundColor);
      if (lum !== null) return lum < 140;
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      return false;
    }
    return true;
  }
  _bindExternalToggles() {
    this._unbindExternalToggles();
    const selectors = ["[data-snow-drift-toggle]"];
    const custom = (this.getAttribute("toggle-selector") || "").trim();
    if (custom) selectors.push(custom);
    let els = [];
    try {
      els = document.querySelectorAll(selectors.join(", "));
    } catch (_) {
    }
    for (let i = 0; i < els.length; i++) {
      const btn = els[i];
      const onClick = (e) => {
        e.preventDefault();
        this.cycleMode();
      };
      const onKeyDown = (e) => {
        if (btn.tagName !== "BUTTON" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.cycleMode();
        }
      };
      btn.addEventListener("click", onClick);
      btn.addEventListener("keydown", onKeyDown);
      this._boundExternalToggles.set(btn, { onClick, onKeyDown });
    }
  }
  _unbindExternalToggles() {
    for (const [btn, handlers] of this._boundExternalToggles.entries()) {
      btn.removeEventListener("click", handlers.onClick);
      btn.removeEventListener("keydown", handlers.onKeyDown);
    }
    this._boundExternalToggles.clear();
  }
  _syncToggleAttributes() {
    const active = this.active;
    const label = MODE_LABELS[this._currentMode] || "Snow: Normal";
    if (this._builtinBtn && this._builtinLabel) {
      this._builtinLabel.textContent = label;
      this._builtinBtn.setAttribute("aria-pressed", String(active));
      this._builtinBtn.setAttribute("data-snow-active", String(active));
      this._builtinBtn.setAttribute("data-snow-mode", this._currentMode);
    }
    for (const btn of this._boundExternalToggles.keys()) {
      btn.setAttribute("aria-pressed", String(active));
      btn.setAttribute("data-snow-active", String(active));
      btn.setAttribute("data-snow-mode", this._currentMode);
      const labelTarget = btn.querySelector("[data-snow-drift-label]");
      if (labelTarget) {
        labelTarget.textContent = label;
      }
    }
  }
  _setModeInternal(nextMode, persist, emitEvent) {
    this._currentMode = nextMode;
    if (this.getAttribute("mode") !== nextMode) {
      this.setAttribute("mode", nextMode);
    }
    if (persist && this._storageKey) {
      try {
        localStorage.setItem(this._storageKey, nextMode);
      } catch (_) {
      }
    }
    this._syncModeState(false);
    if (emitEvent) {
      this.dispatchEvent(
        new CustomEvent("snow-drift:change", {
          bubbles: true,
          composed: true,
          detail: { mode: nextMode, active: this.active }
        })
      );
    }
  }
  _syncModeState(seedInitialFlakes) {
    const active = this.active;
    this._syncToggleAttributes();
    if (this._canvas) {
      this._canvas.style.display = active ? "block" : "none";
    }
    if (active) {
      if (this._w === 0) this._handleResize();
      else this.refresh();
      this._pickNewWeatherTargets(true);
      if (this._currentMode === "blizzard") {
        this._windTarget = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 1.2) * this._windMultiplier;
        this._gustFramesLeft = 260;
      }
      if (seedInitialFlakes) {
        const want = this._desiredFlakeCount();
        let countNow = 0;
        for (let i = 0; i < this._flakes.length; i++) {
          if (this._flakes[i].active) countNow++;
        }
        for (let i = 0; i < this._flakes.length && countNow < want; i++) {
          if (!this._flakes[i].active) {
            this._flakes[i].active = true;
            this._spawnFlakeCoords(this._flakes[i], true);
            countNow++;
          }
        }
      }
      if (!this._rafId && !document.hidden) {
        this._rafId = requestAnimationFrame(this._tickBound);
      }
    } else {
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      for (let i = 0; i < this._flakes.length; i++) {
        this._flakes[i].active = false;
      }
      this.clearDrifts();
      if (this._w > 0 && this._ctx) {
        this._ctx.clearRect(0, 0, this._w, this._h);
      }
    }
  }
  _spawnFlakeCoords(f, initialSpread) {
    f.fg = Math.random() < 0.34;
    if (initialSpread) {
      f.x = Math.random() * Math.max(this._w, 320);
      f.y = Math.random() * Math.max(this._h, 320);
      return;
    }
    const absWind = Math.abs(this._windCurrent);
    if (absWind > 0.55 && this._bottomBins.length > 2) {
      const fromLeft = this._windCurrent > 0;
      const edgeBin = fromLeft ? 0 : this._bottomBins.length - 1;
      const openSkyH = Math.max(0, this._h - this._bottomBins[edgeBin] - 24);
      const skyRatio = this._h > 0 ? openSkyH / this._h : 0;
      if (openSkyH > 48 && Math.random() < Math.min(0.38, absWind * 0.14) * skyRatio) {
        f.x = fromLeft ? -6 - Math.random() * 10 : this._w + 6 + Math.random() * 10;
        f.y = Math.random() * openSkyH * 0.85;
        return;
      }
    }
    f.x = Math.random() * this._w;
    f.y = -8 - Math.random() * 36;
  }
  _makeFlake(active, initialSpread) {
    const r = 1.05 + Math.random() * 2.55;
    const f = {
      active,
      fg: false,
      x: 0,
      y: 0,
      r,
      vy: 0.52 + r * 0.34 + Math.random() * 0.55,
      vx: -0.22 + Math.random() * 0.44,
      windSens: 0.65 + (3.8 - r) * 0.28,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + Math.random() * 0.54
    };
    this._spawnFlakeCoords(f, initialSpread);
    return f;
  }
  _ensurePool(initialSpread) {
    const cap = this._w < 768 ? 200 : MAX_POOL;
    while (this._flakes.length < cap) {
      this._flakes.push(this._makeFlake(false, initialSpread));
    }
    if (this._flakes.length > cap) {
      this._flakes.length = cap;
    }
  }
  _desiredFlakeCount() {
    if (!this.active) return 0;
    const base = Math.min(115, Math.max(48, Math.floor(this._w / 13.5)));
    const raw = Math.round(base * this._densityWaveFactor * this._densityMultiplier);
    const cap = this._w < 768 ? 200 : MAX_POOL;
    return Math.max(14, Math.min(cap, raw));
  }
  _pickNewWeatherTargets(immediate) {
    const cfg = modeConfig(this._currentMode);
    this._densityTargetFactor = cfg.minMult + Math.random() * (cfg.maxMult - cfg.minMult);
    if (immediate) this._densityWaveFactor = this._densityTargetFactor;
    this._nextDensityShiftFrame = this._frameCounter + Math.round(360 + Math.random() * 620);
  }
  _updateWeather() {
    const cfg = modeConfig(this._currentMode);
    const windMult = this._windMultiplier;
    if (this._frameCounter >= this._nextDensityShiftFrame) {
      this._pickNewWeatherTargets(false);
    }
    this._densityWaveFactor += (this._densityTargetFactor - this._densityWaveFactor) * 8e-3;
    if (this._gustFramesLeft > 0) {
      this._gustFramesLeft--;
      if (this._gustFramesLeft === 0) {
        this._windTarget = (this._currentMode === "blizzard" ? (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.8) : -0.18 + Math.random() * 0.36) * windMult;
        this._nextGustFrame = this._frameCounter + Math.round(
          cfg.gustMinWait + Math.random() * (cfg.gustMaxWait - cfg.gustMinWait)
        );
      }
    } else if (this._frameCounter >= this._nextGustFrame) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const strength = (cfg.gustStrengthMin + Math.random() * (cfg.gustStrengthMax - cfg.gustStrengthMin)) * windMult;
      this._windTarget = dir * strength;
      this._gustFramesLeft = Math.round(160 + Math.random() * 260);
    }
    const gustFlutter = this._gustFramesLeft > 0 ? Math.sin(this._frameCounter * 0.045) * 0.18 * windMult : 0;
    this._windCurrent += (this._windTarget + gustFlutter - this._windCurrent) * 0.022;
  }
  _runAvalancheOnSurface(surf, peakIdx) {
    const budget = Math.max(0, MAX_CHUNKS - this._chunks.length);
    const spawned = shearAvalanche(
      surf,
      peakIdx,
      this._windCurrent,
      BIN_PX,
      budget
    );
    for (let i = 0; i < spawned.length; i++) {
      this._chunks.push(spawned[i]);
    }
    surf.cooldownUntil = this._frameCounter + 95;
    if (surf.el) surf.el.__snowCooldown = surf.cooldownUntil;
    this.dispatchEvent(
      new CustomEvent("snow-drift:avalanche", {
        bubbles: true,
        composed: true,
        detail: { element: surf.el || null, shape: surf.shape }
      })
    );
  }
  _checkAvalanches() {
    if (!this._avalanchesEnabled) return;
    for (let i = 0; i < this._visibleSurfaces.length; i++) {
      const surf = this._visibleSurfaces[i];
      if (this._frameCounter < surf.cooldownUntil) continue;
      if (surf.top < -8 || surf.top > this._h - 16) continue;
      const hit = findAvalanchePeak(surf, this._windCurrent, BIN_PX);
      if (hit && (hit.ratio >= 1.02 || hit.ratio >= 0.96 && Math.random() < 0.25)) {
        this._runAvalancheOnSurface(surf, hit.peakIdx);
      }
    }
  }
  _drawSurfaceDrift(surf, isDark) {
    const arr = surf.bins;
    const startBin = surf.minBin;
    const endBin = surf.maxBin;
    if (endBin <= startBin + 1) return;
    const ctx = this._ctx;
    let idx = startBin;
    while (idx <= endBin) {
      while (idx <= endBin && arr[idx] <= 0.22) idx++;
      if (idx > endBin) break;
      const runStart = Math.max(startBin, idx - 1);
      while (idx <= endBin && arr[idx] > 0.22) idx++;
      const runEnd = Math.min(endBin, idx);
      if (runEnd <= runStart) continue;
      let minBaseY = Infinity;
      let maxBaseY = -Infinity;
      for (let k = runStart; k <= runEnd; k++) {
        const by = baseSurfaceY(surf, k, BIN_PX);
        if (by < minBaseY) minBaseY = by;
        if (by > maxBaseY) maxBaseY = by;
      }
      const grad = ctx.createLinearGradient(0, minBaseY - surf.maxH, 0, maxBaseY + 2);
      if (isDark) {
        grad.addColorStop(0, "rgba(242, 248, 255, 0.92)");
        grad.addColorStop(1, "rgba(198, 216, 236, 0.96)");
      } else {
        grad.addColorStop(0, "rgba(218, 234, 250, 0.95)");
        grad.addColorStop(1, "rgba(168, 198, 228, 0.97)");
      }
      ctx.beginPath();
      const firstX = surf.left + runStart * BIN_PX;
      const firstBaseY = baseSurfaceY(surf, runStart, BIN_PX);
      ctx.moveTo(firstX, firstBaseY);
      ctx.lineTo(firstX, firstBaseY - arr[runStart]);
      for (let j = runStart + 1; j < runEnd; j++) {
        const x0 = surf.left + j * BIN_PX;
        const y0 = baseSurfaceY(surf, j, BIN_PX) - arr[j];
        const x1 = surf.left + (j + 1) * BIN_PX;
        const y1 = baseSurfaceY(surf, j + 1, BIN_PX) - arr[j + 1];
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
      }
      const lastX = surf.left + runEnd * BIN_PX;
      const lastBaseY = baseSurfaceY(surf, runEnd, BIN_PX);
      ctx.lineTo(lastX, lastBaseY - arr[runEnd]);
      ctx.lineTo(lastX, lastBaseY);
      if (surf.shape === "circle" || surf.baseProfile) {
        for (let b = runEnd - 1; b >= runStart; b--) {
          ctx.lineTo(surf.left + b * BIN_PX, baseSurfaceY(surf, b, BIN_PX));
        }
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      if (!isDark) {
        ctx.strokeStyle = "rgba(132, 170, 208, 0.52)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
  }
  _drawBottomDrift(maxH, isDark) {
    if (!this._floorEnabled) return;
    const endBin = this._bottomBins.length - 1;
    if (endBin <= 1) return;
    let peak = 0;
    for (let i = 0; i <= endBin; i++) {
      if (this._bottomBins[i] > peak) peak = this._bottomBins[i];
    }
    if (peak <= 0.25) return;
    const ctx = this._ctx;
    const grad = ctx.createLinearGradient(
      0,
      Math.max(0, this._h - peak - 8),
      0,
      this._h
    );
    if (isDark) {
      grad.addColorStop(0, "rgba(244, 249, 255, 0.92)");
      grad.addColorStop(0.4, "rgba(218, 232, 246, 0.95)");
      grad.addColorStop(1, "rgba(188, 210, 234, 0.97)");
    } else {
      grad.addColorStop(0, "rgba(218, 234, 250, 0.94)");
      grad.addColorStop(1, "rgba(170, 200, 230, 0.97)");
    }
    ctx.beginPath();
    ctx.moveTo(0, this._h);
    ctx.lineTo(0, this._h - this._bottomBins[0]);
    for (let j = 1; j < endBin; j++) {
      const x0 = j * BIN_PX;
      const y0 = this._h - this._bottomBins[j];
      const x1 = (j + 1) * BIN_PX;
      const y1 = this._h - this._bottomBins[j + 1];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }
    ctx.lineTo(endBin * BIN_PX, this._h - this._bottomBins[endBin]);
    ctx.lineTo(endBin * BIN_PX, this._h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    if (!isDark) {
      ctx.strokeStyle = "rgba(132, 170, 208, 0.5)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    for (const btn of this._boundExternalToggles.keys()) {
      if (!btn || btn.offsetParent === null) continue;
      const tr = btn.getBoundingClientRect();
      if (tr.width < 16 || tr.height < 16) continue;
      const midBin = Math.max(
        0,
        Math.min(endBin, Math.round((tr.left + tr.width * 0.5) / BIN_PX))
      );
      if (this._h - this._bottomBins[midBin] < tr.bottom + 4) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        const pad = 4;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(tr.left - pad, tr.top - pad, tr.width + pad * 2, tr.height + pad * 2, 10);
        } else {
          ctx.rect(tr.left - pad, tr.top - pad, tr.width + pad * 2, tr.height + pad * 2);
        }
        ctx.fillStyle = "rgba(0, 0, 0, 0.92)";
        ctx.fill();
        ctx.restore();
      }
    }
  }
  _tick() {
    if (!this.active || document.hidden || !this._connected) {
      this._rafId = null;
      return;
    }
    this._frameCounter++;
    if (this._frameCounter % 12 === 0) {
      this.refresh();
    }
    this._updateWeather();
    if (this._frameCounter % 15 === 0) {
      this._checkAvalanches();
    }
    const maxBottomH = this._maxBottomHeight();
    if (this._frameCounter % 2 === 0 && this._floorEnabled && this._bottomBins.length > 2) {
      for (let rp = 0; rp < 3; rp++) {
        relaxRange(this._bottomBins, 0, this._bottomBins.length - 1, maxBottomH);
      }
    }
    if (this._frameCounter % 30 === 0 && this._floorEnabled && !this._buryEnabled) {
      for (let cb = 0; cb < this._bottomBins.length; cb++) {
        if (this._bottomBins[cb] > maxBottomH) {
          this._bottomBins[cb] = maxBottomH + (this._bottomBins[cb] - maxBottomH) * 0.88;
        } else if (this._bottomBins[cb] > 42) {
          this._bottomBins[cb] *= 0.99;
        }
      }
    }
    const cfg = modeConfig(this._currentMode);
    const targetActive = this._desiredFlakeCount();
    let activeNow = 0;
    for (let a = 0; a < this._flakes.length; a++) {
      if (this._flakes[a].active) activeNow++;
    }
    let spawnBudget = Math.min(2, Math.max(0, targetActive - activeNow));
    if (spawnBudget > 0) {
      for (let sp = 0; sp < this._flakes.length && spawnBudget > 0; sp++) {
        if (!this._flakes[sp].active) {
          this._flakes[sp].active = true;
          this._spawnFlakeCoords(this._flakes[sp], false);
          activeNow++;
          spawnBudget--;
        }
      }
    }
    const isDark = this._isDark;
    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._w, this._h);
    const interactive = this._interactiveEnabled;
    const floorOn = this._floorEnabled;
    for (let i = 0; i < this._flakes.length; i++) {
      const f = this._flakes[i];
      if (!f.active) continue;
      f.phase += 0.014 * cfg.speedMult;
      f.y += f.vy * cfg.speedMult;
      f.x += f.vx + this._windCurrent * f.windSens + Math.sin(f.phase) * 0.35;
      if (interactive) {
        const dx = f.x - this._mouseX;
        const dy = f.y - this._mouseY;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1600 && d2 > 1) {
          const inv = 1 / Math.sqrt(d2);
          f.x += dx * inv * 2.2;
          f.y += dy * inv * 1.4;
        }
      }
      if (f.x > this._w + 16) {
        const leftGroundY = this._h - (this._bottomBins[0] || 0);
        if (floorOn && f.y >= leftGroundY - 18) {
          this._spawnFlakeCoords(f, false);
          continue;
        }
        f.x = -8;
      } else if (f.x < -16) {
        const rightGroundY = this._h - (this._bottomBins[this._bottomBins.length - 1] || 0);
        if (floorOn && f.y >= rightGroundY - 18) {
          this._spawnFlakeCoords(f, false);
          continue;
        }
        f.x = this._w + 8;
      }
      let recycled = false;
      if (f.x >= 0 && f.x <= this._w) {
        const gBin = Math.max(
          0,
          Math.min(this._bottomBins.length - 1, Math.round(f.x / BIN_PX))
        );
        const groundY = floorOn ? this._h - this._bottomBins[gBin] : this._h + 999;
        if (floorOn && f.y >= groundY - f.r) {
          depositBottom(this._bottomBins, f.x / BIN_PX, f.r, maxBottomH, cfg.depositMult);
          recycled = true;
        } else if (!f.fg) {
          for (let sIdx = 0; sIdx < this._visibleSurfaces.length; sIdx++) {
            const surf = this._visibleSurfaces[sIdx];
            if (surf.top < -10 || surf.top >= groundY || surf.top > this._h - 14) continue;
            const minX = surf.left + surf.minBin * BIN_PX;
            const maxX = surf.left + surf.maxBin * BIN_PX;
            if (f.x < minX || f.x > maxX) continue;
            const localBin = (f.x - surf.left) / BIN_PX;
            const bIdx = Math.max(surf.minBin, Math.min(surf.maxBin, Math.round(localBin)));
            const baseY = baseSurfaceY(surf, bIdx, BIN_PX);
            if (baseY < 6 || baseY >= groundY || baseY > this._h - 12) continue;
            const topSurfaceY = baseY - surf.bins[bIdx];
            if (f.y >= topSurfaceY - f.r && f.y <= baseY + 4.5) {
              depositOnSurface(surf, localBin, f.r * 0.88, cfg.depositMult, BIN_PX);
              recycled = true;
              break;
            }
          }
        } else if (!floorOn && f.y > this._h + 8) {
          recycled = true;
        }
        if (!recycled && !floorOn && f.y > this._h + 8) {
          recycled = true;
        }
      } else if (f.y > this._h + 12) {
        recycled = true;
      }
      if (recycled) {
        if (activeNow > targetActive) {
          f.active = false;
          activeNow--;
          continue;
        }
        this._spawnFlakeCoords(f, false);
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? `rgba(232, 240, 248, ${f.alpha.toFixed(2)})` : `rgba(112, 152, 192, ${(f.alpha * 0.92).toFixed(2)})`;
      ctx.fill();
    }
    for (let k = this._chunks.length - 1; k >= 0; k--) {
      const ch = this._chunks[k];
      ch.vy = Math.min(5.6, ch.vy + 0.095);
      ch.vx = ch.vx * 0.992 + this._windCurrent * 0.012;
      ch.x += ch.vx;
      ch.y += ch.vy;
      ch.alpha -= 3e-3;
      if (ch.alpha <= 0.06 || ch.x < 0 || ch.x > this._w || ch.y > this._h + 24) {
        this._chunks.splice(k, 1);
        continue;
      }
      let caught = false;
      for (let cs = 0; cs < this._visibleSurfaces.length; cs++) {
        const cSurf = this._visibleSurfaces[cs];
        if (cSurf.el && cSurf.el === ch.originEl) continue;
        if (cSurf.top < 12 || cSurf.top > this._h - 18) continue;
        const cMinX = cSurf.left + cSurf.minBin * BIN_PX;
        const cMaxX = cSurf.left + cSurf.maxBin * BIN_PX;
        if (ch.x < cMinX || ch.x > cMaxX) continue;
        const cLocal = (ch.x - cSurf.left) / BIN_PX;
        const cBin = Math.max(cSurf.minBin, Math.min(cSurf.maxBin, Math.round(cLocal)));
        const cBase = baseSurfaceY(cSurf, cBin, BIN_PX);
        const cTop = cBase - cSurf.bins[cBin];
        if (ch.y >= cTop - ch.r && ch.y <= cBase + 6 && Math.random() < 0.44) {
          depositOnSurface(cSurf, cLocal, ch.r * 1.15, 1.15, BIN_PX);
          caught = true;
          break;
        }
      }
      if (caught) {
        this._chunks.splice(k, 1);
        continue;
      }
      if (floorOn) {
        const bgBin = Math.max(
          0,
          Math.min(this._bottomBins.length - 1, Math.round(ch.x / BIN_PX))
        );
        if (ch.y >= this._h - this._bottomBins[bgBin] - ch.r) {
          depositBottom(this._bottomBins, ch.x / BIN_PX, ch.r * 0.95, maxBottomH, 1);
          this._chunks.splice(k, 1);
          continue;
        }
      }
      ctx.beginPath();
      ctx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? `rgba(238, 246, 255, ${ch.alpha.toFixed(2)})` : `rgba(128, 166, 204, ${ch.alpha.toFixed(2)})`;
      ctx.fill();
    }
    for (let d = 0; d < this._visibleSurfaces.length; d++) {
      const vs = this._visibleSurfaces[d];
      if (vs.top > -32 && vs.top < this._h + 20) {
        this._drawSurfaceDrift(vs, isDark);
      }
    }
    this._drawBottomDrift(maxBottomH, isDark);
    this._rafId = requestAnimationFrame(this._tickBound);
  }
  _handleScroll() {
    if (!this.active || this._visibleSurfaces.length === 0) return;
    const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const dy = curY - this._lastScrollY;
    this._lastScrollY = curY;
    if (dy !== 0) {
      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        if (!this._visibleSurfaces[i].isSticky) {
          this._visibleSurfaces[i].top -= dy;
        }
      }
    }
  }
  _handlePointerMove(e) {
    const prevX = this._mouseX;
    this._mouseX = e.clientX;
    this._mouseY = e.clientY;
    if (!this.active || !this._interactiveEnabled) return;
    const vxHint = prevX > -9e3 ? Math.max(-4, Math.min(4, (e.clientX - prevX) * 0.18)) : 0;
    if (this._floorEnabled && this._bottomBins.length > 0) {
      const bc = Math.max(
        0,
        Math.min(this._bottomBins.length - 1, Math.round(this._mouseX / BIN_PX))
      );
      let brushedFloor = 0;
      for (let k = -10; k <= 10; k++) {
        const bIdx = bc + k;
        if (bIdx < 0 || bIdx >= this._bottomBins.length) continue;
        const snowTopY = this._h - this._bottomBins[bIdx];
        if (this._mouseY >= snowTopY - 24) {
          const falloff = 1 - Math.abs(k) / 11;
          const targetDepth = Math.max(0, this._h - this._mouseY - 18 * falloff);
          const shaved = this._bottomBins[bIdx] - 15 * falloff;
          const before = this._bottomBins[bIdx];
          const after = Math.max(0, Math.min(before, Math.max(targetDepth, shaved)));
          brushedFloor += before - after;
          this._bottomBins[bIdx] = after;
        }
      }
      if (brushedFloor > 6 && this._chunks.length < MAX_CHUNKS) {
        this._chunks.push({
          x: this._mouseX + (-4 + Math.random() * 8),
          y: Math.min(this._h - 8, this._mouseY + 4),
          r: 1.4 + Math.random() * 1.8,
          vx: vxHint + (-0.8 + Math.random() * 1.6),
          vy: -1.4 - Math.random() * 1.4,
          alpha: 0.72,
          originEl: null
        });
      }
    }
    for (let i = 0; i < this._visibleSurfaces.length; i++) {
      const surf = this._visibleSurfaces[i];
      if (this._mouseX < surf.left - 14 || this._mouseX > surf.right + 14) continue;
      const lc = Math.round((this._mouseX - surf.left) / BIN_PX);
      let brushed = 0;
      for (let m = -8; m <= 8; m++) {
        const cIdx = lc + m;
        if (cIdx < surf.minBin || cIdx > surf.maxBin) continue;
        const by = baseSurfaceY(surf, cIdx, BIN_PX);
        if (Math.abs(this._mouseY - (by - surf.bins[cIdx] * 0.5)) < 26) {
          const before = surf.bins[cIdx];
          const after = Math.max(0, before - 9 * (1 - Math.abs(m) / 9));
          brushed += before - after;
          surf.bins[cIdx] = after;
        }
      }
      if (brushed > 5 && this._chunks.length < MAX_CHUNKS) {
        this._chunks.push({
          x: this._mouseX + (-3 + Math.random() * 6),
          y: this._mouseY - 2,
          r: 1.3 + Math.random() * 1.9,
          vx: vxHint + (-0.9 + Math.random() * 1.8),
          vy: -1.2 - Math.random() * 1.2,
          alpha: 0.74,
          originEl: surf.el || null
        });
      }
    }
  }
  _handleResize() {
    if (!this._canvas || !this._ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._w = window.innerWidth || document.documentElement.clientWidth || 1280;
    this._h = window.innerHeight || document.documentElement.clientHeight || 720;
    this._canvas.width = Math.floor(this._w * dpr);
    this._canvas.height = Math.floor(this._h * dpr);
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._bottomBins = ensureBinsArray(this._bottomBins, this._w, BIN_PX);
    this._ensurePool(true);
    this.refresh();
  }
  _handleVisibility() {
    if (document.hidden && this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    } else if (!document.hidden && this.active && this._rafId === null) {
      this.refresh();
      this._rafId = requestAnimationFrame(this._tickBound);
    }
  }
};
function defineSnowDrift(tagName = "snow-drift") {
  if (typeof window !== "undefined" && typeof customElements !== "undefined" && !customElements.get(tagName)) {
    customElements.define(tagName, SnowDriftElement);
  }
  return SnowDriftElement;
}
defineSnowDrift();
