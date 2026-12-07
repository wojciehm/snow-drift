/**
 * 360-Degree Radial Pie Command Wheel (Shadow DOM UI) for <snow-drift>.
 * Renders 7 interactive annular SVG sectors around a central preset hub,
 * auto-clamped inside the viewport so it never clips near screen corners,
 * paired with a compact contextual toggle tray for the selected sector.
 */

const SECTORS = [
  { id: "snow", label: "Snow", icon: "❄" },
  { id: "ice", label: "Ice", icon: "🧊" },
  { id: "thaw", label: "Thaw", icon: "🔥" },
  { id: "sky", label: "Sky", icon: "🌌" },
  { id: "santa", label: "Santa", icon: "🎅" },
  { id: "world", label: "World", icon: "⛄" },
  { id: "lab", label: "Lab", icon: "🔊" },
];

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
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
    "Z",
  ].join(" ");
}

export const RADIAL_MENU_CSS = `
.sd-dock-wrap{position:fixed;z-index:calc(var(--snow-drift-z,9990) + 2);display:none;align-items:center;gap:4px;padding:3px;border-radius:999px;border:1px solid rgba(148,163,184,.26);background:rgba(15,23,42,.84);color:#e2e8f0;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(2,6,23,.28);font:500 13px/1.2 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none}
.sd-dock-wrap[data-visible=true]{display:inline-flex}
.sd-dock-wrap[data-pos=bottom-right]{right:24px;bottom:44px}
.sd-dock-wrap[data-pos=bottom-left]{left:24px;bottom:44px}
.sd-dock-wrap[data-pos=top-right]{right:24px;top:22px}
.sd-dock-wrap[data-pos=top-left]{left:24px;top:22px}
.sd-dock-wrap[data-light=true]{background:rgba(255,255,255,.9);color:#0f172a;border-color:rgba(100,116,139,.25);box-shadow:0 8px 24px rgba(15,23,42,.1)}
.sd-toggle,.sd-wheel-trigger{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 11px;border-radius:999px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;transition:background-color .16s ease,color .16s ease,transform .16s cubic-bezier(.23,1,.32,1)}
.sd-wheel-trigger{padding:5px 9px;border-left:1px solid rgba(148,163,184,.2);border-radius:0 999px 999px 0}
.sd-wheel-trigger[data-hidden=true]{display:none}
.sd-toggle:hover,.sd-wheel-trigger:hover{color:#38bdf8;background:rgba(56,189,248,.1)}
.sd-dock-wrap[data-light=true] .sd-toggle:hover,.sd-dock-wrap[data-light=true] .sd-wheel-trigger:hover{color:#0284c7;background:rgba(2,132,199,.1)}
.sd-toggle:active,.sd-wheel-trigger:active{transform:scale(.96)}
.sd-toggle:focus-visible,.sd-wheel-trigger:focus-visible,.sd-chip:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}
.sd-toggle svg,.sd-wheel-trigger svg{width:16px;height:16px;flex-shrink:0;opacity:.82}
.sd-toggle[data-snow-active=true] svg{opacity:1;color:#38bdf8}
.sd-dock-wrap[data-light=true] .sd-toggle[data-snow-active=true] svg{color:#0284c7}
.sd-toggle[data-snow-mode=blizzard] svg{animation:sd-spin 3.2s linear infinite}
@keyframes sd-spin{to{transform:rotate(360deg)}}
.sd-radial-overlay{position:fixed;inset:0;z-index:calc(var(--snow-drift-z,9990) + 3);display:none;pointer-events:auto}
.sd-radial-overlay[data-open=true]{display:block}
.sd-radial-panel{position:fixed;display:flex;flex-direction:column;align-items:center;gap:12px;max-height:calc(100vh - 28px);overflow-y:auto;transform:scale(.95);opacity:0;transition:transform .18s cubic-bezier(.23,1,.32,1),opacity .18s ease}
.sd-radial-panel[data-dir=row]{flex-direction:row;align-items:center;overflow:visible}
.sd-radial-panel[data-dir=row-reverse]{flex-direction:row-reverse;align-items:center;overflow:visible}
.sd-radial-overlay[data-open=true] .sd-radial-panel{transform:scale(1);opacity:1}
.sd-wheel-box{position:relative;width:264px;height:264px;flex-shrink:0;border-radius:50%;background:radial-gradient(circle,rgba(15,23,42,.94) 0%,rgba(9,15,28,.97) 100%);border:1px solid rgba(148,179,214,.3);box-shadow:0 22px 54px rgba(2,6,23,.58);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
.sd-radial-overlay[data-light=true] .sd-wheel-box{background:radial-gradient(circle,rgba(255,255,255,.96) 0%,rgba(241,246,251,.98) 100%);border-color:rgba(30,58,95,.22);box-shadow:0 20px 48px rgba(15,23,42,.16)}
.sd-wheel-svg{width:264px;height:264px;display:block;overflow:visible}
.sd-sector{fill:rgba(30,41,59,.66);stroke:rgba(148,179,214,.22);stroke-width:1.2;cursor:pointer;transition:fill .15s ease,stroke .15s ease}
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
.sd-radial-overlay[data-light=true] .sd-hub-btn{background:#ffffff;color:#0f172a;border-color:rgba(2,132,199,.45);box-shadow:0 4px 14px rgba(15,23,42,.1)}
.sd-hub-btn:hover{border-color:#38bdf8;transform:translate(-50%,-50%) scale(1.03)}
.sd-hub-sub{font-size:9.5px;font-weight:500;opacity:.72;text-transform:uppercase;letter-spacing:.04em}
.sd-tray{width:296px;flex-shrink:0;padding:12px 14px;border-radius:14px;background:rgba(13,21,36,.95);border:1px solid rgba(148,179,214,.28);color:#e2e8f0;box-shadow:0 18px 42px rgba(2,6,23,.52);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font:500 12px/1.35 system-ui,-apple-system,sans-serif}
.sd-radial-overlay[data-light=true] .sd-tray{background:rgba(255,255,255,.95);color:#0f172a;border-color:rgba(30,58,95,.18);box-shadow:0 14px 34px rgba(15,23,42,.12)}
.sd-tray-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,.18)}
.sd-tray-title{font-weight:700;font-size:12.5px;letter-spacing:-.01em;color:#38bdf8}
.sd-radial-overlay[data-light=true] .sd-tray-title{color:#0284c7}
.sd-close-x{border:0;background:transparent;color:inherit;opacity:.7;cursor:pointer;font-size:14px;padding:2px 6px;border-radius:6px}
.sd-close-x:hover{opacity:1;background:rgba(148,163,184,.16)}
.sd-presets{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}
.sd-grid{display:flex;flex-wrap:wrap;gap:6px}
.sd-chip{display:inline-flex;align-items:center;gap:5px;min-height:29px;padding:4px 9px;border-radius:8px;border:1px solid rgba(148,163,184,.24);background:rgba(30,41,59,.55);color:inherit;font:600 11.5px/1.1 inherit;cursor:pointer;transition:border-color .14s ease,background-color .14s ease,color .14s ease}
.sd-radial-overlay[data-light=true] .sd-chip{background:rgba(241,245,249,.9);border-color:rgba(100,116,139,.24)}
.sd-chip:hover{border-color:#38bdf8}
.sd-chip[aria-pressed=true]{background:rgba(56,189,248,.18);border-color:#38bdf8;color:#38bdf8}
.sd-radial-overlay[data-light=true] .sd-chip[aria-pressed=true]{background:rgba(2,132,199,.12);border-color:#0284c7;color:#0284c7}
@media (prefers-reduced-motion:reduce){.sd-toggle[data-snow-mode=blizzard] svg{animation:none}.sd-radial-panel{transition:none}}
@media print{canvas,.sd-dock-wrap,.sd-radial-overlay{display:none!important}}
`;

