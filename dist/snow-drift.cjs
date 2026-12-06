/*! @wojcieh/snow-drift v1.2.1 | MIT License | (c) 2026 Wojciech Marusiak (https://www.wojcieh.net) */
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
  SnowDriftElement: () => SnowDriftElement,
  classifySurfaceShape: () => classifySurfaceShape,
  defineSnowDrift: () => defineSnowDrift,
  parseBorderRadiusPx: () => parseBorderRadiusPx,
  parseFloorHeightCap: () => parseFloorHeightCap,
  parseSantaInterval: () => parseSantaInterval,
  parseSantaSpeed: () => parseSantaSpeed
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
  if (SANTA_SPEED_PRESETS[clean] !== void 0) {
    return SANTA_SPEED_PRESETS[clean];
  }
  const n = parseFloat(clean);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.2, Math.min(25, n));
}
function parseSantaInterval(val, fallback = 24) {
  if (val === null || val === void 0 || val === "") return fallback;
  const clean = String(val).trim().toLowerCase();
  if (SANTA_INTERVAL_PRESETS[clean] !== void 0) {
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
  const minY = Math.max(68, viewportH * 0.11);
  const maxY = Math.max(minY + 40, Math.min(viewportH * 0.46, viewportH - 180));
  const baseY = minY + rng() * (maxY - minY);
  const waveAmp = (16 + rng() * 24) * scale;
  const waveFreq = 32e-4 + rng() * 18e-4;
  const wavePhase = rng() * Math.PI * 2;
  const climbSlope = -0.06 + rng() * 0.12;
  const baseSpeed = 2.55 + rng() * 0.65;
  const giftMode = normalizeGiftMode(opts.gifts);
  const dropXs = [];
  if (giftMode !== "off") {
    const count = giftMode === "rain" ? 8 + Math.floor(rng() * 4) : giftMode === "rare" ? 1 : 3;
    const usableW = Math.max(120, viewportW - 140);
    for (let i = 0; i < count; i++) {
      const slotStart = 70 + usableW * i / count;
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
    dropXs,
    nextDropIdx: 0,
    message: opts.message !== void 0 ? String(opts.message) : "",
    done: false
  };
}
function createGiftObject(x, y, vx, vy, scale = 1, rng = Math.random) {
  const pal = GIFT_PALETTES[Math.floor(rng() * GIFT_PALETTES.length)];
  const size = (13.5 + rng() * 4.5) * Math.max(0.85, Math.min(1.4, scale));
  return {
    x,
    y,
    vx,
    vy,
    size,
    rot: -0.25 + rng() * 0.5,
    vrot: -0.045 + rng() * 0.09,
    swayPhase: rng() * Math.PI * 2,
    palette: pal,
    landed: false,
    surfaceEl: null,
    isSticky: false,
    localXOffset: 0,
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
  const distTraveled = (flight.x - flight.startX) * flight.dir;
  const ampDamp = flight.speedMult >= 5 ? 0.38 : 1;
  flight.y = flight.baseY + Math.sin(distTraveled * flight.waveFreq + flight.wavePhase) * flight.waveAmp * ampDamp + distTraveled * flight.climbSlope * 0.14 * ampDamp;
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
        const clampedX = Math.max(24, Math.min((flight.viewportW || 1280) - 24, sackX));
        const sackY = Math.max(16, flight.y - 12 * flight.scale);
        const tossVx = Math.max(-3.5, Math.min(3.5, flight.vx * 0.18)) + (-0.8 + rng() * 1.6);
        const tossVy = -2.1 - rng() * 1.1;
        giftList.push(
          createGiftObject(clampedX, sackY, tossVx, tossVy, flight.scale, rng)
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
function drawReindeer(ctx, rx, ry, stridePhase, isRudolph, isDark) {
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
    const glow = ctx.createRadialGradient(18.8, -11.5, 0.5, 18.8, -11.5, 8.5);
    glow.addColorStop(0, "rgba(254, 202, 202, 0.98)");
    glow.addColorStop(0.3, "rgba(239, 68, 68, 0.85)");
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(18.8, -11.5, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(18.8, -11.5, 2, 0, Math.PI * 2);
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
    drawReindeer(ctx, dc.rx, dc.ry, dc.stride, i === deerCoords.length - 1, isDark);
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
    const half = sz * 0.5;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, g.alpha));
    ctx.translate(g.x, g.y - half * 0.85);
    ctx.rotate(g.rot);
    if (g.landed) {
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
    ctx.ellipse(sz * 0.2, -half - 2.3, sz * 0.2, sz * 0.13, 0.35, 0, Math.PI * 2);
    ctx.stroke();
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
      "santa-message"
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
    this._flakeAtlas = null;
    this._santaFlight = null;
    this._santaDust = [];
    this._santaGifts = [];
    this._nextSantaFrame = 300;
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
      case "flake-style":
        this._reassignFlakeKinds();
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
      case "bury":
      case "max-floor-height":
        this._enforceFloorCeiling();
        break;
      case "santa":
      case "santa-interval":
        this._scheduleNextSanta(true);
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
  get santaFlying() {
    return Boolean(this._santaFlight && !this._santaFlight.done);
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
    this._santaDust.length = 0;
    this._santaGifts.length = 0;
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
      direction: options.direction,
      message: options.message !== void 0 ? options.message : this.getAttribute("santa-message") || ""
    };
    const flight = createSantaFlight(this._w, this._h, merged);
    if (Number.isFinite(options.altitude)) {
      flight.baseY = Number(options.altitude);
      flight.y = flight.baseY;
    }
    if (Number.isFinite(options.progress) && options.progress > 0) {
      const p = Math.max(0, Math.min(0.95, Number(options.progress)));
      const totalDist = Math.abs(flight.endX - flight.startX);
      const targetSteps = Math.round(totalDist * p / Math.max(0.5, Math.abs(flight.vx)));
      for (let i = 0; i < targetSteps; i++) {
        stepSantaFlight(flight, this._santaDust, 280, Math.random, this._santaGifts, 28);
        if (this._santaDust.length > 0) stepSantaDust(this._santaDust, this._windCurrent);
        if (this._santaGifts.length > 0) this._stepGifts(this._maxBottomHeight());
      }
    }
    this._santaFlight = flight;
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
    const count = Math.max(1, Math.min(8, parseInt(options.count, 10) || 1));
    let lastGift = null;
    for (let i = 0; i < count; i++) {
      const gx = Number.isFinite(options.x) ? Number(options.x) + (i - (count - 1) * 0.5) * 34 : sfVisible ? sackX + (-14 + Math.random() * 28) : this._w * (0.14 + Math.random() * 0.72);
      const gy = Number.isFinite(options.y) ? Number(options.y) : sfVisible ? Math.max(16, sf.y - 10 * sf.scale) : 12 + Math.random() * 24;
      const gvx = sfVisible ? Math.max(-3.2, Math.min(3.2, sf.vx * 0.16)) + (-1 + Math.random() * 2) : -0.9 + Math.random() * 1.8;
      const gvy = sfVisible ? -2 - Math.random() * 1.2 : 0.8 + Math.random() * 1.1;
      if (this._santaGifts.length >= 32) this._santaGifts.shift();
      lastGift = createGiftObject(gx, gy, gvx, gvy, sf ? sf.scale : 1.15);
      this._santaGifts.push(lastGift);
    }
    return lastGift;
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
  get _flakeStyle() {
    return normalizeFlakeStyle(this.getAttribute("flake-style"));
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
    this._flakeAtlas = buildFlakeSpriteAtlas(this._isDark);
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
  _popGift(idx) {
    const g = this._santaGifts[idx];
    if (!g) return;
    this._santaGifts.splice(idx, 1);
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
  _stepGifts(maxBottomH) {
    const floorOn = this._floorEnabled;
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
        if (g.surfaceEl) {
          let hostSurf = null;
          for (let s = 0; s < this._visibleSurfaces.length; s++) {
            if (this._visibleSurfaces[s].el === g.surfaceEl) {
              hostSurf = this._visibleSurfaces[s];
              break;
            }
          }
          if (hostSurf) {
            g.x = hostSurf.left + g.localXOffset;
            const bIdx = Math.max(
              hostSurf.minBin,
              Math.min(hostSurf.maxBin, Math.round(g.localXOffset / BIN_PX))
            );
            g.y = baseSurfaceY(hostSurf, bIdx, BIN_PX) - hostSurf.bins[bIdx] + 1;
          } else if (g.y < -80 || g.y > this._h + 120) {
            this._santaGifts.splice(i, 1);
            continue;
          }
        } else if (floorOn && this._bottomBins.length > 1) {
          const fb = Math.max(
            0,
            Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
          );
          g.y = this._h - this._bottomBins[fb] + 1;
        }
        continue;
      }
      g.swayPhase += 0.07;
      g.vy = Math.min(3.8, g.vy + 0.075);
      g.vx = g.vx * 0.988 + this._windCurrent * 0.018 + Math.sin(g.swayPhase) * 0.035;
      g.x += g.vx;
      g.y += g.vy;
      g.rot += g.vrot;
      if (g.x < -40 || g.x > this._w + 40 || g.y > this._h + 40) {
        this._santaGifts.splice(i, 1);
        continue;
      }
      if (g.x >= 4 && g.x <= this._w - 4 && g.vy > 0) {
        const gBin = Math.max(
          0,
          Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
        );
        const groundY = floorOn ? this._h - this._bottomBins[gBin] : this._h + 999;
        let hitSurf = null;
        for (let s = 0; s < this._visibleSurfaces.length; s++) {
          const surf = this._visibleSurfaces[s];
          if (surf.shape === "text") continue;
          if (surf.top < 16 || surf.top >= groundY || surf.top > this._h - 16) continue;
          const minX = surf.left + (surf.minBin + 2) * BIN_PX;
          const maxX = surf.left + (surf.maxBin - 2) * BIN_PX;
          if (g.x < minX || g.x > maxX) continue;
          const localBin = (g.x - surf.left) / BIN_PX;
          const bIdx = Math.max(surf.minBin, Math.min(surf.maxBin, Math.round(localBin)));
          const baseY = baseSurfaceY(surf, bIdx, BIN_PX);
          const topY = baseY - surf.bins[bIdx];
          if (g.y >= topY - 2 && g.y <= baseY + 8) {
            hitSurf = surf;
            g.y = topY + 1;
            depositOnSurface(surf, localBin, 2.2, 0.9, BIN_PX);
            break;
          }
        }
        if (hitSurf) {
          g.landed = true;
          g.surfaceEl = hitSurf.el || null;
          g.isSticky = Boolean(hitSurf.isSticky);
          g.localXOffset = g.x - hitSurf.left;
          g.vx = 0;
          g.vy = 0;
          g.vrot = 0;
          g.rot = Math.max(-0.14, Math.min(0.14, g.rot * 0.25));
          this._emitLandingPuff(g.x, g.y);
          this.dispatchEvent(
            new CustomEvent("snow-drift:gift", {
              bubbles: true,
              composed: true,
              detail: { action: "landed", element: hitSurf.el || null, x: g.x, y: g.y }
            })
          );
        } else if (floorOn && g.y >= groundY - 1) {
          g.landed = true;
          g.surfaceEl = null;
          g.isSticky = true;
          g.y = groundY + 1;
          g.vx = 0;
          g.vy = 0;
          g.vrot = 0;
          g.rot = Math.max(-0.14, Math.min(0.14, g.rot * 0.25));
          depositBottom(this._bottomBins, g.x / BIN_PX, 2.4, maxBottomH, 0.9);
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
    if (!this._santaFlight && this._santaMode !== "off" && this._frameCounter >= this._nextSantaFrame) {
      this.flySanta();
    }
    if (this._santaFlight) {
      const stillFlying = stepSantaFlight(
        this._santaFlight,
        this._santaDust,
        280,
        Math.random,
        this._santaGifts,
        28
      );
      if (!stillFlying) {
        this._santaFlight = null;
        this._scheduleNextSanta(false);
      } else if (this._avalanchesEnabled && (this._santaFlight.speedMult >= 5 || this._frameCounter % 8 === 0)) {
        const sf = this._santaFlight;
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
    if (this._santaDust.length > 0) {
      stepSantaDust(this._santaDust, this._windCurrent);
    }
    const maxBottomH = this._maxBottomHeight();
    if (this._santaGifts.length > 0) {
      this._stepGifts(maxBottomH);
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
    const isDark = this._isDark;
    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._w, this._h);
    const interactive = this._interactiveEnabled;
    const floorOn = this._floorEnabled;
    const sfActive = this._santaFlight;
    if (this._santaDust.length > 0) {
      drawSantaDust(ctx, this._santaDust, isDark);
    }
    if (sfActive) {
      drawSantaFlight(ctx, sfActive, isDark);
    }
    for (let i = 0; i < this._flakes.length; i++) {
      const f = this._flakes[i];
      if (!f.active) continue;
      f.phase += 0.014 * cfg.speedMult;
      f.y += f.vy * cfg.speedMult;
      f.x += f.vx + this._windCurrent * f.windSens + Math.sin(f.phase) * 0.35;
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
    if (this._santaGifts.length > 0) {
      drawSantaGifts(ctx, this._santaGifts, isDark);
    }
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
      for (let g = 0; g < this._santaGifts.length; g++) {
        const gift = this._santaGifts[g];
        if (gift.landed && !gift.isSticky) {
          gift.y -= dy;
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
    for (let g = this._santaGifts.length - 1; g >= 0; g--) {
      const gift = this._santaGifts[g];
      if (!gift.landed || gift.restFrames < 18) continue;
      const gdx = this._mouseX - gift.x;
      const gdy = this._mouseY - (gift.y - gift.size * 0.5);
      if (gdx * gdx + gdy * gdy < 625) {
        this._popGift(g);
      }
    }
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
