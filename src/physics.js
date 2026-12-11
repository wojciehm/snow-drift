/**
 * Pure geometry and snowdrift physics primitives for <snow-drift>.
 * Kept DOM-independent so every mathematical invariant can be unit-tested in Node.js.
 */

export const BIN_PX = 5;
export const MAX_NEIGHBOR_SLOPE = 1.15;
export const MODES = ["normal", "blizzard", "light", "off"];

export const MODE_CONFIGS = {
  blizzard: {
    minMult: 2.3,
    maxMult: 3.3,
    speedMult: 1.9,
    depositMult: 1.75,
    gustMinWait: 90,
    gustMaxWait: 240,
    gustStrengthMin: 1.5,
    gustStrengthMax: 3.4,
  },
  light: {
    minMult: 0.28,
    maxMult: 0.52,
    speedMult: 0.75,
    depositMult: 0.14,
    gustMinWait: 560,
    gustMaxWait: 1200,
    gustStrengthMin: 0.3,
    gustStrengthMax: 0.85,
  },
  normal: {
    minMult: 0.5,
    maxMult: 1.1,
    speedMult: 0.9,
    depositMult: 0.28,
    gustMinWait: 360,
    gustMaxWait: 880,
    gustStrengthMin: 0.5,
    gustStrengthMax: 1.75,
  },
};

export function modeConfig(mode) {
  return Object.hasOwn(MODE_CONFIGS, mode) ? MODE_CONFIGS[mode] : MODE_CONFIGS.normal;
}

/**
 * Parses a computed CSS border-radius token ("50%", "9999px", "24px 12px") into pixels.
 */
export function parseBorderRadiusPx(rawValue, referenceSize) {
  if (!rawValue || typeof rawValue !== "string") return 0;
  const firstToken = rawValue.trim().split(/\s+/)[0] || "";
  const num = parseFloat(firstToken);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (firstToken.endsWith("%")) {
    return (num / 100) * Math.max(0, referenceSize);
  }
  return num;
}

/**
 * Parses a CSS-like floor snowbank height cap ("64px", "50%", "50vh", "100vh", "120")
 * into pixels clamped to [0 .. viewportH].
 */
export function parseFloorHeightCap(rawVal, viewportH, buryActive = false) {
  const safeH = Math.max(120, Number(viewportH) || 720);
  const defaultLow = Math.min(68, Math.max(30, safeH * 0.075));
  const fallback = buryActive ? safeH : defaultLow;

  if (rawVal === null || rawVal === undefined || String(rawVal).trim() === "") {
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
    px = (num / 100) * safeH;
  } else {
    px = num;
  }

  const clamped = Math.max(0, Math.min(safeH, px));
  return buryActive ? clamped : Math.min(defaultLow, clamped);
}

/**
 * Classifies a DOM surface into "circle", "pill", or "flat" based on dimensions
 * and computed top border-radius values (or an explicit data-snow-shape override).
 */
export function classifySurfaceShape(
  width,
  height,
  topLeftRadiusPx,
  topRightRadiusPx,
  explicitShape = ""
) {
  const clean = String(explicitShape || "").trim().toLowerCase();
  if (clean === "circle" || clean === "pill" || clean === "flat") {
    return clean;
  }
  const minDim = Math.min(width, height);
  if (minDim <= 0) return "flat";
  const avgR =
    (Math.min(topLeftRadiusPx, width * 0.5) +
      Math.min(topRightRadiusPx, width * 0.5)) *
    0.5;
  const aspect = width / Math.max(1, height);

  if (minDim >= 36 && aspect >= 0.78 && aspect <= 1.28 && avgR >= minDim * 0.42) {
    return "circle";
  }
  if (avgR >= height * 0.36) {
    return "pill";
  }
  return "flat";
}

/**
 * Allocates or smoothly resamples a 1D heightmap array when element width changes.
 */
export function ensureBinsArray(prev, width, binPx = BIN_PX) {
  const n = Math.max(8, Math.ceil(width / binPx) + 1);
  if (prev instanceof Float32Array && Math.abs(prev.length - n) <= 2) {
    return prev;
  }
  const next = new Float32Array(n);
  if (prev && prev.length > 0) {
    for (let i = 0; i < n; i++) {
      const oldIdx = Math.min(
        prev.length - 1,
        Math.floor((i / n) * prev.length)
      );
      next[i] = prev[oldIdx];
    }
  }
  return next;
}

/**
 * Computes the baseline Y coordinate of a surface at a specific horizontal bin.
 * - "circle": true upper circular arc y(x) = top + R - sqrt(R^2 - x^2)
 * - "text" (baseProfile): glyph ascender / x-height ink contour
 * - "flat" / "pill": flat top edge
 */
