/**
 * Living Winter World & Tactile Interactions:
 * - #9 Snowball packing from real snowbanks & parabolic throw with card/icicle splatter
 * - #11 Procedural winter birds (Gile / Bullfinches & Sikorki / Tits) perching on drifts
 * - #12 Smoking DOM chimneys ([data-snow-chimney]) with wind plumes & Santa gift targeting
 */

import { BIN_PX, baseSurfaceY, depositOnSurface, depositBottom } from "./physics.js";
import { shatterIciclesNear } from "./ice.js";

/**
 * Checks whether a DOM element under the pointer is an interactive control
 * so snowball packing never hijacks links, buttons, inputs, or selects.
 */
export function isInteractiveTarget(el) {
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(
    el.closest(
      'a, button, input, select, textarea, label, summary, details, [role="button"], [contenteditable="true"], snow-drift'
    )
  );
}

/**
 * #9 Snowball Packing & Parabolic Throwing System
 */
export class SnowballManager {
  constructor() {
    this.packing = null; // { startX, startY, curX, curY, radius }
    this.balls = [];
  }

  tryStartPack(clientX, clientY, targetEl, altKey, surfaces, bottomBins, viewportH) {
    if (!altKey && isInteractiveTarget(targetEl)) return false;

    // Check if pointer is near a snowbank (floor or surface) with enough snow to scoop!
    let scooped = false;
    const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(clientX / BIN_PX)));
    if (bottomBins.length > 0 && bottomBins[fb] >= 5 && clientY >= viewportH - bottomBins[fb] - 28) {
      for (let k = -4; k <= 4; k++) {
        const idx = fb + k;
        if (idx >= 0 && idx < bottomBins.length) {
          bottomBins[idx] = Math.max(0, bottomBins[idx] - 3.2 * (1 - Math.abs(k) / 5));
        }
      }
      scooped = true;
    }

    if (!scooped) {
      for (let s = 0; s < surfaces.length; s++) {
        const surf = surfaces[s];
        if (clientX < surf.left || clientX > surf.right) continue;
        const lb = Math.max(
          surf.minBin,
          Math.min(surf.maxBin, Math.round((clientX - surf.left) / BIN_PX))
        );
        const topY = baseSurfaceY(surf, lb, BIN_PX) - surf.bins[lb];
        if (surf.bins[lb] >= 4 && Math.abs(clientY - topY) < 28) {
          for (let k = -4; k <= 4; k++) {
            const idx = lb + k;
            if (idx >= surf.minBin && idx <= surf.maxBin) {
              surf.bins[idx] = Math.max(0, surf.bins[idx] - 2.8 * (1 - Math.abs(k) / 5));
            }
          }
          scooped = true;
          break;
        }
      }
    }

    if (!scooped && !altKey) return false;

    this.packing = {
      startX: clientX,
      startY: clientY,
      curX: clientX,
      curY: clientY,
      radius: 5.5,
    };
    return true;
  }

  movePack(clientX, clientY) {
    if (!this.packing) return;
    this.packing.curX = clientX;
    this.packing.curY = clientY;
    this.packing.radius = Math.min(11.5, this.packing.radius + 0.16);
  }

  releasePack() {
    if (!this.packing) return null;
    const p = this.packing;
    this.packing = null;
    const dx = p.curX - p.startX;
    const dy = p.curY - p.startY;
    const dist = Math.hypot(dx, dy);

    // Slingshot / flick throw: if dragged, throw along drag direction (or upward arc on tap)
    const vx = dist > 8 ? Math.max(-15, Math.min(15, dx * 0.11)) : (-1.5 + Math.random() * 3);
    const vy = dist > 8 ? Math.max(-16, Math.min(10, dy * 0.11 - 3.2)) : -8.5;

    if (this.balls.length >= 16) this.balls.shift();
    const ball = { x: p.curX, y: p.curY, vx, vy, r: p.radius };
    this.balls.push(ball);
    return ball;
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
      onSplatter,
    } = state;

    if (this.packing && this.packing.radius < 11.5) {
      this.packing.radius = Math.min(11.5, this.packing.radius + 0.08);
    }

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.vy = Math.min(16, b.vy + 0.34);
      b.vx += windCurrent * 0.015;
      b.x += b.vx;
      b.y += b.vy;

      if (b.x < -50 || b.x > viewportW + 50 || b.y > viewportH + 50) {
        this.balls.splice(i, 1);
        continue;
      }

      shatterIciclesNear(surfaces, b.x, b.y, b.r + 18, shards);

      let hit = false;
      if (b.vy > 0) {
        for (let s = 0; s < surfaces.length; s++) {
          const surf = surfaces[s];
          if (b.x < surf.left + 4 || b.x > surf.right - 4) continue;
          const lb = Math.max(
            surf.minBin,
            Math.min(surf.maxBin, Math.round((b.x - surf.left) / BIN_PX))
          );
          const baseY = baseSurfaceY(surf, lb, BIN_PX);
          const topY = baseY - surf.bins[lb];
          if (b.y + b.r >= topY && b.y - b.r <= baseY + 12) {
            depositOnSurface(surf, (b.x - surf.left) / BIN_PX, b.r * 0.85, 1.4, BIN_PX);
            hit = true;
            break;
          }
        }
      }

      if (!hit && bottomBins.length > 0 && b.x >= 0 && b.x <= viewportW) {
        const fb = Math.max(0, Math.min(bottomBins.length - 1, Math.round(b.x / BIN_PX)));
        if (b.y + b.r >= viewportH - bottomBins[fb]) {
          depositBottom(bottomBins, b.x / BIN_PX, b.r * 0.85, maxBottomH, 1.35);
          hit = true;
        }
      }

      if (hit) {
        for (let p = 0; p < 9 && chunks.length < 320; p++) {
          const ang = -Math.PI * Math.random();
          const spd = 1.2 + Math.random() * 3.0;
          chunks.push({
            x: b.x,
            y: b.y - 2,
            r: 1.6 + Math.random() * 2.0,
            vx: Math.cos(ang) * spd + b.vx * 0.18,
            vy: Math.sin(ang) * spd - 0.6,
            alpha: 0.9,
            originEl: null,
          });
        }
        if (typeof onSplatter === "function") onSplatter(b.x, b.y);
        this.balls.splice(i, 1);
      }
    }
  }

  draw(ctx, isDark) {
    // Draw aiming arc & growing snowball while packing
    if (this.packing) {
      const p = this.packing;
      const dx = p.curX - p.startX;
      const dy = p.curY - p.startY;
      const dist = Math.hypot(dx, dy);
      const vx = dist > 8 ? Math.max(-15, Math.min(15, dx * 0.11)) : 0;
      const vy = dist > 8 ? Math.max(-16, Math.min(10, dy * 0.11 - 3.2)) : -8.5;

      ctx.save();
      ctx.strokeStyle = isDark ? "rgba(56, 189, 248, 0.65)" : "rgba(2, 132, 199, 0.65)";
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let sx = p.curX;
      let sy = p.curY;
      let svx = vx;
      let svy = vy;
      ctx.moveTo(sx, sy);
      for (let t = 0; t < 18; t++) {
        svy += 0.34;
        sx += svx;
        sy += svy;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      this._drawBall(ctx, p.curX, p.curY, p.radius, isDark);
    }

    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      this._drawBall(ctx, b.x, b.y, b.r, isDark);
    }
  }

  _drawBall(ctx, x, y, r, isDark) {
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    if (isDark) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#cbd5e1");
    } else {
      grad.addColorStop(0, "#f8fafc");
      grad.addColorStop(1, "#94a3b8");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * #11 Procedural Winter Birds (Bullfinches / Gile & Blue Tits / Sikorki)
 */
export class WinterBirdFlock {
  constructor() {
    this.birds = [];
    this.nextSpawnTimer = 60;
  }

  _pickSafeSurface(surfaces, avoidX, avoidY, viewportH, currentEl) {
    if (!surfaces || surfaces.length === 0) return null;
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < surfaces.length; i++) {
      const s = surfaces[i];
      if (s.shape !== "flat" || s.width <= 120 || s.top <= 60 || s.top >= viewportH - 70) {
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

  startleNear(
    x,
    y,
    radius = 140,
    surfaces = null,
    viewportW = 1280,
    viewportH = 720,
    chunks = null,
    onChirp = null
  ) {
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
              originEl: null,
            });
          }
        }
        if (typeof onChirp === "function") {
          onChirp(b.x / Math.max(1, viewportW));
        }

        const safeCard =
          b.spooks <= 3
            ? this._pickSafeSurface(surfaces, x, y, viewportH, b.surfaceEl)
            : null;
        if (safeCard) {
          b.state = "relocating";
          b.surfaceEl = safeCard.el;
          b.localX = (0.18 + Math.random() * 0.64) * safeCard.width;
          b.perchTimer = 360 + Math.floor(Math.random() * 420);
        } else {
          b.state = "leaving";
        }
      }

      // Exponential mid-air & takeoff panic burst away from cursor + sideways juke!
      const closeness = 1 - dist / radius;
      const burst = 4.8 + closeness * 8.5;
      // Perpendicular tangent (-uy, ux) prevents getting cornered against viewport edges
      let escX = ux + (-uy) * 0.38 * juke;
      let escY = uy - 0.35;
      // Keep away from left/right screen walls if fleeing to another card
      if (b.x < 70 && escX < 0) escX = Math.abs(escX) + 0.6;
      if (b.x > viewportW - 70 && escX > 0) escX = -Math.abs(escX) - 0.6;
      if (b.y > viewportH - 70 && escY > 0) escY = -Math.abs(escY) - 0.6;
      const escLen = Math.max(0.01, Math.hypot(escX, escY));
      escX /= escLen;
      escY /= escLen;

      b.vx = escX * burst;
      b.vy = escY * burst;
      b.dir = b.vx >= 0 ? 1 : -1;
      b.wingPhase += 0.9;

      // Hard uncatchable reflex shield: even an instant 1000Hz mouse flick onto a bird
      // immediately dashes the bird outside the 52px safe bubble!
      const minSafeDist = 52;
      if (dist < minSafeDist) {
        b.x = x + escX * (minSafeDist + 4);
        b.y = y + escY * (minSafeDist + 4);
      }
    }
  }

  step(
    enabled,
    surfaces,
    viewportW,
    viewportH,
    mouseX,
    mouseY,
    santaFlight,
    chunks = null,
    onChirp = null
  ) {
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
        onChirp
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
        null
      );
    }

    this.nextSpawnTimer--;
    if (this.nextSpawnTimer <= 0 && this.birds.length < 4 && surfaces.length > 0) {
      this.nextSpawnTimer = 190 + Math.floor(Math.random() * 260);
      const candidates = surfaces.filter(
        (s) =>
          s.shape === "flat" &&
          s.top > 60 &&
          s.top < viewportH - 70 &&
          s.width > 120 &&
          Math.hypot(s.left + s.width * 0.5 - mouseX, s.top - mouseY) > 150
      );
      if (candidates.length > 0) {
        const target = candidates[Math.floor(Math.random() * candidates.length)];
        const fromLeft = Math.random() < 0.5;
        const landOffset = (0.2 + Math.random() * 0.6) * target.width;
        this.birds.push({
          species: Math.random() < 0.55 ? "bullfinch" : "tit", // gil vs sikorka
          state: "arriving",
          x: fromLeft ? -24 : viewportW + 24,
          y: Math.max(30, target.top - 90 - Math.random() * 70),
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
          jukeSign: Math.random() < 0.5 ? -1 : 1,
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

        // If cursor is camping near our target perch, pick another card or fly away!
        if (mouseX > -100 && Math.hypot(tx - mouseX, ty - mouseY) < 130) {
          const alt = this._pickSafeSurface(surfaces, mouseX, mouseY, viewportH, surf.el);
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
          const dvx = (dx / dist) * desiredSpd;
          const dvy = (dy / dist) * desiredSpd;
          // Blend smoothly so panic-evasion velocity impulses carry the bird away first!
          b.vx = b.vx * 0.82 + dvx * 0.18;
          b.vy = b.vy * 0.82 + dvy * 0.18;
          if (Math.abs(b.vx) > 0.25) b.dir = b.vx >= 0 ? 1 : -1;
          b.x += b.vx;
          b.y += b.vy;
        }
      } else if (b.state === "perched") {
        if (!surf || surf.top < -30 || surf.top > viewportH + 30) {
          this.birds.splice(i, 1);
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

        // Cute occasional hop along the card snowbank!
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
        // leaving — brisk climb into the winter sky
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
      const bellyCol = isGil ? "#ef4444" : "#facc15"; // ruby bullfinch vs yellow great-tit
      const backCol = isGil ? "#475569" : "#2563eb";
      const capCol = "#0f172a";

      // Tiny legs when perched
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

      // Tail
      ctx.fillStyle = capCol;
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(-10.5, -2.2);
      ctx.lineTo(-9.8, 0.8);
      ctx.closePath();
      ctx.fill();

      // Plump round winter body (belly + back)
      ctx.fillStyle = bellyCol;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 5.4, 4.3, -0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = backCol;
      ctx.beginPath();
      ctx.ellipse(-0.8, -1.2, 4.8, 2.6, -0.15, Math.PI, Math.PI * 2);
      ctx.fill();

      // Flapping wing when flying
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

      // Head + black cap + white cheek patch + beak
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
      ctx.lineTo(5.0, 0.2);
      ctx.lineTo(2.8, 1.0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }
  }
}

/**
 * #12 Smoking DOM Chimneys ([data-snow-chimney] / chimneys selector)
 * Emits wind-bent curling smoke puffs & exposes chimney coordinates for Santa gift drops!
 */
export class ChimneyManager {
  constructor() {
    this.smoke = [];
    this.chimneys = [];
  }

  scan(enabled, customSelector, surfaces, viewportW, viewportH) {
    this.chimneys = [];
    if (!enabled || typeof document === "undefined") return;

    const selectors = ["[data-snow-chimney]"];
    if (customSelector && customSelector.trim()) selectors.push(customSelector.trim());

    let nodes = [];
    try {
      nodes = document.querySelectorAll(selectors.join(", "));
    } catch (_) {}

    // If enabled with boolean `chimneys` and no explicit [data-snow-chimney] exists yet,
    // automatically attach a cozy chimney to the first wide upper card so it works out of the box!
    if (nodes.length === 0 && surfaces.length > 0) {
      for (let s = 0; s < surfaces.length; s++) {
        const surf = surfaces[s];
        if (surf.shape === "flat" && surf.width >= 220 && surf.top > 45 && surf.top < viewportH - 80) {
          this.chimneys.push({
            x: surf.right - 34,
            y: surf.top,
            el: surf.el,
          });
          break;
        }
      }
      return;
    }

    for (let i = 0; i < nodes.length && this.chimneys.length < 8; i++) {
      const el = nodes[i];
      if (el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.top < 16 || r.top > viewportH - 20 || r.right < 20 || r.left > viewportW - 20) {
        continue;
      }
      this.chimneys.push({
        x: r.right - Math.min(36, r.width * 0.18),
        y: r.top,
        el,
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
            age: 0,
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
      p.alpha -= 0.0032;
      if (p.alpha <= 0.01) {
        this.smoke.splice(i, 1);
      }
    }
  }

  draw(ctx, enabled, isDark) {
    // Smoke puffs behind chimney cap
    for (let i = 0; i < this.smoke.length; i++) {
      const p = this.smoke[i];
      const col = isDark ? "203, 213, 225" : "100, 116, 139";
      const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(${col}, ${p.alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!enabled) return;
    for (let i = 0; i < this.chimneys.length; i++) {
      const ch = this.chimneys[i];
      ctx.save();
      ctx.translate(ch.x, ch.y);

      // Terracotta brick chimney stack
      ctx.fillStyle = isDark ? "#9a3412" : "#b45309";
      ctx.fillRect(-8, -13, 16, 14);

      // Chimney crown rim
      ctx.fillStyle = isDark ? "#7c2d12" : "#92400e";
      ctx.fillRect(-10, -15, 20, 3.5);

      // Cozy little snow rim on chimney ledges
      ctx.fillStyle = isDark ? "#f1f5f9" : "#dbeafe";
      ctx.beginPath();
      ctx.ellipse(-6.5, -15.2, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5, -15.2, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}
