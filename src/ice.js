/**
 * Ice, Thermodynamics & Cornice Physics (#1 Icicles, #2 Thaw & Steam, #3 Wind Cornices, #4 Crust):
 * - Growing, dripping, and cursor-breakable icicles under DOM card bottom edges
 * - Leeward overhanging snow cornices on card corners that calve off under wind/weight
 * - Snowpack age metamorphism into specular ice crust
 * - Toggleable Thaw / Warm Cursor mode with rising steam wisps
 */

import { BIN_PX, baseSurfaceY, depositOnSurface, depositBottom } from "./physics.js";

/**
 * Ensures deterministic icicle slot array on a tracked DOM element.
 */
export function ensureElementIcicles(el, width) {
  if (!el.__snowIcicles || Math.abs((el.__snowIcicleW || 0) - width) > 28) {
    const count = Math.max(3, Math.min(18, Math.floor(width / 34)));
    const prev = el.__snowIcicles || [];
    const next = [];
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.35 + ((i * 7) % 5) * 0.08) / count;
      const old = prev[i];
      next.push({
        frac: Math.max(0.06, Math.min(0.94, frac)),
        len: old ? old.len : 0,
        maxLen: 16 + ((i * 13) % 22),
        width: 2.6 + ((i * 5) % 4) * 0.55,
        dripTimer: 40 + ((i * 29) % 140),
      });
    }
    el.__snowIcicles = next;
    el.__snowIcicleW = width;
  }
  return el.__snowIcicles;
}

/**
 * Steps wind cornice growth & calving (#3) plus snowpack crust metamorphism (#4).
 */