export function baseSurfaceY(surf, binIdx, binPx = BIN_PX) {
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

/**
 * Computes local screen-space slope (dY / dX) along a snowbank top surface.
 * Positive slope means the snow slopes downward to the right (+x).
 */
export function sampleFloorSlope(bottomBins, binIdx, binPx = BIN_PX) {
  const len = bottomBins ? bottomBins.length : 0;
  if (len < 3) return 0;
  const bL = Math.max(0, Math.min(len - 1, binIdx - 2));
  const bR = Math.max(0, Math.min(len - 1, binIdx + 2));
  if (bR <= bL) return 0;
  return (bottomBins[bL] - bottomBins[bR]) / ((bR - bL) * binPx);
}

/**
 * Computes local screen-space slope (dY / dX) along a DOM surface + snowdrift cap.
 * Accounts for both circular border-radius curvature and accumulated snow height.
 */
export function sampleSurfaceSlope(surf, binIdx, binPx = BIN_PX) {
  if (!surf || !surf.bins || surf.maxBin <= surf.minBin) return 0;
  const bL = Math.max(surf.minBin, Math.min(surf.maxBin, binIdx - 2));
  const bR = Math.max(surf.minBin, Math.min(surf.maxBin, binIdx + 2));
  if (bR <= bL) return 0;
  const yL = baseSurfaceY(surf, bL, binPx) - surf.bins[bL];
  const yR = baseSurfaceY(surf, bR, binPx) - surf.bins[bR];
  return (yR - yL) / ((bR - bL) * binPx);
}

/**
 * Local snow-retention factor [0..1] based on surface curvature and corner proximity.
 */
export function slopeFactor(surf, binIdx, binPx = BIN_PX) {
  if (surf.shape === "circle") {
    const nx = (binIdx * binPx - surf.radius) / Math.max(1, surf.radius);
    const c = Math.max(0, 1 - nx * nx * 1.35);
    return Math.pow(c, 0.75);
  }
  // Smooth edge taper unless wind cornice overhang is active on that flank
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

/**
 * Symmetric sandpile / angle-of-repose relaxation (forward + backward pass)
 * so deep snowbanks slump horizontally into smooth alpine hills without spikes or directional bias.
 */
export function relaxRange(arr, startIdx, endIdx, maxCap, maxSlope = MAX_NEIGHBOR_SLOPE) {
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

/**
 * Deposits a landed snowflake onto a surface's 1D heightmap using a Gaussian kernel
 * and sandpile relaxation so drifts form organic mounds rather than jagged spikes.
 */
export function depositOnSurface(surf, localBinFloat, radius, mult = 1, binPx = BIN_PX) {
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

/**
 * Deposits snow onto the viewport floor heightmap.
 */
export function depositBottom(bottomBins, localBinFloat, radius, maxH, mult = 1) {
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
    bottomBins[s] =
      (bottomBins[s - 1] + bottomBins[s] * 2.4 + bottomBins[s + 1]) / 4.4;
  }
}

/**
 * Checks whether a surface snowbank has exceeded its slope-adjusted stability threshold.
 * Returns { peakIdx, ratio } or null if stable.
 */
export function findAvalanchePeak(surf, windCurrent = 0, binPx = BIN_PX) {
  const gustPush = Math.abs(windCurrent) > 1.35 ? 0.84 : 0.93;
  // Mature ice crust slightly increases shear stability until threshold is exceeded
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

/**
 * Shears an overloaded snow slab off a surface, smooths the remaining snowbank
 * so it looks naturally slumped, and returns falling snow chunks.
 */
export function shearAvalanche(
  surf,
  peakIdx,
  windCurrent = 0,
  binPx = BIN_PX,
  chunkBudget = 80,
  rng = Math.random
) {
  const arr = surf.bins;
  const span =
    surf.shape === "circle"
      ? 10
      : Math.min(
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
      slideDir =
        Math.abs(windCurrent) > 0.25
          ? windCurrent > 0
            ? 1
            : -1
          : rng() < 0.5
          ? -1
          : 1;
    }
  } else {
    if (peakIdx - surf.minBin < 9) slideDir = -1;
    else if (surf.maxBin - peakIdx < 9) slideDir = 1;
    else {
      slideDir =
        Math.abs(windCurrent) > 0.35
          ? windCurrent > 0
            ? 0.65
            : -0.65
          : -0.35 + rng() * 0.7;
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
        vx:
          slideDir * (0.45 + rng() * 1.15) +
          windCurrent * 0.22 +
          (-0.25 + rng() * 0.5),
        vy: 0.35 + rng() * 1.05,
        alpha: 0.68 + rng() * 0.26,
        originEl: surf.el || null,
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

/**
 * Updates a surface's viewport coordinates during a page scroll event.
 * - Normal scrolling elements (!surf.isSticky) shift by `scrollDy` with zero DOM layout reads.
 * - `position: sticky` / `position: fixed` elements read `liveRect` so they track 1:1 while
 *   scrolling freely, clamp cleanly at their CSS `top` threshold without overshoot, stay pinned,
 *   and unpin smoothly when scrolling back up.
 */
export function applyScrollToSurface(surf, scrollDy, liveRect = null) {
  let moveDy = scrollDy;
  if (surf.isSticky) {
    if (liveRect) {
      const prevElTop = surf.elTop !== undefined ? surf.elTop : surf.top;
      moveDy = prevElTop - liveRect.top;
      surf.elTop = liveRect.top;
      if (surf.shape !== "text") {
        surf.left = liveRect.left;
        surf.right = liveRect.right;
      }
    } else {
      moveDy = 0;
    }
  } else if (surf.elTop !== undefined) {
    surf.elTop -= scrollDy;
  }

  if (moveDy !== 0) {
    surf.top -= moveDy;
    if (surf.bottom !== undefined) surf.bottom -= moveDy;
  }
  return moveDy;
}

/**
 * Checks whether a point (x, y) belonging to a non-sticky surface is visually
 * hidden behind any pinned sticky/fixed bar in `stickyBlockers`.
 */
export function isOccludedBySticky(x, y, surf, stickyBlockers) {
  if (!stickyBlockers || stickyBlockers.length === 0 || (surf && surf.isSticky)) {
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
