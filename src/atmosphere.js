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

      // Asymmetric feathery side-fronds (ice crystal pinnae at ~45-66 deg)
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

    // Occasional delicate terminal fork at stem tip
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

    // Each corner gets unique randomized reach, edge offsets, stem count & curvature!
    const corners = [
      { cx: 0, cy: 0, dx: 1, dy: 1, baseAng: 0.72 },
      { cx: cw, cy: 0, dx: -1, dy: 1, baseAng: Math.PI - 0.72 },
      { cx: 0, cy: ch, dx: 1, dy: -1, baseAng: -0.72 },
      { cx: cw, cy: ch, dx: -1, dy: -1, baseAng: -Math.PI + 0.72 },
    ];
    const baseReach = Math.min(cw, ch) * 0.25;

    for (let ci = 0; ci < corners.length; ci++) {
      const c = corners[ci];
      const cornerScale = 0.62 + rng() * 0.68; // Asymmetric corner intensity!
      const reach = baseReach * cornerScale;

      // Soft asymmetrical frost mist halo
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

      // 2..5 organic curved main ferns nucleating from scattered points along the glass frame
      const mainCount = 2 + Math.floor(rng() * 4);
      for (let m = 0; m < mainCount; m++) {
        const alongHorizontal = rng() < 0.5;
        const offsetPx = rng() * reach * 0.58;
        const sx = c.cx + (alongHorizontal ? c.dx * offsetPx : 0);
        const sy = c.cy + (alongHorizontal ? 0 : c.dy * offsetPx);
        const angJitter = -0.46 + rng() * 0.92;
        const stemLen = reach * (0.48 + rng() * 0.56);
        const curve = (-0.11 + rng() * 0.22);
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

      // 2..5 smaller border-creeping ice sprigs further along the window edges
      const rimCount = 2 + Math.floor(rng() * 4);
      for (let r = 0; r < rimCount; r++) {
        const onTopBottom = rng() < 0.55;
        const dist = reach * (0.35 + rng() * 0.85);
        const sx = c.cx + (onTopBottom ? c.dx * dist : 0);
        const sy = c.cy + (onTopBottom ? 0 : c.dy * dist);
        const inwardAng = onTopBottom
          ? (c.dy > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + (-0.45 + rng() * 0.9)
          : (c.dx > 0 ? 0 : Math.PI) + (-0.45 + rng() * 0.9);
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

      // Tiny sparkling frost dust specks near the glass corner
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
    const sx = (clientX / Math.max(1, viewportW)) * this.w;
    const sy = (clientY / Math.max(1, viewportH)) * this.h;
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
