/**
 * Winter Atmosphere & Optics (#5 Window Fern Frost, #6 DOM Light Sources,
 * #7 Aurora Borealis & Diamond Dust, #16 Winter Almanac Solar Tinting).
 */

/**
 * #16 Computes subtle time-of-day alpenglow / twilight tinting for snowbanks.
 */
export function computeAlmanacPalette(isDark, enabled, now = new Date()) {
  if (!enabled) {
    return isDark
      ? {
          top: "rgba(244, 249, 255, 0.93)",
          mid: "rgba(218, 232, 246, 0.96)",
          bot: "rgba(188, 210, 234, 0.97)",
          phase: "default",
        }
      : {
          top: "rgba(218, 234, 250, 0.95)",
          mid: "rgba(194, 218, 240, 0.96)",
          bot: "rgba(168, 198, 228, 0.97)",
          phase: "default",
        };
  }

  const hr = now.getHours() + now.getMinutes() / 60;
  // Golden Dawn (06:30 - 08:45)
  if (hr >= 6.5 && hr <= 8.75) {
    return isDark
      ? {
          top: "rgba(255, 241, 230, 0.94)",
          mid: "rgba(226, 224, 246, 0.96)",
          bot: "rgba(186, 202, 234, 0.97)",
          phase: "dawn",
        }
      : {
          top: "rgba(254, 243, 232, 0.95)",
          mid: "rgba(218, 230, 246, 0.96)",
          bot: "rgba(176, 202, 230, 0.97)",
          phase: "dawn",
        };
  }
  // Alpenglow Dusk (15:15 - 17:45 in winter!)
  if (hr >= 15.25 && hr <= 17.75) {
    return isDark
      ? {
          top: "rgba(253, 232, 243, 0.94)",
          mid: "rgba(216, 214, 246, 0.96)",
          bot: "rgba(174, 194, 232, 0.97)",
          phase: "dusk",
        }
      : {
          top: "rgba(248, 228, 240, 0.95)",
          mid: "rgba(208, 220, 244, 0.96)",
          bot: "rgba(168, 194, 228, 0.97)",
          phase: "dusk",
        };
  }
  // Deep Arctic Midnight (22:00 - 05:30)
  if (hr >= 22 || hr <= 5.5) {
    return isDark
      ? {
          top: "rgba(232, 244, 255, 0.93)",
          mid: "rgba(196, 220, 246, 0.96)",
          bot: "rgba(158, 190, 228, 0.97)",
          phase: "midnight",
        }
      : {
          top: "rgba(214, 232, 250, 0.95)",
          mid: "rgba(188, 214, 240, 0.96)",
          bot: "rgba(162, 194, 226, 0.97)",
          phase: "midnight",
        };
  }

  return isDark
    ? {
        top: "rgba(244, 249, 255, 0.93)",
        mid: "rgba(218, 232, 246, 0.96)",
        bot: "rgba(188, 210, 234, 0.97)",
        phase: "day",
      }
    : {
        top: "rgba(222, 238, 252, 0.95)",
        mid: "rgba(196, 220, 242, 0.96)",
        bot: "rgba(170, 200, 230, 0.97)",
        phase: "day",
      };
}

/**
 * #7 Draws undulating Northern Lights (Aurora Borealis) curtains + Diamond Dust glints.
 */