export function stepSurfaceCornicesAndCrust(
  surfaces,
  windCurrent,
  cornicesOn,
  crustOn,
  thawMode,
  chunks,
  maxChunks = 320
) {
  for (let i = 0; i < surfaces.length; i++) {
    const surf = surfaces[i];
    if (surf.shape !== "flat" && surf.shape !== "pill") continue;
    const el = surf.el;
    if (!el) continue;

    // #4 Snowpack crust metamorphism (0..1)
    if (crustOn) {
      let avgSnow = 0;
      const span = Math.max(1, surf.maxBin - surf.minBin);
      for (let b = surf.minBin; b <= surf.maxBin; b += 2) {
        avgSnow += surf.bins[b];
      }
      avgSnow /= Math.ceil(span / 2);
      if (avgSnow > 3.5 && thawMode === "off") {
        el.__snowCrust = Math.min(1, (el.__snowCrust || 0) + 0.0018);
      } else if (thawMode !== "off") {
        el.__snowCrust = Math.max(0, (el.__snowCrust || 0) - 0.008);
      }
      surf.crust = el.__snowCrust || 0;
    } else {
      surf.crust = 0;
    }

    // #3 Leeward overhanging snow cornices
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

      // Calve overhanging cornice if too heavy!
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
              originEl: el,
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
              originEl: el,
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

/**
 * Draws overhanging wind cornices (#3) and specular glaze crust sheen (#4) on a surface.
 */
export function drawCornicesAndCrust(ctx, surf, isDark) {
  // #3 Overhanging leeward snow lips on card corners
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

  // #4 Specular icy crust highlight along the drift crest
  if (surf.crust > 0.22) {
    ctx.save();
    const alpha = Math.min(0.75, surf.crust * 0.68);
    ctx.strokeStyle = isDark
      ? `rgba(255, 255, 255, ${alpha.toFixed(2)})`
      : `rgba(240, 249, 255, ${(alpha * 0.95).toFixed(2)})`;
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

/**
 * Updates icicle growth, dripping water droplets, broken ice shards (#1),
 * and ambient/cursor thaw melting with rising steam wisps (#2).
 */
export function stepIceAndThaw(state) {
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
    onSnapSound,
  } = state;

  const isAmbientThaw = thawMode === "ambient" || thawMode === "on" || thawMode === "true";
  const isWarmCursor = thawMode === "cursor" || isAmbientThaw;

  // 1. Ambient & Warm-Cursor Thaw with rising steam wisps (#2)
  if (isAmbientThaw) {
    for (let b = 0; b < bottomBins.length; b++) {
      if (bottomBins[b] > 0.2) {
        bottomBins[b] = Math.max(0, bottomBins[b] - 0.045);
        if (Math.random() < 0.0025 && steam.length < 90) {
          steam.push({
            x: b * BIN_PX,
            y: viewportH - bottomBins[b] - 2,
            vx: -0.2 + Math.random() * 0.4,
            vy: -0.45 - Math.random() * 0.45,
            r: 4 + Math.random() * 5,
            alpha: 0.28,
          });
        }
      }
    }
  }

  if (isWarmCursor && mouseX > 0 && mouseY > 0) {
    // Melt bottom drift around warm cursor with steam!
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
            alpha: 0.34,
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
          if (Math.random() < 0.003 && steam.length < 90) {
            steam.push({
              x: surf.left + b * BIN_PX,
              y: baseSurfaceY(surf, b, BIN_PX) - surf.bins[b] - 2,
              vx: -0.2 + Math.random() * 0.4,
              vy: -0.45 - Math.random() * 0.4,
              r: 3.5 + Math.random() * 4,
              alpha: 0.26,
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
              alpha: 0.32,
            });
          }
        }
      }
    }

    // 2. Growing, dripping, and cursor-breakable icicles under flat/pill cards (#1)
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
        Math.min(surf.maxBin, Math.round((surf.width * ic.frac) / BIN_PX))
      );
      const snowFeed = surf.bins[topBin] || 0;

      if (snowFeed > 1.8 && ic.len < ic.maxLen) {
        const growRate = isAmbientThaw ? 0.075 : 0.032;
        ic.len = Math.min(ic.maxLen, ic.len + growRate);
      } else if (isAmbientThaw && snowFeed <= 0.5 && ic.len > 0) {
        ic.len = Math.max(0, ic.len - 0.04);
      }

      if (ic.len < 4) continue;

      // Cursor collision snaps the icicle into a spinning falling ice shard!
      if (
        mouseX >= ix - ic.width - 9 &&
        mouseX <= ix + ic.width + 9 &&
        mouseY >= iy &&
        mouseY <= iy + ic.len + 8
      ) {
        if (shards.length < 60) {
          shards.push({
            x: ix,
            y: iy + ic.len * 0.45,
            len: ic.len * 0.85,
            w: ic.width,
            vx: (-0.8 + Math.random() * 1.6),
            vy: 0.8,
            rot: 0,
            vrot: (-0.12 + Math.random() * 0.24),
            alpha: 0.95,
          });
        }
        ic.len = 1.5;
        if (typeof onSnapSound === "function") onSnapSound(ix / Math.max(1, viewportW));
        continue;
      }

      // Periodic meltwater drip from icicle tip
      ic.dripTimer--;
      if (ic.dripTimer <= 0) {
        ic.dripTimer = isAmbientThaw
          ? 28 + Math.floor(Math.random() * 45)
          : 110 + Math.floor(Math.random() * 160);
        if (ic.len > 7 && drips.length < 70) {
          drips.push({
            x: ix,
            y: iy + ic.len,
            vy: 1.1,
            originEl: surf.el,
          });
        }
      }
    }
  }

  // 3. Step falling water drips -> refreeze slightly on lower surfaces!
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

  // 4. Step broken falling icicle shards
  for (let k = shards.length - 1; k >= 0; k--) {
    const sh = shards[k];
    sh.vy = Math.min(7.5, sh.vy + 0.22);
    sh.x += sh.vx;
    sh.y += sh.vy;
    sh.rot += sh.vrot;
    sh.alpha -= 0.008;
    if (sh.alpha <= 0.04 || sh.y > viewportH + 30) {
      shards.splice(k, 1);
    }
  }

  // 5. Step rising steam wisps
  for (let v = steam.length - 1; v >= 0; v--) {
    const st = steam[v];
    st.x += st.vx;
    st.y += st.vy;
    st.r += 0.14;
    st.alpha -= 0.0055;
    if (st.alpha <= 0.01) {
      steam.splice(v, 1);
    }
  }
}

/**
 * snaps icicles in a blast radius (for snowballs!)
 */
export function shatterIciclesNear(surfaces, x, y, radius, shards) {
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
            vx: (-1.5 + Math.random() * 3.0),
            vy: 0.6 + Math.random() * 1.2,
            rot: 0,
            vrot: (-0.18 + Math.random() * 0.36),
            alpha: 0.95,
          });
        }
        ic.len = 1.0;
        broken++;
      }
    }
  }
  return broken;
}

const PUFF_SPRITES = new Map();

export function getRadialPuffSprite(rgb) {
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

export function drawIceAndSteam(ctx, surfaces, shards, drips, steam, iciclesOn, isDark) {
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
