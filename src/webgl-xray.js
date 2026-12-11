/**
 * Advanced Rendering & Diagnostics:
 * - #19 Multi-depth out-of-focus camera bokeh parallax layer (3D scroll & pointer depth)
 * - #20 WebGL2 hardware-accelerated 6-arm crystal & vortex storm layer (1,200–2,400 GPU flakes)
 * - #21 Live Physics X-Ray wireframe & telemetry HUD
 */

import { BIN_PX, baseSurfaceY } from "./physics.js";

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

/**
 * #19 Depth-of-Field Bokeh Parallax Layer.
 * Sits right behind the sharp foreground canvas by default (--snow-drift-z - 1)
 * so opaque page sections never hide it; override --snow-drift-bg-z if needed.
 */
export class ParallaxBackgroundSnow {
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
    c.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-bg-z,calc(var(--snow-drift-z,9990) - 1));display:none;";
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
      // Two optical depth bands: distant horizon mist (depth ~0.3) + near out-of-focus lens bokeh (depth ~0.85)
      const nearLens = this.flakes.length % 4 === 0;
      const depth = nearLens ? 0.72 + Math.random() * 0.28 : 0.22 + Math.random() * 0.34;
      this.flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        depth,
        r: nearLens ? 7.5 + Math.random() * 7.5 : 2.6 + Math.random() * 3.4,
        vy: nearLens ? 0.75 + Math.random() * 0.55 : 0.24 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
        alpha: nearLens ? 0.24 + Math.random() * 0.22 : 0.32 + Math.random() * 0.28,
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

    const targetCamX =
      mouseX >= 0 && mouseX <= this.w && this.w > 0
        ? (mouseX / this.w - 0.5) * -36
        : 0;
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
}

/**
 * #20 Hardware-Accelerated WebGL2 Crystal & Vortex Storm Layer
 * (1,200–2,400 6-arm star crystals & turbulent snow particles at near-zero CPU draw cost).
 */
export class WebGLStormRenderer {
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
    c.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none;";
    c.addEventListener("webglcontextlost", this._onContextLost);
    shadowRoot.insertBefore(c, beforeNode || null);
    this.canvas = c;

    const gl =
      c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) ||
      c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    // a_flake.xy = position, a_flake.z = sizePx, a_flake.w = signed alpha (<0 = 6-arm crystal star, >0 = bright powder)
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
    const activeCount =
      mode === "blizzard" ? this.count : mode === "light" ? 1200 : 1750;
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
    if (!gl || (gl.isContextLost && gl.isContextLost())) {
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
      gl.uniform3f(this.locCol, 0.88, 0.96, 1.0);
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
    `Wind: ${windCurrent >= 0 ? "+" : ""}${windCurrent.toFixed(2)}  |  Cap: ${Math.round(maxBottomH)}px`,
  ];
  for (let r = 0; r < rows.length; r++) {
    ctx.fillText(rows[r], hudX + 12, hudY + 39 + r * 17);
  }

  ctx.restore();
}