export function drawAuroraAndDiamondDust(ctx, w, h, frame, isDark) {
  const ribbonH = Math.min(280, h * 0.34);
  const t = frame * 0.008;

  ctx.save();
  // Curtain 1: Emerald-Teal Borealis
  const bands = isDark
    ? [
        { col: "52, 211, 153", amp: 24, freq: 0.0042, speed: 1.0, alpha: 0.16, yOff: 0.38 },
        { col: "56, 189, 248", amp: 30, freq: 0.0031, speed: -0.75, alpha: 0.13, yOff: 0.52 },
        { col: "167, 139, 250", amp: 18, freq: 0.0054, speed: 1.25, alpha: 0.1, yOff: 0.28 },
      ]
    : [
        { col: "16, 185, 129", amp: 22, freq: 0.0042, speed: 1.0, alpha: 0.09, yOff: 0.36 },
        { col: "2, 132, 199", amp: 26, freq: 0.0031, speed: -0.75, alpha: 0.08, yOff: 0.5 },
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
      const wave =
        Math.sin(x * bd.freq + t * bd.speed) * bd.amp +
        Math.cos(x * bd.freq * 1.9 - t * bd.speed * 0.6) * (bd.amp * 0.45);
      ctx.lineTo(x, ribbonH * bd.yOff + wave);
    }
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle Diamond Dust prismatic vertical light glints in mid-air
  const glintCount = 14;
  for (let i = 0; i < glintCount; i++) {
    const seed = i * 97.31;
    const gx = ((seed * 43.7 + frame * 0.25) % w + w) % w;
    const gy = ((seed * 19.3 + frame * 0.12) % (h * 0.72));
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

/**
 * #6 Collects DOM light sources & renders warm volumetric Tyndall light cones.
 */
export function collectDomLights(customSelector, viewportW, viewportH) {
  if (typeof document === "undefined") return [];
  const selectors = ["[data-snow-light]"];
  if (customSelector && customSelector.trim()) selectors.push(customSelector.trim());
  let nodes = [];
  try {
    nodes = document.querySelectorAll(selectors.join(", "));
  } catch (_) {}

  const out = [];
  for (let i = 0; i < nodes.length && out.length < 12; i++) {
    const el = nodes[i];
    if (el.offsetParent === null) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > viewportH + 40 || r.right < -40 || r.left > viewportW + 40) {
      continue;
    }
    const color = el.getAttribute("data-snow-light-color") || "251, 191, 36";
    out.push({
      x: r.left + r.width * 0.5,
      y: r.top + r.height * 0.5,
      radius: Math.max(95, Math.min(240, Math.max(r.width, r.height) * 2.4)),
      color,
    });
  }
  return out;
}

export function drawVolumetricLights(ctx, lights, santaFlight, isDark) {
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

  // Sleigh prow volumetric headlight beam!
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

/**
 * #5 Procedural Window Corner Fern-Frost with interactive warm-cursor wiping.
 */
export class CornerFrostLayer {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.w = 0;
    this.h = 0;
    this.level = 0;
    this.isDark = true;
  }

  _drawFrostBranch(g, x, y, len, angle, depth) {
    if (depth <= 0 || len < 3) return;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    g.lineWidth = Math.max(0.7, depth * 0.65);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(ex, ey);
    g.stroke();

    const sub = len * 0.64;
    this._drawFrostBranch(g, (x + ex) * 0.5, (y + ey) * 0.5, sub * 0.85, angle + 0.58, depth - 1);
    this._drawFrostBranch(g, (x + ex) * 0.5, (y + ey) * 0.5, sub * 0.85, angle - 0.58, depth - 1);
    this._drawFrostBranch(g, ex, ey, sub, angle + 0.22, depth - 1);
    this._drawFrostBranch(g, ex, ey, sub, angle - 0.22, depth - 1);
  }

  rebuild(w, h, isDark) {
    if (typeof document === "undefined") return;
    const scale = 0.5;
    const cw = Math.max(160, Math.floor(w * scale));
    const ch = Math.max(120, Math.floor(h * scale));
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
    }
    this.canvas.width = cw;
    this.canvas.height = ch;
    this.w = cw;
    this.h = ch;
    this.isDark = isDark;

    const g = this.ctx;
    g.clearRect(0, 0, cw, ch);
    const col = isDark ? "218, 240, 255" : "118, 168, 214";

    // Soft corner vignette mist
    const corners = [
      [0, 0, 0.65],
      [cw, 0, 2.48],
      [0, ch, -0.65],
      [cw, ch, -2.48],
    ];
    const reach = Math.min(cw, ch) * 0.26;

    for (const [cx, cy, baseAng] of corners) {
      const grad = g.createRadialGradient(cx, cy, 2, cx, cy, reach);
      grad.addColorStop(0, `rgba(${col}, 0.28)`);
      grad.addColorStop(0.55, `rgba(${col}, 0.09)`);
      grad.addColorStop(1, `rgba(${col}, 0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, reach, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = `rgba(${col}, 0.48)`;
      g.lineCap = "round";
      for (let fan = -2; fan <= 2; fan++) {
        this._drawFrostBranch(g, cx, cy, reach * 0.44, baseAng + fan * 0.26, 4);
      }
    }
  }

  wipeAt(clientX, clientY, viewportW, viewportH) {
    if (!this.ctx || this.level <= 0.02) return;
    const sx = (clientX / Math.max(1, viewportW)) * this.w;
    const sy = (clientY / Math.max(1, viewportH)) * this.h;
    const g = this.ctx;
    g.save();
    g.globalCompositeOperation = "destination-out";
    const r = 34;
    const grad = g.createRadialGradient(sx, sy, 4, sx, sy, r);
    grad.addColorStop(0, "rgba(0,0,0,0.9)");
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
      const delta = thawActive ? -0.012 : 0.0045;
      this.level = Math.max(0.08, Math.min(0.64, this.level + delta));
    }

    if (this.canvas && this.level > 0.01) {
      targetCtx.save();
      targetCtx.globalAlpha = this.level;
      targetCtx.drawImage(this.canvas, 0, 0, viewportW, viewportH);
      targetCtx.restore();
    }
  }
}
