/*! @wojcieh/snow-drift v2.2.3 | MIT License | (c) 2026 Wojciech Marusiak (https://www.wojcieh.net) */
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
  FLAKE_STYLES: () => FLAKE_STYLES,
  MODES: () => MODES,
  SUPPORTED_LANGS: () => SUPPORTED_LANGS,
  SnowDriftElement: () => SnowDriftElement,
  classifySurfaceShape: () => classifySurfaceShape,
  defineSnowDrift: () => defineSnowDrift,
  parseBorderRadiusPx: () => parseBorderRadiusPx,
  parseFloorHeightCap: () => parseFloorHeightCap,
  parseRgbLuminance: () => parseRgbLuminance,
  parseSantaInterval: () => parseSantaInterval,
  parseSantaSpeed: () => parseSantaSpeed,
  registerLocale: () => registerLocale,
  resolveSnowLang: () => resolveSnowLang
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
  return Object.hasOwn(MODE_CONFIGS, mode) ? MODE_CONFIGS[mode] : MODE_CONFIGS.normal;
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
function parseFloorHeightCap(rawVal, viewportH, buryActive = false) {
  const safeH = Math.max(120, Number(viewportH) || 720);
  const defaultLow = Math.min(68, Math.max(30, safeH * 0.075));
  const fallback = buryActive ? safeH : defaultLow;
  if (rawVal === null || rawVal === void 0 || String(rawVal).trim() === "") {
    return fallback;
  }
  const clean = String(rawVal).trim().toLowerCase();
  if (clean === "full" || clean === "unlimited" || clean === "max") {
    return buryActive ? safeH : defaultLow;
  }
  if (clean === "none" || clean === "0") return 0;
  const num = parseFloat(clean);
  if (!Number.isFinite(num) || num < 0) return fallback;
  let px;
  if (clean.endsWith("vh") || clean.endsWith("%")) {
    px = num / 100 * safeH;
  } else {
    px = num;
  }
  const clamped = Math.max(0, Math.min(safeH, px));
  return buryActive ? clamped : Math.min(defaultLow, clamped);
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
function sampleFloorSlope(bottomBins, binIdx, binPx = BIN_PX) {
  const len = bottomBins ? bottomBins.length : 0;
  if (len < 3) return 0;
  const bL = Math.max(0, Math.min(len - 1, binIdx - 2));
  const bR = Math.max(0, Math.min(len - 1, binIdx + 2));
  if (bR <= bL) return 0;
  return (bottomBins[bL] - bottomBins[bR]) / ((bR - bL) * binPx);
}
function sampleSurfaceSlope(surf, binIdx, binPx = BIN_PX) {
  if (!surf || !surf.bins || surf.maxBin <= surf.minBin) return 0;
  const bL = Math.max(surf.minBin, Math.min(surf.maxBin, binIdx - 2));
  const bR = Math.max(surf.minBin, Math.min(surf.maxBin, binIdx + 2));
  if (bR <= bL) return 0;
  const yL = baseSurfaceY(surf, bL, binPx) - surf.bins[bL];
  const yR = baseSurfaceY(surf, bR, binPx) - surf.bins[bR];
  return (yR - yL) / ((bR - bL) * binPx);
}
function slopeFactor(surf, binIdx, binPx = BIN_PX) {
  if (surf.shape === "circle") {
    const nx = (binIdx * binPx - surf.radius) / Math.max(1, surf.radius);
    const c = Math.max(0, 1 - nx * nx * 1.35);
    return Math.pow(c, 0.75);
  }
  if (binIdx - surf.minBin < 3) {
    const boostL = surf.corniceL ? Math.min(0.65, surf.corniceL * 0.05) : 0;
    return Math.min(1, (binIdx - surf.minBin + 1) * 0.28 + boostL);
  }
  if (surf.maxBin - binIdx < 3) {
    const boostR = surf.corniceR ? Math.min(0.65, surf.corniceR * 0.05) : 0;
    return Math.min(1, (surf.maxBin - binIdx + 1) * 0.28 + boostR);
  }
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
  const crustBonus = surf.crust ? 1 + Math.min(0.16, surf.crust * 0.16) : 1;
  const threshold = surf.maxH * gustPush * crustBonus;
  let bestIdx = -1;
  let bestRatio = 0;
  for (let b = surf.minBin + 1; b < surf.maxBin; b++) {
    const localCap = Math.max(
      4.5,
      surf.maxH * Math.max(0.32, slopeFactor(surf, b, binPx))
    );
    const effCap = localCap * gustPush * crustBonus;
    const ratio = surf.bins[b] / effCap;
    if (surf.bins[b] >= Math.min(threshold, effCap) && ratio > bestRatio) {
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
function applyScrollToSurface(surf, scrollDy, liveRect = null) {
  let moveDy = scrollDy;
  if (surf.isSticky) {
    if (liveRect) {
      const prevElTop = surf.elTop !== void 0 ? surf.elTop : surf.top;
      moveDy = prevElTop - liveRect.top;
      surf.elTop = liveRect.top;
      if (surf.shape !== "text") {
        surf.left = liveRect.left;
        surf.right = liveRect.right;
      }
    } else {
      moveDy = 0;
    }
  } else if (surf.elTop !== void 0) {
    surf.elTop -= scrollDy;
  }
  if (moveDy !== 0) {
    surf.top -= moveDy;
    if (surf.bottom !== void 0) surf.bottom -= moveDy;
  }
  return moveDy;
}
function isOccludedBySticky(x, y, surf, stickyBlockers) {
  if (!stickyBlockers || stickyBlockers.length === 0 || surf && surf.isSticky) {
    return false;
  }
  for (let i = 0; i < stickyBlockers.length; i++) {
    const sb = stickyBlockers[i];
    if (surf && sb.el && sb.el === surf.el) continue;
    if (x >= sb.left && x <= sb.right && y >= sb.top + 2 && y <= sb.bottom) {
      return true;
    }
  }
  return false;
}

// src/santa.js
var SANTA_SPEED_PRESETS = {
  slow: 0.4,
  chill: 0.4,
  cozy: 0.7,
  normal: 1,
  fast: 2.5,
  turbo: 6.5,
  supersonic: 16
};
var SANTA_INTERVAL_PRESETS = {
  nonstop: 0.6,
  continuous: 0.6,
  often: 5,
  frequent: 8,
  normal: 18,
  chill: 35,
  rare: 60,
  epic: 180,
  manual: 0,
  off: 0,
  never: 0
};
var GIFT_PALETTES = [
  { box: "#dc2626", lid: "#ef4444", ribbon: "#fde047" },
  { box: "#0284c7", lid: "#38bdf8", ribbon: "#f8fafc" },
  { box: "#15803d", lid: "#22c55e", ribbon: "#ef4444" },
  { box: "#7c3aed", lid: "#a78bfa", ribbon: "#fde047" },
  { box: "#d97706", lid: "#f59e0b", ribbon: "#fef08a" }
];
function parseSantaSpeed(val, fallback = 1) {
  if (val === null || val === void 0 || val === "") return fallback;
  const clean = String(val).trim().toLowerCase();
  if (Object.hasOwn(SANTA_SPEED_PRESETS, clean)) {
    return SANTA_SPEED_PRESETS[clean];
  }
  const n = parseFloat(clean);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.2, Math.min(25, n));
}
function parseSantaInterval(val, fallback = 24) {
  if (val === null || val === void 0 || val === "") return fallback;
  const clean = String(val).trim().toLowerCase();
  if (Object.hasOwn(SANTA_INTERVAL_PRESETS, clean)) {
    return SANTA_INTERVAL_PRESETS[clean];
  }
  const n = parseFloat(clean);
  if (!Number.isFinite(n)) return fallback;
  if (n <= 0) return 0;
  return Math.max(0.4, Math.min(3600, n));
}
function normalizeGiftMode(val) {
  if (val === null || val === void 0) return "normal";
  const clean = String(val).trim().toLowerCase();
  if (clean === "false" || clean === "0" || clean === "off" || clean === "none") {
    return "off";
  }
  if (clean === "rare" || clean === "low") return "rare";
  if (clean === "rain" || clean === "party" || clean === "lots" || clean === "frequent") {
    return "rain";
  }
  return "normal";
}
function normalizeSantaDefrost(val) {
  if (val === null || val === void 0 || val === "") return "off";
  const clean = String(val).trim().toLowerCase();
  if (clean === "tunnel" || clean === "mole" || clean === "kret" || clean === "burrow" || clean === "dig") {
    return "tunnel";
  }
  if (clean === "plow" || clean === "melt" || clean === "heat" || clean === "thermal" || clean === "on" || clean === "true" || clean === "1") {
    return "plow";
  }
  return "off";
}
function getRudolphNoseCoords(flight) {
  if (!flight || flight.done) return null;
  const s = flight.scale || 1;
  const pitch = Math.max(
    -0.28,
    Math.min(0.28, Math.atan2(flight.vy || 0, Math.abs(flight.vx || 1)))
  );
  const leadIdx = Math.max(0, (flight.reindeer || 1) - 1);
  const rx = 54 + leadIdx * 32;
  const ry = -2 + Math.sin((flight.gallopPhase || 0) - leadIdx * 0.85) * 3.4;
  const lx = rx + 18.8;
  const ly = ry - 11.5;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    x: flight.x + (lx * cosP - ly * sinP) * s * flight.dir,
    y: flight.y + (lx * sinP + ly * cosP) * s,
    r: 34 * s
  };
}
function getSleighTailX(flight) {
  if (!flight) return 0;
  const tailLocal = (flight.elves || 0) >= 3 ? 96 : 46;
  return flight.x - flight.dir * tailLocal * (flight.scale || 1);
}
function computeSantaTargetY(viewportH, scale = 1, defrost = "off", maxFloorSnow = 0, rng = Math.random) {
  const mode = normalizeSantaDefrost(defrost);
  const snowH = Math.max(0, Number(maxFloorSnow) || 0);
  const snowTopY = viewportH - snowH;
  let minY = Math.max(68, viewportH * 0.11);
  let maxY = Math.max(minY + 40, Math.min(viewportH * 0.46, viewportH - 180));
  if (mode === "off" && snowH > 0) {
    const skyCeiling = snowTopY - 52 * scale;
    maxY = Math.min(maxY, skyCeiling);
    minY = Math.min(minY, Math.max(46, maxY - 24));
    if (maxY < minY) maxY = minY;
  } else if (mode === "tunnel") {
    if (snowH >= 115) {
      const ceilMargin = Math.max(76 * scale, snowH * 0.44);
      const deepY = Math.min(viewportH - 56 * scale, snowTopY + ceilMargin);
      minY = Math.max(snowTopY + 66 * scale, deepY - 18 * scale);
      maxY = Math.min(viewportH - 54 * scale, deepY + 18 * scale);
      if (minY > maxY) minY = maxY = deepY;
    } else {
      minY = maxY = Math.max(68, viewportH - Math.max(44, snowH * 0.55));
    }
  } else if (mode === "plow") {
    if (snowH >= 55) {
      minY = Math.max(60, snowTopY + Math.min(34 * scale, snowH * 0.2));
      maxY = Math.min(viewportH - 68 * scale, snowTopY + Math.min(130 * scale, snowH * 0.52));
      if (minY > maxY) minY = maxY = Math.max(60, Math.min(viewportH - 68 * scale, snowTopY + 18));
    } else {
      minY = Math.max(68, viewportH - 96 * scale);
      maxY = Math.max(minY, viewportH - 64 * scale);
    }
  }
  return minY + rng() * Math.max(0, maxY - minY);
}
function clampSantaInt(val, fallback, min, max) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
function createSantaFlight(viewportW, viewportH, opts = {}, rng = Math.random) {
  const reindeer = clampSantaInt(opts.reindeer, 3, 1, 9);
  const elves = clampSantaInt(opts.elves, 2, 0, 5);
  const scale = Math.max(0.45, Math.min(2.2, Number(opts.scale) || 1));
  const speedMult = parseSantaSpeed(opts.speed, 1);
  const dir = opts.direction === "left" ? -1 : opts.direction === "right" ? 1 : rng() < 0.5 ? 1 : -1;
  const teamSpan = (58 + reindeer * 32 + (elves >= 3 ? 62 : 12)) * scale;
  const startX = dir === 1 ? -teamSpan - 40 : viewportW + teamSpan + 40;
  const endX = dir === 1 ? viewportW + teamSpan + 60 : -teamSpan - 60;
  const defrost = normalizeSantaDefrost(opts.defrost);
  const maxFloorSnow = Math.max(0, Number(opts.maxFloorSnow) || 0);
  const baseY = computeSantaTargetY(viewportH, scale, defrost, maxFloorSnow, rng);
  const waveAmp = (16 + rng() * 24) * scale;
  const waveFreq = 32e-4 + rng() * 18e-4;
  const wavePhase = rng() * Math.PI * 2;
  const climbSlope = defrost === "tunnel" ? 0 : -0.06 + rng() * 0.12;
  const baseSpeed = 2.55 + rng() * 0.65;
  const giftMode = normalizeGiftMode(opts.gifts);
  const dropXs = [];
  if (giftMode !== "off") {
    const count = giftMode === "rain" ? 8 + Math.floor(rng() * 4) : giftMode === "rare" ? 1 : 3;
    const edgePad = viewportW < 640 ? 28 : 70;
    const usableW = Math.max(80, viewportW - edgePad * 2);
    for (let i = 0; i < count; i++) {
      const slotStart = edgePad + usableW * i / count;
      const slotSpan = usableW / count * 0.85;
      dropXs.push(slotStart + rng() * slotSpan);
    }
    dropXs.sort((a, b) => dir === 1 ? a - b : b - a);
  }
  return {
    x: startX,
    prevX: startX,
    y: baseY,
    baseY,
    targetBaseY: baseY,
    startX,
    endX,
    viewportW,
    dir,
    scale,
    reindeer,
    elves,
    baseSpeed,
    speedMult,
    vx: dir * baseSpeed * speedMult,
    vy: 0,
    waveAmp,
    waveFreq,
    wavePhase,
    climbSlope,
    gallopPhase: rng() * Math.PI * 2,
    tick: 0,
    giftMode,
    defrost,
    meltingNow: 0,
    drawOverFloor: defrost !== "off",
    prevNoseX: null,
    prevNoseY: null,
    dropXs,
    nextDropIdx: 0,
    message: opts.message !== void 0 ? String(opts.message) : "",
    done: false
  };
}
function rescheduleFlightGifts(flight, rawMode, rng = Math.random) {
  if (!flight || flight.done) return;
  const giftMode = normalizeGiftMode(rawMode);
  flight.giftMode = giftMode;
  flight.dropXs = [];
  flight.nextDropIdx = 0;
  if (giftMode === "off") return;
  const vw = flight.viewportW || 1280;
  const edgePad = vw < 640 ? 28 : 70;
  const sackX = flight.x - flight.dir * 23 * flight.scale;
  const startBound = flight.dir === 1 ? Math.max(edgePad, sackX + 20) : Math.min(vw - edgePad, sackX - 20);
  const endBound = flight.dir === 1 ? vw - edgePad : edgePad;
  const remSpan = (endBound - startBound) * flight.dir;
  if (remSpan < 40) return;
  const fullCount = giftMode === "rain" ? 9 : giftMode === "rare" ? 1 : 3;
  const frac = Math.min(1, remSpan / Math.max(80, vw - edgePad * 2));
  const count = Math.max(1, Math.round(fullCount * frac));
  for (let i = 0; i < count; i++) {
    const slotStart = startBound + flight.dir * (remSpan * i / count);
    const slotSpan = remSpan / count * 0.82;
    flight.dropXs.push(slotStart + flight.dir * rng() * slotSpan);
  }
  flight.dropXs.sort((a, b) => flight.dir === 1 ? a - b : b - a);
}
function createGiftObject(x, y, vx, vy, scale = 1, rng = Math.random) {
  const pal = GIFT_PALETTES[Math.floor(rng() * GIFT_PALETTES.length)];
  const size = (13.5 + rng() * 4.5) * Math.max(0.85, Math.min(1.75, scale));
  return {
    x,
    y,
    vx,
    vy,
    size,
    rot: -0.25 + rng() * 0.5,
    vrot: -0.045 + rng() * 0.09,
    swayPhase: rng() * Math.PI * 2,
    idlePhase: rng() * Math.PI * 2,
    palette: pal,
    landed: false,
    bounces: 0,
    countedLanded: false,
    surfaceEl: null,
    isSticky: false,
    localXOffset: 0,
    localYOffset: 0,
    burial: 0,
    snowCap: 0,
    restFrames: 0,
    maxRestFrames: 950 + Math.floor(rng() * 400),
    alpha: 1
  };
}
function stepSantaFlight(flight, dustList, maxDust = 280, rng = Math.random, giftList = null, maxGifts = 28) {
  if (!flight || flight.done) return false;
  const prevX = flight.x;
  const prevY = flight.y;
  flight.prevX = prevX;
  flight.tick++;
  flight.x += flight.vx;
  const spdRatio = Math.max(0.5, Math.abs(flight.vx) / 2.7);
  flight.gallopPhase += 0.21 * Math.min(3.6, Math.pow(spdRatio, 0.72));
  if (Number.isFinite(flight.targetBaseY) && Math.abs(flight.targetBaseY - flight.baseY) > 0.4) {
    flight.baseY += (flight.targetBaseY - flight.baseY) * 0.085;
  }
  const distTraveled = (flight.x - flight.startX) * flight.dir;
  const ampDamp = flight.defrost === "tunnel" ? 0.22 : flight.speedMult >= 5 ? 0.38 : 1;
  const slopeDamp = flight.defrost === "tunnel" ? 0 : ampDamp;
  flight.y = flight.baseY + Math.sin(distTraveled * flight.waveFreq + flight.wavePhase) * flight.waveAmp * ampDamp + distTraveled * flight.climbSlope * 0.14 * slopeDamp;
  flight.vy = flight.y - prevY;
  if (flight.dir === 1 && flight.x > flight.endX || flight.dir === -1 && flight.x < flight.endX) {
    flight.done = true;
    return false;
  }
  if (giftList && flight.dropXs && flight.nextDropIdx < flight.dropXs.length) {
    const sackX = flight.x - flight.dir * 23 * flight.scale;
    while (flight.nextDropIdx < flight.dropXs.length) {
      const targetX = flight.dropXs[flight.nextDropIdx];
      const crossed = flight.dir === 1 ? sackX >= targetX : sackX <= targetX;
      if (!crossed) break;
      flight.nextDropIdx++;
      if (giftList.length < maxGifts) {
        const vw = flight.viewportW || 1280;
        const clampedX = Math.max(24, Math.min(vw - 24, sackX));
        const sackY = Math.max(16, flight.y - 12 * flight.scale);
        const tossVx = Math.max(-3.5, Math.min(3.5, flight.vx * 0.18)) + (-0.8 + rng() * 1.6);
        const tossVy = -2.1 - rng() * 1.1;
        const giftScale = flight.scale * (vw < 768 ? 1.28 : 1);
        giftList.push(
          createGiftObject(clampedX, sackY, tossVx, tossVy, giftScale, rng)
        );
      }
    }
  }
  if (dustList && dustList.length < maxDust) {
    const s = flight.scale;
    const pitch = Math.max(-0.28, Math.min(0.28, Math.atan2(flight.vy, Math.abs(flight.vx))));
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const emitLocal = (lx, ly, warm) => {
      if (dustList.length >= maxDust) return;
      const wx = flight.x + (lx * cosP - ly * sinP) * s * flight.dir;
      const wy = flight.y + (lx * sinP + ly * cosP) * s;
      dustList.push({
        x: wx + (-2 + rng() * 4),
        y: wy + (-2 + rng() * 4),
        vx: -flight.vx * (0.12 + rng() * 0.14) + (-0.25 + rng() * 0.5),
        vy: -0.25 + rng() * 0.65,
        r: (1 + rng() * 1.9) * Math.min(1.3, s),
        alpha: 0.85 + rng() * 0.15,
        warm,
        twinkle: rng() * Math.PI * 2
      });
    };
    const burstCount = flight.speedMult >= 10 ? 4 : flight.speedMult >= 4 ? 2 : 1;
    for (let b = 0; b < burstCount; b++) {
      const interp = burstCount > 1 ? b / burstCount : 0;
      const baseX = flight.x - (flight.x - prevX) * interp;
      const wx = baseX + (-28 * cosP - 14 * sinP) * s * flight.dir;
      const wy = flight.y + (-28 * sinP + 14 * cosP) * s;
      if (dustList.length < maxDust) {
        dustList.push({
          x: wx + (-2 + rng() * 4),
          y: wy + (-2 + rng() * 4),
          vx: -flight.vx * (0.08 + rng() * 0.1) + (-0.25 + rng() * 0.5),
          vy: -0.25 + rng() * 0.65,
          r: (1.1 + rng() * 1.9) * Math.min(1.35, s),
          alpha: 0.9,
          warm: b % 2 === 0,
          twinkle: rng() * Math.PI * 2
        });
      }
    }
    if (flight.tick % 2 === 0) {
      const deerIdx = Math.floor(rng() * flight.reindeer);
      emitLocal(52 + deerIdx * 32, 11, rng() < 0.65);
    }
    if (flight.elves >= 3 && flight.tick % 3 === 0) {
      emitLocal(-76, 14, false);
    }
  }
  return true;
}
function stepSantaDust(dustList, windCurrent = 0) {
  for (let i = dustList.length - 1; i >= 0; i--) {
    const d = dustList[i];
    d.x += d.vx + windCurrent * 0.08;
    d.y += d.vy;
    d.vy += 8e-3;
    d.twinkle += 0.22;
    d.alpha -= 0.011;
    if (d.alpha <= 0.03) {
      dustList.splice(i, 1);
    }
  }
}
function drawSantaDust(ctx, dustList, isDark) {
  if (!dustList || dustList.length === 0) return;
  ctx.save();
  for (let i = 0; i < dustList.length; i++) {
    const d = dustList[i];
    const pulse = 0.68 + 0.32 * Math.sin(d.twinkle);
    const a = Math.max(0, Math.min(1, d.alpha * pulse));
    if (d.warm) {
      ctx.fillStyle = isDark ? `rgba(253, 224, 71, ${a.toFixed(2)})` : `rgba(217, 119, 6, ${a.toFixed(2)})`;
    } else {
      ctx.fillStyle = isDark ? `rgba(186, 230, 253, ${a.toFixed(2)})` : `rgba(2, 132, 199, ${a.toFixed(2)})`;
    }
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (0.8 + 0.3 * pulse), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawElf(ctx, x, y, wavePhase, hatHue, isDark, scaleHint = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleHint, scaleHint);
  ctx.fillStyle = hatHue === "teal" ? "#0d9488" : "#15803d";
  ctx.beginPath();
  ctx.moveTo(-4.5, 6);
  ctx.lineTo(-3.2, -3.5);
  ctx.lineTo(3.5, -3.5);
  ctx.lineTo(4.8, 6);
  ctx.closePath();
  ctx.fill();
  const armAng = -0.75 + Math.sin(wavePhase) * 0.48;
  ctx.strokeStyle = hatHue === "teal" ? "#0f766e" : "#166534";
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(1.5, -1.5);
  ctx.lineTo(1.5 + Math.cos(armAng) * 6.5, -1.5 + Math.sin(armAng) * 6.5);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-3.6, -4.1, 7.2, 1.8);
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0.4, -7.2, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hatHue === "teal" ? "#14b8a6" : "#22c55e";
  ctx.beginPath();
  ctx.moveTo(-3.4, -8.8);
  ctx.quadraticCurveTo(-1.5, -15.5, -7.2, -13.8);
  ctx.quadraticCurveTo(-2.5, -12, 3.6, -8.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = isDark ? "#fef08a" : "#ffffff";
  ctx.beginPath();
  ctx.arc(-7.3, -13.7, 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawReindeer(ctx, rx, ry, stridePhase, isRudolph, isDark, meltHeat = 0, defrostMode = "off") {
  ctx.save();
  ctx.translate(rx, ry);
  const pitch = Math.cos(stridePhase) * 0.065;
  ctx.rotate(pitch);
  const furMain = isDark ? "#b45309" : "#6b3410";
  const furDark = isDark ? "#78350f" : "#451a03";
  const antlerCol = isDark ? "#fde68a" : "#78350f";
  const fA = Math.sin(stridePhase) * 0.62;
  const hA = Math.sin(stridePhase + Math.PI * 0.82) * 0.62;
  function drawLeg(ox, oy, ang, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.85;
    ctx.lineCap = "round";
    const kx = ox + Math.sin(ang) * 5.2;
    const ky = oy + Math.cos(ang) * 5.2;
    const fx = kx + Math.sin(ang - 0.35) * 4.8;
    const fy = ky + Math.cos(ang - 0.35) * 4.8;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }
  drawLeg(6.2, 2.5, fA + 0.28, furDark);
  drawLeg(-6.8, 2.5, hA - 0.22, furDark);
  ctx.fillStyle = furMain;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.8, 4.4, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5.5, -2.5);
  ctx.quadraticCurveTo(9.8, -8.5, 11.2, -12.2);
  ctx.lineTo(14.2, -10.5);
  ctx.quadraticCurveTo(12.2, -4.5, 8.2, 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(14.4, -12, 4.3, 2.5, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(10.2, -13.6, 2.1, 1, -0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(-10.2, -2.4, 2.4, 1.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  drawLeg(7, 2.6, -fA + 0.12, furMain);
  drawLeg(-5.8, 2.6, -hA - 0.1, furMain);
  ctx.strokeStyle = antlerCol;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(11.8, -14);
  ctx.quadraticCurveTo(9.5, -19.5, 5.8, -21.2);
  ctx.moveTo(9.6, -17.6);
  ctx.lineTo(12.4, -20.8);
  ctx.moveTo(7.9, -19.4);
  ctx.lineTo(8.8, -22.6);
  ctx.stroke();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(6.8, -4.6);
  ctx.lineTo(9.5, 1.4);
  ctx.stroke();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(8.6, 1.8, 1.4, 0, Math.PI * 2);
  ctx.fill();
  if (isRudolph) {
    const heat = Math.max(0, Math.min(1, meltHeat || 0));
    if (defrostMode === "plow") {
      const jetLen = 46 + heat * 36;
      const jetSpread = 16 + heat * 14;
      const jetGrad = ctx.createLinearGradient(18.8, -11.5, 18.8 + jetLen, -11.5);
      jetGrad.addColorStop(0, "rgba(255, 251, 200, 0.92)");
      jetGrad.addColorStop(0.32, "rgba(249, 115, 22, 0.68)");
      jetGrad.addColorStop(0.7, "rgba(239, 68, 68, 0.28)");
      jetGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(18.8, -11.5);
      ctx.lineTo(18.8 + jetLen, -11.5 - jetSpread);
      ctx.quadraticCurveTo(18.8 + jetLen + 10, -11.5, 18.8 + jetLen, -11.5 + jetSpread);
      ctx.closePath();
      ctx.fill();
    } else if (defrostMode === "tunnel") {
      const digR = 20 + heat * 14;
      const digGrad = ctx.createRadialGradient(22, -11.5, 1, 22, -11.5, digR);
      digGrad.addColorStop(0, "rgba(255, 237, 213, 0.92)");
      digGrad.addColorStop(0.4, "rgba(239, 68, 68, 0.55)");
      digGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = digGrad;
      ctx.beginPath();
      ctx.arc(22, -11.5, digR, 0, Math.PI * 2);
      ctx.fill();
    }
    const glowR = 8.5 + heat * 15;
    const glow = ctx.createRadialGradient(18.8, -11.5, 0.5, 18.8, -11.5, glowR);
    glow.addColorStop(0, heat > 0.15 ? "rgba(255, 247, 205, 0.99)" : "rgba(254, 202, 202, 0.98)");
    glow.addColorStop(0.28, heat > 0.15 ? "rgba(249, 115, 22, 0.92)" : "rgba(239, 68, 68, 0.85)");
    glow.addColorStop(0.62, `rgba(239, 68, 68, ${(0.25 + heat * 0.45).toFixed(2)})`);
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(18.8, -11.5, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = defrostMode === "plow" ? "#fb923c" : "#ef4444";
    ctx.beginPath();
    ctx.arc(18.8, -11.5, 2 + heat * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawSantaFlight(ctx, flight, isDark) {
  if (!flight || flight.done) return;
  const pitch = Math.max(
    -0.28,
    Math.min(0.28, Math.atan2(flight.vy, Math.abs(flight.vx)))
  );
  ctx.save();
  ctx.translate(flight.x, flight.y);
  ctx.scale(flight.dir * flight.scale, flight.scale);
  ctx.rotate(pitch);
  const runnerCol = isDark ? "#cbd5e1" : "#475569";
  const goldCol = isDark ? "#fbbf24" : "#d97706";
  if (flight.elves >= 3) {
    const extraElves = Math.min(3, flight.elves - 2);
    const sledW = 24 + extraElves * 10;
    const sledLeft = -56 - sledW;
    const sledRight = -52;
    const bob = Math.sin(flight.gallopPhase * 1.1 + 1.4) * 1.8;
    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-34, 9);
    ctx.quadraticCurveTo(-44, 14 + bob * 0.5, sledRight + 3, 9 + bob);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, bob);
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sledLeft, 12);
    ctx.lineTo(sledRight, 12);
    ctx.quadraticCurveTo(sledRight + 6, 12, sledRight + 4, 6.5);
    ctx.stroke();
    for (let e = 0; e < extraElves; e++) {
      const ex = sledRight - 9 - e * 10.5;
      drawElf(
        ctx,
        ex,
        5.8,
        flight.gallopPhase * 1.3 + e * 1.7,
        e % 2 === 0 ? "green" : "teal",
        isDark,
        0.9
      );
    }
    ctx.restore();
  }
  const deerCoords = [];
  for (let i = 0; i < flight.reindeer; i++) {
    const rx = 54 + i * 32;
    const ry = -2 + Math.sin(flight.gallopPhase - i * 0.85) * 3.4;
    deerCoords.push({ rx, ry, stride: flight.gallopPhase - i * 0.85 });
  }
  ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.82)" : "rgba(180, 83, 9, 0.78)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(6, -7);
  for (let i = 0; i < deerCoords.length; i++) {
    const dc = deerCoords[i];
    const prevX = i === 0 ? 6 : deerCoords[i - 1].rx + 8;
    const prevY = i === 0 ? -7 : deerCoords[i - 1].ry - 2;
    const midX = (prevX + dc.rx + 8) * 0.5;
    const midY = (prevY + dc.ry - 2) * 0.5 + 3.2;
    ctx.quadraticCurveTo(midX, midY, dc.rx + 8, dc.ry - 2);
  }
  ctx.stroke();
  for (let i = 0; i < deerCoords.length; i++) {
    const dc = deerCoords[i];
    drawReindeer(
      ctx,
      dc.rx,
      dc.ry,
      dc.stride,
      i === deerCoords.length - 1,
      isDark,
      flight.meltingNow || 0,
      flight.defrost || "off"
    );
  }
  ctx.strokeStyle = runnerCol;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-39, 11.5);
  ctx.quadraticCurveTo(-35, 14, -28, 14);
  ctx.lineTo(19, 14);
  ctx.quadraticCurveTo(29, 14, 28, 5.5);
  ctx.quadraticCurveTo(27.2, 1.5, 23.2, 4.2);
  ctx.moveTo(-23, 14);
  ctx.lineTo(-23, 7);
  ctx.moveTo(8, 14);
  ctx.lineTo(8, 7);
  ctx.stroke();
  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.arc(-22, -7.5, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(-17, -16, 6.5, 6.5);
  ctx.fillStyle = "#fde047";
  ctx.fillRect(-14.3, -16, 1.3, 6.5);
  if (flight.elves >= 1) {
    drawElf(ctx, -24.5, -16.5, flight.gallopPhase * 1.25, "green", isDark, 0.94);
  }
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(-3.5, -6.5, 7.8, 8.2, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-10, -12.2, 12.5, 2.4);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-10.5, -5.2, 14, 2.2);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-1.5, -5.5, 2.8, 2.8);
  const santaWave = -0.9 + Math.sin(flight.gallopPhase * 0.9) * 0.42;
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, -10.5);
  ctx.lineTo(-2 + Math.cos(santaWave) * 8.5, -10.5 + Math.sin(santaWave) * 8.5);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(
    -2 + Math.cos(santaWave) * 9.2,
    -10.5 + Math.sin(santaWave) * 9.2,
    2,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(-2.5, -15.8, 4.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(1.2, -14.8);
  ctx.quadraticCurveTo(2.8, -10.2, -2.5, -9.8);
  ctx.quadraticCurveTo(-8.8, -9.6, -9.8, -13.2);
  ctx.quadraticCurveTo(-6.2, -14.8, 1.2, -14.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-6.8, -17.8);
  ctx.quadraticCurveTo(-4.2, -25.2, -11.8, -22.2);
  ctx.quadraticCurveTo(-5.8, -20.2, 1.8, -17.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-2.5, -17.8, 5.1, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-12.2, -22, 2, 0, Math.PI * 2);
  ctx.fill();
  if (flight.elves >= 2) {
    drawElf(ctx, 10.5, -9.5, flight.gallopPhase * 1.4 + 2.1, "teal", isDark, 0.88);
  }
  const hullGrad = ctx.createLinearGradient(0, -13, 0, 9);
  hullGrad.addColorStop(0, "#ef4444");
  hullGrad.addColorStop(1, "#991b1b");
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-38, -2, -31, 8.5);
  ctx.lineTo(15, 8.5);
  ctx.quadraticCurveTo(23, 8.5, 22, -8.5);
  ctx.quadraticCurveTo(16, -9.5, 11, -3.5);
  ctx.quadraticCurveTo(-4, -2.5, -15, -4.5);
  ctx.quadraticCurveTo(-25, -12.5, -34, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = goldCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-25, -12.5, -15, -4.5);
  ctx.quadraticCurveTo(-4, -2.5, 11, -3.5);
  ctx.quadraticCurveTo(16, -9.5, 22, -8.5);
  ctx.stroke();
  const lx = 23.5;
  const ly = -8.2;
  const lanternGlow = ctx.createRadialGradient(lx, ly, 0.8, lx, ly, 12);
  lanternGlow.addColorStop(0, "rgba(254, 249, 195, 0.98)");
  lanternGlow.addColorStop(0.35, "rgba(251, 191, 36, 0.65)");
  lanternGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(lx, ly, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (flight.speedMult >= 4) {
    const streakLen = Math.min(150, 26 + flight.speedMult * 7.5);
    const tailAnchor = flight.elves >= 3 ? -92 : -40;
    const streakGrad = ctx.createLinearGradient(tailAnchor, 0, tailAnchor - streakLen, 0);
    streakGrad.addColorStop(0, isDark ? "rgba(253, 224, 71, 0.85)" : "rgba(234, 88, 12, 0.8)");
    streakGrad.addColorStop(0.45, isDark ? "rgba(56, 189, 248, 0.55)" : "rgba(2, 132, 199, 0.5)");
    streakGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.strokeStyle = streakGrad;
    ctx.lineCap = "round";
    ctx.lineWidth = flight.speedMult >= 10 ? 2.6 : 1.7;
    ctx.beginPath();
    ctx.moveTo(tailAnchor, 13.5);
    ctx.lineTo(tailAnchor - streakLen, 13.5);
    ctx.moveTo(-34, -4);
    ctx.lineTo(-34 - streakLen * 0.75, -4);
    ctx.stroke();
  }
  if (flight.speedMult >= 10 && deerCoords.length > 0) {
    const lead = deerCoords[deerCoords.length - 1];
    const noseX = lead.rx + 21;
    const noseY = lead.ry - 11;
    const coneLen = 68 + flight.reindeer * 28;
    const pulse = 0.85 + 0.15 * Math.sin(flight.tick * 0.9);
    ctx.strokeStyle = isDark ? `rgba(224, 242, 254, ${(0.55 * pulse).toFixed(2)})` : `rgba(14, 116, 144, ${(0.45 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(noseX - 18, noseY + 4, 6.5, 22 * pulse, 0.12, 0, Math.PI * 2);
    ctx.stroke();
    const coneGrad = ctx.createLinearGradient(noseX, noseY, noseX - coneLen, noseY);
    coneGrad.addColorStop(0, isDark ? "rgba(186, 230, 253, 0.78)" : "rgba(2, 132, 199, 0.65)");
    coneGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.strokeStyle = coneGrad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(noseX + 3, noseY);
    ctx.lineTo(noseX - coneLen, noseY - 46);
    ctx.moveTo(noseX + 3, noseY);
    ctx.lineTo(noseX - coneLen, noseY + 52);
    ctx.stroke();
  }
  ctx.restore();
  if (flight.message && flight.message.trim() && flight.message !== "none") {
    ctx.save();
    const labelX = flight.x - flight.dir * 18 * flight.scale;
    const labelY = flight.y - 34 * flight.scale;
    ctx.font = `600 ${Math.round(13 * Math.min(1.35, flight.scale))}px system-ui, -apple-system, sans-serif`;
    const text = flight.message.trim();
    const tw = ctx.measureText(text).width;
    const padX = 9;
    const boxW = tw + padX * 2;
    const boxH = 22;
    ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.88)";
    ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.45)" : "rgba(180, 83, 9, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(labelX - boxW * 0.5, labelY - boxH * 0.5, boxW, boxH, 999);
    } else {
      ctx.rect(labelX - boxW * 0.5, labelY - boxH * 0.5, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isDark ? "#fef08a" : "#92400e";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, labelX, labelY + 0.5);
    ctx.restore();
  }
}
function drawSantaGifts(ctx, giftList, isDark) {
  if (!giftList || giftList.length === 0) return;
  for (let i = 0; i < giftList.length; i++) {
    const g = giftList[i];
    const sz = g.size;
    const burial = g.landed ? Math.max(0, g.burial || 0) : 0;
    const snowCap = g.landed ? Math.max(0, Math.min(1, g.snowCap || 0)) : 0;
    if (burial >= sz * 1.15 || snowCap >= 0.99) continue;
    const half = sz * 0.5;
    const rolling = g.landed && burial <= 3 && snowCap < 0.2 && Math.abs(g.vx || 0) > 0.06;
    const idleCycle = (g.restFrames + Math.floor((g.idlePhase || 0) * 22)) % 150;
    const wiggle = g.landed && burial <= 2.5 && snowCap < 0.22 && !rolling && idleCycle < 26 ? Math.sin(idleCycle / 26 * Math.PI * 4) * 0.11 : 0;
    const cornerLift = rolling ? Math.abs(Math.sin(g.rot * 2)) * sz * 0.14 : 0;
    const onFloor = g.landed && !g.surfaceEl;
    const snowSink = snowCap > 0.28 ? (snowCap - 0.28) / 0.72 * (sz * 1.15) : 0;
    ctx.save();
    if (!onFloor && g.clipY > 0) {
      ctx.beginPath();
      ctx.rect(g.x - sz * 2.5, 0, sz * 5, g.clipY - 0.5);
      ctx.clip();
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, g.alpha));
    ctx.translate(g.x, g.y - half * 0.85 - cornerLift + snowSink);
    const drawRot = g.rot + wiggle;
    ctx.rotate(drawRot);
    if (g.landed && burial <= 2 && snowCap < 0.3) {
      ctx.fillStyle = isDark ? "rgba(2, 6, 23, 0.38)" : "rgba(15, 23, 42, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, half + 0.8, half * 1.05, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = g.palette.box;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-half, -half + 1.5, sz, sz - 1.5, 2.2);
    } else {
      ctx.rect(-half, -half + 1.5, sz, sz - 1.5);
    }
    ctx.fill();
    ctx.fillStyle = g.palette.lid;
    ctx.fillRect(-half - 0.9, -half - 0.5, sz + 1.8, sz * 0.28);
    ctx.fillStyle = g.palette.ribbon;
    const ribW = Math.max(1.8, sz * 0.2);
    ctx.fillRect(-ribW * 0.5, -half - 0.5, ribW, sz + 0.5);
    ctx.fillRect(-half, -ribW * 0.35, sz, ribW * 0.85);
    ctx.strokeStyle = g.palette.ribbon;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.ellipse(-sz * 0.2, -half - 2.3, sz * 0.2, sz * 0.13, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(sz * 0.2, -half - 2.3, sz * 0.2, sz * 0.13, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    if (snowCap > 0.12 && burial < sz * 0.65) {
      ctx.rotate(-drawRot);
      const capFrac = Math.min(1, (snowCap - 0.12) / 0.65);
      const capH = sz * (0.06 + 0.13 * capFrac);
      const topY = -half + 1;
      ctx.fillStyle = isDark ? "rgba(236, 246, 255, 0.92)" : "rgba(214, 232, 250, 0.94)";
      ctx.beginPath();
      ctx.moveTo(-half * 0.92, topY + capH * 0.65);
      ctx.quadraticCurveTo(0, topY - capH, half * 0.92, topY + capH * 0.65);
      ctx.quadraticCurveTo(0, topY + capH * 1.05, -half * 0.92, topY + capH * 0.65);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// src/flakes.js
var FLAKE_STYLES = ["mixed", "crystals", "soft", "dots"];
function normalizeFlakeStyle(val) {
  const clean = String(val || "").trim().toLowerCase();
  if (FLAKE_STYLES.includes(clean)) return clean;
  return "mixed";
}
function pickFlakeKind(style, radius, rng = Math.random) {
  if (style === "dots") return "dot";
  if (style === "soft") return "soft";
  if (style === "crystals") {
    const roll2 = rng();
    if (roll2 < 0.48) return "stellar";
    if (roll2 < 0.82) return "hexplate";
    return "sparkle";
  }
  if (radius < 1.55) {
    return rng() < 0.6 ? "dot" : "soft";
  }
  const roll = rng();
  if (roll < 0.3) return "stellar";
  if (roll < 0.5) return "hexplate";
  if (roll < 0.64) return "sparkle";
  if (roll < 0.84) return "soft";
  return "dot";
}
function makeOffscreenCanvas(sizePx) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = sizePx;
  c.height = sizePx;
  return c;
}
function buildFlakeSpriteAtlas(isDark) {
  if (typeof document === "undefined") return null;
  const S = 64;
  const half = S * 0.5;
  const strokeMain = isDark ? "rgba(244, 250, 255, 0.96)" : "rgba(86, 132, 178, 0.95)";
  const fillSoftInner = isDark ? "rgba(248, 252, 255, 0.95)" : "rgba(104, 148, 192, 0.92)";
  const fillSoftMid = isDark ? "rgba(226, 240, 255, 0.48)" : "rgba(128, 168, 208, 0.45)";
  const fillSoftOuter = isDark ? "rgba(226, 240, 255, 0)" : "rgba(128, 168, 208, 0)";
  const stellar = makeOffscreenCanvas(S);
  if (stellar) {
    const g = stellar.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.lineCap = "round";
    g.lineJoin = "round";
    const armLen = 25;
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate(i * Math.PI / 3);
      g.lineWidth = 3.6;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -armLen);
      g.stroke();
      g.lineWidth = 2.9;
      for (const [pos, len] of [
        [10.5, 6.2],
        [17.8, 7.4],
        [22.2, 4]
      ]) {
        g.beginPath();
        g.moveTo(-len * 0.78, -pos - len * 0.62);
        g.lineTo(0, -pos);
        g.lineTo(len * 0.78, -pos - len * 0.62);
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = strokeMain;
    g.beginPath();
    g.arc(0, 0, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  const hexplate = makeOffscreenCanvas(S);
  if (hexplate) {
    const g = hexplate.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.lineCap = "round";
    g.fillStyle = isDark ? "rgba(224, 242, 254, 0.34)" : "rgba(125, 172, 216, 0.34)";
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 - Math.PI / 6;
      const hx = Math.cos(a) * 9.5;
      const hy = Math.sin(a) * 9.5;
      if (i === 0) g.moveTo(hx, hy);
      else g.lineTo(hx, hy);
    }
    g.closePath();
    g.fill();
    g.stroke();
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate(i * Math.PI / 3);
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(0, -4);
      g.lineTo(0, -24);
      g.moveTo(-5.5, -16.5);
      g.lineTo(5.5, -16.5);
      g.stroke();
      g.fillStyle = strokeMain;
      g.beginPath();
      g.arc(0, -24.5, 2.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  const sparkle = makeOffscreenCanvas(S);
  if (sparkle) {
    const g = sparkle.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.fillStyle = strokeMain;
    g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate(i * Math.PI / 4);
      const len = i % 2 === 0 ? 24 : 14.5;
      g.lineWidth = i % 2 === 0 ? 3.5 : 2.6;
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(0, len);
      g.stroke();
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, 3.6, 0, Math.PI * 2);
    g.fill();
  }
  const soft = makeOffscreenCanvas(S);
  if (soft) {
    const g = soft.getContext("2d");
    const grad = g.createRadialGradient(half, half, 2, half, half, 26);
    grad.addColorStop(0, fillSoftInner);
    grad.addColorStop(0.45, fillSoftMid);
    grad.addColorStop(1, fillSoftOuter);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(half, half, 26, 0, Math.PI * 2);
    g.fill();
  }
  return { stellar, hexplate, sparkle, soft };
}

// src/ice.js
function ensureElementIcicles(el, width) {
  if (!el.__snowIcicles || Math.abs((el.__snowIcicleW || 0) - width) > 28) {
    const count = Math.max(3, Math.min(18, Math.floor(width / 34)));
    const prev = el.__snowIcicles || [];
    const next = [];
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.35 + i * 7 % 5 * 0.08) / count;
      const old = prev[i];
      next.push({
        frac: Math.max(0.06, Math.min(0.94, frac)),
        len: old ? old.len : 0,
        maxLen: 16 + i * 13 % 22,
        width: 2.6 + i * 5 % 4 * 0.55,
        dripTimer: 40 + i * 29 % 140
      });
    }
    el.__snowIcicles = next;
    el.__snowIcicleW = width;
  }
  return el.__snowIcicles;
}
function stepSurfaceCornicesAndCrust(surfaces, windCurrent, cornicesOn, crustOn, thawMode, chunks, maxChunks = 320) {
  for (let i = 0; i < surfaces.length; i++) {
    const surf = surfaces[i];
    if (surf.shape !== "flat" && surf.shape !== "pill") continue;
    const el = surf.el;
    if (!el) continue;
    if (crustOn) {
      let avgSnow = 0;
      const span = Math.max(1, surf.maxBin - surf.minBin);
      for (let b = surf.minBin; b <= surf.maxBin; b += 2) {
        avgSnow += surf.bins[b];
      }
      avgSnow /= Math.ceil(span / 2);
      if (avgSnow > 3.5 && thawMode === "off") {
        el.__snowCrust = Math.min(1, (el.__snowCrust || 0) + 18e-4);
      } else if (thawMode !== "off") {
        el.__snowCrust = Math.max(0, (el.__snowCrust || 0) - 8e-3);
      }
      surf.crust = el.__snowCrust || 0;
    } else {
      surf.crust = 0;
    }
    if (cornicesOn) {
      let cL = el.__snowCorniceL || 0;
      let cR = el.__snowCorniceR || 0;
      const leftEdgeSnow = surf.bins[Math.min(surf.maxBin, surf.minBin + 2)] || 0;
      const rightEdgeSnow = surf.bins[Math.max(surf.minBin, surf.maxBin - 2)] || 0;
      if (windCurrent < -0.45 && leftEdgeSnow > 3) {
        cL = Math.min(16, cL + Math.abs(windCurrent) * 0.018);
      } else if (thawMode !== "off") {
        cL = Math.max(0, cL - 0.08);
      }
      if (windCurrent > 0.45 && rightEdgeSnow > 3) {
        cR = Math.min(16, cR + Math.abs(windCurrent) * 0.018);
      } else if (thawMode !== "off") {
        cR = Math.max(0, cR - 0.08);
      }
      if (cL > 14.5) {
        cL = 3.5;
        if (chunks && chunks.length < maxChunks) {
          for (let k = 0; k < 3; k++) {
            chunks.push({
              x: surf.left - 4 - k * 2,
              y: surf.top + 2,
              r: 2.2 + Math.random() * 1.8,
              vx: -0.9 - Math.random() * 0.8,
              vy: 0.8 + Math.random() * 0.8,
              alpha: 0.86,
              originEl: el
            });
          }
        }
      }
      if (cR > 14.5) {
        cR = 3.5;
        if (chunks && chunks.length < maxChunks) {
          for (let k = 0; k < 3; k++) {
            chunks.push({
              x: surf.right + 4 + k * 2,
              y: surf.top + 2,
              r: 2.2 + Math.random() * 1.8,
              vx: 0.9 + Math.random() * 0.8,
              vy: 0.8 + Math.random() * 0.8,
              alpha: 0.86,
              originEl: el
            });
          }
        }
      }
      el.__snowCorniceL = cL;
      el.__snowCorniceR = cR;
      surf.corniceL = cL;
      surf.corniceR = cR;
    } else {
      surf.corniceL = 0;
      surf.corniceR = 0;
    }
  }
}
function drawCornicesAndCrust(ctx, surf, isDark) {
  const drawLip = (anchorX, anchorY, size, dirSign) => {
    if (size < 1.8) return;
    ctx.save();
    ctx.fillStyle = isDark ? "rgba(236, 246, 255, 0.94)" : "rgba(186, 214, 242, 0.96)";
    ctx.beginPath();
    ctx.moveTo(anchorX - dirSign * 6, anchorY - Math.min(8, size * 0.55));
    ctx.quadraticCurveTo(
      anchorX + dirSign * size * 0.95,
      anchorY - size * 0.35,
      anchorX + dirSign * size * 0.82,
      anchorY + size * 0.62
    );
    ctx.quadraticCurveTo(
      anchorX + dirSign * size * 0.25,
      anchorY + size * 0.28,
      anchorX - dirSign * 4,
      anchorY + 1.5
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  if (surf.corniceL > 1.8) {
    const startX = surf.left + surf.minBin * BIN_PX;
    drawLip(startX, surf.top + 1, surf.corniceL, -1);
  }
  if (surf.corniceR > 1.8) {
    const endX = surf.left + surf.maxBin * BIN_PX;
    drawLip(endX, surf.top + 1, surf.corniceR, 1);
  }
  if (surf.crust > 0.22) {
    ctx.save();
    const alpha = Math.min(0.75, surf.crust * 0.68);
    ctx.strokeStyle = isDark ? `rgba(255, 255, 255, ${alpha.toFixed(2)})` : `rgba(240, 249, 255, ${(alpha * 0.95).toFixed(2)})`;
    ctx.lineWidth = 1.45;
    let started = false;
    ctx.beginPath();
    for (let b = surf.minBin + 1; b < surf.maxBin; b++) {
      const hVal = surf.bins[b];
      if (hVal <= 2.2) {
        started = false;
        continue;
      }
      const x = surf.left + b * BIN_PX;
      const y = baseSurfaceY(surf, b, BIN_PX) - hVal;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}
function stepIceAndThaw(state) {
  const {
    surfaces,
    bottomBins,
    maxBottomH,
    viewportW,
    viewportH,
    iciclesOn,
    thawMode,
    mouseX,
    mouseY,
    shards,
    drips,
    steam,
    onSnapSound
  } = state;
  const isAmbientThaw = thawMode === "ambient" || thawMode === "on" || thawMode === "true";
  const isWarmCursor = thawMode === "cursor" || isAmbientThaw;
  if (isAmbientThaw) {
    for (let b = 0; b < bottomBins.length; b++) {
      if (bottomBins[b] > 0.2) {
        bottomBins[b] = Math.max(0, bottomBins[b] - 0.045);
        if (Math.random() < 25e-4 && steam.length < 90) {
          steam.push({
            x: b * BIN_PX,
            y: viewportH - bottomBins[b] - 2,
            vx: -0.2 + Math.random() * 0.4,
            vy: -0.45 - Math.random() * 0.45,
            r: 4 + Math.random() * 5,
            alpha: 0.28
          });
        }
      }
    }
  }
  if (isWarmCursor && mouseX > 0 && mouseY > 0) {
    const bc = Math.round(mouseX / BIN_PX);
    for (let k = -12; k <= 12; k++) {
      const idx = bc + k;
      if (idx < 0 || idx >= bottomBins.length) continue;
      const topY = viewportH - bottomBins[idx];
      const dist = Math.hypot(idx * BIN_PX - mouseX, topY - mouseY);
      if (dist < 64 && bottomBins[idx] > 0.3) {
        const melt = (1 - dist / 64) * 0.9;
        bottomBins[idx] = Math.max(0, bottomBins[idx] - melt);
        if (Math.random() < 0.08 && steam.length < 90) {
          steam.push({
            x: idx * BIN_PX + (-3 + Math.random() * 6),
            y: topY - 2,
            vx: -0.25 + Math.random() * 0.5,
            vy: -0.6 - Math.random() * 0.55,
            r: 3.5 + Math.random() * 4.5,
            alpha: 0.34
          });
        }
      }
    }
  }
  for (let s = 0; s < surfaces.length; s++) {
    const surf = surfaces[s];
    if (isAmbientThaw) {
      for (let b = surf.minBin; b <= surf.maxBin; b++) {
        if (surf.bins[b] > 0.2) {
          surf.bins[b] = Math.max(0, surf.bins[b] - 0.038);
          if (Math.random() < 3e-3 && steam.length < 90) {
            steam.push({
              x: surf.left + b * BIN_PX,
              y: baseSurfaceY(surf, b, BIN_PX) - surf.bins[b] - 2,
              vx: -0.2 + Math.random() * 0.4,
              vy: -0.45 - Math.random() * 0.4,
              r: 3.5 + Math.random() * 4,
              alpha: 0.26
            });
          }
        }
      }
    }
    if (isWarmCursor && mouseX >= surf.left - 50 && mouseX <= surf.right + 50) {
      const lc = Math.round((mouseX - surf.left) / BIN_PX);
      for (let m = -10; m <= 10; m++) {
        const idx = lc + m;
        if (idx < surf.minBin || idx > surf.maxBin) continue;
        const topY = baseSurfaceY(surf, idx, BIN_PX) - surf.bins[idx];
        const dist = Math.hypot(surf.left + idx * BIN_PX - mouseX, topY - mouseY);
        if (dist < 56 && surf.bins[idx] > 0.3) {
          surf.bins[idx] = Math.max(0, surf.bins[idx] - (1 - dist / 56) * 0.85);
          if (Math.random() < 0.09 && steam.length < 90) {
            steam.push({
              x: surf.left + idx * BIN_PX,
              y: topY - 2,
              vx: -0.25 + Math.random() * 0.5,
              vy: -0.6 - Math.random() * 0.5,
              r: 3.5 + Math.random() * 4,
              alpha: 0.32
            });
          }
        }
      }
    }
    if (!iciclesOn || surf.shape === "text" || surf.shape === "circle") continue;
    if (!surf.el || !surf.bottom || surf.bottom < 0 || surf.bottom > viewportH - 12) continue;
    if (surf.width < 90 || surf.bottom - surf.top < 28) continue;
    const icicles = ensureElementIcicles(surf.el, surf.width);
    for (let i = 0; i < icicles.length; i++) {
      const ic = icicles[i];
      const ix = surf.left + surf.width * ic.frac;
      const iy = surf.bottom - 1;
      const topBin = Math.max(
        surf.minBin,
        Math.min(surf.maxBin, Math.round(surf.width * ic.frac / BIN_PX))
      );
      const snowFeed = surf.bins[topBin] || 0;
      if (snowFeed > 1.8 && ic.len < ic.maxLen) {
        const growRate = isAmbientThaw ? 0.075 : 0.032;
        ic.len = Math.min(ic.maxLen, ic.len + growRate);
      } else if (isAmbientThaw && snowFeed <= 0.5 && ic.len > 0) {
        ic.len = Math.max(0, ic.len - 0.04);
      }
      if (ic.len < 4) continue;
      if (mouseX >= ix - ic.width - 9 && mouseX <= ix + ic.width + 9 && mouseY >= iy && mouseY <= iy + ic.len + 8) {
        if (shards.length < 60) {
          shards.push({
            x: ix,
            y: iy + ic.len * 0.45,
            len: ic.len * 0.85,
            w: ic.width,
            vx: -0.8 + Math.random() * 1.6,
            vy: 0.8,
            rot: 0,
            vrot: -0.12 + Math.random() * 0.24,
            alpha: 0.95
          });
        }
        ic.len = 1.5;
        if (typeof onSnapSound === "function") onSnapSound(ix / Math.max(1, viewportW));
        continue;
      }
      ic.dripTimer--;
      if (ic.dripTimer <= 0) {
        ic.dripTimer = isAmbientThaw ? 28 + Math.floor(Math.random() * 45) : 110 + Math.floor(Math.random() * 160);
        if (ic.len > 7 && drips.length < 70) {
          drips.push({
            x: ix,
            y: iy + ic.len,
            vy: 1.1,
            originEl: surf.el
          });
        }
      }
    }
  }
  for (let d = drips.length - 1; d >= 0; d--) {
    const dr = drips[d];
    dr.vy = Math.min(6.8, dr.vy + 0.18);
    dr.y += dr.vy;
    if (dr.y > viewportH + 10) {
      drips.splice(d, 1);
      continue;
    }
    let splashed = false;
    for (let s = 0; s < surfaces.length; s++) {
      const surf = surfaces[s];
      if (surf.el === dr.originEl || surf.shape === "text") continue;
      if (dr.x < surf.left + 8 || dr.x > surf.right - 8) continue;
      const bIdx = Math.max(
        surf.minBin,
        Math.min(surf.maxBin, Math.round((dr.x - surf.left) / BIN_PX))
      );
      const topY = baseSurfaceY(surf, bIdx, BIN_PX) - surf.bins[bIdx];
      if (dr.y >= topY && dr.y <= topY + 9) {
        if (!isAmbientThaw) {
          depositOnSurface(surf, (dr.x - surf.left) / BIN_PX, 1.2, 0.45, BIN_PX);
        }
        splashed = true;
        break;
      }
    }
    if (splashed) {
      drips.splice(d, 1);
      continue;
    }
    const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(dr.x / BIN_PX)));
    if (dr.y >= viewportH - bottomBins[fb]) {
      if (!isAmbientThaw) {
        depositBottom(bottomBins, dr.x / BIN_PX, 1.1, maxBottomH, 0.35);
      }
      drips.splice(d, 1);
    }
  }
  for (let k = shards.length - 1; k >= 0; k--) {
    const sh = shards[k];
    sh.vy = Math.min(7.5, sh.vy + 0.22);
    sh.x += sh.vx;
    sh.y += sh.vy;
    sh.rot += sh.vrot;
    sh.alpha -= 8e-3;
    if (sh.alpha <= 0.04 || sh.y > viewportH + 30) {
      shards.splice(k, 1);
    }
  }
  for (let v = steam.length - 1; v >= 0; v--) {
    const st = steam[v];
    st.x += st.vx;
    st.y += st.vy;
    st.r += 0.14;
    st.alpha -= 55e-4;
    if (st.alpha <= 0.01) {
      steam.splice(v, 1);
    }
  }
}
function shatterIciclesNear(surfaces, x, y, radius, shards) {
  let broken = 0;
  for (let s = 0; s < surfaces.length; s++) {
    const surf = surfaces[s];
    if (!surf.el || !surf.el.__snowIcicles || !surf.bottom) continue;
    if (Math.abs(surf.bottom - y) > radius + 36) continue;
    const list = surf.el.__snowIcicles;
    for (let i = 0; i < list.length; i++) {
      const ic = list[i];
      if (ic.len < 4) continue;
      const ix = surf.left + surf.width * ic.frac;
      if (Math.abs(ix - x) <= radius) {
        if (shards && shards.length < 60) {
          shards.push({
            x: ix,
            y: surf.bottom + ic.len * 0.4,
            len: ic.len * 0.85,
            w: ic.width,
            vx: -1.5 + Math.random() * 3,
            vy: 0.6 + Math.random() * 1.2,
            rot: 0,
            vrot: -0.18 + Math.random() * 0.36,
            alpha: 0.95
          });
        }
        ic.len = 1;
        broken++;
      }
    }
  }
  return broken;
}
var PUFF_SPRITES = /* @__PURE__ */ new Map();
function getRadialPuffSprite(rgb) {
  if (typeof document === "undefined") return null;
  let c = PUFF_SPRITES.get(rgb);
  if (c) return c;
  const S = 64;
  const half = S * 0.5;
  c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) return null;
  const grad = g.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  PUFF_SPRITES.set(rgb, c);
  return c;
}
function drawIceAndSteam(ctx, surfaces, shards, drips, steam, iciclesOn, isDark) {
  if (iciclesOn) {
    ctx.fillStyle = isDark ? "rgba(206, 236, 254, 0.82)" : "rgba(148, 198, 240, 0.86)";
    ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.65)" : "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 0.8;
    for (let s = 0; s < surfaces.length; s++) {
      const surf = surfaces[s];
      if (surf.shape === "text" || surf.shape === "circle") continue;
      if (!surf.el || !surf.el.__snowIcicles || !surf.bottom) continue;
      const icicles = surf.el.__snowIcicles;
      const baseY = surf.bottom - 1;
      for (let i = 0; i < icicles.length; i++) {
        const ic = icicles[i];
        if (ic.len < 2.2) continue;
        const ix = surf.left + surf.width * ic.frac;
        const hw = ic.width;
        ctx.beginPath();
        ctx.moveTo(ix - hw, baseY);
        ctx.quadraticCurveTo(ix - hw * 0.45, baseY + ic.len * 0.6, ix, baseY + ic.len);
        ctx.quadraticCurveTo(ix + hw * 0.45, baseY + ic.len * 0.6, ix + hw, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ix - hw * 0.5, baseY + 1);
        ctx.lineTo(ix - 0.3, baseY + ic.len * 0.82);
        ctx.stroke();
      }
    }
  }
  if (drips.length > 0) {
    ctx.fillStyle = isDark ? "rgba(186, 230, 253, 0.85)" : "rgba(56, 142, 212, 0.82)";
    for (let i = 0; i < drips.length; i++) {
      const dr = drips[i];
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y, 1.3, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < shards.length; i++) {
    const sh = shards[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, sh.alpha);
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.rot);
    ctx.fillStyle = isDark ? "rgba(214, 240, 255, 0.88)" : "rgba(116, 176, 228, 0.88)";
    ctx.beginPath();
    ctx.moveTo(-sh.w, -sh.len * 0.45);
    ctx.lineTo(0, sh.len * 0.55);
    ctx.lineTo(sh.w, -sh.len * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (steam.length > 0) {
    const col = isDark ? "226, 238, 250" : "148, 172, 198";
    const sprite = getRadialPuffSprite(col);
    if (sprite) {
      ctx.save();
      for (let i = 0; i < steam.length; i++) {
        const st = steam[i];
        ctx.globalAlpha = Math.max(0, st.alpha);
        ctx.drawImage(sprite, st.x - st.r, st.y - st.r, st.r * 2, st.r * 2);
      }
      ctx.restore();
    } else {
      for (let i = 0; i < steam.length; i++) {
        const st = steam[i];
        ctx.fillStyle = `rgba(${col}, ${(st.alpha * 0.5).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// src/atmosphere.js
function computeAlmanacPalette(isDark, enabled, now = /* @__PURE__ */ new Date()) {
  if (!enabled) {
    return isDark ? {
      top: "rgba(244, 249, 255, 0.93)",
      mid: "rgba(218, 232, 246, 0.96)",
      bot: "rgba(188, 210, 234, 0.97)",
      phase: "default"
    } : {
      top: "rgba(218, 234, 250, 0.95)",
      mid: "rgba(194, 218, 240, 0.96)",
      bot: "rgba(168, 198, 228, 0.97)",
      phase: "default"
    };
  }
  const hr = now.getHours() + now.getMinutes() / 60;
  if (hr >= 6.5 && hr <= 8.75) {
    return isDark ? {
      top: "rgba(255, 241, 230, 0.94)",
      mid: "rgba(226, 224, 246, 0.96)",
      bot: "rgba(186, 202, 234, 0.97)",
      phase: "dawn"
    } : {
      top: "rgba(254, 243, 232, 0.95)",
      mid: "rgba(218, 230, 246, 0.96)",
      bot: "rgba(176, 202, 230, 0.97)",
      phase: "dawn"
    };
  }
  if (hr >= 15.25 && hr <= 17.75) {
    return isDark ? {
      top: "rgba(253, 232, 243, 0.94)",
      mid: "rgba(216, 214, 246, 0.96)",
      bot: "rgba(174, 194, 232, 0.97)",
      phase: "dusk"
    } : {
      top: "rgba(248, 228, 240, 0.95)",
      mid: "rgba(208, 220, 244, 0.96)",
      bot: "rgba(168, 194, 228, 0.97)",
      phase: "dusk"
    };
  }
  if (hr >= 22 || hr <= 5.5) {
    return isDark ? {
      top: "rgba(232, 244, 255, 0.93)",
      mid: "rgba(196, 220, 246, 0.96)",
      bot: "rgba(158, 190, 228, 0.97)",
      phase: "midnight"
    } : {
      top: "rgba(214, 232, 250, 0.95)",
      mid: "rgba(188, 214, 240, 0.96)",
      bot: "rgba(162, 194, 226, 0.97)",
      phase: "midnight"
    };
  }
  return isDark ? {
    top: "rgba(244, 249, 255, 0.93)",
    mid: "rgba(218, 232, 246, 0.96)",
    bot: "rgba(188, 210, 234, 0.97)",
    phase: "day"
  } : {
    top: "rgba(222, 238, 252, 0.95)",
    mid: "rgba(196, 220, 242, 0.96)",
    bot: "rgba(170, 200, 230, 0.97)",
    phase: "day"
  };
}
function drawAuroraAndDiamondDust(ctx, w, h, frame, isDark) {
  const ribbonH = Math.min(280, h * 0.34);
  const t = frame * 8e-3;
  ctx.save();
  const bands = isDark ? [
    { col: "52, 211, 153", amp: 24, freq: 42e-4, speed: 1, alpha: 0.16, yOff: 0.38 },
    { col: "56, 189, 248", amp: 30, freq: 31e-4, speed: -0.75, alpha: 0.13, yOff: 0.52 },
    { col: "167, 139, 250", amp: 18, freq: 54e-4, speed: 1.25, alpha: 0.1, yOff: 0.28 }
  ] : [
    { col: "16, 185, 129", amp: 22, freq: 42e-4, speed: 1, alpha: 0.09, yOff: 0.36 },
    { col: "2, 132, 199", amp: 26, freq: 31e-4, speed: -0.75, alpha: 0.08, yOff: 0.5 }
  ];
  for (let b = 0; b < bands.length; b++) {
    const bd = bands[b];
    const grad = ctx.createLinearGradient(0, 0, 0, ribbonH);
    grad.addColorStop(0, `rgba(${bd.col}, 0)`);
    grad.addColorStop(0.35, `rgba(${bd.col}, ${bd.alpha})`);
    grad.addColorStop(0.75, `rgba(${bd.col}, ${(bd.alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${bd.col}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const step = 32;
    for (let x = 0; x <= w + step; x += step) {
      const wave = Math.sin(x * bd.freq + t * bd.speed) * bd.amp + Math.cos(x * bd.freq * 1.9 - t * bd.speed * 0.6) * (bd.amp * 0.45);
      ctx.lineTo(x, ribbonH * bd.yOff + wave);
    }
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
  }
  const glintCount = 14;
  for (let i = 0; i < glintCount; i++) {
    const seed = i * 97.31;
    const gx = ((seed * 43.7 + frame * 0.25) % w + w) % w;
    const gy = (seed * 19.3 + frame * 0.12) % (h * 0.72);
    const twinkle = Math.sin(frame * 0.09 + seed);
    if (twinkle < 0.55) continue;
    const a = (twinkle - 0.55) * (isDark ? 0.95 : 0.65);
    const hueCol = i % 3 === 0 ? "253, 224, 71" : i % 3 === 1 ? "186, 230, 253" : "244, 182, 214";
    ctx.strokeStyle = `rgba(${hueCol}, ${a.toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 8);
    ctx.lineTo(gx, gy + 8);
    ctx.moveTo(gx - 4, gy);
    ctx.lineTo(gx + 4, gy);
    ctx.stroke();
  }
  ctx.restore();
}
function collectDomLights(customSelector, viewportW, viewportH) {
  if (typeof document === "undefined") return [];
  const selectors = ["[data-snow-light]"];
  if (customSelector && customSelector.trim()) selectors.push(customSelector.trim());
  let nodes = [];
  try {
    nodes = document.querySelectorAll(selectors.join(", "));
  } catch (_) {
  }
  const out = [];
  for (let i = 0; i < nodes.length && out.length < 12; i++) {
    const el = nodes[i];
    if (el.offsetParent === null) {
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.position !== "fixed") {
        continue;
      }
    }
    const r = el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > viewportH + 40 || r.right < -40 || r.left > viewportW + 40) {
      continue;
    }
    const color = el.getAttribute("data-snow-light-color") || "251, 191, 36";
    out.push({
      x: r.left + r.width * 0.5,
      y: r.top + r.height * 0.5,
      radius: Math.max(95, Math.min(240, Math.max(r.width, r.height) * 2.4)),
      color
    });
  }
  return out;
}
function drawVolumetricLights(ctx, lights, santaFlight, isDark) {
  ctx.save();
  const alphaBase = isDark ? 0.16 : 0.1;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.radius);
    grad.addColorStop(0, `rgba(${l.color}, ${(alphaBase * 1.4).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(${l.color}, ${(alphaBase * 0.65).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${l.color}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (santaFlight && !santaFlight.done) {
    const s = santaFlight.scale;
    const lx = santaFlight.x + santaFlight.dir * 24 * s;
    const ly = santaFlight.y - 8 * s;
    const beamLen = 135 * s;
    const grad = ctx.createLinearGradient(lx, ly, lx + santaFlight.dir * beamLen, ly + 28 * s);
    grad.addColorStop(0, isDark ? "rgba(254, 240, 138, 0.34)" : "rgba(217, 119, 6, 0.22)");
    grad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + santaFlight.dir * beamLen, ly - 24 * s);
    ctx.lineTo(lx + santaFlight.dir * beamLen, ly + 46 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
var CornerFrostLayer = class {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.w = 0;
    this.h = 0;
    this.scale = 1;
    this.level = 0;
    this.isDark = true;
  }
  _drawFrostFern(g, x, y, len, angle, curvature, depth, col, alpha, rng) {
    if (depth <= 0 || len < 3.5 || alpha < 0.04) return;
    const steps = depth >= 3 ? 5 : 3;
    const stepLen = len / steps;
    let cx = x;
    let cy = y;
    let curAng = angle;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      curAng += curvature + (-0.07 + rng() * 0.14);
      const nx = cx + Math.cos(curAng) * stepLen;
      const ny = cy + Math.sin(curAng) * stepLen;
      g.strokeStyle = `rgba(${col}, ${(alpha * (1 - t * 0.42)).toFixed(3)})`;
      g.lineWidth = Math.max(0.55, (depth * 0.58 + 0.25) * (1 - t * 0.48) * this.scale);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(nx, ny);
      g.stroke();
      if (depth >= 2 && s < steps - 1) {
        const taper = 1 - t * 0.58;
        if (rng() < 0.82) {
          const aL = curAng + (0.68 + rng() * 0.44);
          const lL = len * (0.28 + rng() * 0.26) * taper;
          this._drawFrostFern(
            g,
            nx,
            ny,
            lL,
            aL,
            curvature * 0.5 + (-0.05 + rng() * 0.1),
            depth - 1,
            col,
            alpha * (0.72 + rng() * 0.18),
            rng
          );
        }
        if (rng() < 0.82) {
          const aR = curAng - (0.68 + rng() * 0.44);
          const lR = len * (0.28 + rng() * 0.26) * taper;
          this._drawFrostFern(
            g,
            nx,
            ny,
            lR,
            aR,
            curvature * 0.5 + (-0.05 + rng() * 0.1),
            depth - 1,
            col,
            alpha * (0.72 + rng() * 0.18),
            rng
          );
        }
      }
      cx = nx;
      cy = ny;
    }
    if (depth >= 2 && rng() < 0.55) {
      this._drawFrostFern(
        g,
        cx,
        cy,
        len * (0.26 + rng() * 0.18),
        curAng + (-0.35 + rng() * 0.7),
        curvature * 0.4,
        depth - 1,
        col,
        alpha * 0.65,
        rng
      );
    }
  }
  rebuild(w, h, isDark, rng = Math.random) {
    if (typeof document === "undefined") return;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(Math.max(1, dpr), 1.5);
    const cw = Math.max(240, Math.floor(w * scale));
    const ch = Math.max(180, Math.floor(h * scale));
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
    }
    this.canvas.width = cw;
    this.canvas.height = ch;
    this.w = cw;
    this.h = ch;
    this.scale = scale;
    this.isDark = isDark;
    const g = this.ctx;
    g.clearRect(0, 0, cw, ch);
    g.lineCap = "round";
    const col = isDark ? "222, 242, 255" : "112, 164, 214";
    const corners = [
      { cx: 0, cy: 0, dx: 1, dy: 1, baseAng: 0.72 },
      { cx: cw, cy: 0, dx: -1, dy: 1, baseAng: Math.PI - 0.72 },
      { cx: 0, cy: ch, dx: 1, dy: -1, baseAng: -0.72 },
      { cx: cw, cy: ch, dx: -1, dy: -1, baseAng: -Math.PI + 0.72 }
    ];
    const baseReach = Math.min(cw, ch) * 0.25;
    for (let ci = 0; ci < corners.length; ci++) {
      const c = corners[ci];
      const cornerScale = 0.62 + rng() * 0.68;
      const reach = baseReach * cornerScale;
      const mistX = c.cx + c.dx * rng() * 18 * scale;
      const mistY = c.cy + c.dy * rng() * 18 * scale;
      const grad = g.createRadialGradient(mistX, mistY, 2, mistX, mistY, reach * 1.05);
      grad.addColorStop(0, `rgba(${col}, ${(0.2 + rng() * 0.1).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${col}, ${(0.06 + rng() * 0.05).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${col}, 0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(mistX, mistY, reach * 1.05, 0, Math.PI * 2);
      g.fill();
      const mainCount = 2 + Math.floor(rng() * 4);
      for (let m = 0; m < mainCount; m++) {
        const alongHorizontal = rng() < 0.5;
        const offsetPx = rng() * reach * 0.58;
        const sx = c.cx + (alongHorizontal ? c.dx * offsetPx : 0);
        const sy = c.cy + (alongHorizontal ? 0 : c.dy * offsetPx);
        const angJitter = -0.46 + rng() * 0.92;
        const stemLen = reach * (0.48 + rng() * 0.56);
        const curve = -0.11 + rng() * 0.22;
        const alpha = 0.36 + rng() * 0.26;
        this._drawFrostFern(
          g,
          sx,
          sy,
          stemLen,
          c.baseAng + angJitter,
          curve,
          3,
          col,
          alpha,
          rng
        );
      }
      const rimCount = 2 + Math.floor(rng() * 4);
      for (let r = 0; r < rimCount; r++) {
        const onTopBottom = rng() < 0.55;
        const dist = reach * (0.35 + rng() * 0.85);
        const sx = c.cx + (onTopBottom ? c.dx * dist : 0);
        const sy = c.cy + (onTopBottom ? 0 : c.dy * dist);
        const inwardAng = onTopBottom ? (c.dy > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + (-0.45 + rng() * 0.9) : (c.dx > 0 ? 0 : Math.PI) + (-0.45 + rng() * 0.9);
        this._drawFrostFern(
          g,
          sx,
          sy,
          reach * (0.2 + rng() * 0.28),
          inwardAng,
          -0.09 + rng() * 0.18,
          2,
          col,
          0.28 + rng() * 0.22,
          rng
        );
      }
      const specks = 8 + Math.floor(rng() * 10);
      for (let sp = 0; sp < specks; sp++) {
        const px = c.cx + c.dx * Math.pow(rng(), 1.4) * reach * 0.95;
        const py = c.cy + c.dy * Math.pow(rng(), 1.4) * reach * 0.95;
        const pr = (0.6 + rng() * 1.3) * scale;
        g.fillStyle = `rgba(${col}, ${(0.22 + rng() * 0.38).toFixed(2)})`;
        g.beginPath();
        g.arc(px, py, pr, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  wipeAt(clientX, clientY, viewportW, viewportH) {
    if (!this.ctx || this.level <= 0.02) return;
    const sx = clientX / Math.max(1, viewportW) * this.w;
    const sy = clientY / Math.max(1, viewportH) * this.h;
    const g = this.ctx;
    g.save();
    g.globalCompositeOperation = "destination-out";
    const r = 46 * this.scale;
    const grad = g.createRadialGradient(sx, sy, 4 * this.scale, sx, sy, r);
    grad.addColorStop(0, "rgba(0,0,0,0.92)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  stepAndDraw(targetCtx, viewportW, viewportH, enabled, isDark, thawActive) {
    if (!enabled) {
      this.level = Math.max(0, this.level - 0.03);
      if (this.level <= 0.01) return;
    } else {
      if (!this.canvas || this.isDark !== isDark) {
        this.rebuild(viewportW, viewportH, isDark);
      }
      const delta = thawActive ? -0.012 : 45e-4;
      this.level = Math.max(0.08, Math.min(0.64, this.level + delta));
    }
    if (this.canvas && this.level > 0.01) {
      targetCtx.save();
      targetCtx.globalAlpha = this.level;
      targetCtx.drawImage(this.canvas, 0, 0, viewportW, viewportH);
      targetCtx.restore();
    }
  }
};

// src/world.js
function isInteractiveTarget(el) {
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(
    el.closest(
      'a, button, input, select, textarea, label, summary, details, pre, code, [role="button"], [contenteditable="true"], [data-snow-drift-wheel], [data-snow-drift-toggle], snow-drift'
    )
  );
}
var SNOWBALL_GRAV = 0.36;
var SnowballManager = class {
  constructor() {
    this.packing = null;
    this.dragged = false;
    this.balls = [];
    this.splats = [];
  }
  tryStartPack(clientX, clientY, targetEl, altKey, surfaces, bottomBins, viewportH) {
    if (!altKey && isInteractiveTarget(targetEl)) return false;
    const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(clientX / BIN_PX)));
    if (bottomBins.length > 0 && bottomBins[fb] >= 3 && clientY >= viewportH - bottomBins[fb] - 54) {
      for (let k = -4; k <= 4; k++) {
        const idx = fb + k;
        if (idx >= 0 && idx < bottomBins.length) {
          bottomBins[idx] = Math.max(0, bottomBins[idx] - 2.6 * (1 - Math.abs(k) / 5));
        }
      }
    } else {
      for (let s = 0; s < surfaces.length; s++) {
        const surf = surfaces[s];
        if (clientX < surf.left - 12 || clientX > surf.right + 12) continue;
        const lb = Math.max(
          surf.minBin,
          Math.min(surf.maxBin, Math.round((clientX - surf.left) / BIN_PX))
        );
        const topY = baseSurfaceY(surf, lb, BIN_PX) - surf.bins[lb];
        if (surf.bins[lb] >= 2.5 && Math.abs(clientY - topY) < 48) {
          for (let k = -4; k <= 4; k++) {
            const idx = lb + k;
            if (idx >= surf.minBin && idx <= surf.maxBin) {
              surf.bins[idx] = Math.max(0, surf.bins[idx] - 2.4 * (1 - Math.abs(k) / 5));
            }
          }
          break;
        }
      }
    }
    this.packing = {
      startX: clientX,
      startY: clientY,
      curX: clientX,
      curY: clientY,
      radius: 8
    };
    this.dragged = false;
    return true;
  }
  movePack(clientX, clientY) {
    if (!this.packing) return false;
    this.packing.curX = clientX;
    this.packing.curY = clientY;
    this.packing.radius = Math.min(12.5, this.packing.radius + 0.15);
    if (Math.hypot(clientX - this.packing.startX, clientY - this.packing.startY) > 5) {
      this.dragged = true;
    }
    return this.dragged;
  }
  cancelPack() {
    this.packing = null;
    this.dragged = false;
  }
  _computeBallistics(sx, sy, tx, ty) {
    const dist = Math.hypot(tx - sx, ty - sy);
    const frames = Math.max(16, Math.min(44, Math.round(dist / 14)));
    const vx = (tx - sx) / frames;
    const vy = (ty - sy - 0.5 * SNOWBALL_GRAV * frames * frames) / frames;
    return { vx, vy, frames };
  }
  releasePack(viewportW = 1280, viewportH = 720, bottomBins = null) {
    if (!this.packing) return null;
    const p = this.packing;
    this.packing = null;
    this.dragged = false;
    const dist = Math.hypot(p.curX - p.startX, p.curY - p.startY);
    let sx = p.startX;
    let sy = p.startY;
    const tx = p.curX;
    const ty = p.curY;
    if (dist <= 12) {
      const sideOffset = (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 95);
      sx = Math.max(36, Math.min(viewportW - 36, tx + sideOffset));
      let floorH = 14;
      if (bottomBins && bottomBins.length > 0) {
        const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(sx / BIN_PX)));
        floorH = bottomBins[fb] || 10;
      }
      sy = Math.max(ty + 60, viewportH - floorH - 8);
      if (sy > viewportH - 10) sy = viewportH - 10;
    }
    const { vx, vy, frames } = this._computeBallistics(sx, sy, tx, ty);
    if (this.balls.length >= 16) this.balls.shift();
    const ball = {
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      vx,
      vy,
      r: dist <= 12 ? 9.5 : p.radius,
      age: 0,
      maxFrames: frames,
      targetX: tx,
      targetY: ty
    };
    this.balls.push(ball);
    return ball;
  }
  _recordSplat(x, y, r, surfaces) {
    let hostSurf = null;
    for (let s = 0; s < surfaces.length; s++) {
      const surf = surfaces[s];
      if (surf.shape === "text" || !surf.bottom) continue;
      if (x >= surf.left + 6 && x <= surf.right - 6 && y >= surf.top - 8 && y <= surf.bottom + 6) {
        hostSurf = surf;
        break;
      }
    }
    const lobes = [];
    for (let k = 0; k < 5; k++) {
      const ang = k / 5 * Math.PI * 2 + Math.random() * 0.8;
      const d = r * (0.35 + Math.random() * 0.45);
      lobes.push({
        ox: Math.cos(ang) * d,
        oy: Math.sin(ang) * d,
        rr: r * (0.42 + Math.random() * 0.36)
      });
    }
    if (this.splats.length >= 18) this.splats.shift();
    this.splats.push({
      x,
      y,
      r: r * 1.15,
      alpha: 0.92,
      surfaceEl: hostSurf ? hostSurf.el : null,
      isSticky: hostSurf ? Boolean(hostSurf.isSticky) : false,
      localX: hostSurf ? x - hostSurf.left : 0,
      localY: hostSurf ? y - hostSurf.top : 0,
      lobes
    });
  }
  shiftOnScroll(dy, stickyDeltas = null) {
    for (let i = 0; i < this.splats.length; i++) {
      const sp = this.splats[i];
      if (sp.isSticky) {
        if (sp.surfaceEl && stickyDeltas && stickyDeltas.has(sp.surfaceEl)) {
          sp.y -= stickyDeltas.get(sp.surfaceEl);
        }
      } else {
        sp.y -= dy;
      }
    }
  }
  step(state) {
    const {
      surfaces,
      bottomBins,
      maxBottomH,
      viewportW,
      viewportH,
      windCurrent,
      chunks,
      shards,
      santaFlight,
      onSantaHit,
      onSplatter
    } = state;
    if (this.packing && this.packing.radius < 12.5) {
      this.packing.radius = Math.min(12.5, this.packing.radius + 0.09);
    }
    for (let s = this.splats.length - 1; s >= 0; s--) {
      const sp = this.splats[s];
      sp.alpha -= 34e-4;
      if (sp.alpha <= 0.02) {
        this.splats.splice(s, 1);
        continue;
      }
      if (sp.surfaceEl) {
        for (let k = 0; k < surfaces.length; k++) {
          if (surfaces[k].el === sp.surfaceEl) {
            sp.x = surfaces[k].left + sp.localX;
            sp.y = surfaces[k].top + sp.localY;
            break;
          }
        }
      }
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.age++;
      b.vy += SNOWBALL_GRAV;
      b.vx += windCurrent * 6e-3;
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < -80 || b.x > viewportW + 80 || b.y > viewportH + 80) {
        this.balls.splice(i, 1);
        continue;
      }
      shatterIciclesNear(surfaces, b.x, b.y, b.r + 22, shards);
      if (santaFlight && !santaFlight.done && Math.hypot(b.x - santaFlight.x, b.y - santaFlight.y) < 46 * (santaFlight.scale || 1)) {
        if (typeof onSantaHit === "function") onSantaHit(b.x, b.y);
        if (typeof onSplatter === "function") onSplatter(b.x, b.y);
        this.balls.splice(i, 1);
        continue;
      }
      let hit = b.age >= b.maxFrames;
      if (b.vy > 0 || hit) {
        for (let s = 0; s < surfaces.length; s++) {
          const surf = surfaces[s];
          if (b.x < surf.left + 4 || b.x > surf.right - 4) continue;
          const lb = Math.max(
            surf.minBin,
            Math.min(surf.maxBin, Math.round((b.x - surf.left) / BIN_PX))
          );
          const baseY = baseSurfaceY(surf, lb, BIN_PX);
          const topY = baseY - surf.bins[lb];
          if (b.y + b.r >= topY - 4 && b.y - b.r <= baseY + 14) {
            if (b.age >= Math.floor(b.maxFrames * 0.65) || hit) {
              depositOnSurface(surf, (b.x - surf.left) / BIN_PX, b.r * 0.95, 1.45, BIN_PX);
              hit = true;
              break;
            }
          }
        }
      }
      if (!hit && bottomBins.length > 0 && b.x >= 0 && b.x <= viewportW && b.vy > 0) {
        const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(b.x / BIN_PX)));
        if (b.y + b.r >= viewportH - bottomBins[fb]) {
          depositBottom(bottomBins, b.x / BIN_PX, b.r * 0.95, maxBottomH, 1.4);
          hit = true;
        }
      }
      if (hit) {
        this._recordSplat(b.x, b.y, b.r, surfaces);
        for (let p = 0; p < 14 && chunks.length < 320; p++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.2 + Math.random() * 3.4;
          chunks.push({
            x: b.x,
            y: b.y,
            r: 1.6 + Math.random() * 2.2,
            vx: Math.cos(ang) * spd + b.vx * 0.12,
            vy: Math.sin(ang) * spd - 1.1,
            alpha: 0.92,
            originEl: null
          });
        }
        if (typeof onSplatter === "function") onSplatter(b.x, b.y);
        this.balls.splice(i, 1);
      }
    }
  }
  draw(ctx, isDark) {
    for (let s = 0; s < this.splats.length; s++) {
      const sp = this.splats[s];
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.alpha);
      ctx.fillStyle = isDark ? "rgba(241, 248, 255, 0.92)" : "rgba(191, 219, 247, 0.94)";
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * 0.78, 0, Math.PI * 2);
      for (let k = 0; k < sp.lobes.length; k++) {
        const lb = sp.lobes[k];
        ctx.moveTo(sp.x + lb.ox + lb.rr, sp.y + lb.oy);
        ctx.arc(sp.x + lb.ox, sp.y + lb.oy, lb.rr, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
    if (this.packing) {
      const p = this.packing;
      const dist = Math.hypot(p.curX - p.startX, p.curY - p.startY);
      ctx.save();
      const accent = isDark ? "rgba(56, 189, 248, 0.78)" : "rgba(2, 132, 199, 0.78)";
      if (dist > 12) {
        const { vx, vy, frames } = this._computeBallistics(p.startX, p.startY, p.curX, p.curY);
        ctx.strokeStyle = accent;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.startX, p.startY);
        for (let t = 1; t <= frames; t += 2) {
          const px = p.startX + vx * t;
          const py = p.startY + vy * t + 0.5 * SNOWBALL_GRAV * t * t;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(p.curX, p.curY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.curX, p.curY, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      this._drawBall(ctx, p.startX, p.startY, p.radius, isDark);
    }
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      ctx.save();
      ctx.strokeStyle = isDark ? "rgba(226, 240, 255, 0.36)" : "rgba(148, 184, 218, 0.42)";
      ctx.lineWidth = b.r * 1.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.prevX, b.prevY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
      this._drawBall(ctx, b.x, b.y, b.r, isDark);
    }
  }
  _drawBall(ctx, x, y, r, isDark) {
    ctx.save();
    ctx.shadowColor = "rgba(2, 8, 23, 0.35)";
    ctx.shadowBlur = 6;
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, 1, x, y, r);
    if (isDark) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.7, "#e2e8f0");
      grad.addColorStop(1, "#94a3b8");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.7, "#dbeafe");
      grad.addColorStop(1, "#64748b");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};
var WinterBirdFlock = class {
  constructor() {
    this.birds = [];
    this.nextSpawnTimer = 60;
  }
  _snowTopAt(x, bottomBins, viewportH) {
    if (!bottomBins || bottomBins.length === 0) return viewportH;
    const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(x / BIN_PX)));
    return viewportH - (bottomBins[fb] || 0);
  }
  _isSurfaceExposed(s, bottomBins, viewportH) {
    if (s.shape !== "flat" || s.width <= 120 || s.top <= 60 || s.top >= viewportH - 70) {
      return false;
    }
    if (!bottomBins || bottomBins.length === 0) return true;
    const cx = s.left + s.width * 0.5;
    return s.top < this._snowTopAt(cx, bottomBins, viewportH) - 24;
  }
  _pickSafeSurface(surfaces, avoidX, avoidY, viewportH, currentEl, bottomBins = null) {
    if (!surfaces || surfaces.length === 0) return null;
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < surfaces.length; i++) {
      const s = surfaces[i];
      if (!this._isSurfaceExposed(s, bottomBins, viewportH)) {
        continue;
      }
      const cx = s.left + s.width * 0.5;
      const dist = Math.hypot(cx - avoidX, s.top - avoidY);
      const diffBonus = s.el !== currentEl ? 90 : 0;
      const score = dist + diffBonus + Math.random() * 45;
      if (dist > 175 && score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }
  startleNear(x, y, radius = 140, surfaces = null, viewportW = 1280, viewportH = 720, chunks = null, onChirp = null, bottomBins = null) {
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      let dx = b.x - x;
      let dy = b.y - y;
      let dist = Math.hypot(dx, dy);
      if (dist >= radius) continue;
      if (dist < 0.5) {
        dx = b.dir || 1;
        dy = -1;
        dist = Math.hypot(dx, dy);
      }
      const ux = dx / dist;
      const uy = dy / dist;
      const juke = b.jukeSign || (Math.random() < 0.5 ? -1 : 1);
      b.jukeSign = juke;
      const wasCalm = b.state === "perched" || b.state === "arriving";
      if (wasCalm) {
        b.spooks = (b.spooks || 0) + 1;
        if (b.state === "perched" && chunks && chunks.length < 280) {
          for (let p = 0; p < 3; p++) {
            chunks.push({
              x: b.x + (-4 + Math.random() * 8),
              y: b.y - 1,
              r: 1.3 + Math.random() * 1.2,
              vx: -ux * (0.8 + Math.random() * 1.4),
              vy: -1.2 - Math.random() * 1.2,
              alpha: 0.82,
              originEl: null
            });
          }
        }
        if (typeof onChirp === "function") {
          onChirp(b.x / Math.max(1, viewportW));
        }
        const safeCard = b.spooks <= 3 ? this._pickSafeSurface(surfaces, x, y, viewportH, b.surfaceEl, bottomBins) : null;
        if (safeCard) {
          b.state = "relocating";
          b.surfaceEl = safeCard.el;
          b.localX = (0.18 + Math.random() * 0.64) * safeCard.width;
          b.perchTimer = 360 + Math.floor(Math.random() * 420);
        } else {
          b.state = "leaving";
        }
      }
      const closeness = 1 - dist / radius;
      const burst = 4.8 + closeness * 8.5;
      let escX = ux + -uy * 0.38 * juke;
      let escY = uy - 0.35;
      if (b.x < 70 && escX < 0) escX = Math.abs(escX) + 0.6;
      if (b.x > viewportW - 70 && escX > 0) escX = -Math.abs(escX) - 0.6;
      const snowLimit = this._snowTopAt(b.x, bottomBins, viewportH) - 24;
      if (b.y > Math.min(viewportH - 70, snowLimit) && escY > 0) escY = -Math.abs(escY) - 0.6;
      const escLen = Math.max(0.01, Math.hypot(escX, escY));
      escX /= escLen;
      escY /= escLen;
      b.vx = escX * burst;
      b.vy = escY * burst;
      b.dir = b.vx >= 0 ? 1 : -1;
      b.wingPhase += 0.9;
      const minSafeDist = 52;
      if (dist < minSafeDist) {
        b.x = x + escX * (minSafeDist + 4);
        b.y = y + escY * (minSafeDist + 4);
      }
    }
  }
  step(enabled, surfaces, viewportW, viewportH, mouseX, mouseY, santaFlight, chunks = null, onChirp = null, bottomBins = null) {
    if (!enabled) {
      this.birds.length = 0;
      return;
    }
    if (mouseX > -100 && mouseY > -100) {
      this.startleNear(
        mouseX,
        mouseY,
        142,
        surfaces,
        viewportW,
        viewportH,
        chunks,
        onChirp,
        bottomBins
      );
    }
    if (santaFlight && !santaFlight.done) {
      this.startleNear(
        santaFlight.x,
        santaFlight.y,
        155,
        surfaces,
        viewportW,
        viewportH,
        chunks,
        null,
        bottomBins
      );
    }
    this.nextSpawnTimer--;
    if (this.nextSpawnTimer <= 0 && this.birds.length < 4 && surfaces.length > 0) {
      this.nextSpawnTimer = 190 + Math.floor(Math.random() * 260);
      const candidates = surfaces.filter(
        (s) => this._isSurfaceExposed(s, bottomBins, viewportH) && Math.hypot(s.left + s.width * 0.5 - mouseX, s.top - mouseY) > 150
      );
      if (candidates.length > 0) {
        const target = candidates[Math.floor(Math.random() * candidates.length)];
        const fromLeft = Math.random() < 0.5;
        const landOffset = (0.2 + Math.random() * 0.6) * target.width;
        const entryX = fromLeft ? -24 : viewportW + 24;
        const entrySnowY = this._snowTopAt(fromLeft ? 0 : viewportW, bottomBins, viewportH);
        const rawEntryY = Math.max(30, target.top - 90 - Math.random() * 70);
        const entryY = Math.max(24, Math.min(rawEntryY, entrySnowY - 26));
        this.birds.push({
          species: Math.random() < 0.55 ? "bullfinch" : "tit",
          // gil vs sikorka
          state: "arriving",
          x: entryX,
          y: entryY,
          vx: 0,
          vy: 0,
          dir: fromLeft ? 1 : -1,
          wingPhase: Math.random() * Math.PI * 2,
          surfaceEl: target.el,
          localX: landOffset,
          perchTimer: 420 + Math.floor(Math.random() * 480),
          hopVy: 0,
          hopOffset: 0,
          headTilt: 0,
          spooks: 0,
          jukeSign: Math.random() < 0.5 ? -1 : 1
        });
      }
    }
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      const fastFlap = b.state === "relocating" || b.state === "leaving" ? 0.68 : 0.38;
      b.wingPhase += fastFlap;
      let surf = null;
      for (let s = 0; s < surfaces.length; s++) {
        if (surfaces[s].el === b.surfaceEl) {
          surf = surfaces[s];
          break;
        }
      }
      if (b.state === "arriving" || b.state === "relocating") {
        if (!surf) {
          b.state = "leaving";
          b.vx = b.dir * 5.2;
          b.vy = -3.4;
          continue;
        }
        const tx = surf.left + b.localX;
        const bIdx = Math.max(
          surf.minBin,
          Math.min(surf.maxBin, Math.round(b.localX / BIN_PX))
        );
        const ty = baseSurfaceY(surf, bIdx, BIN_PX) - surf.bins[bIdx];
        const targetSnowY = this._snowTopAt(tx, bottomBins, viewportH);
        if (ty >= targetSnowY - 18) {
          const alt = this._pickSafeSurface(surfaces, tx, ty, viewportH, surf.el, bottomBins);
          if (alt) {
            b.surfaceEl = alt.el;
            b.localX = (0.18 + Math.random() * 0.64) * alt.width;
          } else {
            b.state = "leaving";
            b.vx = b.dir * 4.6;
            b.vy = -3.8;
          }
          continue;
        }
        if (mouseX > -100 && Math.hypot(tx - mouseX, ty - mouseY) < 130) {
          const alt = this._pickSafeSurface(surfaces, mouseX, mouseY, viewportH, surf.el, bottomBins);
          if (alt && (b.spooks || 0) <= 3) {
            b.surfaceEl = alt.el;
            b.localX = (0.18 + Math.random() * 0.64) * alt.width;
          } else {
            b.state = "leaving";
            b.vx = (b.x >= mouseX ? 1 : -1) * 6.5;
            b.vy = -4.5;
          }
          continue;
        }
        const dx = tx - b.x;
        const dy = ty - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 7) {
          b.state = "perched";
          b.x = tx;
          b.y = ty;
          b.vx = 0;
          b.vy = 0;
        } else {
          const maxSpd = b.state === "relocating" ? 7.2 : 3.8;
          const desiredSpd = Math.min(maxSpd, Math.max(1.6, dist * 0.065));
          const dvx = dx / dist * desiredSpd;
          const dvy = dy / dist * desiredSpd;
          b.vx = b.vx * 0.82 + dvx * 0.18;
          b.vy = b.vy * 0.82 + dvy * 0.18;
          if (Math.abs(b.vx) > 0.25) b.dir = b.vx >= 0 ? 1 : -1;
          b.x += b.vx;
          b.y += b.vy;
          const curSnowY = this._snowTopAt(b.x, bottomBins, viewportH);
          if (b.y > curSnowY - 16) {
            b.y = curSnowY - 16;
            if (b.vy > 0) b.vy = -1.2;
          }
        }
      } else if (b.state === "perched") {
        if (!surf || surf.top < -30 || surf.top > viewportH + 30) {
          this.birds.splice(i, 1);
          continue;
        }
        const perchSnowY = this._snowTopAt(b.x, bottomBins, viewportH);
        if (b.y >= perchSnowY - 14) {
          const alt = this._pickSafeSurface(surfaces, b.x, b.y, viewportH, surf.el, bottomBins);
          if (alt) {
            b.state = "relocating";
            b.surfaceEl = alt.el;
            b.localX = (0.18 + Math.random() * 0.64) * alt.width;
            b.vx = b.dir * 3.4;
            b.vy = -3.2;
          } else {
            b.state = "leaving";
            b.vx = (b.dir || 1) * 4.4;
            b.vy = -3.8;
          }
          continue;
        }
        b.perchTimer--;
        if (b.perchTimer <= 0) {
          b.state = "leaving";
          b.vx = (Math.random() < 0.5 ? -1 : 1) * (3.6 + Math.random() * 1.5);
          b.vy = -2.8 - Math.random() * 1.2;
          b.dir = b.vx >= 0 ? 1 : -1;
          continue;
        }
        if (b.hopOffset === 0 && Math.random() < 0.014) {
          const stepX = -20 + Math.random() * 40;
          b.localX = Math.max(24, Math.min(surf.width - 24, b.localX + stepX));
          b.dir = stepX >= 0 ? 1 : -1;
          b.hopVy = -2.2;
          b.hopOffset = -0.1;
        }
        if (b.hopOffset < 0 || b.hopVy < 0) {
          b.hopOffset += b.hopVy;
          b.hopVy += 0.32;
          if (b.hopOffset >= 0) {
            b.hopOffset = 0;
            b.hopVy = 0;
          }
        }
        if (Math.random() < 0.028) {
          b.headTilt = -0.26 + Math.random() * 0.52;
        }
        const bIdx = Math.max(
          surf.minBin,
          Math.min(surf.maxBin, Math.round(b.localX / BIN_PX))
        );
        b.x = surf.left + b.localX;
        b.y = baseSurfaceY(surf, bIdx, BIN_PX) - surf.bins[bIdx] + b.hopOffset;
      } else {
        if (Math.hypot(b.vx, b.vy) < 4.5) {
          b.vx *= 1.06;
          b.vy -= 0.14;
        }
        b.x += b.vx;
        b.y += b.vy;
        b.vy -= 0.04;
        if (Math.abs(b.vx) > 0.25) b.dir = b.vx >= 0 ? 1 : -1;
        if (b.x < -60 || b.x > viewportW + 60 || b.y < -60) {
          this.birds.splice(i, 1);
        }
      }
    }
  }
  draw(ctx) {
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      ctx.save();
      ctx.translate(b.x, b.y - 5);
      ctx.scale(b.dir, 1);
      const isGil = b.species === "bullfinch";
      const bellyCol = isGil ? "#ef4444" : "#facc15";
      const backCol = isGil ? "#475569" : "#2563eb";
      const capCol = "#0f172a";
      if (b.state === "perched") {
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-1, 3.5);
        ctx.lineTo(-1.5, 6);
        ctx.moveTo(1.5, 3.5);
        ctx.lineTo(1.5, 6);
        ctx.stroke();
      }
      ctx.fillStyle = capCol;
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(-10.5, -2.2);
      ctx.lineTo(-9.8, 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bellyCol;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 5.4, 4.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = backCol;
      ctx.beginPath();
      ctx.ellipse(-0.8, -1.2, 4.8, 2.6, -0.15, Math.PI, Math.PI * 2);
      ctx.fill();
      if (b.state !== "perched") {
        const flap = Math.sin(b.wingPhase) * 5.5;
        ctx.fillStyle = backCol;
        ctx.beginPath();
        ctx.moveTo(-1.5, -1);
        ctx.lineTo(-4.5, -3 - flap);
        ctx.lineTo(1.8, -1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.save();
      ctx.translate(3.6, -2.8);
      ctx.rotate(b.state === "perched" ? b.headTilt : 0);
      ctx.fillStyle = capCol;
      ctx.beginPath();
      ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
      ctx.fill();
      if (!isGil) {
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0.5, 0.6, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(2.8, -0.6);
      ctx.lineTo(5, 0.2);
      ctx.lineTo(2.8, 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  }
};
var ChimneyManager = class {
  constructor() {
    this.smoke = [];
    this.chimneys = [];
    this._autoEls = [];
  }
  scan(enabled, customSelector, surfaces, viewportW, viewportH) {
    this.chimneys = [];
    if (!enabled || typeof document === "undefined") {
      this._autoEls.length = 0;
      return;
    }
    const selectors = ["[data-snow-chimney]"];
    if (customSelector && customSelector.trim()) selectors.push(customSelector.trim());
    let nodes = [];
    try {
      nodes = document.querySelectorAll(selectors.join(", "));
    } catch (_) {
    }
    if (nodes.length === 0 && surfaces.length > 0) {
      const kept = [];
      for (let k = 0; k < this._autoEls.length; k++) {
        const el = this._autoEls[k];
        const match = surfaces.find(
          (s) => s.el === el && s.top > -24 && s.top < viewportH - 36
        );
        if (match) {
          kept.push(el);
          this.chimneys.push({
            x: match.right - 34,
            y: match.top,
            el: match.el
          });
        }
      }
      for (let s = 0; s < surfaces.length && kept.length < 2; s++) {
        const surf = surfaces[s];
        if (surf.el && !kept.includes(surf.el) && !surf.isSticky && surf.shape === "flat" && surf.width >= 270 && surf.top > 45 && surf.top < viewportH - 80) {
          kept.push(surf.el);
          this.chimneys.push({
            x: surf.right - 34,
            y: surf.top,
            el: surf.el
          });
        }
      }
      this._autoEls = kept;
      return;
    }
    this._autoEls.length = 0;
    for (let i = 0; i < nodes.length && this.chimneys.length < 8; i++) {
      const el = nodes[i];
      if (el.offsetParent === null) {
        const cs = window.getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.position !== "fixed") {
          continue;
        }
      }
      const r = el.getBoundingClientRect();
      if (r.top < 16 || r.top > viewportH - 20 || r.right < 20 || r.left > viewportW - 20) {
        continue;
      }
      this.chimneys.push({
        x: r.right - Math.min(36, r.width * 0.18),
        y: r.top,
        el
      });
    }
  }
  step(enabled, windCurrent, frameCounter) {
    if (enabled && frameCounter % 9 === 0) {
      for (let i = 0; i < this.chimneys.length; i++) {
        const ch = this.chimneys[i];
        if (this.smoke.length < 110) {
          this.smoke.push({
            x: ch.x + (-1.5 + Math.random() * 3),
            y: ch.y - 14,
            vx: windCurrent * 0.25 + (-0.15 + Math.random() * 0.3),
            vy: -0.55 - Math.random() * 0.35,
            r: 3.5 + Math.random() * 2.5,
            alpha: 0.36,
            age: 0
          });
        }
      }
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const p = this.smoke[i];
      p.age++;
      p.vx += (windCurrent * 0.38 - p.vx) * 0.03;
      p.x += p.vx + Math.sin(p.age * 0.08) * 0.18;
      p.y += p.vy;
      p.r += 0.11;
      p.alpha -= 32e-4;
      if (p.alpha <= 0.01) {
        this.smoke.splice(i, 1);
      }
    }
  }
  draw(ctx, enabled, isDark) {
    if (this.smoke.length > 0) {
      const col = isDark ? "203, 213, 225" : "100, 116, 139";
      const sprite = getRadialPuffSprite(col);
      if (sprite) {
        ctx.save();
        for (let i = 0; i < this.smoke.length; i++) {
          const p = this.smoke[i];
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        ctx.restore();
      } else {
        for (let i = 0; i < this.smoke.length; i++) {
          const p = this.smoke[i];
          ctx.fillStyle = `rgba(${col}, ${(p.alpha * 0.5).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (!enabled) return;
    for (let i = 0; i < this.chimneys.length; i++) {
      const ch = this.chimneys[i];
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.fillStyle = isDark ? "#9a3412" : "#b45309";
      ctx.fillRect(-8, -13, 16, 14);
      ctx.fillStyle = isDark ? "#7c2d12" : "#92400e";
      ctx.fillRect(-10, -15, 20, 3.5);
      ctx.fillStyle = isDark ? "#f1f5f9" : "#dbeafe";
      ctx.beginPath();
      ctx.ellipse(-6.5, -15.2, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5, -15.2, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
};

// src/audio.js
var lastHapticMs = 0;
var JINGLE_BELLS_MELODY = [
  [659.25, 1, 261.63],
  // E5 + C4
  [659.25, 1, 0],
  // E5
  [659.25, 2, 392],
  // E5 + G4
  [659.25, 1, 261.63],
  // E5 + C4
  [659.25, 1, 0],
  // E5
  [659.25, 2, 392],
  // E5 + G4
  [659.25, 1, 261.63],
  // E5 + C4
  [783.99, 1, 329.63],
  // G5 + E4
  [523.25, 1.5, 392],
  // C5 + G4
  [587.33, 0.5, 0],
  // D5
  [659.25, 3.5, 261.63],
  // E5 + C4
  [0, 0.5, 0],
  // breath
  [698.46, 1, 349.23],
  // F5 + F4
  [698.46, 1, 0],
  // F5
  [698.46, 1.5, 440],
  // F5 + A4
  [698.46, 0.5, 0],
  // F5
  [698.46, 1, 261.63],
  // F5 + C4
  [659.25, 1, 392],
  // E5 + G4
  [659.25, 1, 0],
  // E5
  [659.25, 0.5, 0],
  // E5
  [659.25, 0.5, 0],
  // E5
  [659.25, 1, 196],
  // E5 + G3
  [587.33, 1, 493.88],
  // D5 + B4
  [587.33, 1, 0],
  // D5
  [659.25, 1, 392],
  // E5 + G4
  [587.33, 2, 196],
  // D5 + G3
  [783.99, 2, 493.88]
  // G5 + B4
];
function triggerMicroHaptic(enabled, ms = 8) {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  const now = Date.now();
  if (now - lastHapticMs < 95) return;
  lastHapticMs = now;
  try {
    navigator.vibrate(ms);
  } catch (_) {
  }
}
var WinterAudioSynth = class {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.brightNoiseBuf = null;
    this.windGain = null;
    this.windFilter = null;
    this.echoIn = null;
    this.enabled = false;
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
    this.lastMeltTime = 0;
    this._flightRef = null;
    this._noteIdx = 0;
    this._nextNoteTime = 0;
    this._lastStrideIdx = -1;
    this._customSrcUrl = "";
    this._customBuffer = null;
    this._customLoadingUrl = "";
    this._customNode = null;
    this._customGain = null;
    this._customPan = null;
  }
  setSantaAudioSrc(url) {
    const clean = typeof url === "string" ? url.trim() : "";
    if (clean === this._customSrcUrl) return;
    this._stopCustomSanta(true);
    this._customSrcUrl = clean;
    this._customBuffer = null;
    this._customLoadingUrl = "";
    if (clean && this.enabled && this.ctx) {
      this._ensureCustomBufferLoaded();
    }
  }
  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled) {
      this._stopCustomSanta(false);
      if (this.windGain && this.ctx) {
        try {
          this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        } catch (_) {
        }
      }
    } else {
      this.unlock();
      if (this._customSrcUrl) {
        this._ensureCustomBufferLoaded();
      }
    }
  }
  unlock() {
    if (!this.enabled || typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        const sr = this.ctx.sampleRate;
        const len = sr * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, sr);
        const data = this.noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
        }
        this.brightNoiseBuf = this.ctx.createBuffer(1, sr, sr);
        const wData = this.brightNoiseBuf.getChannelData(0);
        for (let i = 0; i < sr; i++) {
          wData[i] = Math.random() * 2 - 1;
        }
        const delay = this.ctx.createDelay(0.6);
        delay.delayTime.value = 0.21;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2300;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.28;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.26;
        delay.connect(lp);
        lp.connect(fb);
        fb.connect(delay);
        lp.connect(wet);
        wet.connect(this.ctx.destination);
        this.echoIn = delay;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = "bandpass";
        this.windFilter.frequency.value = 340;
        this.windFilter.Q.value = 2.8;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0;
        src.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.ctx.destination);
        src.start();
      } catch (_) {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
      });
    }
    if (this._customSrcUrl && !this._customBuffer) {
      this._ensureCustomBufferLoaded();
    }
    return Boolean(this.ctx && this.ctx.state === "running");
  }
  _ensureCustomBufferLoaded() {
    const url = this._customSrcUrl;
    if (!url || !this.ctx || typeof fetch !== "function") return;
    if (this._customBuffer || this._customLoadingUrl === url) return;
    this._customLoadingUrl = url;
    fetch(url).then((res) => res.ok ? res.arrayBuffer() : null).then((buf) => buf && this.ctx ? this.ctx.decodeAudioData(buf) : null).then((decoded) => {
      if (decoded && this._customSrcUrl === url) {
        this._customBuffer = decoded;
      }
    }).catch(() => {
    });
  }
  _startCustomSanta(pan) {
    if (!this.ctx || !this._customBuffer || this._customNode) return false;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this._customBuffer;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(1e-4, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 0.35);
      if (typeof this.ctx.createStereoPanner === "function") {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan || 0));
        src.connect(gain);
        gain.connect(panner);
        panner.connect(this.ctx.destination);
        this._customPan = panner;
      } else {
        src.connect(gain);
        gain.connect(this.ctx.destination);
        this._customPan = null;
      }
      src.start(this.ctx.currentTime);
      this._customNode = src;
      this._customGain = gain;
      return true;
    } catch (_) {
      return false;
    }
  }
  _stopCustomSanta(immediate = false) {
    const node = this._customNode;
    const gain = this._customGain;
    this._customNode = null;
    this._customGain = null;
    this._customPan = null;
    if (!node) return;
    try {
      if (!immediate && gain && this.ctx && this.ctx.state === "running") {
        const now = this.ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(1e-4, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(5e-4, now + 0.28);
        node.stop(now + 0.3);
      } else {
        node.stop();
      }
    } catch (_) {
    }
  }
  _panNode(panVal) {
    if (!this.ctx) return null;
    if (typeof this.ctx.createStereoPanner === "function") {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, panVal || 0));
      p.connect(this.ctx.destination);
      return p;
    }
    return this.ctx.destination;
  }
  stepAmbient(windCurrent, santaFlight, viewportW) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const absW = Math.abs(windCurrent);
    const targetGain = Math.min(0.055, absW * 0.014);
    const targetFreq = 260 + Math.min(680, absW * 185);
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
    const santaVisible = Boolean(
      santaFlight && !santaFlight.done && santaFlight.x > -90 && santaFlight.x < viewportW + 90
    );
    if (!santaVisible) {
      if (this._customNode) this._stopCustomSanta(false);
      if (!santaFlight || santaFlight.done) {
        this._flightRef = null;
      }
      return;
    }
    const normX = Math.max(0, Math.min(1, santaFlight.x / Math.max(1, viewportW)));
    const pan = normX * 2 - 1;
    const distEnv = Math.max(0.18, Math.sin(normX * Math.PI));
    if (this._flightRef !== santaFlight) {
      this._flightRef = santaFlight;
      this._noteIdx = 0;
      this._nextNoteTime = now + 0.05;
      this._lastStrideIdx = Math.floor((santaFlight.gallopPhase || 0) / Math.PI);
      if (this._customSrcUrl) {
        this._ensureCustomBufferLoaded();
      }
    }
    if (this._customSrcUrl && this._customBuffer) {
      if (!this._customNode) {
        this._startCustomSanta(pan);
      }
      if (this._customPan) {
        this._customPan.pan.setTargetAtTime(pan, now, 0.06);
      }
      if (this._customGain) {
        this._customGain.gain.setTargetAtTime(0.32 * distEnv, now, 0.08);
      }
    } else {
      if (now >= this._nextNoteTime) {
        const [freq, beats, harm] = JINGLE_BELLS_MELODY[this._noteIdx % JINGLE_BELLS_MELODY.length];
        const spd = Math.max(0.5, Math.min(2.2, santaFlight.speedMult || 1));
        const beatSec = Math.max(0.22, Math.min(0.4, 0.34 / Math.pow(spd, 0.25)));
        if (freq > 0) {
          this.playCelestaNote(freq, harm, pan, distEnv, beats * beatSec);
        }
        this._nextNoteTime = now + beats * beatSec;
        this._noteIdx++;
      }
      const strideIdx = Math.floor((santaFlight.gallopPhase || 0) / Math.PI);
      if (strideIdx !== this._lastStrideIdx) {
        this._lastStrideIdx = strideIdx;
        const accent = strideIdx % 2 === 0;
        this.playSleighJingle(pan, distEnv * (accent ? 1 : 0.58));
        if (accent) {
          this.playHoofStep(pan, distEnv);
        }
      }
    }
    if (santaFlight.defrost && santaFlight.defrost !== "off" && (santaFlight.meltingNow || 0) > 0.22 && now - this.lastMeltTime > 0.14) {
      this.lastMeltTime = now;
      this.playRudolphFoley(pan, santaFlight.defrost === "plow", distEnv);
    }
  }
  playCelestaNote(freq, harmonyFreq = 0, pan = 0, level = 1, durSec = 0.45) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const decay = Math.max(0.32, Math.min(0.95, durSec * 1.45));
    const playVoice = (f, vol, dec, addTine) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(1e-4, now);
      gain.gain.linearRampToValueAtTime(vol, now + 9e-3);
      gain.gain.exponentialRampToValueAtTime(4e-4, now + dec);
      osc.connect(gain);
      gain.connect(dest);
      if (this.echoIn) gain.connect(this.echoIn);
      osc.start(now);
      osc.stop(now + dec + 0.02);
      if (addTine) {
        const over = this.ctx.createOscillator();
        const oGain = this.ctx.createGain();
        over.type = "sine";
        over.frequency.setValueAtTime(f * 2, now);
        oGain.gain.setValueAtTime(1e-4, now);
        oGain.gain.linearRampToValueAtTime(vol * 0.2, now + 5e-3);
        oGain.gain.exponentialRampToValueAtTime(3e-4, now + 0.14);
        over.connect(oGain);
        oGain.connect(dest);
        over.start(now);
        over.stop(now + 0.16);
      }
    };
    playVoice(freq, 0.044 * level, decay, true);
    if (harmonyFreq > 0) {
      playVoice(harmonyFreq, 0.018 * level, decay * 0.9, false);
    }
  }
  playSleighJingle(pan = 0, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.brightNoiseBuf) {
      return;
    }
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const freqs = [6200, 7450, 8600, 9700, 10800];
    for (let i = 0; i < freqs.length; i++) {
      const t0 = now + i * 8e-3 + Math.random() * 0.012;
      const src = this.ctx.createBufferSource();
      src.buffer = this.brightNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freqs[i] * (0.94 + Math.random() * 0.12);
      bp.Q.value = 6.5;
      const gain = this.ctx.createGain();
      const peak = (0.011 + Math.random() * 6e-3) * level;
      gain.gain.setValueAtTime(1e-4, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 4e-3);
      gain.gain.exponentialRampToValueAtTime(3e-4, t0 + 0.042);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      src.start(t0, Math.random() * 0.6, 0.05);
    }
  }
  playHoofStep(pan = 0, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    for (let k = 0; k < 2; k++) {
      const t0 = now + k * 0.068;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(k === 0 ? 125 : 105, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.042);
      gain.gain.setValueAtTime(0.018 * level * (k === 0 ? 1 : 0.7), t0);
      gain.gain.exponentialRampToValueAtTime(4e-4, t0 + 0.046);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.05);
    }
  }
  playRudolphFoley(pan = 0, isPlow = true, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const buf = isPlow ? this.brightNoiseBuf : this.noiseBuf;
    if (!buf) return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = isPlow ? 2800 : 420;
    flt.Q.value = isPlow ? 1.6 : 1.2;
    const gain = this.ctx.createGain();
    const vol = (isPlow ? 0.016 : 0.032) * level;
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(4e-4, now + 0.16);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.5, 0.18);
  }
  playCrunch(pan = 0, intensity = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrunchTime < 0.055) return;
    this.lastCrunchTime = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1.2 + Math.random() * 0.5;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1550;
    const gain = this.ctx.createGain();
    const vol = Math.min(0.08, 0.032 * intensity);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.048);
    const dest = this._panNode(pan);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 1.2, 0.055);
  }
  playAvalanche(pan = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(190, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 0.38);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.42);
    const dest = this._panNode(pan);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.8, 0.45);
  }
  playChime(pan = 0, high = false) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const freqs = high ? [1760, 2637] : [1174.66, 1567.98, 2349.32];
    const dest = this._panNode(pan);
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.03);
      gain.gain.setValueAtTime(0.032, now + i * 0.03);
      gain.gain.exponentialRampToValueAtTime(5e-4, now + i * 0.03 + 0.28);
      osc.connect(gain);
      gain.connect(dest);
      if (this.echoIn) gain.connect(this.echoIn);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.3);
    }
  }
  playBirdChirp(pan = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (now - this.lastChirpTime < 0.22) return;
    this.lastChirpTime = now;
    const dest = this._panNode(pan);
    for (let n = 0; n < 2; n++) {
      const t0 = now + n * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(2850 + n * 320, t0);
      osc.frequency.exponentialRampToValueAtTime(3950 + n * 280, t0 + 0.038);
      gain.gain.setValueAtTime(0.024, t0);
      gain.gain.exponentialRampToValueAtTime(5e-4, t0 + 0.042);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.045);
    }
  }
  destroy() {
    this._stopCustomSanta(true);
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch (_) {
      }
      this.ctx = null;
    }
    this.noiseBuf = null;
    this.brightNoiseBuf = null;
    this.windGain = null;
    this.windFilter = null;
    this.echoIn = null;
    this._flightRef = null;
    this._customBuffer = null;
    this._customLoadingUrl = "";
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
    this.lastMeltTime = 0;
  }
};

// src/webgl-xray.js
function buildBokehSprite(isDark) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const gctx = c.getContext("2d");
  if (!gctx) return null;
  const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  if (isDark) {
    grad.addColorStop(0, "rgba(232, 245, 255, 0.92)");
    grad.addColorStop(0.42, "rgba(186, 224, 255, 0.52)");
    grad.addColorStop(0.76, "rgba(142, 198, 248, 0.18)");
    grad.addColorStop(1, "rgba(142, 198, 248, 0)");
  } else {
    grad.addColorStop(0, "rgba(86, 134, 182, 0.85)");
    grad.addColorStop(0.45, "rgba(104, 152, 198, 0.44)");
    grad.addColorStop(0.78, "rgba(120, 168, 212, 0.14)");
    grad.addColorStop(1, "rgba(120, 168, 212, 0)");
  }
  gctx.fillStyle = grad;
  gctx.beginPath();
  gctx.arc(32, 32, 30, 0, Math.PI * 2);
  gctx.fill();
  return c;
}
var ParallaxBackgroundSnow = class {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.flakes = [];
    this.w = 0;
    this.h = 0;
    this.spriteDark = null;
    this.spriteLight = null;
    this.camOffsetX = 0;
  }
  mount(shadowRoot) {
    if (this.canvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.setAttribute("part", "parallax-canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-bg-z,calc(var(--snow-drift-z,9990) - 1));display:none;";
    shadowRoot.insertBefore(c, shadowRoot.firstChild);
    this.canvas = c;
    this.ctx = c.getContext("2d");
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(110, Math.max(46, Math.floor(w / 14)));
    while (this.flakes.length < count) {
      const nearLens = this.flakes.length % 4 === 0;
      const depth = nearLens ? 0.72 + Math.random() * 0.28 : 0.22 + Math.random() * 0.34;
      this.flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        depth,
        r: nearLens ? 7.5 + Math.random() * 7.5 : 2.6 + Math.random() * 3.4,
        vy: nearLens ? 0.75 + Math.random() * 0.55 : 0.24 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
        alpha: nearLens ? 0.24 + Math.random() * 0.22 : 0.32 + Math.random() * 0.28
      });
    }
    if (this.flakes.length > count) this.flakes.length = count;
  }
  stepAndDraw(enabled, windCurrent, scrollDeltaY, isDark, mouseX = -9999) {
    if (!this.canvas || !this.ctx) return;
    if (!enabled) {
      if (this.canvas.style.display !== "none") {
        this.canvas.style.display = "none";
      }
      return;
    }
    if (this.canvas.style.display !== "block") {
      this.canvas.style.display = "block";
      if (this.w > 0) this.resize(this.w, this.h);
    }
    let sprite = isDark ? this.spriteDark : this.spriteLight;
    if (!sprite) {
      sprite = buildBokehSprite(isDark);
      if (isDark) this.spriteDark = sprite;
      else this.spriteLight = sprite;
    }
    const targetCamX = mouseX >= 0 && mouseX <= this.w && this.w > 0 ? (mouseX / this.w - 0.5) * -36 : 0;
    this.camOffsetX += (targetCamX - this.camOffsetX) * 0.06;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const fallbackCol = isDark ? "206, 232, 255" : "96, 142, 188";
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.phase += 0.012;
      const parallaxScroll = scrollDeltaY * (0.18 + f.depth * 0.62);
      f.y += f.vy - parallaxScroll;
      f.x += windCurrent * (0.25 + f.depth * 0.65) + Math.sin(f.phase) * (0.18 + f.depth * 0.25);
      const pad = f.r + 18;
      if (f.y > this.h + pad) {
        f.y = -pad;
        f.x = Math.random() * this.w;
      } else if (f.y < -pad) {
        f.y = this.h + pad;
      }
      if (f.x > this.w + pad) f.x = -pad;
      if (f.x < -pad) f.x = this.w + pad;
      const drawX = f.x + this.camOffsetX * f.depth;
      if (sprite) {
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, drawX - f.r, f.y - f.r, f.r * 2, f.r * 2);
      } else {
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(${fallbackCol}, ${f.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(drawX, f.y, f.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
};
var WebGLStormRenderer = class {
  constructor() {
    this.canvas = null;
    this.gl = null;
    this.prog = null;
    this.vs = null;
    this.fs = null;
    this.buf = null;
    this.data = null;
    this.vel = null;
    this.count = 2400;
    this.supported = false;
    this.w = 0;
    this.h = 0;
    this.time = 0;
    this._onContextLost = (e) => {
      e.preventDefault();
      this.supported = false;
      if (this.canvas) this.canvas.style.display = "none";
    };
  }
  mount(shadowRoot, beforeNode) {
    if (this.canvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.setAttribute("part", "webgl-canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none;";
    c.addEventListener("webglcontextlost", this._onContextLost);
    shadowRoot.insertBefore(c, beforeNode || null);
    this.canvas = c;
    const gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) || c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const vsSrc = `
      attribute vec4 a_flake;
      uniform vec2 u_res;
      uniform float u_dpr;
      varying float v_signedAlpha;
      varying float v_seed;
      void main() {
        vec2 clip = (a_flake.xy / u_res) * 2.0 - 1.0;
        gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
        gl_PointSize = a_flake.z * u_dpr;
        v_signedAlpha = a_flake.w;
        v_seed = a_flake.z * 1.73 + a_flake.x * 0.012;
      }
    `;
    const fsSrc = `
      precision mediump float;
      uniform vec3 u_col;
      uniform float u_time;
      varying float v_signedAlpha;
      varying float v_seed;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float baseAlpha = abs(v_signedAlpha);
        float shape;
        if (v_signedAlpha < 0.0) {
          float ang = d > 0.002 ? atan(p.y, p.x) : 0.0;
          float rays = max(0.0, cos(ang * 6.0 + u_time * 1.6 + v_seed));
          float hexCore = smoothstep(0.46, 0.06, d);
          float starArms = pow(rays, 3.2) * (1.0 - smoothstep(0.25, 0.98, d));
          shape = clamp(hexCore + starArms * 0.92, 0.0, 1.0);
        } else {
          shape = pow(1.0 - d, 1.15);
        }
        float a = baseAlpha * shape;
        gl_FragColor = vec4(u_col * a, a);
      }
    `;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    this.gl = gl;
    this.prog = prog;
    this.vs = vs;
    this.fs = fs;
    this.buf = gl.createBuffer();
    this.locFlake = gl.getAttribLocation(prog, "a_flake");
    this.locRes = gl.getUniformLocation(prog, "u_res");
    this.locDpr = gl.getUniformLocation(prog, "u_dpr");
    this.locCol = gl.getUniformLocation(prog, "u_col");
    this.locTime = gl.getUniformLocation(prog, "u_time");
    this.data = new Float32Array(this.count * 4);
    this.vel = new Float32Array(this.count * 3);
    this.supported = true;
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    if (!this.supported || !this.canvas || !this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    for (let i = 0; i < this.count; i++) {
      const o = i * 4;
      const v = i * 3;
      const isStar = i % 2 === 0;
      const alpha = 0.42 + Math.random() * 0.52;
      this.data[o] = Math.random() * w;
      this.data[o + 1] = Math.random() * h;
      this.data[o + 2] = isStar ? 6.8 + Math.random() * 7.4 : 3.6 + Math.random() * 4.8;
      this.data[o + 3] = isStar ? -alpha : alpha;
      this.vel[v] = -0.45 + Math.random() * 0.9;
      this.vel[v + 1] = 1.05 + Math.random() * 2.15;
      this.vel[v + 2] = Math.random() * Math.PI * 2;
    }
  }
  stepAndDraw(enabled, mode, windCurrent, mouseX, mouseY, isDark) {
    if (!this.canvas) return false;
    if (!enabled || !this.supported || mode === "off") {
      if (this.canvas.style.display !== "none") {
        this.canvas.style.display = "none";
      }
      return false;
    }
    if (this.canvas.style.display !== "block") {
      this.canvas.style.display = "block";
      if (this.w > 0) this.resize(this.w, this.h);
    }
    this.time += 0.018;
    const activeCount = mode === "blizzard" ? this.count : mode === "light" ? 1200 : 1750;
    const speedMult = mode === "blizzard" ? 1.95 : mode === "light" ? 1.05 : 1.3;
    const stormDrive = windCurrent * 1.25 + Math.sin(this.time * 0.85) * 0.65;
    for (let i = 0; i < activeCount; i++) {
      const o = i * 4;
      const v = i * 3;
      this.vel[v + 2] += 0.028 * speedMult;
      const py = this.data[o + 1];
      const eddy = Math.sin(py * 0.011 + this.vel[v + 2]) * 0.62;
      let x = this.data[o] + this.vel[v] + stormDrive + eddy;
      let y = py + this.vel[v + 1] * speedMult;
      const dx = x - mouseX;
      const dy = y - mouseY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 7200 && d2 > 1) {
        const inv = 1 / Math.sqrt(d2);
        const strength = (1 - d2 / 7200) * 4.2;
        x += (dx * inv - dy * inv * 0.45) * strength;
        y += (dy * inv + dx * inv * 0.45) * strength;
      }
      if (y > this.h + 14) {
        y = -12;
        x = Math.random() * this.w;
      }
      if (x > this.w + 14) x = -12;
      if (x < -14) x = this.w + 12;
      this.data[o] = x;
      this.data[o + 1] = y;
    }
    const gl = this.gl;
    if (!gl || gl.isContextLost && gl.isContextLost()) {
      this.supported = false;
      this.canvas.style.display = "none";
      return false;
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.uniform2f(this.locRes, this.w, this.h);
    gl.uniform1f(this.locDpr, Math.min(window.devicePixelRatio || 1, 2));
    gl.uniform1f(this.locTime, this.time);
    if (isDark) {
      gl.uniform3f(this.locCol, 0.88, 0.96, 1);
    } else {
      gl.uniform3f(this.locCol, 0.26, 0.52, 0.78);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      this.data.subarray(0, activeCount * 4),
      gl.DYNAMIC_DRAW
    );
    gl.enableVertexAttribArray(this.locFlake);
    gl.vertexAttribPointer(this.locFlake, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, activeCount);
    return true;
  }
  destroy() {
    if (this.canvas) {
      this.canvas.removeEventListener("webglcontextlost", this._onContextLost);
    }
    if (this.gl) {
      const gl = this.gl;
      if (this.buf) gl.deleteBuffer(this.buf);
      if (this.prog) gl.deleteProgram(this.prog);
      if (this.vs) gl.deleteShader(this.vs);
      if (this.fs) gl.deleteShader(this.fs);
      const loseExt = gl.getExtension("WEBGL_lose_context");
      if (loseExt) loseExt.loseContext();
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.gl = null;
    this.prog = null;
    this.vs = null;
    this.fs = null;
    this.buf = null;
    this.data = null;
    this.vel = null;
    this.supported = false;
  }
};
function drawPhysicsXRay(ctx, info) {
  const {
    surfaces,
    bottomBins,
    maxBottomH,
    w,
    h,
    fps,
    activeFlakes,
    webglActive,
    windCurrent,
    mode,
    flakeStyle
  } = info;
  ctx.save();
  for (let s = 0; s < surfaces.length; s++) {
    const surf = surfaces[s];
    if (surf.top < -20 || surf.top > h + 20) continue;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let b = surf.minBin; b <= surf.maxBin; b++) {
      const bx = surf.left + b * BIN_PX;
      const by = baseSurfaceY(surf, b, BIN_PX);
      if (b === surf.minBin) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
    for (let b = surf.minBin; b <= surf.maxBin; b += 2) {
      const val = surf.bins[b];
      if (val < 0.4) continue;
      const ratio = val / Math.max(1, surf.maxH);
      ctx.strokeStyle = ratio > 0.82 ? "rgba(239, 68, 68, 0.9)" : ratio > 0.52 ? "rgba(245, 158, 11, 0.85)" : "rgba(34, 197, 94, 0.8)";
      ctx.lineWidth = 2;
      const bx = surf.left + b * BIN_PX;
      const by = baseSurfaceY(surf, b, BIN_PX);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by - val);
      ctx.stroke();
    }
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "#22d3ee";
    ctx.fillText(
      `${surf.shape.toUpperCase()} \xB7 maxH=${Math.round(surf.maxH)}px`,
      surf.left + 6,
      Math.max(12, surf.top - 6)
    );
  }
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 1.5;
  for (let b = 0; b < bottomBins.length; b += 4) {
    const val = bottomBins[b];
    if (val < 0.5) continue;
    const bx = b * BIN_PX;
    ctx.beginPath();
    ctx.moveTo(bx, h);
    ctx.lineTo(bx, h - val);
    ctx.stroke();
  }
  if (maxBottomH < h - 4) {
    ctx.save();
    ctx.strokeStyle = "rgba(244, 63, 94, 0.65)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, h - maxBottomH);
    ctx.lineTo(w, h - maxBottomH);
    ctx.stroke();
    ctx.fillStyle = "rgba(244, 63, 94, 0.9)";
    ctx.font = "600 10px ui-monospace, monospace";
    ctx.fillText(`FAILSAFE CAP (${Math.round(maxBottomH)}px)`, 14, h - maxBottomH - 5);
    ctx.restore();
  }
  const hudX = 16;
  const hudY = 16;
  const hudW = 244;
  const hudH = 104;
  ctx.fillStyle = "rgba(9, 15, 28, 0.86)";
  ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(hudX, hudY, hudW, hudH, 10);
  else ctx.rect(hudX, hudY, hudW, hudH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#22d3ee";
  ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("SNOW-DRIFT X-RAY TELEMETRY", hudX + 12, hudY + 20);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  const rows = [
    `FPS: ${Math.round(fps)}  |  Engine: ${webglActive ? "WebGL2+2D" : "Canvas2D"}`,
    `Mode: ${mode} (${flakeStyle})`,
    `Flakes: ${activeFlakes}${webglActive ? " + GPU" : ""}  |  Surfaces: ${surfaces.length}`,
    `Wind: ${windCurrent >= 0 ? "+" : ""}${windCurrent.toFixed(2)}  |  Cap: ${Math.round(maxBottomH)}px`
  ];
  for (let r = 0; r < rows.length; r++) {
    ctx.fillText(rows[r], hudX + 12, hudY + 39 + r * 17);
  }
  ctx.restore();
}

// src/i18n.js
var LOCALES = {
  en: {
    modeLabel: {
      normal: "Snow: Normal",
      blizzard: "Snow: Blizzard",
      light: "Snow: Light",
      off: "Snow: Off"
    },
    wheelAria: "Open 360-degree winter effects wheel",
    wheelTitle: "Open 360-degree Effects Wheel",
    wheelSvgAria: "360-degree winter effects wheel",
    hubTitle: "Click to cycle weather mode",
    hubActive: "Mode",
    hubPaused: "Paused",
    hubMode: {
      normal: "Normal",
      blizzard: "Blizzard",
      light: "Light",
      off: "Off"
    },
    closeAria: "Close effects wheel",
    langTitle: "Switch language (EN / PL / DE)",
    sectorAria: "{label} effects",
    sectors: {
      snow: "Snow",
      ice: "Ice",
      thaw: "Thaw",
      sky: "Sky",
      santa: "Santa",
      world: "World",
      lab: "Lab"
    },
    presets: {
      cozy: "Cozy",
      wonderland: "Wonderland \u2728",
      arctic: "Arctic",
      minimal: "Minimal"
    },
    trayTitles: {
      snow: "\u2744 Snowfall & Render Engine",
      ice: "\u{1F9CA} Ice, Cornices & Drift Physics",
      thaw: "\u{1F525} Thaw & Warm Steam",
      sky: "\u{1F30C} Frost, Aurora & Winter Light",
      santa: "\u{1F385} Santa Sleigh, Gifts & Chimneys",
      world: "\u26C4 Snowballs & Winter Birds",
      lab: "\u{1F50A} Audio Synth, Mobile & X-Ray"
    },
    chips: {
      flakes: "Flakes: {val}",
      webgl: "WebGL2 Storm",
      parallax: "BG Parallax",
      persist: "Page Persist",
      icicles: "Icicles",
      cornices: "Wind Cornices",
      crust: "Ice Crust",
      scroll: "Scroll Shake",
      "css-vars": "CSS Card Sag",
      "max-cap": "Max: {val}",
      "thaw-off": "Thaw: Off",
      "thaw-cursor": "Warm Cursor",
      "thaw-ambient": "Full Ambient Melt",
      "clear-drifts": "Clear All Drifts",
      frost: "Corner Frost",
      aurora: "Aurora & Glints",
      lights: "Light Cones",
      almanac: "Dusk Almanac",
      "auto-sleigh": "Auto Sleigh",
      "fly-now": "Fly Now!",
      "drop-gifts": "Drop Gifts! \u{1F381}",
      "santa-gifts": "Gifts: {val}",
      "santa-defrost": "Rudolph: {val}",
      "santa-speed": "Speed: {val}",
      "santa-team": "Team: {val}",
      chimneys: "Chimneys",
      snowballs: "Throw Snowballs",
      birds: "Winter Birds",
      "pack-snow": "Pack Fresh Snow",
      avalanche: "Trigger Avalanche",
      audio: "Web Audio Synth",
      gyro: "Mobile Gyro & Haptics",
      xray: "Physics X-Ray HUD"
    },
    flakeVals: {
      mixed: "mixed",
      crystals: "crystals",
      soft: "soft",
      dots: "dots"
    },
    giftVals: {
      normal: "normal",
      rain: "rain",
      rare: "rare",
      off: "off"
    },
    defrostVals: {
      off: "off",
      plow: "plow \u{1F525}",
      tunnel: "mole tunnel"
    },
    speedVals: {
      chill: "chill",
      cozy: "cozy",
      "1": "1x",
      fast: "fast",
      turbo: "turbo",
      supersonic: "Mach 16"
    }
  },
  pl: {
    modeLabel: {
      normal: "\u015Anieg: Normalny",
      blizzard: "\u015Anieg: Zamie\u0107",
      light: "\u015Anieg: Lekki",
      off: "\u015Anieg: Wy\u0142."
    },
    wheelAria: "Otw\xF3rz k\xF3\u0142ko efekt\xF3w zimowych 360\xB0",
    wheelTitle: "Otw\xF3rz k\xF3\u0142ko efekt\xF3w 360\xB0",
    wheelSvgAria: "K\xF3\u0142ko efekt\xF3w zimowych 360\xB0",
    hubTitle: "Kliknij, aby zmieni\u0107 tryb pogody",
    hubActive: "Tryb",
    hubPaused: "Pauza",
    hubMode: {
      normal: "Normalny",
      blizzard: "Zamie\u0107",
      light: "Lekki",
      off: "Wy\u0142."
    },
    closeAria: "Zamknij panel efekt\xF3w",
    langTitle: "Zmie\u0144 j\u0119zyk (EN / PL / DE)",
    sectorAria: "Efekty: {label}",
    sectors: {
      snow: "\u015Anieg",
      ice: "L\xF3d",
      thaw: "Odwil\u017C",
      sky: "Niebo",
      santa: "Miko\u0142aj",
      world: "\u015Awiat",
      lab: "Lab"
    },
    presets: {
      cozy: "Przytulny",
      wonderland: "Kraina czar\xF3w \u2728",
      arctic: "Arktyka",
      minimal: "Minimalny"
    },
    trayTitles: {
      snow: "\u2744 Opady i silnik renderowania",
      ice: "\u{1F9CA} Sople, nawisy i fizyka zasp",
      thaw: "\u{1F525} Odwil\u017C i ciep\u0142a para",
      sky: "\u{1F30C} Szron, zorza i \u015Bwiat\u0142o",
      santa: "\u{1F385} Miko\u0142aj, prezenty i kominy",
      world: "\u26C4 \u015Anie\u017Cki, ptaszki i lawiny",
      lab: "\u{1F50A} D\u017Awi\u0119k, \u017Cyroskop i telemetria"
    },
    chips: {
      flakes: "P\u0142atki: {val}",
      webgl: "Burza WebGL2",
      parallax: "Paralaksa g\u0142\u0119bi",
      persist: "Pami\u0119\u0107 zasp",
      icicles: "Sople lodu",
      cornices: "Nawisy \u015Bnie\u017Cne",
      crust: "Skorupa lodowa",
      scroll: "Wstrz\u0105s przy scrollu",
      "css-vars": "Ugi\u0119cie kart (CSS)",
      "max-cap": "Limit: {val}",
      "thaw-off": "Odwil\u017C: Wy\u0142\u0105czona",
      "thaw-cursor": "Ciep\u0142y kursor",
      "thaw-ambient": "Pe\u0142ne topnienie",
      "clear-drifts": "Zdmuchnij zaspy",
      frost: "Szron w rogach",
      aurora: "Zorza polarna",
      lights: "Snopy \u015Bwiat\u0142a",
      almanac: "Pora dnia",
      "auto-sleigh": "Auto-kulig",
      "fly-now": "Le\u0107 teraz!",
      "drop-gifts": "Zrzu\u0107 prezenty! \u{1F381}",
      "santa-gifts": "Prezenty: {val}",
      "santa-defrost": "Rudolf: {val}",
      "santa-speed": "Pr\u0119dko\u015B\u0107: {val}",
      "santa-team": "Zaprz\u0119g: {val}",
      chimneys: "Kominy",
      snowballs: "Rzucanie \u015Bnie\u017Ckami",
      birds: "Zimowe ptaszki",
      "pack-snow": "Dosyp \u015Bniegu",
      avalanche: "Wywo\u0142aj lawin\u0119",
      audio: "D\u017Awi\u0119k Web Audio",
      gyro: "\u017Byroskop i wibracje",
      xray: "Siatka fizyki X-Ray"
    },
    flakeVals: {
      mixed: "mieszane",
      crystals: "kryszta\u0142y",
      soft: "mi\u0119kkie",
      dots: "kropki"
    },
    giftVals: {
      normal: "zwyk\u0142e",
      rain: "deszcz",
      rare: "rzadko",
      off: "wy\u0142."
    },
    defrostVals: {
      off: "wy\u0142.",
      plow: "p\u0142ug \u{1F525}",
      tunnel: "tunel (kret)"
    },
    speedVals: {
      chill: "relaks",
      cozy: "wolno",
      "1": "1x",
      fast: "szybko",
      turbo: "turbo",
      supersonic: "Mach 16"
    }
  },
  de: {
    modeLabel: {
      normal: "Schnee: Normal",
      blizzard: "Schnee: Sturm",
      light: "Schnee: Leicht",
      off: "Schnee: Aus"
    },
    wheelAria: "360\xB0-Wintereffekte-Rad \xF6ffnen",
    wheelTitle: "360\xB0-Effekte-Rad \xF6ffnen",
    wheelSvgAria: "360\xB0-Wintereffekte-Rad",
    hubTitle: "Klicken, um Wettermodus zu wechseln",
    hubActive: "Modus",
    hubPaused: "Pause",
    hubMode: {
      normal: "Normal",
      blizzard: "Sturm",
      light: "Leicht",
      off: "Aus"
    },
    closeAria: "Effekte-Rad schlie\xDFen",
    langTitle: "Sprache wechseln (EN / PL / DE)",
    sectorAria: "{label}-Effekte",
    sectors: {
      snow: "Schnee",
      ice: "Eis",
      thaw: "W\xE4rme",
      sky: "Himmel",
      santa: "Santa",
      world: "Welt",
      lab: "Labor"
    },
    presets: {
      cozy: "Gem\xFCtlich",
      wonderland: "Wunderland \u2728",
      arctic: "Arktis",
      minimal: "Minimal"
    },
    trayTitles: {
      snow: "\u2744 Schneefall & Render-Engine",
      ice: "\u{1F9CA} Eiszapfen, Wechten & Physik",
      thaw: "\u{1F525} Tauwetter & Dampf",
      sky: "\u{1F30C} Frost, Polarlicht & Licht",
      santa: "\u{1F385} Schlitten, Geschenke & Kamine",
      world: "\u26C4 Schneeb\xE4lle, V\xF6gel & Lawinen",
      lab: "\u{1F50A} Audio-Synth, Gyro & X-Ray"
    },
    chips: {
      flakes: "Flocken: {val}",
      webgl: "WebGL2-Sturm",
      parallax: "Tiefen-Parallaxe",
      persist: "Schnee merken",
      icicles: "Eiszapfen",
      cornices: "Schneewechten",
      crust: "Eiskruste",
      scroll: "Scroll-R\xFCtteln",
      "css-vars": "Karten-Biegung",
      "max-cap": "Max: {val}",
      "thaw-off": "Tauwetter: Aus",
      "thaw-cursor": "Warmer Cursor",
      "thaw-ambient": "Komplett abtauen",
      "clear-drifts": "Schnee r\xE4umen",
      frost: "Eckenfrost",
      aurora: "Polarlicht",
      lights: "Lichtkegel",
      almanac: "Tageszeit-Licht",
      "auto-sleigh": "Auto-Schlitten",
      "fly-now": "Jetzt fliegen!",
      "drop-gifts": "Geschenke abwerfen! \u{1F381}",
      "santa-gifts": "Geschenke: {val}",
      "santa-defrost": "Rudolph: {val}",
      "santa-speed": "Tempo: {val}",
      "santa-team": "Gespann: {val}",
      chimneys: "Kamine",
      snowballs: "Schneeb\xE4lle werfen",
      birds: "Winterv\xF6gel",
      "pack-snow": "Schnee aufsch\xFCtten",
      avalanche: "Lawine ausl\xF6sen",
      audio: "Web-Audio-Klang",
      gyro: "Gyro & Haptik",
      xray: "Physik-X-Ray-HUD"
    },
    flakeVals: {
      mixed: "gemischt",
      crystals: "Kristalle",
      soft: "weich",
      dots: "Punkte"
    },
    giftVals: {
      normal: "normal",
      rain: "Regen",
      rare: "selten",
      off: "aus"
    },
    defrostVals: {
      off: "aus",
      plow: "Pflug \u{1F525}",
      tunnel: "Tunnel"
    },
    speedVals: {
      chill: "ruhig",
      cozy: "sanft",
      "1": "1x",
      fast: "schnell",
      turbo: "Turbo",
      supersonic: "Mach 16"
    }
  }
};
var SUPPORTED_LANGS = ["en", "pl", "de"];
function normalizeLangCode(raw) {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toLowerCase();
  if (!clean || clean === "auto") return "";
  if (Object.hasOwn(LOCALES, clean)) return clean;
  const primary = clean.split(/[-_]/)[0];
  if (Object.hasOwn(LOCALES, primary)) return primary;
  return "";
}
function registerLocale(code, dict) {
  if (!code || typeof code !== "string" || !dict || typeof dict !== "object") {
    return false;
  }
  const key = code.trim().toLowerCase().split(/[-_]/)[0];
  if (!key || key === "__proto__" || key === "constructor" || key === "prototype") {
    return false;
  }
  const base = Object.hasOwn(LOCALES, key) ? LOCALES[key] : LOCALES.en;
  LOCALES[key] = {
    ...base,
    ...dict,
    modeLabel: { ...base.modeLabel, ...dict.modeLabel || {} },
    hubMode: { ...base.hubMode, ...dict.hubMode || {} },
    sectors: { ...base.sectors, ...dict.sectors || {} },
    presets: { ...base.presets, ...dict.presets || {} },
    trayTitles: { ...base.trayTitles, ...dict.trayTitles || {} },
    chips: { ...base.chips, ...dict.chips || {} },
    flakeVals: { ...base.flakeVals, ...dict.flakeVals || {} },
    giftVals: { ...base.giftVals, ...dict.giftVals || {} },
    defrostVals: { ...base.defrostVals, ...dict.defrostVals || {} },
    speedVals: { ...base.speedVals, ...dict.speedVals || {} }
  };
  if (!SUPPORTED_LANGS.includes(key)) {
    SUPPORTED_LANGS.push(key);
  }
  return true;
}
function resolveSnowLang({ savedLang, attrLang, docLang, navLang } = {}) {
  const fromSaved = normalizeLangCode(savedLang);
  if (fromSaved) return fromSaved;
  const rawAttr = typeof attrLang === "string" ? attrLang.trim().toLowerCase() : "";
  if (rawAttr && rawAttr !== "auto") {
    const fromAttr = normalizeLangCode(rawAttr);
    if (fromAttr) return fromAttr;
  }
  const fromDoc = normalizeLangCode(docLang);
  if (fromDoc) return fromDoc;
  const fromNav = normalizeLangCode(navLang);
  if (fromNav) return fromNav;
  return "en";
}
function getLocaleDict(lang) {
  const norm = normalizeLangCode(lang);
  return norm && Object.hasOwn(LOCALES, norm) ? LOCALES[norm] : LOCALES.en;
}
function formatChipLabel(lang, chipKey, val) {
  const dict = getLocaleDict(lang);
  const tpl = dict.chips[chipKey] || LOCALES.en.chips[chipKey] || chipKey;
  if (val === void 0 || val === null) return tpl;
  return tpl.replace("{val}", String(val));
}

// src/radial-menu.js
var SECTORS = [
  { id: "snow", label: "Snow", icon: "\u2744" },
  { id: "ice", label: "Ice", icon: "\u{1F9CA}" },
  { id: "thaw", label: "Thaw", icon: "\u{1F525}" },
  { id: "sky", label: "Sky", icon: "\u{1F30C}" },
  { id: "santa", label: "Santa", icon: "\u{1F385}" },
  { id: "world", label: "World", icon: "\u26C4" },
  { id: "lab", label: "Lab", icon: "\u{1F50A}" }
];
var PRESET_MANAGED_ATTRS = [
  "icicles",
  "cornices",
  "crust",
  "frost",
  "aurora",
  "lights",
  "light-sources",
  "almanac",
  "snowballs",
  "birds",
  "chimneys",
  "parallax",
  "xray",
  "debug",
  "css-vars",
  "audio",
  "gyro",
  "haptics",
  "max-floor-height",
  "bury",
  "scroll-physics",
  "santa-speed",
  "santa-gifts",
  "santa-defrost"
];
var SPEED_STEPS = [
  { key: "chill", num: 0.4 },
  { key: "cozy", num: 0.7 },
  { key: "1", num: 1 },
  { key: "fast", num: 2.5 },
  { key: "turbo", num: 6.5 },
  { key: "supersonic", num: 16 }
];
var TEAM_STEPS = [
  { reindeer: 1, elves: 0 },
  { reindeer: 3, elves: 2 },
  { reindeer: 6, elves: 3 },
  { reindeer: 9, elves: 5 }
];
function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg - 90) * Math.PI / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}
function annularSectorPath(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z"
  ].join(" ");
}
var RADIAL_MENU_CSS = `
*,*::before,*::after{box-sizing:border-box}
.sd-dock-wrap{position:fixed;z-index:var(--snow-drift-dock-z,10010);display:none;align-items:center;gap:4px;padding:3px;border-radius:999px;border:1px solid rgba(148,163,184,.26);background:rgba(15,23,42,.84);color:#e2e8f0;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(2,6,23,.28);font:500 13px/1.2 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none;pointer-events:auto}
.sd-dock-wrap[data-visible=true]{display:inline-flex}
.sd-dock-wrap[data-pos=bottom-right]{right:24px;bottom:44px}
.sd-dock-wrap[data-pos=bottom-left]{left:24px;bottom:44px}
.sd-dock-wrap[data-pos=top-right]{right:24px;top:22px}
.sd-dock-wrap[data-pos=top-left]{left:24px;top:22px}
.sd-dock-wrap[data-light=true]{background:rgba(255,255,255,.9);color:#0f172a;border-color:rgba(100,116,139,.25);box-shadow:0 8px 24px rgba(15,23,42,.1)}
.sd-toggle,.sd-wheel-trigger{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 11px;border-radius:999px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;pointer-events:auto;transition:background-color .16s ease,color .16s ease,transform .16s cubic-bezier(.23,1,.32,1)}
.sd-wheel-trigger{padding:5px 9px;border-left:1px solid rgba(148,163,184,.2);border-radius:0 999px 999px 0}
.sd-wheel-trigger[data-hidden=true]{display:none}
.sd-toggle:hover,.sd-wheel-trigger:hover{color:#38bdf8;background:rgba(56,189,248,.1)}
.sd-dock-wrap[data-light=true] .sd-toggle:hover,.sd-dock-wrap[data-light=true] .sd-wheel-trigger:hover{color:#0284c7;background:rgba(2,132,199,.1)}
.sd-toggle:active,.sd-wheel-trigger:active{transform:scale(.96)}
.sd-toggle:focus-visible,.sd-wheel-trigger:focus-visible,.sd-chip:focus-visible,.sd-hub-btn:focus-visible,.sd-close-x:focus-visible,.sd-lang-btn:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}
.sd-toggle svg,.sd-wheel-trigger svg{width:16px;height:16px;flex-shrink:0;opacity:.82}
.sd-toggle[data-snow-active=true] svg{opacity:1;color:#38bdf8}
.sd-dock-wrap[data-light=true] .sd-toggle[data-snow-active=true] svg{color:#0284c7}
.sd-toggle[data-snow-mode=blizzard] svg{animation:sd-spin 3.2s linear infinite}
@keyframes sd-spin{to{transform:rotate(360deg)}}
.sd-radial-overlay{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:visible;z-index:var(--snow-drift-menu-z,var(--snow-drift-auto-menu-z,2147483000));display:none;pointer-events:auto}
.sd-radial-overlay[data-open=true]{display:block}
.sd-radial-panel{position:fixed;display:flex;flex-direction:column;align-items:center;gap:12px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:visible;pointer-events:none;transform:scale(.95);opacity:0;transition:transform .18s cubic-bezier(.23,1,.32,1),opacity .18s ease}
.sd-radial-panel[data-dir=row]{flex-direction:row;align-items:center}
.sd-radial-panel[data-dir=row-reverse]{flex-direction:row-reverse;align-items:center}
.sd-radial-panel[data-compact=true]{gap:8px}
.sd-radial-panel[data-mobile-col=true]{gap:8px}
.sd-radial-overlay[data-open=true] .sd-radial-panel{transform:scale(1);opacity:1}
.sd-wheel-box{position:relative;width:264px;height:264px;flex-shrink:0;border-radius:50%;background:radial-gradient(circle,rgba(15,23,42,.94) 0%,rgba(9,15,28,.97) 100%);border:1px solid rgba(148,179,214,.3);box-shadow:0 22px 54px rgba(2,6,23,.58);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);pointer-events:auto;cursor:pointer}
.sd-radial-panel[data-compact=true] .sd-wheel-box{width:208px;height:208px}
.sd-radial-panel[data-mobile-col=true] .sd-wheel-box{width:198px;height:198px}
.sd-radial-overlay[data-light=true] .sd-wheel-box{background:radial-gradient(circle,rgba(255,255,255,.96) 0%,rgba(241,246,251,.98) 100%);border-color:rgba(30,58,95,.22);box-shadow:0 20px 48px rgba(15,23,42,.16)}
.sd-wheel-svg{width:100%;height:100%;display:block;overflow:visible}
.sd-sector{fill:rgba(30,41,59,.66);stroke:rgba(148,179,214,.22);stroke-width:1.2;cursor:pointer;transition:fill .15s ease,stroke .15s ease}
.sd-sector:focus{outline:none}
.sd-sector:focus-visible{stroke:#38bdf8;stroke-width:2.6;fill:rgba(56,189,248,.34)}
.sd-radial-overlay[data-light=true] .sd-sector{fill:rgba(226,236,248,.75);stroke:rgba(30,58,95,.16)}
.sd-sector:hover{fill:rgba(56,189,248,.22);stroke:rgba(56,189,248,.6)}
.sd-sector[data-selected=true]{fill:rgba(56,189,248,.28);stroke:#38bdf8;stroke-width:1.8}
.sd-radial-overlay[data-light=true] .sd-sector[data-selected=true]{fill:rgba(2,132,199,.18);stroke:#0284c7}
.sd-sector-label{pointer-events:none;font:600 10.5px/1 system-ui,-apple-system,sans-serif;fill:#e2e8f0;text-anchor:middle;dominant-baseline:central}
.sd-radial-overlay[data-light=true] .sd-sector-label{fill:#0f172a}
.sd-sector-icon{pointer-events:none;font-size:15px;text-anchor:middle;dominant-baseline:central}
.sd-sector-dot{pointer-events:none;fill:transparent;transition:fill .15s ease}
.sd-sector-dot[data-on=true]{fill:#38bdf8}
.sd-radial-overlay[data-light=true] .sd-sector-dot[data-on=true]{fill:#0284c7}
.sd-hub-btn{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:88px;height:88px;border-radius:50%;border:1.5px solid rgba(56,189,248,.45);background:rgba(15,23,42,.95);color:#f1f5f9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;font:600 11px/1.15 system-ui,-apple-system,sans-serif;box-shadow:0 4px 18px rgba(2,8,23,.4);transition:transform .15s ease,border-color .15s ease}
.sd-radial-panel[data-compact=true] .sd-hub-btn{width:70px;height:70px;font-size:10px}
.sd-radial-panel[data-mobile-col=true] .sd-hub-btn{width:68px;height:68px;font-size:10px}
.sd-radial-overlay[data-light=true] .sd-hub-btn{background:#ffffff;color:#0f172a;border-color:rgba(2,132,199,.45);box-shadow:0 4px 14px rgba(15,23,42,.1)}
.sd-hub-btn:hover{border-color:#38bdf8;transform:translate(-50%,-50%) scale(1.03)}
.sd-hub-sub{font-size:9.5px;font-weight:500;opacity:.72;text-transform:uppercase;letter-spacing:.04em}
.sd-tray{width:308px;max-width:calc(100vw - 24px);max-height:calc(100vh - 20px);overflow-y:auto;flex-shrink:0;padding:12px 14px;border-radius:14px;background:rgba(13,21,36,.95);border:1px solid rgba(148,179,214,.28);color:#e2e8f0;box-shadow:0 18px 42px rgba(2,6,23,.52);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font:500 12px/1.35 system-ui,-apple-system,sans-serif;pointer-events:auto}
.sd-radial-panel[data-compact=true] .sd-tray{padding:9px 11px}
.sd-radial-panel[data-mobile-col=true] .sd-tray{padding:9px 11px}
.sd-radial-panel[data-compact=true][data-dir=row] .sd-tray,.sd-radial-panel[data-compact=true][data-dir=row-reverse] .sd-tray{width:min(256px,calc(100vw - 232px))}
.sd-radial-overlay[data-light=true] .sd-tray{background:rgba(255,255,255,.95);color:#0f172a;border-color:rgba(30,58,95,.18);box-shadow:0 14px 34px rgba(15,23,42,.12)}
.sd-tray-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,.18)}
.sd-radial-panel[data-compact=true] .sd-tray-head{margin-bottom:6px;padding-bottom:4px}
.sd-tray-title{font-weight:700;font-size:12.5px;letter-spacing:-.01em;color:#38bdf8;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-radial-overlay[data-light=true] .sd-tray-title{color:#0284c7}
.sd-tray-actions{display:inline-flex;align-items:center;gap:4px;flex-shrink:0}
.sd-lang-btn{display:inline-flex;align-items:center;gap:3px;border:1px solid rgba(148,163,184,.24);background:rgba(30,41,59,.55);color:inherit;font:700 10.5px/1 system-ui,-apple-system,sans-serif;padding:4px 7px;border-radius:6px;cursor:pointer;letter-spacing:.03em;transition:border-color .14s ease,color .14s ease}
.sd-radial-overlay[data-light=true] .sd-lang-btn{background:rgba(241,245,249,.9);border-color:rgba(100,116,139,.24)}
.sd-lang-btn:hover{border-color:#38bdf8;color:#38bdf8}
.sd-radial-overlay[data-light=true] .sd-lang-btn:hover{border-color:#0284c7;color:#0284c7}
.sd-close-x{border:0;background:transparent;color:inherit;opacity:.7;cursor:pointer;font-size:14px;padding:2px 6px;border-radius:6px}
.sd-close-x:hover{opacity:1;background:rgba(148,163,184,.16)}
.sd-presets{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}
.sd-radial-panel[data-compact=true] .sd-presets{margin-bottom:6px;gap:4px}
.sd-grid{display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start}
.sd-radial-panel:not([data-compact=true]) .sd-tray-body{min-height:99px}
.sd-radial-panel[data-compact=true] .sd-grid{gap:4px}
.sd-chip{display:inline-flex;align-items:center;gap:5px;min-height:29px;padding:4px 9px;border-radius:8px;border:1px solid rgba(148,163,184,.24);background:rgba(30,41,59,.55);color:inherit;font:600 11.5px/1.1 inherit;cursor:pointer;white-space:nowrap;transition:border-color .14s ease,background-color .14s ease,color .14s ease}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=flakes]{min-width:134px;justify-content:center}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=max-cap]{min-width:102px;justify-content:center}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=santa-speed]{min-width:138px;justify-content:center}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=santa-gifts]{min-width:134px;justify-content:center}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=santa-defrost]{min-width:146px;justify-content:center}
.sd-radial-panel:not([data-compact=true]) .sd-chip[data-chip=santa-team]{min-width:130px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip{min-height:25px;padding:3px 7px;font-size:10.5px}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=flakes]{min-width:114px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=max-cap]{min-width:88px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=santa-speed]{min-width:118px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=santa-gifts]{min-width:114px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=santa-defrost]{min-width:126px;justify-content:center}
.sd-radial-panel[data-compact=true] .sd-chip[data-chip=santa-team]{min-width:110px;justify-content:center}
.sd-radial-overlay[data-light=true] .sd-chip{background:rgba(241,245,249,.9);border-color:rgba(100,116,139,.24)}
.sd-chip:hover{border-color:#38bdf8}
.sd-chip[aria-pressed=true]{background:rgba(56,189,248,.18);border-color:#38bdf8;color:#38bdf8}
.sd-radial-overlay[data-light=true] .sd-chip[aria-pressed=true]{background:rgba(2,132,199,.12);border-color:#0284c7;color:#0284c7}
@media (prefers-reduced-motion:reduce){.sd-toggle[data-snow-mode=blizzard] svg{animation:none}.sd-radial-panel{transition:none}}
@media print{canvas,.sd-dock-wrap,.sd-radial-overlay{display:none!important}}
`;
var DIAL_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.64 5.64l4.24 4.24M14.12 14.12l4.24 4.24M18.36 5.64l-4.24 4.24M9.88 14.12l-4.24 4.24"/></svg>`;
var RadialWheelController = class {
  constructor(hostEl, shadowRoot) {
    this.host = hostEl;
    this.shadow = shadowRoot;
    this.selectedSector = "snow";
    this.isOpen = false;
    this.overlay = null;
    this.panel = null;
    this.wheelBoxEl = null;
    this.wheelSvgEl = null;
    this.hubBtnEl = null;
    this.hubSubEl = null;
    this.hubModeEl = null;
    this.trayTitleEl = null;
    this.trayBodyEl = null;
    this.langBtnEl = null;
    this.closeBtnEl = null;
    this.sectorEls = /* @__PURE__ */ new Map();
    this.sectorLabelEls = /* @__PURE__ */ new Map();
    this.dotEls = /* @__PURE__ */ new Map();
    this.presetBtns = [];
    this._renderedSector = null;
    this._batching = false;
    this._activePreset = null;
    this.openedFromDock = false;
    this._lastSantaVal = null;
    this._lastChimneysVal = null;
    this._lockedLeft = null;
    this._lockedTop = null;
    this._onKeyDown = (e) => {
      if (e.key === "Escape" && this.isOpen) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
        this.close();
      }
    };
  }
  mount() {
    if (this.overlay || typeof document === "undefined") return;
    const overlay = document.createElement("div");
    overlay.className = "sd-radial-overlay";
    overlay.setAttribute("data-open", "false");
    try {
      if ("popover" in overlay) {
        overlay.setAttribute("popover", "manual");
      }
    } catch (_) {
    }
    const cx = 138;
    const cy = 138;
    const rInner = 49;
    const rOuter = 130;
    const stepDeg = 360 / SECTORS.length;
    const gapDeg = 2.4;
    let svgPaths = "";
    for (let i = 0; i < SECTORS.length; i++) {
      const sec = SECTORS[i];
      const start = i * stepDeg + gapDeg * 0.5;
      const end = (i + 1) * stepDeg - gapDeg * 0.5;
      const mid = (start + end) * 0.5;
      const d = annularSectorPath(cx, cy, rInner, rOuter, start, end);
      const iconPos = polarToCartesian(cx, cy, 80, mid);
      const labelPos = polarToCartesian(cx, cy, 104, mid);
      const dotPos = polarToCartesian(cx, cy, 121, mid);
      svgPaths += `
        <g data-sector-group="${sec.id}">
          <path class="sd-sector" data-sector="${sec.id}" tabindex="0" role="button" aria-pressed="false" aria-label="${sec.label} effects" d="${d}"></path>
          <text class="sd-sector-icon" x="${iconPos.x.toFixed(1)}" y="${iconPos.y.toFixed(1)}">${sec.icon}</text>
          <text class="sd-sector-label" data-sector-label="${sec.id}" x="${labelPos.x.toFixed(1)}" y="${labelPos.y.toFixed(1)}">${sec.label}</text>
          <circle class="sd-sector-dot" data-dot="${sec.id}" cx="${dotPos.x.toFixed(1)}" cy="${dotPos.y.toFixed(1)}" r="3"></circle>
        </g>
      `;
    }
    overlay.innerHTML = `
      <div class="sd-radial-panel" part="radial-panel">
        <div class="sd-wheel-box">
          <svg class="sd-wheel-svg" viewBox="0 0 276 276" aria-label="360-degree winter effects wheel">
            ${svgPaths}
          </svg>
          <button type="button" class="sd-hub-btn" title="Click to cycle weather mode">
            <span class="sd-hub-sub">Mode</span>
            <span class="sd-hub-mode">Normal</span>
          </button>
        </div>
        <div class="sd-tray" part="radial-tray">
          <div class="sd-presets">
            <button type="button" class="sd-chip" data-preset="cozy" aria-pressed="false">Cozy</button>
            <button type="button" class="sd-chip" data-preset="wonderland" aria-pressed="false">Wonderland \u2728</button>
            <button type="button" class="sd-chip" data-preset="arctic" aria-pressed="false">Arctic</button>
            <button type="button" class="sd-chip" data-preset="minimal" aria-pressed="false">Minimal</button>
          </div>
          <div class="sd-tray-head">
            <span class="sd-tray-title">Snow &amp; Engine</span>
            <div class="sd-tray-actions">
              <button type="button" class="sd-lang-btn" data-action="lang" title="Switch language (EN / PL / DE)">\u{1F310} EN</button>
              <button type="button" class="sd-close-x" aria-label="Close effects wheel">\u2715</button>
            </div>
          </div>
          <div class="sd-grid sd-tray-body"></div>
        </div>
      </div>
    `;
    this.shadow.appendChild(overlay);
    this.overlay = overlay;
    this.panel = overlay.querySelector(".sd-radial-panel");
    this.wheelBoxEl = overlay.querySelector(".sd-wheel-box");
    this.wheelSvgEl = overlay.querySelector(".sd-wheel-svg");
    this.hubBtnEl = overlay.querySelector(".sd-hub-btn");
    this.hubSubEl = overlay.querySelector(".sd-hub-sub");
    this.hubModeEl = overlay.querySelector(".sd-hub-mode");
    this.trayTitleEl = overlay.querySelector(".sd-tray-title");
    this.trayBodyEl = overlay.querySelector(".sd-tray-body");
    this.langBtnEl = overlay.querySelector(".sd-lang-btn");
    this.closeBtnEl = overlay.querySelector(".sd-close-x");
    this.presetBtns = Array.from(overlay.querySelectorAll("[data-preset]"));
    overlay.querySelectorAll(".sd-sector").forEach((el) => {
      const id = el.getAttribute("data-sector");
      this.sectorEls.set(id, el);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.selectSector(id);
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.selectSector(id);
        }
      });
    });
    overlay.querySelectorAll(".sd-sector-label").forEach((el) => {
      this.sectorLabelEls.set(el.getAttribute("data-sector-label"), el);
    });
    if (this.wheelBoxEl) {
      this.wheelBoxEl.addEventListener("click", (e) => {
        if (e.target && e.target.closest && e.target.closest(".sd-sector, .sd-hub-btn")) {
          return;
        }
        const rect = this.wheelBoxEl.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const cxPx = rect.left + rect.width * 0.5;
        const cyPx = rect.top + rect.height * 0.5;
        const dx = e.clientX - cxPx;
        const dy = e.clientY - cyPx;
        const dist = Math.hypot(dx, dy);
        const outerR = rect.width * 0.5;
        if (dist > outerR + 1.5) {
          e.stopPropagation();
          this.close();
          return;
        }
        e.stopPropagation();
        const scale = rect.width / 264;
        if (dist <= 44 * scale) {
          this.host.cycleMode();
          this.syncUI();
          return;
        }
        const angleDeg = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
        const idx = Math.floor(angleDeg / (360 / SECTORS.length)) % SECTORS.length;
        this.selectSector(SECTORS[idx].id);
      });
    }
    overlay.querySelectorAll(".sd-sector-dot").forEach((el) => {
      this.dotEls.set(el.getAttribute("data-dot"), el);
    });
    if (this.hubBtnEl) {
      this.hubBtnEl.addEventListener("click", (e) => {
        e.stopPropagation();
        this._activePreset = null;
        this.host.cycleMode();
        this.syncUI();
      });
    }
    if (this.langBtnEl) {
      this.langBtnEl.addEventListener("click", (e) => {
        e.stopPropagation();
        this.host.cycleLang();
      });
    }
    if (this.closeBtnEl) {
      this.closeBtnEl.addEventListener("click", (e) => {
        e.stopPropagation();
        this.close();
      });
    }
    this.presetBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.applyPreset(btn.getAttribute("data-preset"));
      });
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target === this.panel) {
        this.close();
      }
    });
  }
  onExternalAttrMutated() {
    if (!this._batching) {
      this._activePreset = null;
    }
  }
  rebindIfConnected() {
    if (!this.isOpen || !this.overlay || typeof window === "undefined") return;
    window.removeEventListener("keydown", this._onKeyDown, true);
    window.addEventListener("keydown", this._onKeyDown, true);
    if (typeof this.overlay.showPopover === "function") {
      try {
        this.overlay.showPopover();
      } catch (_) {
      }
    }
  }
  toggle(anchorEl) {
    if (this.isOpen) this.close();
    else this.open(anchorEl);
  }
  open(anchorEl) {
    if (!this.overlay) this.mount();
    if (!this.overlay) return;
    const wasOpen = this.isOpen;
    this.isOpen = true;
    if (!wasOpen && this.host && typeof this.host.recordWheelOpen === "function") {
      this.host.recordWheelOpen();
    }
    const builtinDock = this.shadow && this.shadow.querySelector('.sd-dock-wrap[data-visible="true"]');
    this._anchorEl = anchorEl || builtinDock || null;
    this.openedFromDock = Boolean(
      this._anchorEl && this._anchorEl.classList && this._anchorEl.classList.contains("sd-dock-wrap")
    );
    this.overlay.setAttribute("data-light", String(!this.host.isDark));
    this.overlay.setAttribute("data-open", "true");
    if (typeof this.overlay.showPopover === "function") {
      try {
        this.overlay.showPopover();
      } catch (_) {
      }
    }
    window.removeEventListener("keydown", this._onKeyDown, true);
    window.addEventListener("keydown", this._onKeyDown, true);
    this._lockedLeft = null;
    this._lockedTop = null;
    this.selectSector(this.selectedSector, true);
    const focusTarget = this.sectorEls.get(this.selectedSector) || this.hubBtnEl;
    if (focusTarget && typeof focusTarget.focus === "function") {
      try {
        focusTarget.focus({ preventScroll: true });
      } catch (_) {
      }
    }
  }
  reposition(forceAnchorRecalc = false) {
    if (forceAnchorRecalc) {
      this._lockedLeft = null;
      this._lockedTop = null;
    }
    this._positionPanel();
  }
  _positionPanel() {
    if (!this.overlay || !this.panel || !this.isOpen) return;
    const docEl = document.documentElement;
    const vw = docEl && docEl.clientWidth || window.innerWidth || 1280;
    const vh = docEl && docEl.clientHeight || window.innerHeight || 720;
    const isCompact = vw < 350 || vh < 300 || vw < 640 && vh < 500;
    const useRow = vw >= 640 || vh < 500 && vw >= 460;
    this.panel.setAttribute("data-compact", String(isCompact));
    this.panel.setAttribute("data-mobile-col", String(!useRow && vw < 520));
    const margin = vw < 360 || vh < 380 ? 8 : 16;
    if (this._lockedLeft === null || this._lockedTop === null) {
      let anchorRect = null;
      if (this._anchorEl && typeof this._anchorEl.getBoundingClientRect === "function") {
        const r = this._anchorEl.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) {
          anchorRect = r;
        }
      }
      const isRightHalf = anchorRect ? anchorRect.left + anchorRect.width * 0.5 > vw * 0.5 : true;
      const isBottomHalf = anchorRect ? anchorRect.top + anchorRect.height * 0.5 > vh * 0.52 : true;
      if (useRow) {
        this.panel.setAttribute("data-dir", isRightHalf ? "row-reverse" : "row");
      } else {
        this.panel.setAttribute("data-dir", "column");
      }
      const panelW = this.panel.offsetWidth || (useRow ? isCompact ? 472 : 584 : 308);
      const panelH = this.panel.offsetHeight || (useRow ? isCompact ? 216 : 270 : 480);
      let left = vw - panelW - Math.max(margin, 12);
      let top = vh - panelH - 96;
      if (anchorRect) {
        left = isRightHalf ? anchorRect.right - panelW : anchorRect.left;
        top = isBottomHalf ? anchorRect.top - panelH - 14 : anchorRect.bottom + 12;
      }
      left = Math.max(margin, Math.min(vw - panelW - margin, left));
      top = Math.max(margin, Math.min(vh - panelH - margin, top));
      this._lockedLeft = Math.round(left);
      this._lockedTop = Math.round(top);
    } else {
      const panelW = this.panel.offsetWidth || 308;
      const panelH = this.panel.offsetHeight || 270;
      this._lockedLeft = Math.round(
        Math.max(margin, Math.min(vw - panelW - margin, this._lockedLeft))
      );
      this._lockedTop = Math.round(
        Math.max(margin, Math.min(vh - panelH - margin, this._lockedTop))
      );
    }
    this.panel.style.left = `${this._lockedLeft}px`;
    this.panel.style.top = `${this._lockedTop}px`;
  }
  close() {
    if (!this.overlay) return;
    const wasOpen = this.isOpen;
    const anchor = this._anchorEl;
    const fromDock = this.openedFromDock;
    this.isOpen = false;
    this._anchorEl = null;
    this.overlay.setAttribute("data-open", "false");
    if (typeof this.overlay.hidePopover === "function") {
      try {
        this.overlay.hidePopover();
      } catch (_) {
      }
    }
    window.removeEventListener("keydown", this._onKeyDown, true);
    if (wasOpen && anchor && anchor.isConnected) {
      const target = (fromDock && typeof anchor.querySelector === "function" ? anchor.querySelector(".sd-wheel-trigger") : null) || anchor;
      if (target && typeof target.focus === "function") {
        try {
          target.focus({ preventScroll: true });
        } catch (_) {
        }
      }
    }
  }
  destroy() {
    window.removeEventListener("keydown", this._onKeyDown, true);
    this._anchorEl = null;
  }
  applyPreset(preset) {
    if (!["minimal", "cozy", "wonderland", "arctic"].includes(preset)) return;
    const h = this.host;
    this._batching = true;
    try {
      for (const a of PRESET_MANAGED_ATTRS) {
        h.removeAttribute(a);
      }
      h.setAttribute("thaw", "off");
      h.setAttribute("santa", "off");
      h.setAttribute("renderer", "2d");
      if (preset === "minimal") {
        h.mode = "normal";
        h.setAttribute("flake-style", "dots");
      } else if (preset === "cozy") {
        h.mode = "normal";
        h.setAttribute("flake-style", "mixed");
        h.setAttribute("icicles", "true");
        h.setAttribute("crust", "true");
        h.setAttribute("birds", "true");
        h.setAttribute("almanac", "true");
        h.setAttribute("scroll-physics", "true");
        h.setAttribute("bury", "off");
      } else if (preset === "wonderland") {
        h.mode = "normal";
        h.setAttribute("flake-style", "mixed");
        h.setAttribute("icicles", "true");
        h.setAttribute("cornices", "true");
        h.setAttribute("crust", "true");
        h.setAttribute("aurora", "true");
        h.setAttribute("frost", "true");
        h.setAttribute("lights", "true");
        h.setAttribute("almanac", "true");
        h.setAttribute("birds", "true");
        h.setAttribute("chimneys", "true");
        h.setAttribute("snowballs", "true");
        h.setAttribute("santa", "on");
        h.setAttribute("santa-gifts", "normal");
        h.flySanta({ wake: true });
      } else if (preset === "arctic") {
        h.mode = "blizzard";
        h.setAttribute("flake-style", "crystals");
        h.setAttribute("renderer", "webgl");
        h.setAttribute("icicles", "true");
        h.setAttribute("cornices", "true");
        h.setAttribute("frost", "true");
        h.setAttribute("bury", "blizzard");
        h.setAttribute("max-floor-height", "75vh");
        h.setAttribute("scroll-physics", "true");
      }
      this._activePreset = preset;
    } finally {
      this._batching = false;
    }
    this.syncUI();
  }
  selectSector(id, forceReposition = false) {
    this.selectedSector = id;
    for (const [secId, el] of this.sectorEls.entries()) {
      const selected = secId === id;
      el.setAttribute("data-selected", String(selected));
      el.setAttribute("aria-pressed", String(selected));
    }
    this.syncUI(forceReposition);
  }
  _wakeIfPaused() {
    if (!this.host.active && typeof this.host.wakeFromWheel === "function") {
      this.host.wakeFromWheel();
    }
  }
  _toggleAttr(attr, currentOn) {
    this._activePreset = null;
    const next = !currentOn;
    if (next) this._wakeIfPaused();
    this.host.setAttribute(attr, String(next));
  }
  _cycleAttr(attr, values, currentFallback) {
    this._activePreset = null;
    this._wakeIfPaused();
    const cur = (this.host.getAttribute(attr) || currentFallback).trim().toLowerCase();
    const idx = values.indexOf(cur);
    const next = values[(idx + 1) % values.length];
    this.host.setAttribute(attr, next);
    return next;
  }
  _cycleSantaSpeed() {
    this._activePreset = null;
    this._wakeIfPaused();
    const raw = (this.host.getAttribute("santa-speed") || "1").trim().toLowerCase();
    const alias = raw === "normal" ? "1" : raw === "slow" ? "chill" : raw;
    const exactIdx = SPEED_STEPS.findIndex((s) => s.key === alias);
    if (exactIdx !== -1) {
      const next = SPEED_STEPS[(exactIdx + 1) % SPEED_STEPS.length].key;
      this.host.setAttribute("santa-speed", next);
      return;
    }
    const num = parseFloat(alias);
    if (Number.isFinite(num)) {
      const higher = SPEED_STEPS.find((s) => s.num > num + 0.01);
      this.host.setAttribute("santa-speed", higher ? higher.key : SPEED_STEPS[0].key);
      return;
    }
    this.host.setAttribute("santa-speed", "1");
  }
  _cycleSantaTeam() {
    this._activePreset = null;
    this._wakeIfPaused();
    const curR = clampSantaInt(this.host.getAttribute("santa-reindeer"), 3, 1, 9);
    const curE = clampSantaInt(this.host.getAttribute("santa-elves"), 2, 0, 5);
    const idx = TEAM_STEPS.findIndex((t) => t.reindeer === curR && t.elves === curE);
    const next = idx !== -1 ? TEAM_STEPS[(idx + 1) % TEAM_STEPS.length] : TEAM_STEPS.find((t) => t.reindeer > curR) || TEAM_STEPS[0];
    this._batching = true;
    try {
      this.host.setAttribute("santa-reindeer", String(next.reindeer));
      this.host.setAttribute("santa-elves", String(next.elves));
    } finally {
      this._batching = false;
    }
    this.syncUI();
  }
  syncUI(forceReposition = false) {
    if (this._batching || !this.overlay || !this.isOpen) return;
    const h = this.host;
    const lang = h.lang || "en";
    const dict = getLocaleDict(lang);
    this.overlay.setAttribute("data-light", String(!h.isDark));
    if (this.langBtnEl) {
      this.langBtnEl.textContent = `\u{1F310} ${lang.toUpperCase()}`;
      this.langBtnEl.title = dict.langTitle;
      this.langBtnEl.setAttribute("aria-label", dict.langTitle);
    }
    if (this.wheelSvgEl) {
      this.wheelSvgEl.setAttribute("aria-label", dict.wheelSvgAria);
    }
    if (this.hubBtnEl) {
      this.hubBtnEl.title = dict.hubTitle;
    }
    if (this.closeBtnEl) {
      this.closeBtnEl.setAttribute("aria-label", dict.closeAria);
    }
    if (this.hubModeEl) {
      const m = h.mode;
      this.hubModeEl.textContent = dict.hubMode[m] || m.charAt(0).toUpperCase() + m.slice(1);
    }
    if (this.hubSubEl) {
      this.hubSubEl.textContent = h.active ? dict.hubActive : dict.hubPaused;
    }
    for (let i = 0; i < SECTORS.length; i++) {
      const id = SECTORS[i].id;
      const secName = dict.sectors[id] || SECTORS[i].label;
      const lblEl = this.sectorLabelEls.get(id);
      if (lblEl && lblEl.textContent !== secName) {
        lblEl.textContent = secName;
      }
      const pathEl = this.sectorEls.get(id);
      if (pathEl) {
        pathEl.setAttribute(
          "aria-label",
          (dict.sectorAria || "{label} effects").replace("{label}", secName)
        );
      }
    }
    for (let i = 0; i < this.presetBtns.length; i++) {
      const btn = this.presetBtns[i];
      const pKey = btn.getAttribute("data-preset");
      if (dict.presets[pKey] && btn.textContent !== dict.presets[pKey]) {
        btn.textContent = dict.presets[pKey];
      }
      btn.setAttribute("aria-pressed", String(pKey === this._activePreset));
    }
    const dotState = {
      snow: h.active,
      ice: h._iciclesEnabled || h._cornicesEnabled || h._crustEnabled || h._cssVarsEnabled,
      thaw: h._thawMode !== "off",
      sky: h._frostEnabled || h._auroraEnabled || h._lightsEnabled || h._almanacEnabled,
      santa: h._santaMode !== "off" || h._chimneysEnabled,
      world: h._snowballsEnabled || h._birdsEnabled || h._chimneysEnabled,
      lab: h._audioEnabled || h._xrayEnabled || h._gyroEnabled || h._hapticsEnabled
    };
    for (const [k, on] of Object.entries(dotState)) {
      const dot = this.dotEls.get(k);
      if (dot) dot.setAttribute("data-on", String(Boolean(on)));
    }
    this._renderSectorTray(this.selectedSector);
    this._positionPanel();
    if (forceReposition) {
      this._positionPanel();
    }
  }
  _buildSectorItems(sec) {
    const h = this.host;
    const lang = h.lang || "en";
    const dict = getLocaleDict(lang);
    const items = [];
    const add = (key, label, isOn, onClick) => {
      items.push({ key, label, isOn: Boolean(isOn), onClick });
    };
    if (this.trayTitleEl) {
      this.trayTitleEl.textContent = dict.trayTitles[sec] || "";
    }
    if (sec === "snow") {
      const fStyle = h._flakeStyle;
      add(
        "flakes",
        formatChipLabel(lang, "flakes", dict.flakeVals[fStyle] || fStyle),
        true,
        () => this._cycleAttr("flake-style", ["mixed", "crystals", "soft", "dots"], "mixed")
      );
      const webglOn = h._webglRequested;
      add("webgl", dict.chips.webgl, webglOn, () => {
        this._activePreset = null;
        const next = webglOn ? "2d" : "webgl";
        if (next === "webgl") this._wakeIfPaused();
        h.setAttribute("renderer", next);
      });
      add(
        "parallax",
        dict.chips.parallax,
        h._parallaxEnabled,
        () => this._toggleAttr("parallax", h._parallaxEnabled)
      );
      add(
        "persist",
        dict.chips.persist,
        h._persistEnabled,
        () => this._toggleAttr("persist", h._persistEnabled)
      );
    } else if (sec === "ice") {
      add(
        "icicles",
        dict.chips.icicles,
        h._iciclesEnabled,
        () => this._toggleAttr("icicles", h._iciclesEnabled)
      );
      add(
        "cornices",
        dict.chips.cornices,
        h._cornicesEnabled,
        () => this._toggleAttr("cornices", h._cornicesEnabled)
      );
      add(
        "crust",
        dict.chips.crust,
        h._crustEnabled,
        () => this._toggleAttr("crust", h._crustEnabled)
      );
      add(
        "scroll",
        dict.chips.scroll,
        h._scrollPhysicsEnabled,
        () => this._toggleAttr("scroll-physics", h._scrollPhysicsEnabled)
      );
      add(
        "css-vars",
        dict.chips["css-vars"],
        h._cssVarsEnabled,
        () => this._toggleAttr("css-vars", h._cssVarsEnabled)
      );
      const cap = (h.getAttribute("max-floor-height") || "50vh").trim();
      add(
        "max-cap",
        formatChipLabel(lang, "max-cap", cap),
        true,
        () => this._cycleAttr(
          "max-floor-height",
          ["64px", "25vh", "50vh", "75vh", "100vh"],
          "50vh"
        )
      );
    } else if (sec === "thaw") {
      const cur = h._thawMode;
      add("thaw-off", dict.chips["thaw-off"], cur === "off", () => {
        this._activePreset = null;
        h.setAttribute("thaw", "off");
      });
      add("thaw-cursor", dict.chips["thaw-cursor"], cur === "cursor", () => {
        this._activePreset = null;
        const next = cur === "cursor" ? "off" : "cursor";
        if (next !== "off") this._wakeIfPaused();
        h.setAttribute("thaw", next);
      });
      add("thaw-ambient", dict.chips["thaw-ambient"], cur === "ambient", () => {
        this._activePreset = null;
        const next = cur === "ambient" ? "off" : "ambient";
        if (next !== "off") this._wakeIfPaused();
        h.setAttribute("thaw", next);
      });
      add("clear-drifts", dict.chips["clear-drifts"], false, () => h.clearDrifts());
    } else if (sec === "sky") {
      add(
        "frost",
        dict.chips.frost,
        h._frostEnabled,
        () => this._toggleAttr("frost", h._frostEnabled)
      );
      add(
        "aurora",
        dict.chips.aurora,
        h._auroraEnabled,
        () => this._toggleAttr("aurora", h._auroraEnabled)
      );
      const lightsOn = h._lightsEnabled;
      add("lights", dict.chips.lights, lightsOn, () => {
        this._activePreset = null;
        const next = !lightsOn;
        if (next) this._wakeIfPaused();
        h.setAttribute("lights", String(next));
      });
      add(
        "almanac",
        dict.chips.almanac,
        h._almanacEnabled,
        () => this._toggleAttr("almanac", h._almanacEnabled)
      );
    } else if (sec === "santa") {
      const sOn = h._santaMode !== "off";
      const rawSanta = (h.getAttribute("santa") || "").trim();
      if (sOn && rawSanta) {
        this._lastSantaVal = rawSanta;
      }
      add("auto-sleigh", dict.chips["auto-sleigh"], sOn, () => {
        this._activePreset = null;
        if (sOn) {
          h.setAttribute("santa", "off");
        } else {
          this._wakeIfPaused();
          h.setAttribute("santa", this._lastSantaVal || "on");
        }
      });
      add("fly-now", dict.chips["fly-now"], false, () => h.flySanta({ wake: true }));
      add("drop-gifts", dict.chips["drop-gifts"], false, () => {
        if (normalizeGiftMode(h.getAttribute("santa-gifts") ?? "normal") === "off") {
          h.setAttribute("santa-gifts", "normal");
        }
        h.dropGift({ wake: true, count: 3 });
      });
      const gMode = normalizeGiftMode(h.getAttribute("santa-gifts") ?? "normal");
      add(
        "santa-gifts",
        formatChipLabel(lang, "santa-gifts", dict.giftVals[gMode] || gMode),
        gMode !== "off",
        () => {
          const next = this._cycleAttr(
            "santa-gifts",
            ["normal", "rain", "rare", "off"],
            gMode
          );
          if ((next === "rain" || next === "normal") && !h.santaFlying) {
            h.dropGift({ wake: true, count: next === "rain" ? 4 : 2 });
          }
        }
      );
      const defMode = normalizeSantaDefrost(h.getAttribute("santa-defrost"));
      add(
        "santa-defrost",
        formatChipLabel(lang, "santa-defrost", dict.defrostVals[defMode] || defMode),
        defMode !== "off",
        () => {
          const next = this._cycleAttr(
            "santa-defrost",
            ["off", "plow", "tunnel"],
            defMode
          );
          if (next !== "off") {
            const sf = h._santaFlight;
            const pastMid = sf && !sf.done && Math.abs(sf.x - sf.startX) / Math.max(1, Math.abs(sf.endX - sf.startX)) > 0.55;
            if (!h.santaFlying || pastMid) {
              h.flySanta({ wake: true, defrost: next });
            }
          }
        }
      );
      const rawSpd = (h.getAttribute("santa-speed") || "1").trim().toLowerCase();
      const spdAlias = rawSpd === "normal" ? "1" : rawSpd === "slow" ? "chill" : rawSpd;
      const spdLabel = dict.speedVals[spdAlias] || rawSpd;
      add(
        "santa-speed",
        formatChipLabel(lang, "santa-speed", spdLabel),
        true,
        () => this._cycleSantaSpeed()
      );
      const curR = clampSantaInt(h.getAttribute("santa-reindeer"), 3, 1, 9);
      const curE = clampSantaInt(h.getAttribute("santa-elves"), 2, 0, 5);
      add(
        "santa-team",
        formatChipLabel(lang, "santa-team", `${curR}\u{1F98C} ${curE}\u{1F9DD}`),
        true,
        () => this._cycleSantaTeam()
      );
      const chimOn = h._chimneysEnabled;
      const chimSel = h._chimneysSelector;
      if (chimOn && chimSel) {
        this._lastChimneysVal = chimSel;
      }
      add("chimneys", dict.chips.chimneys, chimOn, () => {
        this._activePreset = null;
        if (chimOn) {
          h.setAttribute("chimneys", "false");
        } else {
          this._wakeIfPaused();
          h.setAttribute("chimneys", this._lastChimneysVal || "true");
        }
      });
    } else if (sec === "world") {
      add(
        "snowballs",
        dict.chips.snowballs,
        h._snowballsEnabled,
        () => this._toggleAttr("snowballs", h._snowballsEnabled)
      );
      add(
        "birds",
        dict.chips.birds,
        h._birdsEnabled,
        () => this._toggleAttr("birds", h._birdsEnabled)
      );
      add("pack-snow", dict.chips["pack-snow"], false, () => {
        this._wakeIfPaused();
        h.seedDrifts(0.8);
      });
      add("avalanche", dict.chips.avalanche, false, () => {
        this._wakeIfPaused();
        let count = h.triggerAvalanche("all");
        if (count === 0) {
          h.seedDrifts(0.85);
          h.triggerAvalanche("all");
        }
      });
    } else if (sec === "lab") {
      add(
        "audio",
        dict.chips.audio,
        h._audioEnabled,
        () => this._toggleAttr("audio", h._audioEnabled)
      );
      const gyroOn = h._gyroEnabled || h._hapticsEnabled;
      add("gyro", dict.chips.gyro, gyroOn, () => {
        this._activePreset = null;
        const next = !gyroOn;
        if (next) this._wakeIfPaused();
        this._batching = true;
        try {
          h.setAttribute("gyro", String(next));
          if (h.hasAttribute("haptics")) {
            h.setAttribute("haptics", String(next));
          }
        } finally {
          this._batching = false;
        }
        this.syncUI();
      });
      const xrayOn = h._xrayEnabled;
      add("xray", dict.chips.xray, xrayOn, () => {
        this._activePreset = null;
        const next = !xrayOn;
        if (next) this._wakeIfPaused();
        this._batching = true;
        try {
          h.setAttribute("xray", String(next));
          if (!next && h.hasAttribute("debug")) {
            h.setAttribute("debug", "false");
          }
        } finally {
          this._batching = false;
        }
        this.syncUI();
      });
    }
    return items;
  }
  _renderSectorTray(sec) {
    const body = this.trayBodyEl;
    if (!body) return;
    const items = this._buildSectorItems(sec);
    if (this._renderedSector === sec && body.children.length === items.length) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const btn = body.children[i];
        const pressedStr = String(item.isOn);
        if (btn.getAttribute("aria-pressed") !== pressedStr) {
          btn.setAttribute("aria-pressed", pressedStr);
        }
        if (btn.textContent !== item.label) {
          btn.textContent = item.label;
        }
        btn.__sdClick = item.onClick;
      }
      return;
    }
    this._renderedSector = sec;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sd-chip";
      b.setAttribute("data-chip", item.key);
      b.setAttribute("aria-pressed", String(item.isOn));
      b.textContent = item.label;
      b.__sdClick = item.onClick;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (typeof b.__sdClick === "function") {
          b.__sdClick();
        }
      });
      frag.appendChild(b);
    }
    body.replaceChildren(frag);
  }
};

// src/snow-drift.js
var DEFAULT_STORAGE_KEY = "snow-drift-mode";
var PERSIST_SESSION_KEY = "snow-drift-persist-v2";
var PERSIST_PREF_KEY = "snow-drift-persist-enabled";
var MAX_POOL = 360;
var MAX_CHUNKS = 280;
var MAX_GIFTS = 64;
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
function safeStorage(kind) {
  try {
    const s = typeof window !== "undefined" ? window[kind] : void 0;
    return s && typeof s.getItem === "function" ? s : null;
  } catch (_) {
    return null;
  }
}
var __colorProbeCtx = null;
function parseRgbLuminance(cssColor) {
  if (!cssColor) return null;
  const raw = String(cssColor).trim();
  if (!raw || raw === "transparent" || raw === "rgba(0, 0, 0, 0)") return null;
  const m = raw.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.%]+))?\s*\)$/i
  );
  if (m) {
    let alpha = 1;
    if (m[4] !== void 0) {
      alpha = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    }
    if (alpha < 0.15) return null;
    const r = parseFloat(m[1]);
    const g = parseFloat(m[2]);
    const b = parseFloat(m[3]);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const okMatch = raw.match(
    /^ok(?:lch|lab)\(\s*([\d.]+)(%?)\s+[-\d.%]+[\s,]+[-\d.degturnradgrad%]+(?:\s*\/\s*([\d.%]+))?\s*\)$/i
  );
  if (okMatch) {
    let alpha = 1;
    if (okMatch[3] !== void 0) {
      alpha = okMatch[3].endsWith("%") ? parseFloat(okMatch[3]) / 100 : parseFloat(okMatch[3]);
    }
    if (alpha < 0.15) return null;
    const lRaw = parseFloat(okMatch[1]);
    const l01 = okMatch[2] === "%" ? lRaw / 100 : lRaw;
    const y = Math.max(0, Math.min(1, l01 * l01 * l01));
    return y * 255;
  }
  const labMatch = raw.match(
    /^(?:lab|lch)\(\s*([\d.]+)%?\s+[-\d.%]+[\s,]+[-\d.degturnradgrad%]+(?:\s*\/\s*([\d.%]+))?\s*\)$/i
  );
  if (labMatch) {
    let alpha = 1;
    if (labMatch[2] !== void 0) {
      alpha = labMatch[2].endsWith("%") ? parseFloat(labMatch[2]) / 100 : parseFloat(labMatch[2]);
    }
    if (alpha < 0.15) return null;
    return Math.max(0, Math.min(255, parseFloat(labMatch[1]) / 100 * 255));
  }
  if (typeof document !== "undefined") {
    try {
      if (!__colorProbeCtx) {
        const c = document.createElement("canvas");
        c.width = 1;
        c.height = 1;
        __colorProbeCtx = c.getContext("2d", { willReadFrequently: true });
      }
      if (__colorProbeCtx) {
        __colorProbeCtx.clearRect(0, 0, 1, 1);
        __colorProbeCtx.fillStyle = "rgba(0, 0, 0, 0)";
        __colorProbeCtx.fillStyle = raw;
        __colorProbeCtx.fillRect(0, 0, 1, 1);
        const px = __colorProbeCtx.getImageData(0, 0, 1, 1).data;
        if (px[3] < 38) return null;
        return 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2];
      }
    } catch (_) {
    }
  }
  return null;
}
function isElementRendered(el) {
  if (!el || typeof window === "undefined") return false;
  if (el.offsetParent !== null) return true;
  const cs = window.getComputedStyle(el);
  return cs.display !== "none" && cs.visibility !== "hidden" && cs.position === "fixed";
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
      "flake-style",
      "surfaces",
      "text-surfaces",
      "floor",
      "bury",
      "max-floor-height",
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
      "preseed",
      "santa",
      "santa-interval",
      "santa-reindeer",
      "santa-elves",
      "santa-speed",
      "santa-scale",
      "santa-gifts",
      "santa-defrost",
      "santa-audio-src",
      "santa-message",
      "icicles",
      "thaw",
      "cornices",
      "crust",
      "frost",
      "aurora",
      "lights",
      "light-sources",
      "almanac",
      "scroll-physics",
      "snowballs",
      "gyro",
      "haptics",
      "birds",
      "chimneys",
      "css-vars",
      "persist",
      "audio",
      "parallax",
      "renderer",
      "xray",
      "debug",
      "lang",
      "telemetry-endpoint",
      "telemetry-gtag"
    ];
  }
  static registerLocale(code, dict) {
    return registerLocale(code, dict);
  }
  static get supportedLangs() {
    return [...SUPPORTED_LANGS];
  }
  constructor() {
    super();
    if (typeof window === "undefined") return;
    this._shadow = this.attachShadow({ mode: "open" });
    this._w = 0;
    this._h = 0;
    this._bottomBins = new Float32Array(0);
    this._visibleSurfaces = [];
    this._controlRects = [];
    this._trackedElements = /* @__PURE__ */ new Set();
    this._flakes = [];
    this._chunks = [];
    this._flakeAtlas = null;
    this._santaFlight = null;
    this._santaDust = [];
    this._santaGifts = [];
    this._rudolphTunnels = [];
    this._nextSantaFrame = 300;
    this._iceShards = [];
    this._iceDrips = [];
    this._thawSteam = [];
    this._domLights = [];
    this._frost = new CornerFrostLayer();
    this._snowballs = new SnowballManager();
    this._birds = new WinterBirdFlock();
    this._chimneys = new ChimneyManager();
    this._audio = new WinterAudioSynth();
    this._parallax = new ParallaxBackgroundSnow();
    this._webgl = new WebGLStormRenderer();
    this._radial = null;
    this._rafId = null;
    this._idleHandle = null;
    this._usingIdleCallback = false;
    this._frameCounter = 0;
    this._lastTickTime = 0;
    this._fps = 60;
    this._lastScrollY = 0;
    this._scrollImpulse = 0;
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
    this._lastActiveMode = "normal";
    this._userLang = "";
    this._resolvedLang = "en";
    this._isDark = true;
    this._lastCssWind = "";
    this._syncingInitMode = false;
    this._syncingPersistAttr = false;
    this._syncingLangAttr = false;
    this._themeObserver = null;
    this._connected = false;
    this._didPreseed = false;
    this._didRestorePersist = false;
    this._gyroActive = false;
    this._activeMs = 0;
    this._everActive = false;
    this._viewFlushed = false;
    this._activeViewFlushed = false;
    this._stats = {
      flakesLanded: 0,
      giftsDropped: 0,
      giftsUnwrapped: 0,
      snowballsThrown: 0,
      santaHits: 0,
      santaFlights: 0,
      birdsSpooked: 0,
      avalanches: 0,
      iciclesShattered: 0,
      wheelOpens: 0
    };
    this._flushedStats = {
      activeSeconds: 0,
      ...this._stats
    };
    this._onScroll = this._handleScroll.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerCancel = this._cancelSnowballPack.bind(this);
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
    this._onPageHide = this._handlePageHide.bind(this);
    this._onDeviceOrientation = this._handleDeviceOrientation.bind(this);
    this._onDeviceMotion = this._handleDeviceMotion.bind(this);
    this._onDocClick = this._handleDocClick.bind(this);
    this._onDocClickCapture = this._handleDocClickCapture.bind(this);
    this._onDocKeyDown = this._handleDocKeyDown.bind(this);
    this._onDocContextMenu = this._handleDocContextMenu.bind(this);
    this._tickBound = this._tick.bind(this);
    this._lastGiftTap = null;
    this._lastShakeAt = 0;
    this._renderShadowDOM();
  }
  _renderShadowDOM() {
    this._shadow.innerHTML = `<style>:host{display:contents}canvas{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none}${RADIAL_MENU_CSS}</style><canvas part="canvas" aria-hidden="true"></canvas><div class="sd-dock-wrap" part="dock"><button type="button" class="sd-toggle" part="toggle" aria-pressed="true">${SNOWFLAKE_SVG}<span class="sd-label" part="label">Snow: Normal</span></button><button type="button" class="sd-wheel-trigger" part="wheel-trigger" aria-label="Open 360-degree winter effects wheel" title="Open 360-degree Effects Wheel">${DIAL_ICON_SVG}</button></div>`;
    this._canvas = this._shadow.querySelector("canvas");
    this._ctx = this._canvas ? this._canvas.getContext("2d") : null;
    this._dockWrap = this._shadow.querySelector(".sd-dock-wrap");
    this._builtinBtn = this._shadow.querySelector(".sd-toggle");
    this._builtinLabel = this._shadow.querySelector(".sd-label");
    this._wheelBtn = this._shadow.querySelector(".sd-wheel-trigger");
    this._parallax.mount(this._shadow);
    this._radial = new RadialWheelController(this, this._shadow);
    if (this._builtinBtn) {
      this._builtinBtn.addEventListener("click", () => this.cycleMode());
      this._builtinBtn.addEventListener("contextmenu", (e) => {
        if ((this.getAttribute("controls") || "").trim().toLowerCase() !== "pill") {
          e.preventDefault();
          this.toggleMenu(this._dockWrap);
        }
      });
    }
    if (this._wheelBtn) {
      this._wheelBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleMenu(this._dockWrap);
      });
    }
  }
  connectedCallback() {
    if (typeof window === "undefined" || !this._ctx) return;
    this._connected = true;
    const ss = safeStorage("sessionStorage");
    if (!this.hasAttribute("persist") && ss) {
      try {
        if (ss.getItem(PERSIST_PREF_KEY) === "true") {
          this._syncingPersistAttr = true;
          this.setAttribute("persist", "true");
          this._syncingPersistAttr = false;
        }
      } catch (_) {
      }
    }
    this._syncZIndex();
    this._syncControlsVisibility(false);
    this._resolveLangState(true);
    this._resolveInitialMode();
    this._updateThemeState(true);
    this._syncToggleAttributes();
    this._audio.setSantaAudioSrc(this.getAttribute("santa-audio-src") || "");
    this._audio.setEnabled(this.active && this._audioEnabled);
    this._syncGyroListeners();
    if (this._radial) {
      this._radial.rebindIfConnected();
    }
    window.addEventListener("scroll", this._onScroll, { passive: true });
    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    window.addEventListener("pointerdown", this._onPointerDown, { passive: true });
    window.addEventListener("pointerup", this._onPointerUp, { passive: true });
    window.addEventListener("pointercancel", this._onPointerCancel, { passive: true });
    window.addEventListener("resize", this._onResize, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", this._onResize, { passive: true });
    }
    window.addEventListener("pagehide", this._onPageHide);
    document.addEventListener("visibilitychange", this._onVisibility);
    document.addEventListener("click", this._onDocClickCapture, true);
    document.addEventListener("click", this._onDocClick);
    document.addEventListener("keydown", this._onDocKeyDown);
    document.addEventListener("contextmenu", this._onDocContextMenu);
    if (typeof MutationObserver !== "undefined") {
      this._themeObserver = new MutationObserver((mutations) => {
        this._updateThemeState();
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].attributeName === "lang") {
            this._resolveLangState(false);
            break;
          }
        }
      });
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: [
          "class",
          "data-theme",
          "data-scheme",
          "data-color-mode",
          "data-bs-theme",
          "style",
          "lang"
        ]
      });
      if (document.body) {
        this._themeObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ["class", "data-theme", "data-scheme", "style", "lang"]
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
    const bootEngine = () => {
      this._idleHandle = null;
      if (!this._connected) return;
      this._handleResize();
      this._restorePersistSnapshot();
      this._syncModeState(true);
      this._applyInitialPreseed();
    };
    if (this._persistEnabled) {
      this._usingIdleCallback = false;
      this._idleHandle = window.setTimeout(bootEngine, 0);
    } else if (typeof window.requestIdleCallback === "function") {
      this._usingIdleCallback = true;
      this._idleHandle = window.requestIdleCallback(bootEngine);
    } else {
      this._usingIdleCallback = false;
      this._idleHandle = window.setTimeout(bootEngine, 120);
    }
  }
  disconnectedCallback() {
    this.flushTelemetry();
    this._savePersistSnapshot();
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
    window.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("pointercancel", this._onPointerCancel);
    window.removeEventListener("resize", this._onResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", this._onResize);
    }
    window.removeEventListener("pagehide", this._onPageHide);
    document.removeEventListener("visibilitychange", this._onVisibility);
    document.removeEventListener("click", this._onDocClickCapture, true);
    document.removeEventListener("click", this._onDocClick);
    document.removeEventListener("keydown", this._onDocKeyDown);
    document.removeEventListener("contextmenu", this._onDocContextMenu);
    this._syncGyroListeners();
    if (this._themeObserver) {
      this._themeObserver.disconnect();
      this._themeObserver = null;
    }
    this._cancelSnowballPack();
    this._clearCssVars();
    this._trackedElements.clear();
    this._controlRects = [];
    if (this._radial) this._radial.destroy();
    this._webgl.destroy();
    this._audio.destroy();
  }
  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal || !this._connected) return;
    if (this._radial) this._radial.onExternalAttrMutated();
    switch (name) {
      case "mode":
        if (!this._syncingInitMode && newVal) {
          const cleanMode = newVal.trim().toLowerCase();
          if (MODES.includes(cleanMode) && cleanMode !== this._currentMode) {
            this._setModeInternal(cleanMode, false, false);
          }
        }
        break;
      case "flake-style":
        this._reassignFlakeKinds();
        break;
      case "z-index":
        this._syncZIndex();
        break;
      case "controls":
        this._syncControlsVisibility(true);
        break;
      case "controls-position":
        this._syncControlsVisibility(false);
        if (this._radial && this._radial.isOpen && this._radial.openedFromDock) {
          this._radial.reposition(true);
        }
        break;
      case "toggle-selector":
        this._syncToggleAttributes();
        this._refreshControlRects();
        break;
      case "lang":
        if (!this._syncingLangAttr) {
          this._userLang = "";
          this._resolveLangState(false);
        }
        break;
      case "theme":
        this._updateThemeState(true);
        break;
      case "persist": {
        const ss = safeStorage("sessionStorage");
        if (!this._syncingPersistAttr && ss) {
          try {
            const on = this._persistEnabled;
            ss.setItem(PERSIST_PREF_KEY, String(on));
            if (!on) ss.removeItem(PERSIST_SESSION_KEY);
          } catch (_) {
          }
        }
        break;
      }
      case "surfaces":
      case "text-surfaces":
        this.refresh();
        break;
      case "floor":
        if (!this._floorEnabled) this._bottomBins.fill(0);
        break;
      case "bury":
      case "max-floor-height":
        this._enforceFloorCeiling();
        break;
      case "santa":
      case "santa-interval":
        this._scheduleNextSanta(true);
        break;
      case "santa-reindeer":
      case "santa-elves":
        if (this._santaFlight && !this._santaFlight.done) {
          this._santaFlight.reindeer = clampSantaInt(
            this.getAttribute("santa-reindeer"),
            3,
            1,
            9
          );
          this._santaFlight.elves = clampSantaInt(
            this.getAttribute("santa-elves"),
            2,
            0,
            5
          );
        }
        break;
      case "santa-speed":
        if (this._santaFlight && !this._santaFlight.done) {
          const nextMult = parseSantaSpeed(newVal, 1);
          this._santaFlight.speedMult = nextMult;
          this._santaFlight.vx = this._santaFlight.dir * this._santaFlight.baseSpeed * nextMult;
        }
        this._scheduleNextSanta(false);
        break;
      case "santa-gifts":
        if (newVal && normalizeGiftMode(newVal) === "off") {
          this._santaGifts.length = 0;
        }
        if (this._santaFlight && !this._santaFlight.done) {
          rescheduleFlightGifts(this._santaFlight, newVal ?? "normal");
        }
        break;
      case "santa-defrost": {
        const nextDefrost = normalizeSantaDefrost(newVal);
        if (this._santaFlight && !this._santaFlight.done) {
          this._santaFlight.defrost = nextDefrost;
          this._santaFlight.drawOverFloor = nextDefrost !== "off";
          if (this._h > 0) {
            this._santaFlight.targetBaseY = computeSantaTargetY(
              this._h,
              this._santaFlight.scale,
              nextDefrost,
              this._floorEnabled ? this._maxFloorSnowHeight() : 0
            );
          }
        }
        if (nextDefrost !== "tunnel") {
          this._rudolphTunnels.length = 0;
        }
        break;
      }
      case "santa-audio-src":
        this._audio.setSantaAudioSrc(newVal || "");
        break;
      case "audio":
        this._audio.setSantaAudioSrc(this.getAttribute("santa-audio-src") || "");
        this._audio.setEnabled(this.active && this._audioEnabled);
        break;
      case "snowballs":
        if (!this._snowballsEnabled) this._cancelSnowballPack();
        break;
      case "gyro":
        this._syncGyroListeners();
        break;
      case "css-vars":
        if (!this._cssVarsEnabled) this._clearCssVars();
        else this.refresh();
        break;
      case "lights":
      case "light-sources":
      case "chimneys":
        this.refresh();
        break;
      case "frost":
        if (this._frostEnabled && this._w > 0) {
          this._frost.rebuild(this._w, this._h, this._isDark);
        }
        break;
      case "renderer":
        if (!this._ensureWebGL() && this._webglRequested && this._w > 0) {
          this._webgl.resize(this._w, this._h);
        }
        break;
      case "parallax":
        if (this._w > 0) this._parallax.resize(this._w, this._h);
        break;
      default:
        break;
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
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
  get lang() {
    if (!this._connected && typeof document !== "undefined") {
      return resolveSnowLang({
        savedLang: this._userLang,
        attrLang: this.getAttribute("lang"),
        docLang: document.documentElement && document.documentElement.getAttribute("lang") || document.body && document.body.getAttribute("lang") || "",
        navLang: typeof navigator !== "undefined" ? navigator.language : ""
      });
    }
    return this._resolvedLang || "en";
  }
  set lang(nextLang) {
    const raw = String(nextLang || "auto").trim().toLowerCase();
    this._userLang = "";
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        if (raw === "auto" || !raw) {
          ls.removeItem(`${key}-lang`);
        } else {
          const norm = normalizeLangCode(raw);
          if (norm) ls.setItem(`${key}-lang`, norm);
        }
      } catch (_) {
      }
    }
    this._syncingLangAttr = true;
    if (!raw) this.removeAttribute("lang");
    else this.setAttribute("lang", raw);
    this._syncingLangAttr = false;
    this._resolveLangState(false);
  }
  cycleLang() {
    const cur = this.lang;
    const idx = SUPPORTED_LANGS.indexOf(cur);
    const next = SUPPORTED_LANGS[(idx + 1) % SUPPORTED_LANGS.length] || "en";
    this._userLang = next;
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        ls.setItem(`${key}-lang`, next);
      } catch (_) {
      }
    }
    this._resolvedLang = next;
    this._syncToggleAttributes();
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
    }
    this.dispatchEvent(
      new CustomEvent("snow-drift:lang", {
        bubbles: true,
        composed: true,
        detail: { lang: next }
      })
    );
    return next;
  }
  get active() {
    return this._currentMode !== "off";
  }
  get isDark() {
    return this._isDark;
  }
  get santaFlying() {
    return Boolean(this._santaFlight && !this._santaFlight.done);
  }
  get stats() {
    return {
      activeSeconds: Math.round(this._activeMs / 1e3),
      ...this._stats
    };
  }
  recordWheelOpen() {
    this._stats.wheelOpens++;
  }
  flushTelemetry() {
    if (typeof window === "undefined") return null;
    if (this.active) this._everActive = true;
    const curActiveSec = Math.round(this._activeMs / 1e3);
    const delta = {
      pageviews: this._viewFlushed ? 0 : 1,
      activeViews: !this._activeViewFlushed && this._everActive ? 1 : 0,
      activeSeconds: Math.max(0, curActiveSec - this._flushedStats.activeSeconds),
      flakesLanded: Math.max(0, this._stats.flakesLanded - this._flushedStats.flakesLanded),
      giftsDropped: Math.max(0, this._stats.giftsDropped - this._flushedStats.giftsDropped),
      giftsUnwrapped: Math.max(0, this._stats.giftsUnwrapped - this._flushedStats.giftsUnwrapped),
      snowballsThrown: Math.max(0, this._stats.snowballsThrown - this._flushedStats.snowballsThrown),
      santaHits: Math.max(0, this._stats.santaHits - this._flushedStats.santaHits),
      santaFlights: Math.max(0, this._stats.santaFlights - this._flushedStats.santaFlights),
      birdsSpooked: Math.max(0, this._stats.birdsSpooked - this._flushedStats.birdsSpooked),
      avalanches: Math.max(0, this._stats.avalanches - this._flushedStats.avalanches),
      iciclesShattered: Math.max(
        0,
        this._stats.iciclesShattered - this._flushedStats.iciclesShattered
      ),
      wheelOpens: Math.max(0, this._stats.wheelOpens - this._flushedStats.wheelOpens)
    };
    const hasActivity = delta.pageviews > 0 || delta.activeViews > 0 || delta.activeSeconds > 0 || delta.flakesLanded > 0 || delta.giftsDropped > 0 || delta.giftsUnwrapped > 0 || delta.snowballsThrown > 0 || delta.santaHits > 0 || delta.santaFlights > 0 || delta.birdsSpooked > 0 || delta.avalanches > 0 || delta.iciclesShattered > 0 || delta.wheelOpens > 0;
    if (!hasActivity) return null;
    this._viewFlushed = true;
    if (this._everActive) this._activeViewFlushed = true;
    this._flushedStats.activeSeconds = curActiveSec;
    for (const k of Object.keys(this._stats)) {
      this._flushedStats[k] = this._stats[k];
    }
    const payload = {
      site: window.location && window.location.hostname || "unknown",
      mode: this._currentMode,
      ...delta
    };
    this.dispatchEvent(
      new CustomEvent("snow-drift:stats", {
        bubbles: true,
        composed: true,
        detail: { delta, totals: this.stats }
      })
    );
    const endpoint = (this.getAttribute("telemetry-endpoint") || "").trim();
    if (endpoint) {
      const json = JSON.stringify(payload);
      let sent = false;
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        try {
          sent = navigator.sendBeacon(
            endpoint,
            new Blob([json], { type: "text/plain;charset=UTF-8" })
          );
        } catch (_) {
        }
      }
      if (!sent && typeof fetch === "function") {
        try {
          fetch(endpoint, {
            method: "POST",
            body: json,
            keepalive: true,
            headers: { "Content-Type": "text/plain;charset=UTF-8" }
          }).catch(() => {
          });
        } catch (_) {
        }
      }
    }
    if (parseBoolAttr(this.getAttribute("telemetry-gtag"), false) && typeof window.gtag === "function") {
      try {
        window.gtag("event", "snow_drift_summary", {
          snow_mode: this._currentMode,
          active_seconds: delta.activeSeconds,
          flakes_landed: delta.flakesLanded,
          gifts_dropped: delta.giftsDropped,
          gifts_unwrapped: delta.giftsUnwrapped,
          snowballs_thrown: delta.snowballsThrown,
          santa_hits: delta.santaHits,
          santa_flights: delta.santaFlights,
          birds_spooked: delta.birdsSpooked,
          avalanches: delta.avalanches,
          icicles_shattered: delta.iciclesShattered,
          wheel_opens: delta.wheelOpens,
          transport_type: "beacon"
        });
      } catch (_) {
      }
    }
    return payload;
  }
  openMenu(anchorEl) {
    if (this._radial) this._radial.open(anchorEl);
  }
  closeMenu() {
    if (this._radial) this._radial.close();
  }
  toggleMenu(anchorEl) {
    if (this._radial) this._radial.toggle(anchorEl);
  }
  applyPreset(presetName) {
    if (!this._radial) return;
    if (!this._radial.overlay) this._radial.mount();
    this._radial.applyPreset(presetName);
  }
  wakeFromWheel() {
    if (!this.active) {
      this.mode = this._lastActiveMode || "normal";
    }
  }
  cycleMode() {
    const idx = MODES.indexOf(this._currentMode);
    const next = MODES[(idx + 1) % MODES.length];
    this._setModeInternal(next, true, true);
    return next;
  }
  clearDrifts() {
    this._didPreseed = true;
    this._didRestorePersist = true;
    const ss = safeStorage("sessionStorage");
    if (ss) {
      try {
        ss.removeItem(PERSIST_SESSION_KEY);
      } catch (_) {
      }
    }
    this._cancelSnowballPack();
    this._bottomBins.fill(0);
    this._chunks.length = 0;
    this._santaDust.length = 0;
    this._santaGifts.length = 0;
    this._rudolphTunnels.length = 0;
    this._iceShards.length = 0;
    this._iceDrips.length = 0;
    this._thawSteam.length = 0;
    this._snowballs.balls.length = 0;
    this._snowballs.splats.length = 0;
    for (const el of this._trackedElements) {
      if (!el) continue;
      el.__snowCrust = 0;
      el.__snowCorniceL = 0;
      el.__snowCorniceR = 0;
      if (Array.isArray(el.__snowIcicles)) {
        for (let i = 0; i < el.__snowIcicles.length; i++) {
          el.__snowIcicles[i].len = 0;
        }
      }
      if (el.__snowDriftStore) {
        const store = el.__snowDriftStore;
        for (const key of Object.keys(store)) {
          if (store[key] instanceof Float32Array) {
            store[key].fill(0);
          }
        }
      }
    }
    this._clearCssVars();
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
      const textScale = surf.shape === "text" ? 0.68 : 1;
      for (let b = surf.minBin; b <= surf.maxBin; b++) {
        const sf = slopeFactor(surf, b, BIN_PX);
        const wave = 0.78 + 0.22 * Math.sin(b * 0.28 + i * 1.7);
        surf.bins[b] = Math.max(surf.bins[b], surf.maxH * f * textScale * sf * wave);
      }
      surf.bins[surf.minBin] *= 0.35;
      surf.bins[surf.maxBin] *= 0.35;
    }
    if (this._floorEnabled && this._bottomBins.length > 2) {
      const seedCap = Math.min(
        this._maxBottomHeight(),
        Math.min(68, Math.max(30, this._h * 0.075))
      );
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
      candidates = this._visibleSurfaces.filter(
        (s) => this._surfaceMaxSnow(s) > (s.shape === "text" ? 1.6 : 2.2)
      );
    } else if (typeof HTMLElement !== "undefined" && target instanceof HTMLElement) {
      candidates = this._visibleSurfaces.filter((s) => s.el === target);
    } else {
      let best = null;
      let bestScore = 1.6;
      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        const s = this._visibleSurfaces[i];
        const maxSnow = this._surfaceMaxSnow(s);
        const minReq = s.shape === "text" ? 1.6 : 2.2;
        if (maxSnow > minReq && maxSnow > bestScore) {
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
      if (peakVal > (surf.shape === "text" ? 1.5 : 2)) {
        this._runAvalancheOnSurface(surf, peakIdx);
        triggered++;
      }
    }
    return triggered;
  }
  /**
   * Launches an immediate Santa sleigh flyby across the viewport.
   */
  flySanta(options = {}) {
    if (typeof window === "undefined" || !this._ctx) return null;
    if (!this.active) {
      if (options && options.wake) this.mode = "normal";
      else return null;
    }
    if (this._w === 0) this._handleResize();
    if (this._canvas) this._canvas.style.display = "block";
    if (!this._rafId && typeof document !== "undefined" && !document.hidden) {
      this._rafId = requestAnimationFrame(this._tickBound);
    }
    const merged = {
      reindeer: options.reindeer !== void 0 ? options.reindeer : clampSantaInt(this.getAttribute("santa-reindeer"), 3, 1, 9),
      elves: options.elves !== void 0 ? options.elves : clampSantaInt(this.getAttribute("santa-elves"), 2, 0, 5),
      speed: options.speed !== void 0 ? parseSantaSpeed(options.speed, 1) : parseSantaSpeed(this.getAttribute("santa-speed"), 1),
      scale: options.scale !== void 0 ? options.scale : parseNumAttr(this.getAttribute("santa-scale"), 1, 0.45, 2.2),
      gifts: options.gifts !== void 0 ? options.gifts : this.getAttribute("santa-gifts") ?? "normal",
      defrost: options.defrost !== void 0 ? options.defrost : this._santaDefrost,
      maxFloorSnow: this._floorEnabled ? this._maxFloorSnowHeight() : 0,
      direction: options.direction,
      message: options.message !== void 0 ? options.message : this.getAttribute("santa-message") || ""
    };
    const flight = createSantaFlight(this._w, this._h, merged);
    if (Number.isFinite(options.altitude)) {
      flight.baseY = Number(options.altitude);
      flight.targetBaseY = flight.baseY;
      flight.y = flight.baseY;
    }
    if (Number.isFinite(options.progress) && options.progress > 0) {
      const p = Math.max(0, Math.min(0.95, Number(options.progress)));
      const totalDist = Math.abs(flight.endX - flight.startX);
      const targetSteps = Math.round(totalDist * p / Math.max(0.5, Math.abs(flight.vx)));
      for (let i = 0; i < targetSteps; i++) {
        stepSantaFlight(flight, this._santaDust, 280, Math.random, this._santaGifts, MAX_GIFTS);
        if (this._santaDust.length > 0) stepSantaDust(this._santaDust, this._windCurrent);
        if (this._santaGifts.length > 0) this._stepGifts(this._maxBottomHeight(), []);
      }
    }
    this._santaFlight = flight;
    this._stats.santaFlights++;
    this._scheduleNextSanta(false);
    this.dispatchEvent(
      new CustomEvent("snow-drift:santa", {
        bubbles: true,
        composed: true,
        detail: {
          direction: flight.dir === 1 ? "right" : "left",
          reindeer: flight.reindeer,
          elves: flight.elves
        }
      })
    );
    return flight;
  }
  /**
   * Drops a wrapped present immediately (from the active sleigh if flying, or from top sky).
   */
  dropGift(options = {}) {
    if (typeof window === "undefined" || !this._ctx) return null;
    if (!this.active) {
      if (options && options.wake) this.mode = "normal";
      else return null;
    }
    if (this._w === 0) this._handleResize();
    if (this._canvas) this._canvas.style.display = "block";
    if (!this._rafId && typeof document !== "undefined" && !document.hidden) {
      this._rafId = requestAnimationFrame(this._tickBound);
    }
    const sf = this._santaFlight && !this._santaFlight.done ? this._santaFlight : null;
    const sackX = sf ? sf.x - sf.dir * 22 * sf.scale : -999;
    const sfVisible = sf && sackX >= 28 && sackX <= this._w - 28;
    const isMobile = this._isMobileViewport;
    if (!sfVisible) this.refresh();
    const stickyBlockers = this._collectStickyBlockers();
    let topHeaderBottom = 0;
    for (let sb = 0; sb < stickyBlockers.length; sb++) {
      if (stickyBlockers[sb].top <= 24 && stickyBlockers[sb].bottom < this._h * 0.35) {
        topHeaderBottom = Math.max(topHeaderBottom, stickyBlockers[sb].bottom);
      }
    }
    const visibleTargets = [];
    for (let s = 0; s < this._visibleSurfaces.length; s++) {
      const surf = this._visibleSurfaces[s];
      if (surf.shape === "text" || surf.isSticky) continue;
      if (surf.top < Math.max(28, topHeaderBottom + 18) || surf.top > this._h - 44) continue;
      const minVisX = Math.max(28, surf.left + (surf.minBin + 4) * BIN_PX);
      const maxVisX = Math.min(this._w - 28, surf.left + (surf.maxBin - 4) * BIN_PX);
      if (maxVisX - minVisX >= 24) {
        visibleTargets.push({ minX: minVisX, maxX: maxVisX, top: surf.top });
      }
    }
    const count = Math.max(1, Math.min(8, parseInt(options.count, 10) || 1));
    const baseGiftScale = (sf ? sf.scale : 1.15) * (isMobile ? 1.28 : 1);
    let lastGift = null;
    for (let i = 0; i < count; i++) {
      let gx;
      if (Number.isFinite(options.x)) {
        gx = Number(options.x) + (i - (count - 1) * 0.5) * 34;
      } else if (sfVisible) {
        gx = sackX + (-14 + Math.random() * 28);
      } else if (visibleTargets.length > 0 && (isMobile || Math.random() < 0.72)) {
        const tgt = visibleTargets[(i + Math.floor(Math.random() * visibleTargets.length)) % visibleTargets.length];
        gx = tgt.minX + Math.random() * (tgt.maxX - tgt.minX);
      } else {
        const pad = isMobile ? 28 : Math.max(36, this._w * 0.14);
        gx = pad + Math.random() * Math.max(40, this._w - pad * 2);
      }
      gx = Math.max(22, Math.min(this._w - 22, gx));
      const gy = Number.isFinite(options.y) ? Number(options.y) : sfVisible ? Math.max(16, sf.y - 10 * sf.scale) : Math.max(14, topHeaderBottom + 10) + Math.random() * 22;
      const gvx = sfVisible ? Math.max(-3.2, Math.min(3.2, sf.vx * 0.16)) + (-1 + Math.random() * 2) : -0.9 + Math.random() * 1.8;
      const gvy = sfVisible ? -2 - Math.random() * 1.2 : 0.85 + Math.random() * 1.1;
      lastGift = createGiftObject(gx, gy, gvx, gvy, baseGiftScale);
      this._pushGift(lastGift);
    }
    return lastGift;
  }
  refresh() {
    if (typeof window === "undefined" || !this._ctx) return;
    for (const el of this._trackedElements) {
      if (!el || !el.isConnected) this._trackedElements.delete(el);
    }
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
          elTop: r.top,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          radius: shape === "circle" ? r.width * 0.5 : 0,
          maxH,
          bins,
          baseProfile: null,
          minBin: padBins,
          maxBin,
          cooldownUntil: el.__snowCooldown || 0,
          crust: el.__snowCrust || 0,
          corniceL: el.__snowCorniceL || 0,
          corniceR: el.__snowCorniceR || 0
        });
      }
    }
    list.sort((a, b) => a.top - b.top);
    this._visibleSurfaces = list;
    if (this._lightsEnabled) {
      this._domLights = collectDomLights(
        this.getAttribute("light-sources"),
        this._w,
        this._h
      );
    } else if (this._domLights.length > 0) {
      this._domLights = [];
    }
    this._chimneys.scan(
      this._chimneysEnabled,
      this._chimneysSelector,
      list,
      this._w,
      this._h
    );
    if (this._cssVarsEnabled && typeof document !== "undefined") {
      const windStr = this._windCurrent.toFixed(3);
      if (windStr !== this._lastCssWind) {
        this._lastCssWind = windStr;
        document.documentElement.style.setProperty("--snow-wind", windStr);
      }
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.el || s.shape === "text") continue;
        const maxSnow = this._surfaceMaxSnow(s);
        const loadNum = Math.min(1, maxSnow / Math.max(1, s.maxH));
        const loadStr = loadNum.toFixed(3);
        const pxStr = `${Math.round(maxSnow)}px`;
        if (s.el.__snowLastLoad !== loadStr) {
          s.el.style.setProperty("--snow-load", loadStr);
          s.el.__snowLastLoad = loadStr;
        }
        if (s.el.__snowLastPx !== pxStr) {
          s.el.style.setProperty("--snow-drift-px", pxStr);
          s.el.__snowLastPx = pxStr;
        }
        const elemH = s.bottom - s.top;
        const canSag = !s.isSticky && elemH <= Math.max(440, this._h * 0.65) && !s.el.hasAttribute("data-snow-no-sag") && (!s.el.querySelector || !s.el.querySelector("[data-snow-drift-toggle], [data-snow-drift-wheel]"));
        if (canSag && loadNum > 0.02) {
          const sagStr = `0 ${(loadNum * 5.5).toFixed(2)}px`;
          if (s.el.__snowLastSag !== sagStr) {
            s.el.style.setProperty("translate", sagStr);
            s.el.__snowLastSag = sagStr;
            s.el.__snowSagApplied = true;
          }
        } else if (s.el.__snowSagApplied) {
          s.el.style.removeProperty("translate");
          s.el.__snowLastSag = "";
          s.el.__snowSagApplied = false;
        }
        s.el.__snowCssTagged = true;
      }
    }
    this._syncToggleAttributes();
    this._refreshControlRects();
  }
  _refreshControlRects() {
    const rects = [];
    if (this._dockWrap && this._dockWrap.getAttribute("data-visible") === "true" && typeof this._dockWrap.getBoundingClientRect === "function") {
      const dr = this._dockWrap.getBoundingClientRect();
      if (dr.width > 0 && dr.height > 0) {
        rects.push({
          left: dr.left,
          top: dr.top,
          right: dr.right,
          bottom: dr.bottom,
          width: dr.width,
          height: dr.height,
          isDock: true,
          isFixed: true
        });
      }
    }
    if (typeof document !== "undefined") {
      const seen = /* @__PURE__ */ new Set();
      const nodes = [
        ...this._queryToggleButtons(),
        ...document.querySelectorAll("[data-snow-drift-wheel]")
      ];
      for (let i = 0; i < nodes.length; i++) {
        const btn = nodes[i];
        if (!btn || seen.has(btn)) continue;
        seen.add(btn);
        if (!isElementRendered(btn)) continue;
        const r = btn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects.push({
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
            isDock: false,
            isFixed: detectFixedOrSticky(btn)
          });
        }
      }
    }
    this._controlRects = rects;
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
    if (raw === "true" || raw === "1" || raw === "always" || raw === "on") return true;
    if (raw === "false" || raw === "0" || raw === "never" || raw === "off" || raw === "no") {
      return false;
    }
    return this._currentMode === "blizzard";
  }
  get _flakeStyle() {
    return normalizeFlakeStyle(this.getAttribute("flake-style"));
  }
  get _santaDefrost() {
    return normalizeSantaDefrost(this.getAttribute("santa-defrost"));
  }
  _maxFloorSnowHeight() {
    if (!this._floorEnabled || this._bottomBins.length === 0) return 0;
    let peak = 0;
    for (let i = 0; i < this._bottomBins.length; i++) {
      if (this._bottomBins[i] > peak) peak = this._bottomBins[i];
    }
    return peak;
  }
  get _iciclesEnabled() {
    return parseBoolAttr(this.getAttribute("icicles"), false);
  }
  get _thawMode() {
    if (!this.hasAttribute("thaw")) return "off";
    const raw = (this.getAttribute("thaw") ?? "").trim().toLowerCase();
    if (raw === "cursor") return "cursor";
    if (raw === "" || raw === "ambient" || raw === "on" || raw === "true" || raw === "1" || raw === "yes") {
      return "ambient";
    }
    return "off";
  }
  get _cornicesEnabled() {
    return parseBoolAttr(this.getAttribute("cornices"), false);
  }
  get _crustEnabled() {
    return parseBoolAttr(this.getAttribute("crust"), false);
  }
  get _frostEnabled() {
    return parseBoolAttr(this.getAttribute("frost"), false);
  }
  get _auroraEnabled() {
    return parseBoolAttr(this.getAttribute("aurora"), false);
  }
  get _lightsEnabled() {
    if (this.hasAttribute("lights")) {
      return parseBoolAttr(this.getAttribute("lights"), false);
    }
    return this.hasAttribute("light-sources") && Boolean((this.getAttribute("light-sources") || "").trim());
  }
  get _almanacEnabled() {
    return parseBoolAttr(this.getAttribute("almanac"), false);
  }
  get _scrollPhysicsEnabled() {
    return parseBoolAttr(this.getAttribute("scroll-physics"), true);
  }
  get _snowballsEnabled() {
    return parseBoolAttr(this.getAttribute("snowballs"), false);
  }
  get _gyroEnabled() {
    return parseBoolAttr(this.getAttribute("gyro"), false);
  }
  get _hapticsEnabled() {
    if (this.hasAttribute("haptics")) {
      return parseBoolAttr(this.getAttribute("haptics"), false);
    }
    return this._gyroEnabled;
  }
  get _birdsEnabled() {
    return parseBoolAttr(this.getAttribute("birds"), false);
  }
  get _chimneysEnabled() {
    if (!this.hasAttribute("chimneys")) return false;
    const raw = (this.getAttribute("chimneys") || "").trim().toLowerCase();
    return raw !== "false" && raw !== "0" && raw !== "off" && raw !== "no";
  }
  get _chimneysSelector() {
    const raw = (this.getAttribute("chimneys") || "").trim();
    if (!raw || ["true", "1", "yes", "on", "false", "0", "off", "no"].includes(raw.toLowerCase())) {
      return "";
    }
    return raw;
  }
  get _cssVarsEnabled() {
    return parseBoolAttr(this.getAttribute("css-vars"), false);
  }
  get _persistEnabled() {
    return parseBoolAttr(this.getAttribute("persist"), false);
  }
  get _audioEnabled() {
    return parseBoolAttr(this.getAttribute("audio"), false);
  }
  get _parallaxEnabled() {
    return parseBoolAttr(this.getAttribute("parallax"), false);
  }
  get _webglRequested() {
    return (this.getAttribute("renderer") || "2d").trim().toLowerCase() === "webgl";
  }
  get _xrayEnabled() {
    return parseBoolAttr(this.getAttribute("xray"), false) || parseBoolAttr(this.getAttribute("debug"), false);
  }
  _clearCssVars() {
    this._lastCssWind = "";
    if (typeof document !== "undefined") {
      document.documentElement.style.removeProperty("--snow-wind");
    }
    for (const el of this._trackedElements) {
      if (el && el.__snowCssTagged && el.style) {
        el.style.removeProperty("--snow-load");
        el.style.removeProperty("--snow-drift-px");
        if (el.__snowSagApplied) {
          el.style.removeProperty("translate");
          el.__snowLastSag = "";
          el.__snowSagApplied = false;
        }
        el.__snowLastLoad = "";
        el.__snowLastPx = "";
        el.__snowCssTagged = false;
      }
    }
  }
  _reassignFlakeKinds() {
    const style = this._flakeStyle;
    for (let i = 0; i < this._flakes.length; i++) {
      this._flakes[i].kind = pickFlakeKind(style, this._flakes[i].r);
    }
  }
  get _santaMode() {
    if (!this.hasAttribute("santa")) return "off";
    const raw = (this.getAttribute("santa") || "").trim().toLowerCase();
    if (raw === "false" || raw === "0" || raw === "off" || raw === "no") return "off";
    if (raw === "frequent") return "frequent";
    return "on";
  }
  _scheduleNextSanta(initialSoon) {
    const mode = this._santaMode;
    if (mode === "off") {
      this._nextSantaFrame = Infinity;
      return;
    }
    const defaultSec = mode === "frequent" ? 11 : 28;
    const rawInterval = this.getAttribute("santa-interval");
    let intervalSec = parseSantaInterval(rawInterval, defaultSec);
    if (intervalSec <= 0) {
      this._nextSantaFrame = Infinity;
      return;
    }
    if (mode === "frequent" && rawInterval === null) {
      const spd = parseSantaSpeed(this.getAttribute("santa-speed"), 1);
      if (spd > 1.5) {
        intervalSec = Math.max(2.6, intervalSec / Math.min(3.8, Math.sqrt(spd)));
      }
    }
    const waitSec = initialSoon ? Math.min(intervalSec, 3.2 + Math.random() * 3.5) : intervalSec <= 1.2 ? intervalSec : intervalSec * (0.75 + Math.random() * 0.5);
    this._nextSantaFrame = this._frameCounter + Math.max(12, Math.round(waitSec * 60));
  }
  _maxBottomHeight() {
    return parseFloorHeightCap(
      this.getAttribute("max-floor-height"),
      this._h,
      this._buryEnabled
    );
  }
  _enforceFloorCeiling() {
    const cap = this._maxBottomHeight();
    for (let i = 0; i < this._bottomBins.length; i++) {
      if (this._bottomBins[i] > cap) {
        this._bottomBins[i] = cap;
      }
    }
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
        elTop: elRect.top,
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
    const baseZ = Number.isFinite(z) ? z : 9990;
    this.style.setProperty("--snow-drift-z", String(baseZ));
    this.style.setProperty("--snow-drift-dock-z", String(Math.max(10010, baseZ + 10)));
    this.style.setProperty(
      "--snow-drift-auto-menu-z",
      String(Math.max(2147483e3, baseZ + 30))
    );
  }
  _syncControlsVisibility(allowClose = false) {
    if (!this._dockWrap) return;
    const raw = this.getAttribute("controls");
    const clean = raw !== null ? raw.trim().toLowerCase() : "false";
    const hasControls = this.hasAttribute("controls") && clean !== "false" && clean !== "0" && clean !== "off" && clean !== "no";
    const posRaw = (this.getAttribute("controls-position") || "bottom-right").trim().toLowerCase();
    const pos = ["bottom-right", "bottom-left", "top-right", "top-left"].includes(posRaw) ? posRaw : "bottom-right";
    this._dockWrap.setAttribute("data-visible", String(hasControls));
    this._dockWrap.setAttribute("data-pos", pos);
    if (this._wheelBtn) {
      this._wheelBtn.setAttribute("data-hidden", String(clean === "pill"));
    }
    if (allowClose && !hasControls && this._radial && this._radial.isOpen) {
      this._radial.close();
    }
    if (this._connected) this._refreshControlRects();
  }
  _resolveLangState(fromConnected = false) {
    if (fromConnected && !this._userLang) {
      const key = this._storageKey;
      const ls = key ? safeStorage("localStorage") : null;
      if (ls) {
        try {
          const saved = ls.getItem(`${key}-lang`);
          if (saved) this._userLang = normalizeLangCode(saved);
        } catch (_) {
        }
      }
    }
    const docLang = typeof document !== "undefined" ? document.documentElement && document.documentElement.getAttribute("lang") || document.body && document.body.getAttribute("lang") || "" : "";
    const navLang = typeof navigator !== "undefined" ? navigator.language : "";
    const next = resolveSnowLang({
      savedLang: this._userLang,
      attrLang: this.getAttribute("lang"),
      docLang,
      navLang
    });
    const changed = next !== this._resolvedLang;
    this._resolvedLang = next;
    if (changed && this._connected) {
      this._syncToggleAttributes();
      if (this._radial && this._radial.isOpen) {
        this._radial.syncUI();
      }
    }
  }
  _resolveInitialMode() {
    const respectRM = parseBoolAttr(this.getAttribute("respect-reduced-motion"), true);
    const prefersReduced = respectRM && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let saved = null;
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        saved = ls.getItem(key);
      } catch (_) {
      }
    }
    const attrMode = (this.getAttribute("mode") || "").trim().toLowerCase();
    if (MODES.includes(attrMode) && attrMode !== "off") {
      this._lastActiveMode = attrMode;
    }
    if (saved && MODES.includes(saved)) {
      this._currentMode = saved;
    } else if (prefersReduced) {
      this._currentMode = "off";
    } else if (MODES.includes(attrMode)) {
      this._currentMode = attrMode;
    } else {
      this._currentMode = "normal";
    }
    if (this._currentMode !== "off") {
      this._lastActiveMode = this._currentMode;
    }
    if (this.hasAttribute("mode") && this.getAttribute("mode") !== this._currentMode) {
      this._syncingInitMode = true;
      this.setAttribute("mode", this._currentMode);
      this._syncingInitMode = false;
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
  _updateThemeState(force = false) {
    const explicit = (this.getAttribute("theme") || "auto").trim().toLowerCase();
    let nextDark;
    if (explicit === "dark") {
      nextDark = true;
    } else if (explicit === "light") {
      nextDark = false;
    } else {
      nextDark = this._detectPageDark();
    }
    if (!force && nextDark === this._isDark && this._flakeAtlas) {
      return;
    }
    this._isDark = nextDark;
    if (this._dockWrap) {
      this._dockWrap.setAttribute("data-light", String(!this._isDark));
    }
    this._flakeAtlas = buildFlakeSpriteAtlas(this._isDark);
    if (this._frostEnabled && this._w > 0) {
      this._frost.rebuild(this._w, this._h, this._isDark);
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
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
  _getToggleSelectorString() {
    const selectors = ["[data-snow-drift-toggle]"];
    const custom = (this.getAttribute("toggle-selector") || "").trim();
    if (custom) selectors.push(custom);
    return selectors.join(", ");
  }
  _matchToggleTarget(target) {
    if (!target || typeof target.closest !== "function") return null;
    try {
      return target.closest(this._getToggleSelectorString());
    } catch (_) {
      return target.closest("[data-snow-drift-toggle]");
    }
  }
  _handleDocClickCapture(e) {
    if (!this._lastGiftTap) return;
    if (Date.now() - this._lastGiftTap.t > 450) {
      this._lastGiftTap = null;
      return;
    }
    const target = e.target;
    if (target === this || this._matchToggleTarget(target) || target && typeof target.closest === "function" && target.closest("[data-snow-drift-wheel]")) {
      return;
    }
    const dist = Math.hypot(
      (e.clientX || 0) - this._lastGiftTap.x,
      (e.clientY || 0) - this._lastGiftTap.y
    );
    this._lastGiftTap = null;
    if (dist < 48) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  _handleDocClick(e) {
    const target = e.target;
    if (!target || typeof target.closest !== "function") return;
    const wheelBtn = target.closest("[data-snow-drift-wheel]");
    if (wheelBtn) {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(wheelBtn);
      return;
    }
    const toggleBtn = this._matchToggleTarget(target);
    if (toggleBtn) {
      e.preventDefault();
      this.cycleMode();
    }
  }
  _handleDocKeyDown(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!target || typeof target.closest !== "function") return;
    const wheelBtn = target.closest("[data-snow-drift-wheel]");
    if (wheelBtn && wheelBtn.tagName !== "BUTTON") {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(wheelBtn);
      return;
    }
    const toggleBtn = this._matchToggleTarget(target);
    if (toggleBtn && toggleBtn.tagName !== "BUTTON") {
      e.preventDefault();
      this.cycleMode();
    }
  }
  _handleDocContextMenu(e) {
    const toggleBtn = this._matchToggleTarget(e.target);
    if (toggleBtn && !toggleBtn.hasAttribute("data-snow-no-wheel")) {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(toggleBtn);
    }
  }
  _queryToggleButtons() {
    if (typeof document === "undefined") return [];
    try {
      return document.querySelectorAll(this._getToggleSelectorString());
    } catch (_) {
      return document.querySelectorAll("[data-snow-drift-toggle]");
    }
  }
  _syncToggleAttributes() {
    const active = this.active;
    const dict = getLocaleDict(this.lang);
    const label = dict.modeLabel[this._currentMode] || "Snow: Normal";
    if (this._builtinBtn && this._builtinLabel) {
      this._builtinLabel.textContent = label;
      this._builtinBtn.setAttribute("aria-pressed", String(active));
      this._builtinBtn.setAttribute("data-snow-active", String(active));
      this._builtinBtn.setAttribute("data-snow-mode", this._currentMode);
    }
    if (this._wheelBtn) {
      this._wheelBtn.setAttribute("aria-label", dict.wheelAria);
      this._wheelBtn.setAttribute("title", dict.wheelTitle);
    }
    const toggleBtns = this._queryToggleButtons();
    for (let i = 0; i < toggleBtns.length; i++) {
      const btn = toggleBtns[i];
      if (btn.getAttribute("aria-pressed") !== String(active)) {
        btn.setAttribute("aria-pressed", String(active));
      }
      if (btn.getAttribute("data-snow-active") !== String(active)) {
        btn.setAttribute("data-snow-active", String(active));
      }
      if (btn.getAttribute("data-snow-mode") !== this._currentMode) {
        btn.setAttribute("data-snow-mode", this._currentMode);
      }
      const labelTarget = btn.querySelector("[data-snow-drift-label]");
      if (labelTarget && labelTarget.textContent !== label) {
        labelTarget.textContent = label;
      }
    }
  }
  _setModeInternal(nextMode, persist, emitEvent) {
    this._currentMode = nextMode;
    if (nextMode !== "off") {
      this._lastActiveMode = nextMode;
    }
    if (this.getAttribute("mode") !== nextMode) {
      this.setAttribute("mode", nextMode);
    }
    if (persist && this._storageKey) {
      const ls = safeStorage("localStorage");
      if (ls) {
        try {
          ls.setItem(this._storageKey, nextMode);
        } catch (_) {
        }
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
      this._everActive = true;
      if (this._w === 0) this._handleResize();
      else this.refresh();
      this._pickNewWeatherTargets(true);
      this._scheduleNextSanta(true);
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
      this._santaFlight = null;
      this._parallax.stepAndDraw(false, 0, 0, this._isDark);
      this._webgl.stepAndDraw(false, "off", 0, -9999, -9999, this._isDark);
      this._audio.setEnabled(false);
      this.clearDrifts();
      if (this._w > 0 && this._ctx) {
        this._ctx.clearRect(0, 0, this._w, this._h);
      }
    }
    if (this.active && this._audioEnabled) {
      this._audio.setEnabled(true);
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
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
    const r = 1.05 + Math.random() * 2.65;
    const f = {
      active,
      fg: false,
      x: 0,
      y: 0,
      r,
      kind: pickFlakeKind(this._flakeStyle, r),
      rot: Math.random() * Math.PI * 2,
      spin: -0.022 + Math.random() * 0.044,
      vy: 0.52 + r * 0.34 + Math.random() * 0.55,
      vx: -0.22 + Math.random() * 0.44,
      windSens: 0.65 + (3.8 - r) * 0.28,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.34 + Math.random() * 0.56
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
    const webglScale = this._webglRequested && this._webgl.supported ? 0.92 : 1;
    const raw = Math.round(
      base * this._densityWaveFactor * this._densityMultiplier * webglScale
    );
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
    this._stats.avalanches++;
    const pan = (surf.left + surf.width * 0.5) / Math.max(1, this._w) * 2 - 1;
    this._audio.playAvalanche(pan);
    triggerMicroHaptic(this._hapticsEnabled, 16);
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
  _drawSurfaceDrift(surf, isDark, palette) {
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
      grad.addColorStop(0, palette.top);
      grad.addColorStop(1, palette.bot);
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
    if (this._cornicesEnabled || this._crustEnabled) {
      drawCornicesAndCrust(ctx, surf, isDark);
    }
  }
  _drawBottomDrift(maxH, isDark, palette) {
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
    grad.addColorStop(0, palette.top);
    grad.addColorStop(0.45, palette.mid);
    grad.addColorStop(1, palette.bot);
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
    if (this._rudolphTunnels.length > 0) {
      ctx.save();
      ctx.clip();
      ctx.globalCompositeOperation = "destination-out";
      for (let t = 0; t < this._rudolphTunnels.length; t++) {
        const seg = this._rudolphTunnels[t];
        if (seg.r <= 1.2) continue;
        const gradCut = ctx.createRadialGradient(
          seg.x,
          seg.y,
          seg.r * 0.8,
          seg.x,
          seg.y,
          seg.r * 1.06
        );
        gradCut.addColorStop(0, "rgba(0, 0, 0, 1)");
        gradCut.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = gradCut;
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, seg.r * 1.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      if (this._rudolphTunnels.length >= 2) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = isDark ? "rgba(15, 34, 62, 0.55)" : "rgba(100, 138, 178, 0.45)";
        ctx.beginPath();
        let started = false;
        for (let t = 0; t < this._rudolphTunnels.length; t++) {
          const seg = this._rudolphTunnels[t];
          if (seg.r <= 3) {
            started = false;
            continue;
          }
          const prev = t > 0 ? this._rudolphTunnels[t - 1] : null;
          if (!started || prev && Math.abs(seg.x - prev.x) > 36) {
            ctx.moveTo(seg.x, seg.y - seg.r * 1.02);
            started = true;
          } else {
            ctx.lineTo(seg.x, seg.y - seg.r * 1.02);
          }
        }
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.45)" : "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        started = false;
        for (let t = 0; t < this._rudolphTunnels.length; t++) {
          const seg = this._rudolphTunnels[t];
          if (seg.r <= 3) {
            started = false;
            continue;
          }
          const prev = t > 0 ? this._rudolphTunnels[t - 1] : null;
          if (!started || prev && Math.abs(seg.x - prev.x) > 36) {
            ctx.moveTo(seg.x, seg.y + seg.r * 0.98);
            started = true;
          } else {
            ctx.lineTo(seg.x, seg.y + seg.r * 0.98);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    for (let p = 0; p < this._controlRects.length; p++) {
      const tr = this._controlRects[p];
      if (tr.isDock || tr.width < 16 || tr.height < 16) continue;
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
  get _isMobileViewport() {
    if (this._w > 0 && this._w < 768) return true;
    if (typeof window !== "undefined" && window.matchMedia) {
      try {
        return window.matchMedia("(pointer: coarse)").matches;
      } catch (_) {
      }
    }
    return false;
  }
  _collectStickyBlockers() {
    const out = [];
    for (let sb = 0; sb < this._visibleSurfaces.length; sb++) {
      const s = this._visibleSurfaces[sb];
      if (s.isSticky && s.shape !== "text" && s.bottom !== void 0 && s.bottom > 0 && s.top < this._h) {
        out.push(s);
      }
    }
    return out;
  }
  _pushGift(g) {
    if (this._santaGifts.length >= MAX_GIFTS) {
      const buriedIdx = this._santaGifts.findIndex(
        (item) => item.landed && ((item.burial || 0) >= item.size || (item.snowCap || 0) >= 0.99)
      );
      if (buriedIdx !== -1) this._santaGifts.splice(buriedIdx, 1);
      else {
        const landedIdx = this._santaGifts.findIndex((item) => item.landed);
        if (landedIdx !== -1) this._santaGifts.splice(landedIdx, 1);
        else this._santaGifts.shift();
      }
    }
    this._santaGifts.push(g);
  }
  _isPointNearSnowControl(x, y) {
    for (let i = 0; i < this._controlRects.length; i++) {
      const r = this._controlRects[i];
      const pad = r.isDock ? 18 : 14;
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
        return true;
      }
    }
    return false;
  }
  _tryPopGiftAt(clientX, clientY, isTap, isTouch) {
    if (this._santaGifts.length === 0) return false;
    const stickyBlockers = this._collectStickyBlockers();
    let bestIdx = -1;
    let bestD2 = Infinity;
    for (let g = this._santaGifts.length - 1; g >= 0; g--) {
      const gift = this._santaGifts[g];
      if (gift.landed && ((gift.burial || 0) > gift.size * 0.8 || (gift.snowCap || 0) > 0.82)) {
        continue;
      }
      if (!isTap) {
        const minRest = isTouch ? 8 : 16;
        if (!gift.landed || gift.restFrames < minRest) continue;
      }
      const cy = gift.y - gift.size * 0.5;
      if (cy < -10 || cy > this._h + 10) continue;
      if (gift.landed && !gift.isSticky && isOccludedBySticky(gift.x, gift.y, { el: gift.surfaceEl, isSticky: false }, stickyBlockers)) {
        continue;
      }
      const hitR = isTap ? isTouch ? Math.max(40, gift.size * 1.9) : Math.max(26, gift.size * 1.4) : isTouch ? Math.max(34, gift.size * 1.6) : Math.max(25, gift.size * 1.25);
      const gdx = clientX - gift.x;
      const gdy = clientY - cy;
      const d2 = gdx * gdx + gdy * gdy;
      if (d2 <= hitR * hitR && d2 < bestD2) {
        bestD2 = d2;
        bestIdx = g;
      }
    }
    if (bestIdx !== -1) {
      this._popGift(bestIdx);
      return true;
    }
    return false;
  }
  _popGift(idx) {
    const g = this._santaGifts[idx];
    if (!g) return;
    this._santaGifts.splice(idx, 1);
    this._stats.giftsUnwrapped++;
    this._audio.playChime(g.x / Math.max(1, this._w) * 2 - 1, false);
    triggerMicroHaptic(this._hapticsEnabled, 12);
    for (let s = 0; s < 14 && this._santaDust.length < 300; s++) {
      const ang = s / 14 * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.1 + Math.random() * 2.4;
      this._santaDust.push({
        x: g.x,
        y: g.y - g.size * 0.5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        r: 1.4 + Math.random() * 2,
        alpha: 0.98,
        warm: s % 2 === 0,
        twinkle: Math.random() * Math.PI * 2
      });
    }
    this.dispatchEvent(
      new CustomEvent("snow-drift:gift", {
        bubbles: true,
        composed: true,
        detail: { action: "unwrapped", x: g.x, y: g.y }
      })
    );
  }
  _stepGifts(maxBottomH, stickyBlockers = []) {
    const floorOn = this._floorEnabled;
    const isMobile = this._isMobileViewport;
    const sideMargin = isMobile ? 20 : 14;
    const halfPi = Math.PI * 0.5;
    const cfg = modeConfig(this._currentMode);
    const ambientThaw = this._thawMode === "ambient";
    const warmCursor = this._thawMode === "cursor" || ambientThaw;
    const snowAccumRate = ambientThaw ? -8e-3 : Math.max(3e-4, 11e-4 * cfg.depositMult);
    for (let i = this._santaGifts.length - 1; i >= 0; i--) {
      const g = this._santaGifts[i];
      if (g.landed) {
        g.restFrames++;
        if (g.restFrames > g.maxRestFrames) {
          g.alpha -= 0.02;
          if (g.alpha <= 0.02) {
            this._santaGifts.splice(i, 1);
            continue;
          }
        }
        let localSnowDepth = 0;
        if (g.surfaceEl) {
          if (!g.surfaceEl.isConnected) {
            g.surfaceEl = null;
            g.isSticky = false;
            g.landed = false;
            g.clipY = 0;
            continue;
          }
          let hostSurf = null;
          for (let s = 0; s < this._visibleSurfaces.length; s++) {
            if (this._visibleSurfaces[s].el === g.surfaceEl) {
              hostSurf = this._visibleSurfaces[s];
              break;
            }
          }
          if (hostSurf) {
            g.x = hostSurf.left + g.localXOffset;
            g.y = hostSurf.top + (g.localYOffset || 0);
            const curB = Math.max(
              hostSurf.minBin,
              Math.min(hostSurf.maxBin, Math.round(g.localXOffset / BIN_PX))
            );
            const cardBaseY0 = baseSurfaceY(hostSurf, curB, BIN_PX);
            localSnowDepth = hostSurf.bins[curB] || 0;
            const cardSnowY0 = cardBaseY0 - localSnowDepth + 1;
            let floorSnowY0 = this._h + 999;
            if (floorOn && this._bottomBins.length > 1) {
              const fb0 = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
              );
              floorSnowY0 = this._h - this._bottomBins[fb0] + 1;
            }
            g.burial = Math.max(0, g.y - Math.min(cardSnowY0, floorSnowY0));
            if (g.burial > Math.max(8, g.size * 0.55) || (g.snowCap || 0) > 0.72) {
              g.vx = 0;
              g.vrot = 0;
            } else {
              const slope = sampleSurfaceSlope(hostSurf, curB, BIN_PX);
              if (Math.abs(slope) > 0.045 || Math.abs(g.vx) > 0.05) {
                const nextVx = Math.max(
                  -4.8,
                  Math.min(4.8, (g.vx + slope * 0.68) * 0.945)
                );
                const nextLocalX = g.localXOffset + nextVx;
                const nextB = Math.max(
                  hostSurf.minBin,
                  Math.min(hostSurf.maxBin, Math.round(nextLocalX / BIN_PX))
                );
                const nextCardY = baseSurfaceY(hostSurf, nextB, BIN_PX) - hostSurf.bins[nextB] + 1;
                const stepTol = Math.abs(g.vx) > 0.5 ? 8.5 : 5.5;
                if (nextCardY >= g.y - stepTol) {
                  g.vx = Math.abs(nextVx) < 0.035 && Math.abs(slope) <= 0.045 ? 0 : nextVx;
                  g.localXOffset = nextLocalX;
                  g.rot += g.vx / Math.max(6, g.size * 0.52);
                } else {
                  g.vx = 0;
                }
              } else {
                const targetRot = Math.round(g.rot / halfPi) * halfPi + Math.atan(slope);
                g.rot += (targetRot - g.rot) * 0.16;
              }
              const minLocal = (hostSurf.minBin + 1) * BIN_PX;
              const maxLocal = (hostSurf.maxBin - 1) * BIN_PX;
              g.x = hostSurf.left + g.localXOffset;
              if (g.localXOffset < minLocal || g.localXOffset > maxLocal) {
                g.surfaceEl = null;
                g.isSticky = false;
                g.landed = false;
                g.burial = 0;
                g.clipY = 0;
                g.vy = 0.45;
                g.vrot = g.vx / Math.max(7, g.size * 0.55);
                continue;
              }
            }
            const bIdx = Math.max(
              hostSurf.minBin,
              Math.min(hostSurf.maxBin, Math.round(g.localXOffset / BIN_PX))
            );
            const cardBaseY = baseSurfaceY(hostSurf, bIdx, BIN_PX);
            g.clipY = cardBaseY;
            localSnowDepth = hostSurf.bins[bIdx] || 0;
            const cardSnowY = cardBaseY - localSnowDepth + 1;
            let floorSnowY = this._h + 999;
            if (floorOn && this._bottomBins.length > 1) {
              const fb = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
              );
              floorSnowY = this._h - this._bottomBins[fb] + 1;
            }
            if (cardSnowY - g.y > 10 && floorSnowY > g.y + 4) {
              g.surfaceEl = null;
              g.isSticky = false;
              g.landed = false;
              g.burial = 0;
              g.clipY = 0;
              g.vy = 0.35;
              g.vrot = g.vx / Math.max(7, g.size * 0.55);
              continue;
            } else if (cardSnowY > g.y) {
              g.y = cardSnowY;
              g.localYOffset = g.y - hostSurf.top;
            }
            g.burial = Math.max(0, g.y - Math.min(cardSnowY, floorSnowY));
          }
          if (g.y < -48 || g.y > this._h + 48) {
            this._santaGifts.splice(i, 1);
            continue;
          }
        } else if (floorOn && this._bottomBins.length > 1) {
          g.clipY = 0;
          const fb0 = Math.max(
            0,
            Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
          );
          localSnowDepth = this._bottomBins[fb0] || 0;
          const rawSnowY0 = this._h - localSnowDepth + 1;
          const snowY0 = isMobile ? Math.min(rawSnowY0, this._h - 8) : rawSnowY0;
          g.burial = Math.max(0, g.y - snowY0);
          if (g.burial > Math.max(8, g.size * 0.55) || (g.snowCap || 0) > 0.72) {
            g.vx = 0;
            g.vrot = 0;
          } else {
            const slope = sampleFloorSlope(this._bottomBins, fb0, BIN_PX);
            if (Math.abs(slope) > 0.035 || Math.abs(g.vx) > 0.05) {
              const nextVx = Math.max(
                -5.4,
                Math.min(5.4, (g.vx + slope * 0.78) * 0.955)
              );
              let nextX = g.x + nextVx;
              let bouncedVx = nextVx;
              if (nextX < sideMargin) {
                nextX = sideMargin;
                bouncedVx = Math.abs(nextVx) * 0.35;
              } else if (nextX > this._w - sideMargin) {
                nextX = this._w - sideMargin;
                bouncedVx = -Math.abs(nextVx) * 0.35;
              }
              const nextFb = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(nextX / BIN_PX))
              );
              const rawNextY = this._h - this._bottomBins[nextFb] + 1;
              const nextSnowY = isMobile ? Math.min(rawNextY, this._h - 8) : rawNextY;
              const stepTol = Math.abs(g.vx) > 0.5 ? 8.5 : 5.5;
              if (nextSnowY >= g.y - stepTol) {
                g.vx = Math.abs(bouncedVx) < 0.035 && Math.abs(slope) <= 0.035 ? 0 : bouncedVx;
                g.x = nextX;
                g.rot += g.vx / Math.max(6, g.size * 0.52);
                if (Math.abs(g.vx) > 0.75 && Math.random() < 0.22 && this._chunks.length < MAX_CHUNKS) {
                  this._chunks.push({
                    x: g.x - Math.sign(g.vx) * g.size * 0.35,
                    y: g.y - 2,
                    r: 1.2 + Math.random() * 1.2,
                    vx: -g.vx * 0.25 + (-0.3 + Math.random() * 0.6),
                    vy: -0.9 - Math.random() * 0.7,
                    alpha: 0.78,
                    originEl: null
                  });
                }
              } else {
                g.vx = 0;
              }
            } else {
              const targetRot = Math.round(g.rot / halfPi) * halfPi + Math.atan(slope);
              g.rot += (targetRot - g.rot) * 0.16;
            }
          }
          const fb = Math.max(
            0,
            Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
          );
          localSnowDepth = this._bottomBins[fb] || 0;
          const rawFloorY = this._h - localSnowDepth + 1;
          const targetY = isMobile ? Math.min(rawFloorY, this._h - 8) : rawFloorY;
          if (targetY - g.y > 10) {
            g.landed = false;
            g.burial = 0;
            g.vy = 0.35;
            g.vrot = g.vx / Math.max(7, g.size * 0.55);
          } else if (targetY > g.y) {
            g.y = targetY;
            g.burial = 0;
          } else {
            g.burial = g.y - targetY;
          }
        }
        if (Math.abs(g.vx || 0) < 0.35 && (ambientThaw || localSnowDepth >= 5)) {
          g.snowCap = Math.max(0, Math.min(1, (g.snowCap || 0) + snowAccumRate));
        } else if (g.snowCap > 0 && Math.abs(g.vx || 0) >= 0.35) {
          g.snowCap = Math.max(0, g.snowCap - 0.03);
        }
        if (g.snowCap > 0 && (this._interactiveEnabled || warmCursor) && this._mouseX > -100 && Math.hypot(this._mouseX - g.x, this._mouseY - (g.y - g.size * 0.5)) < (warmCursor ? 64 : 44)) {
          g.snowCap = Math.max(0, g.snowCap - (warmCursor ? 0.14 : 0.08));
        }
        continue;
      }
      g.swayPhase += 0.07;
      g.vy = Math.min(3.8, g.vy + 0.075);
      const windPush = isMobile ? this._windCurrent * 8e-3 : this._windCurrent * 0.018;
      g.vx = g.vx * 0.985 + windPush + Math.sin(g.swayPhase) * 0.035;
      g.x += g.vx;
      g.y += g.vy;
      g.rot += g.vrot;
      if (g.x < sideMargin) {
        g.x = sideMargin;
        g.vx = Math.abs(g.vx) * 0.45;
      } else if (g.x > this._w - sideMargin) {
        g.x = this._w - sideMargin;
        g.vx = -Math.abs(g.vx) * 0.45;
      }
      if (g.y > this._h + 40) {
        this._santaGifts.splice(i, 1);
        continue;
      }
      if (g.x >= 4 && g.x <= this._w - 4 && g.vy > 0) {
        const gBin = Math.max(
          0,
          Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
        );
        const rawGroundY = floorOn ? this._h - this._bottomBins[gBin] : this._h + 999;
        const groundY = floorOn && isMobile ? Math.min(rawGroundY, this._h - 8) : rawGroundY;
        let hitSurf = null;
        let hitSlope = 0;
        for (let s = 0; s < this._visibleSurfaces.length; s++) {
          const surf = this._visibleSurfaces[s];
          if (surf.shape === "text") continue;
          if (surf.top < 24 || surf.top >= groundY || surf.top > this._h - 28) continue;
          const minX = surf.left + (surf.minBin + 2) * BIN_PX;
          const maxX = surf.left + (surf.maxBin - 2) * BIN_PX;
          if (g.x < minX || g.x > maxX) continue;
          const localBin = (g.x - surf.left) / BIN_PX;
          const bIdx = Math.max(surf.minBin, Math.min(surf.maxBin, Math.round(localBin)));
          const baseY = baseSurfaceY(surf, bIdx, BIN_PX);
          if (isOccludedBySticky(g.x, baseY, surf, stickyBlockers)) continue;
          const topY = baseY - surf.bins[bIdx];
          if (this._isPointNearSnowControl(g.x, topY)) continue;
          if (g.y >= topY - 2 && g.y <= baseY + 8) {
            hitSurf = surf;
            hitSlope = sampleSurfaceSlope(surf, bIdx, BIN_PX);
            g.y = topY + 1;
            g.clipY = baseY;
            break;
          }
        }
        if (hitSurf) {
          if (g.vy > 1.5 && (g.bounces || 0) < 1) {
            g.bounces = (g.bounces || 0) + 1;
            g.vy = -Math.min(2.2, g.vy * 0.32);
            g.vx = g.vx * 0.6 + hitSlope * 2.6;
            g.vrot = g.vx / Math.max(6, g.size * 0.55);
            this._emitLandingPuff(g.x, g.y);
            continue;
          }
          g.landed = true;
          g.surfaceEl = hitSurf.el || null;
          g.isSticky = Boolean(hitSurf.isSticky);
          g.localXOffset = g.x - hitSurf.left;
          g.localYOffset = g.y - hitSurf.top;
          g.burial = 0;
          g.snowCap = 0;
          g.vx = Math.abs(hitSlope) > 0.045 ? g.vx * 0.62 + hitSlope * 2.2 : g.vx * 0.18;
          g.vy = 0;
          g.vrot = 0;
          if (!g.countedLanded) {
            g.countedLanded = true;
            this._stats.giftsDropped++;
            this._emitLandingPuff(g.x, g.y);
            this.dispatchEvent(
              new CustomEvent("snow-drift:gift", {
                bubbles: true,
                composed: true,
                detail: { action: "landed", element: hitSurf.el || null, x: g.x, y: g.y }
              })
            );
          }
        } else if (floorOn && g.y >= groundY - 1) {
          const floorSlope = sampleFloorSlope(this._bottomBins, gBin, BIN_PX);
          if (g.vy > 1.5 && (g.bounces || 0) < 1) {
            g.bounces = (g.bounces || 0) + 1;
            g.y = groundY - 1;
            g.vy = -Math.min(2.4, g.vy * 0.34);
            g.vx = g.vx * 0.62 + floorSlope * 3;
            g.vrot = g.vx / Math.max(6, g.size * 0.55);
            this._emitLandingPuff(g.x, groundY);
            continue;
          }
          if (this._isPointNearSnowControl(g.x, groundY)) {
            g.x = g.x > this._w * 0.5 ? Math.max(28, g.x - 92) : Math.min(this._w - 28, g.x + 92);
          }
          g.landed = true;
          g.surfaceEl = null;
          g.isSticky = true;
          g.y = groundY + 1;
          g.clipY = 0;
          g.burial = 0;
          g.snowCap = 0;
          g.vx = Math.abs(floorSlope) > 0.035 ? g.vx * 0.65 + floorSlope * 2.4 : g.vx * 0.18;
          g.vy = 0;
          g.vrot = 0;
          if (!g.countedLanded) {
            g.countedLanded = true;
            this._stats.giftsDropped++;
            this._emitLandingPuff(g.x, g.y);
            this.dispatchEvent(
              new CustomEvent("snow-drift:gift", {
                bubbles: true,
                composed: true,
                detail: { action: "landed", element: null, x: g.x, y: g.y }
              })
            );
          }
        }
      }
    }
    const nGifts = this._santaGifts.length;
    for (let a = 0; a < nGifts; a++) {
      const ga = this._santaGifts[a];
      if (!ga.landed || ga.surfaceEl || (ga.burial || 0) > 3 || (ga.snowCap || 0) > 0.25) continue;
      for (let b = a + 1; b < nGifts; b++) {
        const gb = this._santaGifts[b];
        if (!gb.landed || gb.surfaceEl || (gb.burial || 0) > 3 || (gb.snowCap || 0) > 0.25) continue;
        if (Math.abs(ga.y - gb.y) > 18) continue;
        const minSep = (ga.size + gb.size) * 0.46;
        const dx = gb.x - ga.x;
        if (Math.abs(dx) < minSep) {
          const push = (dx >= 0 ? 1 : -1) * (minSep - Math.abs(dx)) * 0.045;
          ga.vx -= push;
          gb.vx += push;
        }
      }
    }
  }
  _stepRudolphDefrost(sf) {
    if (!sf || sf.done || !sf.defrost || sf.defrost === "off") return;
    const nose = getRudolphNoseCoords(sf);
    if (!nose) return;
    const prevX = sf.prevNoseX !== null && sf.prevNoseX !== void 0 ? sf.prevNoseX : nose.x;
    const prevY = sf.prevNoseY !== null && sf.prevNoseY !== void 0 ? sf.prevNoseY : nose.y;
    sf.prevNoseX = nose.x;
    sf.prevNoseY = nose.y;
    if (nose.x < -60 || nose.x > this._w + 60) {
      sf.meltingNow = Math.max(0, (sf.meltingNow || 0) - 0.12);
      return;
    }
    const mode = sf.defrost;
    const s = sf.scale || 1;
    const boreR = 40 * s;
    const meltR = 64 * s;
    let didMelt = false;
    const emitNoseSteam = (sx, sy, count = 1) => {
      for (let k = 0; k < count && this._thawSteam.length < 95; k++) {
        this._thawSteam.push({
          x: sx + (-8 + Math.random() * 16),
          y: sy + (-6 + Math.random() * 12),
          vx: -sf.dir * (0.25 + Math.random() * 0.55) + this._windCurrent * 0.08,
          vy: -0.6 - Math.random() * 0.75,
          r: 4.5 + Math.random() * 6,
          alpha: 0.34
        });
      }
      if (Math.random() < 0.25 && this._chunks.length < MAX_CHUNKS) {
        this._chunks.push({
          x: sx + (-6 + Math.random() * 12),
          y: sy + 6,
          r: 1.3 + Math.random() * 1.1,
          vx: -sf.dir * (0.3 + Math.random() * 0.5),
          vy: 0.9 + Math.random() * 1.2,
          alpha: 0.78,
          originEl: null,
          tunnel: mode === "tunnel",
          floorLimitY: sy + boreR + 8
        });
      }
    };
    if (this._frostEnabled && nose.x >= 0 && nose.x <= this._w) {
      this._frost.wipeAt(nose.x, nose.y, this._w, this._h);
    }
    if (this._iciclesEnabled) {
      shatterIciclesNear(this._visibleSurfaces, nose.x, nose.y, meltR, this._iceShards);
    }
    const segMinX = Math.min(prevX, nose.x) - meltR;
    const segMaxX = Math.max(prevX, nose.x) + meltR;
    for (let s2 = 0; s2 < this._visibleSurfaces.length; s2++) {
      const surf = this._visibleSurfaces[s2];
      if (surf.right < segMinX || surf.left > segMaxX) continue;
      if (Math.abs(surf.top - nose.y) > meltR + 28) continue;
      const bStart = Math.max(surf.minBin, Math.floor((segMinX - surf.left) / BIN_PX));
      const bEnd = Math.min(surf.maxBin, Math.ceil((segMaxX - surf.left) / BIN_PX));
      for (let b = bStart; b <= bEnd; b++) {
        if (surf.bins[b] <= 0.3) continue;
        const bx = surf.left + b * BIN_PX;
        const by = baseSurfaceY(surf, b, BIN_PX) - surf.bins[b];
        const dist = Math.hypot(bx - nose.x, by - nose.y);
        if (dist < meltR) {
          const cut = (1 - dist / meltR) * 4.2;
          surf.bins[b] = Math.max(0, surf.bins[b] - cut);
          didMelt = true;
        }
      }
    }
    if (this._floorEnabled && this._bottomBins.length > 2) {
      const len = this._bottomBins.length;
      if (mode === "plow") {
        const leadAheadX = nose.x + sf.dir * 32 * s;
        const minX = Math.min(prevX, nose.x, leadAheadX);
        const maxX = Math.max(prevX, nose.x, leadAheadX);
        const bStart = Math.max(0, Math.floor((minX - meltR) / BIN_PX));
        const bEnd = Math.min(len - 1, Math.ceil((maxX + meltR) / BIN_PX));
        for (let b = bStart; b <= bEnd; b++) {
          const bx = b * BIN_PX;
          const effDx = bx >= minX && bx <= maxX ? 0 : Math.min(Math.abs(bx - minX), Math.abs(bx - maxX));
          if (effDx >= meltR) continue;
          const plowBottomY = nose.y + 8 * s + Math.sqrt(Math.max(0, meltR * meltR - effDx * effDx)) * 0.85;
          const targetH = Math.max(0, this._h - plowBottomY);
          const curH = this._bottomBins[b];
          if (curH > targetH + 0.4) {
            const excess = curH - targetH;
            const cut = Math.min(excess, Math.max(32, excess * 0.85));
            this._bottomBins[b] = curH - cut;
            didMelt = true;
            if (excess > 16 && Math.random() < 0.14 && this._chunks.length < MAX_CHUNKS) {
              this._chunks.push({
                x: bx,
                y: this._h - curH + Math.random() * Math.min(excess, 56),
                r: 1.8 + Math.random() * 2.4,
                vx: -sf.dir * (0.6 + Math.random() * 1.4) + this._windCurrent * 0.12,
                vy: -0.9 - Math.random() * 1.3,
                alpha: 0.86,
                originEl: null
              });
            }
          }
        }
        if (didMelt) {
          emitNoseSteam(nose.x + sf.dir * 16 * s, nose.y, 3);
        }
      } else if (mode === "tunnel") {
        const spanDist = Math.hypot(nose.x - prevX, nose.y - prevY);
        const steps = Math.max(1, Math.min(20, Math.ceil(spanDist / 10)));
        const maxBottomH = this._maxBottomHeight();
        for (let st = 1; st <= steps; st++) {
          const t = st / steps;
          const px = prevX + (nose.x - prevX) * t;
          const py = prevY + (nose.y - prevY) * t;
          if (px < -12 || px > this._w + 12) continue;
          const bIdx = Math.max(0, Math.min(len - 1, Math.round(px / BIN_PX)));
          const snowTopY = this._h - this._bottomBins[bIdx];
          if (snowTopY < py - boreR * 0.32) {
            const last = this._rudolphTunnels[this._rudolphTunnels.length - 1];
            if (!last || Math.hypot(px - last.x, py - last.y) >= 9) {
              if (this._rudolphTunnels.length >= 220) this._rudolphTunnels.shift();
              this._rudolphTunnels.push({
                x: px,
                y: py + 6 * s,
                r: boreR,
                maxR: boreR,
                scale: s,
                dir: sf.dir,
                collapsing: false,
                settleLeft: boreR * 0.52,
                glow: 1
              });
            }
            didMelt = true;
          } else if (snowTopY < py + boreR) {
            depositBottom(this._bottomBins, px / BIN_PX, 2.2, maxBottomH, 0.45);
            if (Math.random() < 0.28 && this._chunks.length < MAX_CHUNKS) {
              this._chunks.push({
                x: px + (-8 + Math.random() * 16),
                y: snowTopY - 2,
                r: 1.8 + Math.random() * 2.2,
                vx: -sf.dir * (0.5 + Math.random() * 1.1) + (-0.6 + Math.random() * 1.2),
                vy: -1.8 - Math.random() * 1.6,
                alpha: 0.9,
                originEl: null
              });
            }
            didMelt = true;
          }
        }
        if (didMelt) {
          emitNoseSteam(nose.x, nose.y, 1);
        }
      }
    }
    sf.meltingNow = didMelt ? Math.min(1, (sf.meltingNow || 0) + 0.25) : Math.max(0, (sf.meltingNow || 0) - 0.08);
  }
  _stepRudolphTunnels(sf) {
    if (this._rudolphTunnels.length === 0) return;
    const tailX = sf && !sf.done ? getSleighTailX(sf) : null;
    const len = this._bottomBins.length;
    for (let i = this._rudolphTunnels.length - 1; i >= 0; i--) {
      const seg = this._rudolphTunnels[i];
      if (seg.glow > 0) seg.glow = Math.max(0, seg.glow - 0.025);
      if (!seg.collapsing) {
        const trailLag = 115 * (seg.scale || 1);
        if (tailX === null || seg.dir === 1 && tailX > seg.x + trailLag || seg.dir === -1 && tailX < seg.x - trailLag) {
          seg.collapsing = true;
        }
      }
      if (len > 1) {
        const midB = Math.max(0, Math.min(len - 1, Math.round(seg.x / BIN_PX)));
        const curSnowTopY = this._h - this._bottomBins[midB];
        if (curSnowTopY >= seg.y + seg.r * 0.55) {
          this._rudolphTunnels.splice(i, 1);
          continue;
        }
        if (seg.collapsing) {
          const shrink = 0.36 + (1 - seg.r / Math.max(1, seg.maxR)) * 0.26;
          seg.r -= shrink;
          seg.y += shrink * 0.56;
          if (seg.r > 4 && Math.random() < 0.52 && this._chunks.length < MAX_CHUNKS) {
            this._chunks.push({
              x: seg.x + (-0.6 + Math.random() * 1.2) * seg.maxR,
              y: seg.y - seg.r + 1,
              r: 2 + Math.random() * 2.2,
              vx: this._windCurrent * 0.08 + (-0.4 + Math.random() * 0.8),
              vy: 0.8 + Math.random() * 1.6,
              alpha: 0.94,
              originEl: null,
              tunnel: true,
              floorLimitY: seg.y + seg.r + 2
            });
          }
          if (seg.settleLeft > 0) {
            const drop = Math.min(seg.settleLeft, shrink * 0.55);
            seg.settleLeft -= drop;
            const spanBins = Math.max(2, Math.round(seg.maxR / BIN_PX));
            for (let k = -spanBins; k <= spanBins; k++) {
              const idx = midB + k;
              if (idx < 0 || idx >= len) continue;
              const weight = Math.cos(k / (spanBins + 1) * Math.PI * 0.5);
              this._bottomBins[idx] = Math.max(0, this._bottomBins[idx] - drop * weight * 0.28);
            }
          }
          if (seg.r <= 1.5) {
            this._rudolphTunnels.splice(i, 1);
          }
        }
      } else {
        this._rudolphTunnels.splice(i, 1);
      }
    }
  }
  _emitLandingPuff(x, y) {
    for (let p = 0; p < 5 && this._santaDust.length < 280; p++) {
      this._santaDust.push({
        x: x + (-4 + Math.random() * 8),
        y: y - 2,
        vx: -1.4 + Math.random() * 2.8,
        vy: -0.9 - Math.random() * 1.3,
        r: 1.3 + Math.random() * 1.5,
        alpha: 0.85,
        warm: p % 2 === 0,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }
  _tick(nowMs) {
    if (!this.active || document.hidden || !this._connected) {
      this._rafId = null;
      return;
    }
    if (typeof nowMs === "number" && this._lastTickTime > 0) {
      const dt = nowMs - this._lastTickTime;
      if (dt > 2 && dt < 250) {
        this._fps += (1e3 / dt - this._fps) * 0.12;
        this._activeMs += dt;
      }
    } else {
      this._activeMs += 16.67;
    }
    this._lastTickTime = typeof nowMs === "number" ? nowMs : 0;
    this._frameCounter++;
    if (this._frameCounter % 12 === 0) {
      this.refresh();
    }
    this._updateWeather();
    if (this._frameCounter % 15 === 0) {
      this._checkAvalanches();
    }
    const scrollKick = this._scrollImpulse;
    this._scrollImpulse *= 0.85;
    if (Math.abs(this._scrollImpulse) < 0.04) this._scrollImpulse = 0;
    const isDark = this._isDark;
    const maxBottomH = this._maxBottomHeight();
    const thawMode = this._thawMode;
    const iciclesOn = this._iciclesEnabled;
    const chimneysOn = this._chimneysEnabled;
    this._parallax.stepAndDraw(
      this._parallaxEnabled,
      this._windCurrent,
      scrollKick,
      isDark,
      this._mouseX
    );
    this._ensureWebGL();
    const webglActive = this._webgl.stepAndDraw(
      this._webglRequested,
      this._currentMode,
      this._windCurrent,
      this._mouseX,
      this._mouseY,
      isDark
    );
    if (this._cornicesEnabled || this._crustEnabled) {
      stepSurfaceCornicesAndCrust(
        this._visibleSurfaces,
        this._windCurrent,
        this._cornicesEnabled,
        this._crustEnabled,
        thawMode,
        this._chunks,
        MAX_CHUNKS
      );
    }
    if (iciclesOn || thawMode !== "off" || this._iceShards.length > 0 || this._iceDrips.length > 0 || this._thawSteam.length > 0) {
      stepIceAndThaw({
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        viewportW: this._w,
        viewportH: this._h,
        iciclesOn,
        thawMode,
        mouseX: this._mouseX,
        mouseY: this._mouseY,
        shards: this._iceShards,
        drips: this._iceDrips,
        steam: this._thawSteam,
        onSnapSound: (normX) => {
          this._stats.iciclesShattered++;
          this._audio.playChime(normX * 2 - 1, true);
          triggerMicroHaptic(this._hapticsEnabled, 8);
        }
      });
    }
    if (!this._santaFlight && this._santaMode !== "off" && this._frameCounter >= this._nextSantaFrame) {
      const openSkyH = this._h - this._maxFloorSnowHeight();
      if (this._santaDefrost === "off" && openSkyH < 96) {
        this._nextSantaFrame = this._frameCounter + 120;
      } else {
        this.flySanta();
      }
    }
    if (this._santaFlight) {
      const sf = this._santaFlight;
      const stillFlying = stepSantaFlight(
        sf,
        this._santaDust,
        280,
        Math.random,
        this._santaGifts,
        MAX_GIFTS
      );
      if (!stillFlying) {
        this._santaFlight = null;
        this._scheduleNextSanta(false);
      } else {
        if (sf.defrost && sf.defrost !== "off") {
          this._stepRudolphDefrost(sf);
        }
        if (chimneysOn && this._chimneys.chimneys.length > 0 && normalizeGiftMode(this.getAttribute("santa-gifts") ?? "normal") !== "off") {
          if (!sf._chimneyDrops) sf._chimneyDrops = /* @__PURE__ */ new Set();
          const sackX = sf.x - sf.dir * 22 * sf.scale;
          const hitTol = Math.max(10, Math.abs(sf.vx) * 0.85);
          for (let ci = 0; ci < this._chimneys.chimneys.length; ci++) {
            const ch = this._chimneys.chimneys[ci];
            const key = ch.el || ci;
            if (!sf._chimneyDrops.has(key) && Math.abs(sackX - ch.x) <= hitTol) {
              sf._chimneyDrops.add(key);
              const gScale = sf.scale * (this._isMobileViewport ? 1.28 : 1);
              this._pushGift(
                createGiftObject(ch.x, Math.max(14, sf.y), 0, 1.6, gScale)
              );
            }
          }
        }
        if (this._avalanchesEnabled && (sf.speedMult >= 5 || this._frameCounter % 8 === 0)) {
          const segMinX = Math.min(sf.prevX ?? sf.x, sf.x) - 36;
          const segMaxX = Math.max(sf.prevX ?? sf.x, sf.x) + 36;
          const reachY = (sf.speedMult >= 10 ? 105 : 56) * sf.scale;
          for (let s = 0; s < this._visibleSurfaces.length; s++) {
            const surf = this._visibleSurfaces[s];
            if (this._frameCounter < surf.cooldownUntil) continue;
            if (segMaxX >= surf.left && segMinX <= surf.right && sf.y >= surf.top - reachY && sf.y <= surf.top + 18) {
              const thresh = sf.speedMult >= 10 ? 0.35 : 0.58;
              if (this._surfaceMaxSnow(surf) > surf.maxH * thresh) {
                const mid = Math.round((surf.minBin + surf.maxBin) * 0.5);
                this._runAvalancheOnSurface(surf, mid);
              }
            }
          }
        }
      }
    }
    if (this._rudolphTunnels.length > 0) {
      this._stepRudolphTunnels(this._santaFlight);
    }
    if (this._santaDust.length > 0) {
      stepSantaDust(this._santaDust, this._windCurrent);
    }
    const stickyBlockers = this._collectStickyBlockers();
    if (this._santaGifts.length > 0) {
      this._stepGifts(maxBottomH, stickyBlockers);
    }
    this._birds.step(
      this._birdsEnabled,
      this._visibleSurfaces,
      this._w,
      this._h,
      this._mouseX,
      this._mouseY,
      this._santaFlight,
      this._chunks,
      (normX) => {
        this._stats.birdsSpooked++;
        this._audio.playBirdChirp(normX * 2 - 1);
      },
      this._floorEnabled ? this._bottomBins : null
    );
    if (chimneysOn || this._chimneys.smoke.length > 0) {
      this._chimneys.step(chimneysOn, this._windCurrent, this._frameCounter);
    }
    if (this._snowballs.packing || this._snowballs.balls.length > 0 || this._snowballs.splats.length > 0) {
      const shardsBefore = this._iceShards.length;
      this._snowballs.step({
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        viewportW: this._w,
        viewportH: this._h,
        windCurrent: this._windCurrent,
        chunks: this._chunks,
        shards: this._iceShards,
        santaFlight: this._santaFlight,
        onSantaHit: (bx, by) => {
          this._stats.santaHits++;
          this.dropGift({ x: bx, y: by, count: 2 });
          this._audio.playChime(bx / Math.max(1, this._w) * 2 - 1, false);
        },
        onSplatter: (bx, by) => {
          this._audio.playCrunch(bx / Math.max(1, this._w) * 2 - 1, 1.3);
          triggerMicroHaptic(this._hapticsEnabled, 12);
          if (this._birdsEnabled && this._birds.birds.length > 0) {
            this._birds.startleNear(
              bx,
              by,
              155,
              this._visibleSurfaces,
              this._w,
              this._h,
              this._chunks,
              (normX) => {
                this._stats.birdsSpooked++;
                this._audio.playBirdChirp(normX * 2 - 1);
              },
              this._floorEnabled ? this._bottomBins : null
            );
          }
        }
      });
      if (this._iceShards.length > shardsBefore) {
        this._stats.iciclesShattered += Math.max(
          1,
          Math.round((this._iceShards.length - shardsBefore) / 3)
        );
      }
    }
    if (this._audioEnabled) {
      this._audio.stepAmbient(this._windCurrent, this._santaFlight, this._w);
    }
    if (this._frameCounter % 2 === 0 && this._floorEnabled && this._bottomBins.length > 2) {
      for (let rp = 0; rp < 3; rp++) {
        relaxRange(this._bottomBins, 0, this._bottomBins.length - 1, maxBottomH);
      }
    }
    if (this._frameCounter % 10 === 0 && this._floorEnabled) {
      for (let cb = 0; cb < this._bottomBins.length; cb++) {
        if (this._bottomBins[cb] > maxBottomH) {
          this._bottomBins[cb] = maxBottomH + (this._bottomBins[cb] - maxBottomH) * 0.84;
        } else if (!this._buryEnabled && this._bottomBins[cb] > 42) {
          this._bottomBins[cb] *= 0.992;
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
    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._w, this._h);
    const interactive = this._interactiveEnabled;
    const floorOn = this._floorEnabled;
    const sfActive = this._santaFlight;
    const palette = computeAlmanacPalette(isDark, this._almanacEnabled);
    const pushStickyMask = () => {
      if (stickyBlockers.length === 0) return false;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this._w, this._h);
      for (let sb = 0; sb < stickyBlockers.length; sb++) {
        const b = stickyBlockers[sb];
        ctx.rect(b.left, b.top, b.width, Math.max(0, b.bottom - b.top));
      }
      ctx.clip("evenodd");
      return true;
    };
    if (this._auroraEnabled) {
      drawAuroraAndDiamondDust(ctx, this._w, this._h, this._frameCounter, isDark);
    }
    if (chimneysOn || this._chimneys.smoke.length > 0) {
      const masked = pushStickyMask();
      this._chimneys.draw(ctx, chimneysOn, isDark);
      if (masked) ctx.restore();
    }
    if (this._lightsEnabled && (this._domLights.length > 0 || sfActive)) {
      drawVolumetricLights(ctx, this._domLights, sfActive, isDark);
    }
    const santaOverFloor = Boolean(sfActive && sfActive.drawOverFloor);
    if (!santaOverFloor) {
      if (this._santaDust.length > 0) {
        drawSantaDust(ctx, this._santaDust, isDark);
      }
      if (sfActive) {
        drawSantaFlight(ctx, sfActive, isDark);
      }
    }
    for (let i = 0; i < this._flakes.length; i++) {
      const f = this._flakes[i];
      if (!f.active) continue;
      f.phase += 0.014 * cfg.speedMult;
      f.y += f.vy * cfg.speedMult - scrollKick * (f.fg ? 0.42 : 0.24);
      f.x += f.vx + this._windCurrent * f.windSens + Math.sin(f.phase) * 0.35 + (scrollKick !== 0 ? Math.sin(f.phase * 2.2) * Math.abs(scrollKick) * 0.07 : 0);
      if (sfActive) {
        const relX = (f.x - sfActive.x) * sfActive.dir;
        const relY = f.y - sfActive.y;
        const spanFwd = (62 + sfActive.reindeer * 32) * sfActive.scale;
        const spanBack = ((sfActive.elves >= 3 ? 96 : 48) + Math.abs(sfActive.vx) * 2.2) * sfActive.scale;
        const wakeH = (34 + Math.min(72, sfActive.speedMult * 4.2)) * sfActive.scale;
        if (relX > -spanBack && relX < spanFwd && Math.abs(relY) < wakeH) {
          const falloff = 1 - Math.abs(relY) / wakeH;
          f.x += sfActive.vx * (0.36 + Math.min(0.45, sfActive.speedMult * 0.03)) * falloff;
          const pushY = 1.15 + Math.min(5.5, sfActive.speedMult * 0.32);
          f.y += (relY < 0 ? -pushY : pushY) * falloff;
        }
      }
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
          this._stats.flakesLanded++;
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
            if (isOccludedBySticky(f.x, baseY, surf, stickyBlockers)) continue;
            const topSurfaceY = baseY - surf.bins[bIdx];
            if (f.y >= topSurfaceY - f.r && f.y <= baseY + 4.5) {
              depositOnSurface(surf, localBin, f.r * 0.88, cfg.depositMult, BIN_PX);
              this._stats.flakesLanded++;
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
        f.kind = pickFlakeKind(this._flakeStyle, f.r);
        this._spawnFlakeCoords(f, false);
      }
      f.rot += f.spin + this._windCurrent * 5e-3;
      const sprite = this._flakeAtlas && f.kind !== "dot" ? this._flakeAtlas[f.kind] : null;
      if (sprite) {
        const halfSz = f.kind === "soft" ? Math.max(3.2, f.r * 2.2) : Math.max(5.6, f.r * 3.25);
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.translate(f.x, f.y);
        if (f.kind !== "soft") ctx.rotate(f.rot);
        ctx.drawImage(sprite, -halfSz, -halfSz, halfSz * 2, halfSz * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? `rgba(232, 240, 248, ${f.alpha.toFixed(2)})` : `rgba(112, 152, 192, ${(f.alpha * 0.92).toFixed(2)})`;
        ctx.fill();
      }
    }
    const tunnelChunks = [];
    for (let k = this._chunks.length - 1; k >= 0; k--) {
      const ch = this._chunks[k];
      ch.vy = Math.min(5.6, ch.vy + (ch.tunnel ? 0.115 : 0.095));
      ch.vx = ch.vx * 0.992 + this._windCurrent * 0.012;
      ch.x += ch.vx;
      ch.y += ch.vy;
      ch.alpha -= ch.tunnel ? 0.012 : 3e-3;
      if (ch.tunnel) {
        if (ch.alpha <= 0.06 || ch.y >= (ch.floorLimitY || this._h) || ch.x < 0 || ch.x > this._w) {
          this._chunks.splice(k, 1);
        } else {
          tunnelChunks.push(ch);
        }
        continue;
      }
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
        if (isOccludedBySticky(ch.x, cBase, cSurf, stickyBlockers)) continue;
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
    const nonStickySurfaces = [];
    const stickySurfaces = [];
    for (let d = 0; d < this._visibleSurfaces.length; d++) {
      const vs = this._visibleSurfaces[d];
      if (vs.isSticky) stickySurfaces.push(vs);
      else nonStickySurfaces.push(vs);
    }
    const maskedCards = pushStickyMask();
    if (this._santaGifts.length > 0) {
      const nonStickyCardGifts = this._santaGifts.filter(
        (g) => g.landed && g.surfaceEl && !g.isSticky
      );
      if (nonStickyCardGifts.length > 0) {
        drawSantaGifts(ctx, nonStickyCardGifts, isDark);
      }
    }
    for (let d = 0; d < nonStickySurfaces.length; d++) {
      const vs = nonStickySurfaces[d];
      if (vs.top > -48 && vs.top < this._h + 24) {
        this._drawSurfaceDrift(vs, isDark, palette);
      }
    }
    if (iciclesOn || this._iceShards.length > 0 || this._iceDrips.length > 0) {
      drawIceAndSteam(
        ctx,
        nonStickySurfaces,
        this._iceShards,
        this._iceDrips,
        [],
        iciclesOn,
        isDark
      );
    }
    if (this._birds.birds.length > 0) {
      this._birds.draw(ctx);
    }
    if (maskedCards) ctx.restore();
    if (this._santaGifts.length > 0) {
      const stickyCardGifts = this._santaGifts.filter(
        (g) => g.landed && g.surfaceEl && g.isSticky
      );
      if (stickyCardGifts.length > 0) {
        drawSantaGifts(ctx, stickyCardGifts, isDark);
      }
    }
    for (let d = 0; d < stickySurfaces.length; d++) {
      const vs = stickySurfaces[d];
      if (vs.top > -48 && vs.top < this._h + 24) {
        this._drawSurfaceDrift(vs, isDark, palette);
      }
    }
    if (iciclesOn && stickySurfaces.length > 0) {
      drawIceAndSteam(ctx, stickySurfaces, [], [], [], iciclesOn, isDark);
    }
    if (this._santaGifts.length > 0) {
      const floorGifts = this._santaGifts.filter((g) => g.landed && !g.surfaceEl);
      if (floorGifts.length > 0) {
        drawSantaGifts(ctx, floorGifts, isDark);
      }
    }
    this._drawBottomDrift(maxBottomH, isDark, palette);
    if (tunnelChunks.length > 0) {
      for (let tc = 0; tc < tunnelChunks.length; tc++) {
        const ch = tunnelChunks[tc];
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? `rgba(238, 246, 255, ${ch.alpha.toFixed(2)})` : `rgba(128, 166, 204, ${ch.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }
    if (santaOverFloor) {
      if (this._santaDust.length > 0) {
        drawSantaDust(ctx, this._santaDust, isDark);
      }
      if (sfActive) {
        drawSantaFlight(ctx, sfActive, isDark);
      }
    }
    if (this._thawSteam.length > 0) {
      drawIceAndSteam(ctx, [], [], [], this._thawSteam, false, isDark);
    }
    if (this._santaGifts.length > 0) {
      const airborneGifts = this._santaGifts.filter((g) => !g.landed);
      if (airborneGifts.length > 0) {
        drawSantaGifts(ctx, airborneGifts, isDark);
      }
    }
    if (this._snowballs.packing || this._snowballs.balls.length > 0 || this._snowballs.splats.length > 0) {
      this._snowballs.draw(ctx, isDark);
    }
    this._frost.stepAndDraw(
      ctx,
      this._w,
      this._h,
      this._frostEnabled,
      isDark,
      thawMode !== "off"
    );
    if (this._xrayEnabled) {
      drawPhysicsXRay(ctx, {
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        w: this._w,
        h: this._h,
        fps: this._fps,
        activeFlakes: activeNow + (webglActive ? this._webgl.count : 0),
        webglActive,
        windCurrent: this._windCurrent,
        mode: this._currentMode,
        flakeStyle: this._flakeStyle
      });
    }
    this._rafId = requestAnimationFrame(this._tickBound);
  }
  _handleScroll() {
    if (!this.active) return;
    const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const dy = curY - this._lastScrollY;
    this._lastScrollY = curY;
    if (dy !== 0) {
      if (this._scrollPhysicsEnabled) {
        this._scrollImpulse = Math.max(-18, Math.min(18, this._scrollImpulse + dy * 0.32));
      }
      let stickyRectCache = null;
      let stickyDeltas = null;
      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        const surf = this._visibleSurfaces[i];
        let liveRect = null;
        if (surf.isSticky && surf.el && typeof surf.el.getBoundingClientRect === "function") {
          if (!stickyRectCache) stickyRectCache = /* @__PURE__ */ new Map();
          liveRect = stickyRectCache.get(surf.el);
          if (!liveRect) {
            liveRect = surf.el.getBoundingClientRect();
            stickyRectCache.set(surf.el, liveRect);
          }
        }
        const moveDy = applyScrollToSurface(surf, dy, liveRect);
        if (surf.isSticky && surf.el) {
          if (!stickyDeltas) stickyDeltas = /* @__PURE__ */ new Map();
          stickyDeltas.set(surf.el, moveDy);
        }
        if (moveDy !== 0 && this._scrollPhysicsEnabled && this._avalanchesEnabled && Math.abs(moveDy) > 34 && this._frameCounter >= surf.cooldownUntil && this._surfaceMaxSnow(surf) > surf.maxH * 0.72) {
          const mid = Math.round((surf.minBin + surf.maxBin) * 0.5);
          this._runAvalancheOnSurface(surf, mid);
        }
      }
      if (this._chimneys.chimneys.length > 0) {
        for (let c = 0; c < this._chimneys.chimneys.length; c++) {
          const ch = this._chimneys.chimneys[c];
          if (ch.el && stickyDeltas && stickyDeltas.has(ch.el)) {
            ch.y -= stickyDeltas.get(ch.el);
          } else {
            ch.y -= dy;
          }
        }
      }
      for (let g = 0; g < this._santaGifts.length; g++) {
        const gift = this._santaGifts[g];
        if (!gift.landed) continue;
        if (gift.isSticky) {
          if (gift.surfaceEl && stickyDeltas && stickyDeltas.has(gift.surfaceEl)) {
            gift.y -= stickyDeltas.get(gift.surfaceEl);
          }
        } else {
          gift.y -= dy;
        }
      }
      if (this._snowballs.splats.length > 0) {
        this._snowballs.shiftOnScroll(dy, stickyDeltas);
      }
      for (let c = 0; c < this._controlRects.length; c++) {
        const cr = this._controlRects[c];
        if (!cr.isFixed) {
          cr.top -= dy;
          cr.bottom -= dy;
        }
      }
    }
  }
  _handlePointerDown(e) {
    this._mouseX = e.clientX;
    this._mouseY = e.clientY;
    if (this.active && this._audioEnabled) this._audio.unlock();
    if (this.active && this._birdsEnabled && this._birds.birds.length > 0) {
      this._birds.startleNear(
        e.clientX,
        e.clientY,
        142,
        this._visibleSurfaces,
        this._w,
        this._h,
        this._chunks,
        (normX) => {
          this._stats.birdsSpooked++;
          this._audio.playBirdChirp(normX * 2 - 1);
        }
      );
    }
    if (this._gyroEnabled && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().catch(() => {
      });
    }
    if (!this.active) return;
    if (e.button !== void 0 && e.button !== 0) return;
    if (e.target === this) return;
    if (this._radial && this._radial.isOpen) return;
    const isTouch = e.pointerType === "touch" || e.pointerType === "pen" || this._isMobileViewport;
    const onControl = Boolean(
      this._matchToggleTarget(e.target) || e.target && typeof e.target.closest === "function" && e.target.closest("[data-snow-drift-wheel]")
    );
    if (!onControl && this._tryPopGiftAt(e.clientX, e.clientY, true, isTouch)) {
      this._lastGiftTap = { t: Date.now(), x: e.clientX, y: e.clientY };
      return;
    }
    if (!this._snowballsEnabled) return;
    const packed = this._snowballs.tryStartPack(
      e.clientX,
      e.clientY,
      e.target,
      Boolean(e.altKey),
      this._visibleSurfaces,
      this._bottomBins,
      this._h
    );
    if (packed) {
      this._audio.playCrunch(e.clientX / Math.max(1, this._w) * 2 - 1, 1.1);
      triggerMicroHaptic(this._hapticsEnabled, 10);
    }
  }
  _ensureWebGL() {
    if (!this.active || !this._webglRequested || this._webgl.canvas) return false;
    this._webgl.mount(this._shadow, this._canvas);
    if (this._w > 0) this._webgl.resize(this._w, this._h);
    return true;
  }
  _releaseSnowballDragLock() {
    if (this._snowballDragLock && typeof document !== "undefined") {
      document.documentElement.style.userSelect = "";
      document.documentElement.style.webkitUserSelect = "";
      this._snowballDragLock = false;
    }
  }
  _cancelSnowballPack() {
    this._releaseSnowballDragLock();
    this._snowballs.cancelPack();
  }
  _handlePointerUp() {
    this._releaseSnowballDragLock();
    if (!this._snowballs.packing) return;
    const thrown = this._snowballs.releasePack(this._w, this._h, this._bottomBins);
    if (thrown) {
      this._stats.snowballsThrown++;
      this._audio.playCrunch(thrown.x / Math.max(1, this._w) * 2 - 1, 0.85);
      triggerMicroHaptic(this._hapticsEnabled, 9);
    }
  }
  _handlePointerMove(e) {
    const prevX = this._mouseX;
    this._mouseX = e.clientX;
    this._mouseY = e.clientY;
    if (!this.active) return;
    if (this._snowballs.packing) {
      const dragged = this._snowballs.movePack(e.clientX, e.clientY);
      if (dragged && typeof document !== "undefined") {
        if (!this._snowballDragLock) {
          document.documentElement.style.userSelect = "none";
          document.documentElement.style.webkitUserSelect = "none";
          this._snowballDragLock = true;
        }
        if (typeof window.getSelection === "function") {
          const sel = window.getSelection();
          if (sel && sel.removeAllRanges) sel.removeAllRanges();
        }
      }
    }
    if (this._frostEnabled) {
      this._frost.wipeAt(e.clientX, e.clientY, this._w, this._h);
    }
    if (this._birdsEnabled && this._birds.birds.length > 0) {
      this._birds.startleNear(
        e.clientX,
        e.clientY,
        142,
        this._visibleSurfaces,
        this._w,
        this._h,
        this._chunks,
        (normX) => {
          this._stats.birdsSpooked++;
          this._audio.playBirdChirp(normX * 2 - 1);
        }
      );
    }
    const isTouch = e.pointerType === "touch" || e.pointerType === "pen" || this._isMobileViewport;
    if (this._interactiveEnabled && !(this._radial && this._radial.isOpen) && !(this._snowballs.packing && this._snowballs.dragged)) {
      this._tryPopGiftAt(e.clientX, e.clientY, false, isTouch);
    }
    if (!this._interactiveEnabled || this._snowballs.packing) return;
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
        this._audio.playCrunch(this._mouseX / Math.max(1, this._w) * 2 - 1, 0.7);
        triggerMicroHaptic(this._hapticsEnabled, 6);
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
        this._audio.playCrunch(this._mouseX / Math.max(1, this._w) * 2 - 1, 0.7);
        triggerMicroHaptic(this._hapticsEnabled, 6);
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
    const docEl = document.documentElement;
    let w = window.innerWidth || docEl && docEl.clientWidth || 1280;
    let h = window.innerHeight || docEl && docEl.clientHeight || 720;
    const vv = window.visualViewport;
    if (vv && (!vv.scale || Math.abs(vv.scale - 1) < 0.05)) {
      if (vv.width > 0) w = Math.min(w, Math.round(vv.width));
      if (vv.height > 0) h = Math.min(h, Math.round(vv.height));
    }
    this._w = w;
    this._h = h;
    this._canvas.width = Math.floor(this._w * dpr);
    this._canvas.height = Math.floor(this._h * dpr);
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._bottomBins = ensureBinsArray(this._bottomBins, this._w, BIN_PX);
    this._ensurePool(true);
    if (this._parallaxEnabled) this._parallax.resize(this._w, this._h);
    if (this._webglRequested && !this._ensureWebGL()) {
      this._webgl.resize(this._w, this._h);
    }
    if (this._frostEnabled) this._frost.rebuild(this._w, this._h, this._isDark);
    this.refresh();
    if (this._radial && this._radial.isOpen) {
      this._radial.reposition(true);
    }
  }
  _handleVisibility() {
    if (document.hidden) {
      this.flushTelemetry();
      this._savePersistSnapshot();
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    } else if (!document.hidden && this.active && this._rafId === null) {
      this.refresh();
      this._rafId = requestAnimationFrame(this._tickBound);
    }
  }
  _handlePageHide() {
    this.flushTelemetry();
    this._savePersistSnapshot();
  }
  _savePersistSnapshot() {
    const ss = this._persistEnabled ? safeStorage("sessionStorage") : null;
    if (!ss) return;
    try {
      const activeFlakes = [];
      for (let i = 0; i < this._flakes.length && activeFlakes.length < 64; i++) {
        const f = this._flakes[i];
        if (f.active) {
          activeFlakes.push([
            Math.round(f.x),
            Math.round(f.y),
            Math.round(f.r * 10) / 10
          ]);
        }
      }
      const payload = {
        ts: Date.now(),
        w: this._w,
        mode: this._currentMode,
        bins: Array.from(this._bottomBins, (v) => Math.round(v * 10) / 10),
        flakes: activeFlakes
      };
      ss.setItem(PERSIST_SESSION_KEY, JSON.stringify(payload));
    } catch (_) {
    }
  }
  _restorePersistSnapshot() {
    if (!this._persistEnabled || this._didRestorePersist) {
      return;
    }
    const ss = safeStorage("sessionStorage");
    if (!ss) return;
    this._didRestorePersist = true;
    try {
      const raw = ss.getItem(PERSIST_SESSION_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!snap || Date.now() - (snap.ts || 0) > 18e4) return;
      if (Array.isArray(snap.bins) && snap.bins.length > 1 && this._bottomBins.length > 1) {
        const ratio = snap.bins.length / this._bottomBins.length;
        for (let i = 0; i < this._bottomBins.length; i++) {
          const srcIdx = Math.min(snap.bins.length - 1, Math.floor(i * ratio));
          this._bottomBins[i] = Number(snap.bins[srcIdx]) || 0;
        }
        this._enforceFloorCeiling();
      }
      if (Array.isArray(snap.flakes)) {
        for (let i = 0; i < snap.flakes.length && i < this._flakes.length; i++) {
          const item = snap.flakes[i];
          if (Array.isArray(item) && item.length >= 2) {
            this._flakes[i].active = true;
            this._flakes[i].x = Number(item[0]) || 0;
            this._flakes[i].y = Number(item[1]) || 0;
          }
        }
      }
    } catch (_) {
    }
  }
  _syncGyroListeners() {
    if (typeof window === "undefined") return;
    const want = this._connected && this._gyroEnabled;
    if (want && !this._gyroActive) {
      window.addEventListener("deviceorientation", this._onDeviceOrientation, { passive: true });
      window.addEventListener("devicemotion", this._onDeviceMotion, { passive: true });
      this._gyroActive = true;
    } else if (!want && this._gyroActive) {
      window.removeEventListener("deviceorientation", this._onDeviceOrientation);
      window.removeEventListener("devicemotion", this._onDeviceMotion);
      this._gyroActive = false;
    }
  }
  _handleDeviceOrientation(e) {
    if (!this.active || !this._gyroEnabled || typeof e.gamma !== "number") return;
    const clamped = Math.max(-45, Math.min(45, e.gamma));
    this._windTarget = clamped / 16 * this._windMultiplier;
  }
  _handleDeviceMotion(e) {
    if (!this.active || !this._gyroEnabled || !e.accelerationIncludingGravity) return;
    const acc = e.accelerationIncludingGravity;
    const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
    if (mag > 23.5) {
      const now = Date.now();
      if (now - this._lastShakeAt < 1e3) return;
      this._lastShakeAt = now;
      const n = this.triggerAvalanche("all");
      if (n > 0) triggerMicroHaptic(this._hapticsEnabled, 18);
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
