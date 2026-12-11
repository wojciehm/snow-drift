/**
 * 360-Degree Radial Pie Command Wheel (Shadow DOM UI) for <snow-drift>.
 * Renders 7 interactive annular SVG sectors around a central preset hub,
 * auto-clamped inside the viewport (and promoted to HTML5 Top Layer via
 * popover="manual" when supported so ancestor transforms/z-index never trap it),
 * paired with a non-destructive contextual toggle tray and live EN/PL/DE language switcher.
 */

import { getLocaleDict, formatChipLabel } from "./i18n.js";
import { clampSantaInt, normalizeGiftMode, normalizeSantaDefrost } from "./santa.js";

const SECTORS = [
  { id: "snow", label: "Snow", icon: "❄" },
  { id: "ice", label: "Ice", icon: "🧊" },
  { id: "thaw", label: "Thaw", icon: "🔥" },
  { id: "sky", label: "Sky", icon: "🌌" },
  { id: "santa", label: "Santa", icon: "🎅" },
  { id: "world", label: "World", icon: "⛄" },
  { id: "lab", label: "Lab", icon: "🔊" },
];

const PRESET_MANAGED_ATTRS = [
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
  "santa-defrost",
];

const SPEED_STEPS = [
  { key: "chill", num: 0.4 },
  { key: "cozy", num: 0.7 },
  { key: "1", num: 1 },
  { key: "fast", num: 2.5 },
  { key: "turbo", num: 6.5 },
  { key: "supersonic", num: 16 },
];