export const DIAL_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.64 5.64l4.24 4.24M14.12 14.12l4.24 4.24M18.36 5.64l-4.24 4.24M9.88 14.12l-4.24 4.24"/></svg>`;

export class RadialWheelController {
  constructor(hostEl, shadowRoot) {
    this.host = hostEl;
    this.shadow = shadowRoot;
    this.selectedSector = "snow";
    this.isOpen = false;
    this.overlay = null;
    this.panel = null;
    this.hubModeEl = null;
    this.trayTitleEl = null;
    this.trayBodyEl = null;
    this.sectorEls = new Map();
    this.dotEls = new Map();

    this._onKeyDown = (e) => {
      if (e.key === "Escape" && this.isOpen) {
        this.close();
      }
    };
  }

  mount() {
    if (this.overlay || typeof document === "undefined") return;

    const overlay = document.createElement("div");
    overlay.className = "sd-radial-overlay";
    overlay.setAttribute("data-open", "false");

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
          <path class="sd-sector" data-sector="${sec.id}" tabindex="0" role="button" aria-label="${sec.label} effects" d="${d}"></path>
          <text class="sd-sector-icon" x="${iconPos.x.toFixed(1)}" y="${iconPos.y.toFixed(1)}">${sec.icon}</text>
          <text class="sd-sector-label" x="${labelPos.x.toFixed(1)}" y="${labelPos.y.toFixed(1)}">${sec.label}</text>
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
            <button type="button" class="sd-chip" data-preset="cozy">Cozy</button>
            <button type="button" class="sd-chip" data-preset="wonderland">Wonderland ✨</button>
            <button type="button" class="sd-chip" data-preset="arctic">Arctic</button>
            <button type="button" class="sd-chip" data-preset="minimal">Minimal</button>
          </div>
          <div class="sd-tray-head">
            <span class="sd-tray-title">Snow &amp; Engine</span>
            <button type="button" class="sd-close-x" aria-label="Close effects wheel">✕</button>
          </div>
          <div class="sd-grid sd-tray-body"></div>
        </div>
      </div>
    `;

    this.shadow.appendChild(overlay);
    this.overlay = overlay;
    this.panel = overlay.querySelector(".sd-radial-panel");
    this.hubModeEl = overlay.querySelector(".sd-hub-mode");
    this.trayTitleEl = overlay.querySelector(".sd-tray-title");
    this.trayBodyEl = overlay.querySelector(".sd-tray-body");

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

    overlay.querySelectorAll(".sd-sector-dot").forEach((el) => {
      this.dotEls.set(el.getAttribute("data-dot"), el);
    });

    overlay.querySelector(".sd-hub-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      this.host.cycleMode();
      this.syncUI();
    });

    overlay.querySelector(".sd-close-x").addEventListener("click", (e) => {
      e.stopPropagation();
      this.close();
    });

    overlay.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.applyPreset(btn.getAttribute("data-preset"));
      });
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) this.close();
    });
  }

  toggle(anchorEl) {
    if (this.isOpen) this.close();
    else this.open(anchorEl);
  }

  open(anchorEl) {
    if (!this.overlay) this.mount();
    if (!this.overlay) return;
    this.isOpen = true;
    this._anchorEl =
      anchorEl ||
      (this.shadow &&
        this.shadow.querySelector('.sd-dock-wrap[data-visible="true"]')) ||
      null;

    this.overlay.setAttribute("data-light", String(!this.host.isDark));
    this.overlay.setAttribute("data-open", "true");
    window.addEventListener("keydown", this._onKeyDown);
    this.selectSector(this.selectedSector);
  }

  _positionPanel() {
    if (!this.overlay || !this.panel || !this.isOpen) return;

    const docEl = document.documentElement;
    const vw = (docEl && docEl.clientWidth) || window.innerWidth || 1280;
    const vh = (docEl && docEl.clientHeight) || window.innerHeight || 720;

    let anchorRect = null;
    if (this._anchorEl && typeof this._anchorEl.getBoundingClientRect === "function") {
      const r = this._anchorEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) anchorRect = r;
    }

    const isRightHalf = anchorRect
      ? anchorRect.left + anchorRect.width * 0.5 > vw * 0.5
      : true;
    const isBottomHalf = anchorRect
      ? anchorRect.top + anchorRect.height * 0.5 > vh * 0.52
      : true;

    // Use side-by-side layout on desktop viewports (>= 640px) so total height is ~264px
    // and the menu tray is 100% visible right beside the wheel without ever clipping vertically!
    if (vw >= 640) {
      this.panel.setAttribute("data-dir", isRightHalf ? "row-reverse" : "row");
    } else {
      this.panel.setAttribute("data-dir", "column");
    }

    const panelW = this.panel.offsetWidth || (vw >= 640 ? 572 : 296);
    const panelH = this.panel.offsetHeight || (vw >= 640 ? 270 : 480);

    let left = vw - panelW - 20;
    let top = vh - panelH - 96;

    if (anchorRect) {
      left = isRightHalf ? anchorRect.right - panelW : anchorRect.left;
      top = isBottomHalf
        ? anchorRect.top - panelH - 14
        : anchorRect.bottom + 12;
    }

    // Clamp cleanly inside client viewport (excludes scrollbar width!) with 16px margin
    left = Math.max(16, Math.min(vw - panelW - 16, left));
    top = Math.max(16, Math.min(vh - panelH - 16, top));

    this.panel.style.left = `${Math.round(left)}px`;
    this.panel.style.top = `${Math.round(top)}px`;
  }

  close() {
    if (!this.overlay) return;
    this.isOpen = false;
    this.overlay.setAttribute("data-open", "false");
    window.removeEventListener("keydown", this._onKeyDown);
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
  }

  applyPreset(preset) {
    const h = this.host;
    if (preset === "minimal") {
      h.mode = "normal";
      h.setAttribute("flake-style", "dots");
      for (const a of [
        "icicles", "cornices", "crust", "frost", "aurora", "lights", "light-sources",
        "almanac", "snowballs", "birds", "chimneys", "parallax", "xray", "debug",
        "css-vars", "audio", "gyro",
      ]) {
        h.removeAttribute(a);
      }
      h.setAttribute("thaw", "off");
      h.setAttribute("santa", "off");
      h.setAttribute("renderer", "2d");
    } else if (preset === "cozy") {
      h.mode = "normal";
      h.setAttribute("flake-style", "mixed");
      h.setAttribute("icicles", "true");
      h.setAttribute("crust", "true");
      h.setAttribute("birds", "true");
      h.setAttribute("almanac", "true");
      h.setAttribute("scroll-physics", "true");
      h.setAttribute("bury", "off");
      h.setAttribute("thaw", "off");
      h.setAttribute("santa", "off");
      h.removeAttribute("aurora");
      h.removeAttribute("frost");
      h.removeAttribute("xray");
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
      h.setAttribute("thaw", "off");
      h.removeAttribute("xray");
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
      h.setAttribute("thaw", "off");
    }
    this.syncUI();
  }

  selectSector(id) {
    this.selectedSector = id;
    for (const [secId, el] of this.sectorEls.entries()) {
      el.setAttribute("data-selected", String(secId === id));
    }
    this.syncUI();
  }

  _isFlagOn(attr, defaultOn = false) {
    const raw = this.host.getAttribute(attr);
    if (raw === null) return defaultOn;
    const v = raw.trim().toLowerCase();
    if (v === "false" || v === "0" || v === "off" || v === "no") return false;
    return true;
  }

  _toggleAttr(attr, defaultOn = false) {
    const next = !this._isFlagOn(attr, defaultOn);
    this.host.setAttribute(attr, String(next));
    this.syncUI();
  }

  _cycleAttr(attr, values, currentFallback) {
    const cur = (this.host.getAttribute(attr) || currentFallback).trim().toLowerCase();
    const idx = values.indexOf(cur);
    const next = values[(idx + 1) % values.length];
    this.host.setAttribute(attr, next);
    this.syncUI();
  }

  syncUI() {
    if (!this.overlay || !this.isOpen) return;
    const h = this.host;
    this.overlay.setAttribute("data-light", String(!h.isDark));
    if (this.hubModeEl) {
      const m = h.mode;
      this.hubModeEl.textContent = m.charAt(0).toUpperCase() + m.slice(1);
    }

    // Sector active indicator dots
    const dotState = {
      snow: h.active,
      ice:
        this._isFlagOn("icicles") ||
        this._isFlagOn("cornices") ||
        this._isFlagOn("crust") ||
        this._isFlagOn("css-vars"),
      thaw: (h.getAttribute("thaw") || "off") !== "off",
      sky:
        this._isFlagOn("frost") ||
        this._isFlagOn("aurora") ||
        this._isFlagOn("lights") ||
        this._isFlagOn("almanac"),
      santa:
        ((h.getAttribute("santa") || "off") !== "off" && h.hasAttribute("santa")) ||
        this._isFlagOn("chimneys"),
      world: this._isFlagOn("snowballs") || this._isFlagOn("birds") || this._isFlagOn("chimneys"),
      lab:
        this._isFlagOn("audio") ||
        this._isFlagOn("xray") ||
        this._isFlagOn("debug") ||
        this._isFlagOn("gyro"),
    };
    for (const [k, on] of Object.entries(dotState)) {
      const dot = this.dotEls.get(k);
      if (dot) dot.setAttribute("data-on", String(Boolean(on)));
    }

    this._renderSectorTray(this.selectedSector);
    this._positionPanel();
  }

  _renderSectorTray(sec) {
    const h = this.host;
    const body = this.trayBodyEl;
    if (!body) return;
    body.innerHTML = "";

    const addToggle = (label, isOn, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sd-chip";
      b.setAttribute("aria-pressed", String(Boolean(isOn)));
      b.textContent = label;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });
      body.appendChild(b);
    };

    if (sec === "snow") {
      this.trayTitleEl.textContent = "❄ Snowfall & Render Engine";
      const fStyle = h.getAttribute("flake-style") || "mixed";
      addToggle(`Flakes: ${fStyle}`, true, () =>
        this._cycleAttr("flake-style", ["mixed", "crystals", "soft", "dots"], "mixed")
      );
      const rend = h.getAttribute("renderer") || "2d";
      addToggle(`WebGL2 Storm`, rend === "webgl", () => {
        h.setAttribute("renderer", rend === "webgl" ? "2d" : "webgl");
        this.syncUI();
      });
      addToggle("BG Parallax", this._isFlagOn("parallax"), () =>
        this._toggleAttr("parallax")
      );
      addToggle("Page Persist", this._isFlagOn("persist"), () =>
        this._toggleAttr("persist")
      );
    } else if (sec === "ice") {
      this.trayTitleEl.textContent = "🧊 Ice, Cornices & Drift Physics";
      addToggle("Icicles", this._isFlagOn("icicles"), () =>
        this._toggleAttr("icicles")
      );
      addToggle("Wind Cornices", this._isFlagOn("cornices"), () =>
        this._toggleAttr("cornices")
      );
      addToggle("Ice Crust", this._isFlagOn("crust"), () =>
        this._toggleAttr("crust")
      );
      addToggle("Scroll Shake", this._isFlagOn("scroll-physics", true), () =>
        this._toggleAttr("scroll-physics", true)
      );
      addToggle("CSS Card Sag", this._isFlagOn("css-vars"), () =>
        this._toggleAttr("css-vars")
      );
      const cap = h.getAttribute("max-floor-height") || "50vh";
      addToggle(`Max: ${cap}`, true, () =>
        this._cycleAttr("max-floor-height", ["64px", "25vh", "50vh", "75vh", "100vh"], "50vh")
      );
    } else if (sec === "thaw") {
      this.trayTitleEl.textContent = "🔥 Thaw & Warm Steam";
      const cur = (h.getAttribute("thaw") || "off").toLowerCase();
      addToggle("Thaw: Off", cur === "off", () => {
        h.setAttribute("thaw", "off");
        this.syncUI();
      });
      addToggle("Warm Cursor", cur === "cursor", () => {
        h.setAttribute("thaw", "cursor");
        this.syncUI();
      });
      addToggle("Full Ambient Melt", cur === "ambient", () => {
        h.setAttribute("thaw", "ambient");
        this.syncUI();
      });
      addToggle("Clear All Drifts", false, () => h.clearDrifts());
    } else if (sec === "sky") {
      this.trayTitleEl.textContent = "🌌 Frost, Aurora & Winter Light";
      addToggle("Corner Frost", this._isFlagOn("frost"), () =>
        this._toggleAttr("frost")
      );
      addToggle("Aurora & Glints", this._isFlagOn("aurora"), () =>
        this._toggleAttr("aurora")
      );
      addToggle("Light Cones", this._isFlagOn("lights"), () =>
        this._toggleAttr("lights")
      );
      addToggle("Dusk Almanac", this._isFlagOn("almanac"), () =>
        this._toggleAttr("almanac")
      );
    } else if (sec === "santa") {
      this.trayTitleEl.textContent = "🎅 Santa Sleigh, Gifts & Chimneys";
      const sOn = h.hasAttribute("santa") && h.getAttribute("santa") !== "off";
      addToggle("Auto Sleigh", sOn, () => {
        h.setAttribute("santa", sOn ? "off" : "on");
        this.syncUI();
      });
      addToggle("Fly Now!", false, () => h.flySanta({ wake: true }));
      const spd = h.getAttribute("santa-speed") || "1";
      addToggle(`Speed: ${spd}`, true, () =>
        this._cycleAttr("santa-speed", ["chill", "1", "fast", "turbo", "supersonic"], "1")
      );
      const gMode = h.getAttribute("santa-gifts") || "normal";
      addToggle(`Gifts: ${gMode}`, gMode !== "off", () =>
        this._cycleAttr("santa-gifts", ["normal", "rain", "rare", "off"], "normal")
      );
      addToggle("Chimneys", this._isFlagOn("chimneys"), () =>
        this._toggleAttr("chimneys")
      );
    } else if (sec === "world") {
      this.trayTitleEl.textContent = "⛄ Snowballs & Winter Birds";
      addToggle("Throw Snowballs", this._isFlagOn("snowballs"), () =>
        this._toggleAttr("snowballs")
      );
      addToggle("Winter Birds", this._isFlagOn("birds"), () =>
        this._toggleAttr("birds")
      );
      addToggle("Pack Fresh Snow", false, () => h.seedDrifts(0.8));
      addToggle("Trigger Avalanche", false, () => h.triggerAvalanche("all"));
    } else if (sec === "lab") {
      this.trayTitleEl.textContent = "🔊 Audio Synth, Mobile & X-Ray";
      addToggle("Web Audio Synth", this._isFlagOn("audio"), () => {
        this._toggleAttr("audio");
      });
      addToggle("Mobile Gyro & Haptics", this._isFlagOn("gyro"), () =>
        this._toggleAttr("gyro")
      );
      addToggle("Physics X-Ray HUD", this._isFlagOn("xray"), () =>
        this._toggleAttr("xray")
      );
    }
  }
}
