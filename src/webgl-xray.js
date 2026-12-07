/**
 * Advanced Rendering & Diagnostics:
 * - #19 Dual-plane background parallax canvas behind backdrop-filter glass UI
 * - #20 WebGL2 hardware-accelerated point-sprite storm layer (1,800+ silky flakes)
 * - #21 Live Physics X-Ray wireframe & telemetry HUD
 */

import { BIN_PX, baseSurfaceY } from "./physics.js";

/**
 * #19 Background Parallax Layer (sits at low z-index behind glassmorphic cards).
 */
export class ParallaxBackgroundSnow {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.flakes = [];
    this.w = 0;
    this.h = 0;
  }

  mount(shadowRoot) {
    if (this.canvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.setAttribute("part", "parallax-canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:var(--snow-drift-bg-z,0);display:none;";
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

    const count = Math.min(95, Math.max(36, Math.floor(w / 18)));
    while (this.flakes.length < count) {
      this.flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.7 + Math.random() * 1.4,
        vy: 0.25 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.16 + Math.random() * 0.24,
      });
    }
    if (this.flakes.length > count) this.flakes.length = count;
  }

  stepAndDraw(enabled, windCurrent, scrollDeltaY, isDark) {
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

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const col = isDark ? "214, 232, 250" : "100, 142, 184";

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.phase += 0.01;
      f.y += f.vy - scrollDeltaY * 0.22; // 0.22x distant depth parallax on scroll!
      f.x += windCurrent * 0.35 + Math.sin(f.phase) * 0.2;

      if (f.y > this.h + 8) {
        f.y = -6;
        f.x = Math.random() * this.w;
      } else if (f.y < -12) {
        f.y = this.h + 6;
      }
      if (f.x > this.w + 8) f.x = -6;
      if (f.x < -8) f.x = this.w + 6;

      ctx.fillStyle = `rgba(${col}, ${f.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * #20 Hardware-Accelerated WebGL2 Point-Sprite Storm Layer (1,600+ flakes at 0 CPU draw cost).
 */
export class WebGLStormRenderer {
  constructor() {
    this.canvas = null;
    this.gl = null;
    this.prog = null;
    this.buf = null;
    this.data = null;
    this.vel = null;
    this.count = 1600;
    this.supported = false;
    this.w = 0;
    this.h = 0;
  }

  mount(shadowRoot, beforeNode) {
    if (this.canvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.setAttribute("part", "webgl-canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none;";
    shadowRoot.insertBefore(c, beforeNode || null);
    this.canvas = c;

    const gl =
      c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) ||
      c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const vsSrc = `
      attribute vec4 a_flake;
      uniform vec2 u_res;
      uniform float u_dpr;
      varying float v_alpha;
      void main() {
        vec2 clip = (a_flake.xy / u_res) * 2.0 - 1.0;
        gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
        gl_PointSize = a_flake.z * u_dpr;
        v_alpha = a_flake.w;
      }
    `;
    const fsSrc = `
      precision mediump float;
      uniform vec3 u_col;
      varying float v_alpha;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 1.45);
        float a = v_alpha * soft;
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
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    this.gl = gl;
    this.prog = prog;
    this.buf = gl.createBuffer();
    this.locFlake = gl.getAttribLocation(prog, "a_flake");
    this.locRes = gl.getUniformLocation(prog, "u_res");
    this.locDpr = gl.getUniformLocation(prog, "u_dpr");
    this.locCol = gl.getUniformLocation(prog, "u_col");

    this.data = new Float32Array(this.count * 4);
    this.vel = new Float32Array(this.count * 3); // vx, vy, phase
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
      this.data[o] = Math.random() * w;
      this.data[o + 1] = Math.random() * h;
      this.data[o + 2] = 2.4 + Math.random() * 5.2;
      this.data[o + 3] = 0.22 + Math.random() * 0.58;
      this.vel[v] = -0.3 + Math.random() * 0.6;
      this.vel[v + 1] = 0.75 + Math.random() * 1.65;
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

    const activeCount =
      mode === "blizzard" ? this.count : mode === "light" ? 420 : 920;
    const speedMult = mode === "blizzard" ? 1.85 : mode === "light" ? 0.8 : 1.05;

    for (let i = 0; i < activeCount; i++) {
      const o = i * 4;
      const v = i * 3;
      this.vel[v + 2] += 0.02 * speedMult;
      let x = this.data[o] + this.vel[v] + windCurrent * 0.95 + Math.sin(this.vel[v + 2]) * 0.35;
      let y = this.data[o + 1] + this.vel[v + 1] * speedMult;

      const dx = x - mouseX;
      const dy = y - mouseY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 2200 && d2 > 1) {
        const inv = 1 / Math.sqrt(d2);
        x += dx * inv * 2.6;
        y += dy * inv * 1.6;
      }

      if (y > this.h + 10) {
        y = -8;
        x = Math.random() * this.w;
      }
      if (x > this.w + 10) x = -8;
      if (x < -10) x = this.w + 8;

      this.data[o] = x;
      this.data[o + 1] = y;
    }

    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.prog);
    gl.uniform2f(this.locRes, this.w, this.h);
    gl.uniform1f(this.locDpr, Math.min(window.devicePixelRatio || 1, 2));
    if (isDark) {
      gl.uniform3f(this.locCol, 0.92, 0.96, 1.0);
    } else {
      gl.uniform3f(this.locCol, 0.38, 0.56, 0.74);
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
}

/**
 * #21 Live Physics X-Ray Diagnostic Wireframe & Telemetry HUD.
 */
export function drawPhysicsXRay(ctx, info) {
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
    flakeStyle,
  } = info;

  ctx.save();

  // 1. Surface heightmap columns, baseSurfaceY geometry curves & avalanche stress colors
  for (let s = 0; s < surfaces.length; s++) {
    const surf = surfaces[s];
    if (surf.top < -20 || surf.top > h + 20) continue;

    // Cyan baseline geometry curve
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

    // Stress-colored heightmap bins
    for (let b = surf.minBin; b <= surf.maxBin; b += 2) {
      const val = surf.bins[b];
      if (val < 0.4) continue;
      const ratio = val / Math.max(1, surf.maxH);
      ctx.strokeStyle =
        ratio > 0.82
          ? "rgba(239, 68, 68, 0.9)"
          : ratio > 0.52
          ? "rgba(245, 158, 11, 0.85)"
          : "rgba(34, 197, 94, 0.8)";
      ctx.lineWidth = 2;
      const bx = surf.left + b * BIN_PX;
      const by = baseSurfaceY(surf, b, BIN_PX);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by - val);
      ctx.stroke();
    }

    // Tag badge
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "#22d3ee";
    ctx.fillText(
      `${surf.shape.toUpperCase()} · maxH=${Math.round(surf.maxH)}px`,
      surf.left + 6,
      Math.max(12, surf.top - 6)
    );
  }

  // 2. Floor bin ticks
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

  // Max floor ceiling dashed line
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

  // 3. Telemetry HUD Box (top-left)
  const hudX = 16;
  const hudY = 16;
  const hudW = 232;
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
    `Flakes: ${activeFlakes}  |  Surfaces: ${surfaces.length}`,
    `Wind: ${windCurrent >= 0 ? "+" : ""}${windCurrent.toFixed(2)}  |  Cap: ${Math.round(maxBottomH)}px`,
  ];
  for (let r = 0; r < rows.length; r++) {
    ctx.fillText(rows[r], hudX + 12, hudY + 39 + r * 17);
  }

  ctx.restore();
}