const TEAM_STEPS = [
  { reindeer: 1, elves: 0 },
  { reindeer: 3, elves: 2 },
  { reindeer: 6, elves: 3 },
  { reindeer: 9, elves: 5 },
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

export const DIAL_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.64 5.64l4.24 4.24M14.12 14.12l4.24 4.24M18.36 5.64l-4.24 4.24M9.88 14.12l-4.24 4.24"/></svg>`;

export class RadialWheelController {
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
    this.sectorEls = new Map();
    this.sectorLabelEls = new Map();
    this.dotEls = new Map();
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
    } catch (_) {}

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
            <button type="button" class="sd-chip" data-preset="wonderland" aria-pressed="false">Wonderland ✨</button>
            <button type="button" class="sd-chip" data-preset="arctic" aria-pressed="false">Arctic</button>
            <button type="button" class="sd-chip" data-preset="minimal" aria-pressed="false">Minimal</button>
          </div>
          <div class="sd-tray-head">
            <span class="sd-tray-title">Snow &amp; Engine</span>
            <div class="sd-tray-actions">
              <button type="button" class="sd-lang-btn" data-action="lang" title="Switch language (EN / PL / DE)">🌐 EN</button>
              <button type="button" class="sd-close-x" aria-label="Close effects wheel">✕</button>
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

    // Angular fallback for clicks landing on the wheel's outer rim, inner moat,
    // 2.4° radial gaps, or transparent square corners outside the circle.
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
        const angleDeg = (((Math.atan2(dy, dx) * 180) / Math.PI) + 90 + 360) % 360;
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
      } catch (_) {}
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
    const builtinDock =
      this.shadow && this.shadow.querySelector('.sd-dock-wrap[data-visible="true"]');
    this._anchorEl = anchorEl || builtinDock || null;
    this.openedFromDock = Boolean(
      this._anchorEl &&
        this._anchorEl.classList &&
        this._anchorEl.classList.contains("sd-dock-wrap")
    );

    this.overlay.setAttribute("data-light", String(!this.host.isDark));
    this.overlay.setAttribute("data-open", "true");
    if (typeof this.overlay.showPopover === "function") {
      try {
        this.overlay.showPopover();
      } catch (_) {}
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
      } catch (_) {}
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
    const vw = (docEl && docEl.clientWidth) || window.innerWidth || 1280;
    const vh = (docEl && docEl.clientHeight) || window.innerHeight || 720;

    const isCompact = vw < 350 || vh < 300 || (vw < 640 && vh < 500);
    const useRow = vw >= 640 || (vh < 500 && vw >= 460);
    this.panel.setAttribute("data-compact", String(isCompact));
    this.panel.setAttribute("data-mobile-col", String(!useRow && vw < 520));
    const margin = vw < 360 || vh < 380 ? 8 : 16;

    // Only compute anchor-derived coordinates when opening or on viewport resize,
    // so scrolling the page or clicking chips never teleports the open panel!
    if (this._lockedLeft === null || this._lockedTop === null) {
      let anchorRect = null;
      if (this._anchorEl && typeof this._anchorEl.getBoundingClientRect === "function") {
        const r = this._anchorEl.getBoundingClientRect();
        if (
          r.width > 0 &&
          r.height > 0 &&
          r.bottom > 0 &&
          r.top < vh &&
          r.right > 0 &&
          r.left < vw
        ) {
          anchorRect = r;
        }
      }

      const isRightHalf = anchorRect
        ? anchorRect.left + anchorRect.width * 0.5 > vw * 0.5
        : true;
      const isBottomHalf = anchorRect
        ? anchorRect.top + anchorRect.height * 0.5 > vh * 0.52
        : true;

      if (useRow) {
        this.panel.setAttribute("data-dir", isRightHalf ? "row-reverse" : "row");
      } else {
        this.panel.setAttribute("data-dir", "column");
      }

      const panelW = this.panel.offsetWidth || (useRow ? (isCompact ? 472 : 584) : 308);
      const panelH = this.panel.offsetHeight || (useRow ? (isCompact ? 216 : 270) : 480);

      let left = vw - panelW - Math.max(margin, 12);
      let top = vh - panelH - 96;

      if (anchorRect) {
        left = isRightHalf ? anchorRect.right - panelW : anchorRect.left;
        top = isBottomHalf
          ? anchorRect.top - panelH - 14
          : anchorRect.bottom + 12;
      }

      left = Math.max(margin, Math.min(vw - panelW - margin, left));
      top = Math.max(margin, Math.min(vh - panelH - margin, top));

      this._lockedLeft = Math.round(left);
      this._lockedTop = Math.round(top);
    } else {
      // Keep existing locked position, only clamping if sector height grew past viewport edge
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
      } catch (_) {}
    }
    window.removeEventListener("keydown", this._onKeyDown, true);
    if (wasOpen && anchor && anchor.isConnected) {
      const target =
        (fromDock && typeof anchor.querySelector === "function"
          ? anchor.querySelector(".sd-wheel-trigger")
          : null) || anchor;
      if (target && typeof target.focus === "function") {
        try {
          target.focus({ preventScroll: true });
        } catch (_) {}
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
    const next =
      idx !== -1
        ? TEAM_STEPS[(idx + 1) % TEAM_STEPS.length]
        : TEAM_STEPS.find((t) => t.reindeer > curR) || TEAM_STEPS[0];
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
      this.langBtnEl.textContent = `🌐 ${lang.toUpperCase()}`;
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
      this.hubModeEl.textContent =
        dict.hubMode[m] || m.charAt(0).toUpperCase() + m.slice(1);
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
      ice:
        h._iciclesEnabled ||
        h._cornicesEnabled ||
        h._crustEnabled ||
        h._cssVarsEnabled,
      thaw: h._thawMode !== "off",
      sky:
        h._frostEnabled ||
        h._auroraEnabled ||
        h._lightsEnabled ||
        h._almanacEnabled,
      santa: h._santaMode !== "off" || h._chimneysEnabled,
      world:
        h._snowballsEnabled ||
        h._birdsEnabled ||
        h._chimneysEnabled,
      lab:
        h._audioEnabled ||
        h._xrayEnabled ||
        h._gyroEnabled ||
        h._hapticsEnabled,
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
      add("parallax", dict.chips.parallax, h._parallaxEnabled, () =>
        this._toggleAttr("parallax", h._parallaxEnabled)
      );
      add("persist", dict.chips.persist, h._persistEnabled, () =>
        this._toggleAttr("persist", h._persistEnabled)
      );
    } else if (sec === "ice") {
      add("icicles", dict.chips.icicles, h._iciclesEnabled, () =>
        this._toggleAttr("icicles", h._iciclesEnabled)
      );
      add("cornices", dict.chips.cornices, h._cornicesEnabled, () =>
        this._toggleAttr("cornices", h._cornicesEnabled)
      );
      add("crust", dict.chips.crust, h._crustEnabled, () =>
        this._toggleAttr("crust", h._crustEnabled)
      );
      add("scroll", dict.chips.scroll, h._scrollPhysicsEnabled, () =>
        this._toggleAttr("scroll-physics", h._scrollPhysicsEnabled)
      );
      add("css-vars", dict.chips["css-vars"], h._cssVarsEnabled, () =>
        this._toggleAttr("css-vars", h._cssVarsEnabled)
      );
      const cap = (h.getAttribute("max-floor-height") || "50vh").trim();
      add(
        "max-cap",
        formatChipLabel(lang, "max-cap", cap),
        true,
        () =>
          this._cycleAttr(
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
      add("frost", dict.chips.frost, h._frostEnabled, () =>
        this._toggleAttr("frost", h._frostEnabled)
      );
      add("aurora", dict.chips.aurora, h._auroraEnabled, () =>
        this._toggleAttr("aurora", h._auroraEnabled)
      );
      const lightsOn = h._lightsEnabled;
      add("lights", dict.chips.lights, lightsOn, () => {
        this._activePreset = null;
        const next = !lightsOn;
        if (next) this._wakeIfPaused();
        h.setAttribute("lights", String(next));
      });
      add("almanac", dict.chips.almanac, h._almanacEnabled, () =>
        this._toggleAttr("almanac", h._almanacEnabled)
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
            const pastMid =
              sf &&
              !sf.done &&
              Math.abs(sf.x - sf.startX) / Math.max(1, Math.abs(sf.endX - sf.startX)) > 0.55;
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
        formatChipLabel(lang, "santa-team", `${curR}🦌 ${curE}🧝`),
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
      add("snowballs", dict.chips.snowballs, h._snowballsEnabled, () =>
        this._toggleAttr("snowballs", h._snowballsEnabled)
      );
      add("birds", dict.chips.birds, h._birdsEnabled, () =>
        this._toggleAttr("birds", h._birdsEnabled)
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
      add("audio", dict.chips.audio, h._audioEnabled, () =>
        this._toggleAttr("audio", h._audioEnabled)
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

    // Non-destructive in-place DOM reconciliation when staying on the same sector:
    // preserves active mousedown->mouseup target identity (DEF-PKG-01) and keyboard focus (DEF-PKG-17)!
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
}
