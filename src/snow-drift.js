import {
  BIN_PX,
  MODES,
  modeConfig,
  parseBorderRadiusPx,
  parseFloorHeightCap,
  classifySurfaceShape,
  ensureBinsArray,
  baseSurfaceY,
  sampleFloorSlope,
  sampleSurfaceSlope,
  slopeFactor,
  relaxRange,
  depositOnSurface,
  depositBottom,
  findAvalanchePeak,
  shearAvalanche,
  applyScrollToSurface,
  isOccludedBySticky,
} from "./physics.js";
import {
  clampSantaInt,
  parseSantaSpeed,
  parseSantaInterval,
  normalizeGiftMode,
  normalizeSantaDefrost,
  getRudolphNoseCoords,
  getSleighTailX,
  computeSantaTargetY,
  createGiftObject,
  createSantaFlight,
  rescheduleFlightGifts,
  stepSantaFlight,
  stepSantaDust,
  drawSantaDust,
  drawSantaFlight,
  drawSantaGifts,
} from "./santa.js";
import {
  FLAKE_STYLES,
  normalizeFlakeStyle,
  pickFlakeKind,
  buildFlakeSpriteAtlas,
} from "./flakes.js";
import {
  stepSurfaceCornicesAndCrust,
  drawCornicesAndCrust,
  stepIceAndThaw,
  drawIceAndSteam,
  shatterIciclesNear,
} from "./ice.js";
import {
  computeAlmanacPalette,
  drawAuroraAndDiamondDust,
  collectDomLights,
  drawVolumetricLights,
  CornerFrostLayer,
} from "./atmosphere.js";
import {
  SnowballManager,
  WinterBirdFlock,
  ChimneyManager,
} from "./world.js";
import {
  WinterAudioSynth,
  triggerMicroHaptic,
} from "./audio.js";
import {
  ParallaxBackgroundSnow,
  WebGLStormRenderer,
  drawPhysicsXRay,
} from "./webgl-xray.js";
import {
  RADIAL_MENU_CSS,
  DIAL_ICON_SVG,
  RadialWheelController,
} from "./radial-menu.js";
import {
  SUPPORTED_LANGS,
  normalizeLangCode,
  registerLocale,
  resolveSnowLang,
  getLocaleDict,
} from "./i18n.js";

const DEFAULT_STORAGE_KEY = "snow-drift-mode";
const PERSIST_SESSION_KEY = "snow-drift-persist-v2";
const PERSIST_PREF_KEY = "snow-drift-persist-enabled";
const MAX_POOL = 360;
const MAX_CHUNKS = 280;
const MAX_GIFTS = 64;

const SNOWFLAKE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93"/><path d="m10 4 2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2"/></svg>`;

function parseBoolAttr(val, fallback) {
  if (val === null || val === undefined) return fallback;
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

function safeStorage(kind) {
  try {
    const s = typeof window !== "undefined" ? window[kind] : undefined;
    return s && typeof s.getItem === "function" ? s : null;
  } catch (_) {
    return null;
  }
}

let __colorProbeCtx = null;

export function parseRgbLuminance(cssColor) {
  if (!cssColor) return null;
  const raw = String(cssColor).trim();
  if (!raw || raw === "transparent" || raw === "rgba(0, 0, 0, 0)") return null;

  const m = raw.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.%]+))?\s*\)$/i
  );
  if (m) {
    let alpha = 1;
    if (m[4] !== undefined) {
      alpha = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    }
    if (alpha < 0.15) return null;
    const r = parseFloat(m[1]);
    const g = parseFloat(m[2]);
    const b = parseFloat(m[3]);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // CSS Color Level 4 oklch(L C H [/ A]) & oklab(L a b [/ A]) where L is 0..1 or 0%..100%
  const okMatch = raw.match(
    /^ok(?:lch|lab)\(\s*([\d.]+)(%?)\s+[-\d.%]+[\s,]+[-\d.degturnradgrad%]+(?:\s*\/\s*([\d.%]+))?\s*\)$/i
  );
  if (okMatch) {
    let alpha = 1;
    if (okMatch[3] !== undefined) {
      alpha = okMatch[3].endsWith("%") ? parseFloat(okMatch[3]) / 100 : parseFloat(okMatch[3]);
    }
    if (alpha < 0.15) return null;
    const lRaw = parseFloat(okMatch[1]);
    const l01 = okMatch[2] === "%" ? lRaw / 100 : lRaw;
    // Perceptual lightness L (Oklab cube-root transfer): approximate sRGB Y ~ L^3 * 255
    const y = Math.max(0, Math.min(1, l01 * l01 * l01));
    return y * 255;
  }

  // CIE lab(L a b [/ A]) & lch(L C H [/ A]) where L is 0..100
  const labMatch = raw.match(
    /^(?:lab|lch)\(\s*([\d.]+)%?\s+[-\d.%]+[\s,]+[-\d.degturnradgrad%]+(?:\s*\/\s*([\d.%]+))?\s*\)$/i
  );
  if (labMatch) {
    let alpha = 1;
    if (labMatch[2] !== undefined) {
      alpha = labMatch[2].endsWith("%") ? parseFloat(labMatch[2]) / 100 : parseFloat(labMatch[2]);
    }
    if (alpha < 0.15) return null;
    return Math.max(0, Math.min(255, (parseFloat(labMatch[1]) / 100) * 255));
  }

  // Universal browser fallback via 1x1 2D canvas for color(display-p3 ...), color-mix(), hwb(), etc.
  if (typeof document !== "undefined") {
    try {
      if (!__colorProbeCtx) {
        const c = document.createElement("canvas");
        c.width = 1;
        c.height = 1;
        __colorProbeCtx = c.getContext("2d", { willReadFrequently: true });
      }
      if (__colorProbeCtx) {
        __colorProbeCtx.clearRect(0, 0, 1, 1);
        __colorProbeCtx.fillStyle = "rgba(0, 0, 0, 0)";
        __colorProbeCtx.fillStyle = raw;
        __colorProbeCtx.fillRect(0, 0, 1, 1);
        const px = __colorProbeCtx.getImageData(0, 0, 1, 1).data;
        if (px[3] < 38) return null;
        return 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2];
      }
    } catch (_) {}
  }
  return null;
}

function isElementRendered(el) {
  if (!el || typeof window === "undefined") return false;
  if (el.offsetParent !== null) return true;
  const cs = window.getComputedStyle(el);
  return cs.display !== "none" && cs.visibility !== "hidden" && cs.position === "fixed";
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

const BaseElement =
  typeof HTMLElement !== "undefined" ? HTMLElement : class {};

export class SnowDriftElement extends BaseElement {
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
      "santa-defrost",
      "santa-audio-src",
      "santa-message",
      "icicles",
      "thaw",
      "cornices",
      "crust",
      "frost",
      "aurora",
      "lights",
      "light-sources",
      "almanac",
      "scroll-physics",
      "snowballs",
      "gyro",
      "haptics",
      "birds",
      "chimneys",
      "css-vars",
      "persist",
      "audio",
      "parallax",
      "renderer",
      "xray",
      "debug",
      "lang",
      "telemetry-endpoint",
      "telemetry-gtag",
    ];
  }

  static registerLocale(code, dict) {
    return registerLocale(code, dict);
  }

  static get supportedLangs() {
    return [...SUPPORTED_LANGS];
  }

  constructor() {
    super();
    if (typeof window === "undefined") return;

    this._shadow = this.attachShadow({ mode: "open" });
    this._w = 0;
    this._h = 0;
    this._bottomBins = new Float32Array(0);
    this._visibleSurfaces = [];
    this._controlRects = [];
    this._trackedElements = new Set();
    this._flakes = [];
    this._chunks = [];
    this._flakeAtlas = null;
    this._santaFlight = null;
    this._santaDust = [];
    this._santaGifts = [];
    this._rudolphTunnels = [];
    this._nextSantaFrame = 300;
    this._iceShards = [];
    this._iceDrips = [];
    this._thawSteam = [];
    this._domLights = [];
    this._frost = new CornerFrostLayer();
    this._snowballs = new SnowballManager();
    this._birds = new WinterBirdFlock();
    this._chimneys = new ChimneyManager();
    this._audio = new WinterAudioSynth();
    this._parallax = new ParallaxBackgroundSnow();
    this._webgl = new WebGLStormRenderer();
    this._radial = null;

    this._rafId = null;
    this._idleHandle = null;
    this._usingIdleCallback = false;
    this._frameCounter = 0;
    this._lastTickTime = 0;
    this._fps = 60;
    this._lastScrollY = 0;
    this._scrollImpulse = 0;
    this._mouseX = -9999;
    this._mouseY = -9999;

    this._densityWaveFactor = 1.0;
    this._densityTargetFactor = 1.0;
    this._nextDensityShiftFrame = 180;
    this._windCurrent = 0.0;
    this._windTarget = 0.0;
    this._gustFramesLeft = 0;
    this._nextGustFrame = 240;

    this._currentMode = "normal";
    this._lastActiveMode = "normal";
    this._userLang = "";
    this._resolvedLang = "en";
    this._isDark = true;
    this._lastCssWind = "";
    this._syncingInitMode = false;
    this._syncingPersistAttr = false;
    this._syncingLangAttr = false;
    this._themeObserver = null;
    this._connected = false;
    this._didPreseed = false;
    this._didRestorePersist = false;
    this._gyroActive = false;
    this._activeMs = 0;
    this._everActive = false;
    this._viewFlushed = false;
    this._activeViewFlushed = false;
    this._stats = {
      flakesLanded: 0,
      giftsDropped: 0,
      giftsUnwrapped: 0,
      snowballsThrown: 0,
      santaHits: 0,
      santaFlights: 0,
      birdsSpooked: 0,
      avalanches: 0,
      iciclesShattered: 0,
      wheelOpens: 0,
    };
    this._flushedStats = {
      activeSeconds: 0,
      ...this._stats,
    };

    this._onScroll = this._handleScroll.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerCancel = this._cancelSnowballPack.bind(this);
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
    this._onPageHide = this._handlePageHide.bind(this);
    this._onDeviceOrientation = this._handleDeviceOrientation.bind(this);
    this._onDeviceMotion = this._handleDeviceMotion.bind(this);
    this._onDocClick = this._handleDocClick.bind(this);
    this._onDocClickCapture = this._handleDocClickCapture.bind(this);
    this._onDocKeyDown = this._handleDocKeyDown.bind(this);
    this._onDocContextMenu = this._handleDocContextMenu.bind(this);
    this._tickBound = this._tick.bind(this);
    this._lastGiftTap = null;
    this._lastShakeAt = 0;

    this._renderShadowDOM();
  }

  _renderShadowDOM() {
    this._shadow.innerHTML = `<style>:host{display:contents}canvas{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;pointer-events:none;z-index:var(--snow-drift-z,9990);display:none}${RADIAL_MENU_CSS}</style><canvas part="canvas" aria-hidden="true"></canvas><div class="sd-dock-wrap" part="dock"><button type="button" class="sd-toggle" part="toggle" aria-pressed="true">${SNOWFLAKE_SVG}<span class="sd-label" part="label">Snow: Normal</span></button><button type="button" class="sd-wheel-trigger" part="wheel-trigger" aria-label="Open 360-degree winter effects wheel" title="Open 360-degree Effects Wheel">${DIAL_ICON_SVG}</button></div>`;

    this._canvas = this._shadow.querySelector("canvas");
    this._ctx = this._canvas ? this._canvas.getContext("2d") : null;
    this._dockWrap = this._shadow.querySelector(".sd-dock-wrap");
    this._builtinBtn = this._shadow.querySelector(".sd-toggle");
    this._builtinLabel = this._shadow.querySelector(".sd-label");
    this._wheelBtn = this._shadow.querySelector(".sd-wheel-trigger");

    this._parallax.mount(this._shadow);
    this._radial = new RadialWheelController(this, this._shadow);

    if (this._builtinBtn) {
      this._builtinBtn.addEventListener("click", () => this.cycleMode());
      this._builtinBtn.addEventListener("contextmenu", (e) => {
        if ((this.getAttribute("controls") || "").trim().toLowerCase() !== "pill") {
          e.preventDefault();
          this.toggleMenu(this._dockWrap);
        }
      });
    }
    if (this._wheelBtn) {
      this._wheelBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleMenu(this._dockWrap);
      });
    }
  }

  connectedCallback() {
    if (typeof window === "undefined" || !this._ctx) return;
    this._connected = true;

    const ss = safeStorage("sessionStorage");
    if (!this.hasAttribute("persist") && ss) {
      try {
        if (ss.getItem(PERSIST_PREF_KEY) === "true") {
          this._syncingPersistAttr = true;
          this.setAttribute("persist", "true");
          this._syncingPersistAttr = false;
        }
      } catch (_) {}
    }

    this._syncZIndex();
    this._syncControlsVisibility(false);
    this._resolveLangState(true);
    this._resolveInitialMode();
    this._updateThemeState(true);
    this._syncToggleAttributes();
    this._audio.setSantaAudioSrc(this.getAttribute("santa-audio-src") || "");
    this._audio.setEnabled(this.active && this._audioEnabled);
    this._syncGyroListeners();
    if (this._radial) {
      this._radial.rebindIfConnected();
    }

    window.addEventListener("scroll", this._onScroll, { passive: true });
    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    window.addEventListener("pointerdown", this._onPointerDown, { passive: true });
    window.addEventListener("pointerup", this._onPointerUp, { passive: true });
    window.addEventListener("pointercancel", this._onPointerCancel, { passive: true });
    window.addEventListener("resize", this._onResize, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", this._onResize, { passive: true });
    }
    window.addEventListener("pagehide", this._onPageHide);
    document.addEventListener("visibilitychange", this._onVisibility);
    document.addEventListener("click", this._onDocClickCapture, true);
    document.addEventListener("click", this._onDocClick);
    document.addEventListener("keydown", this._onDocKeyDown);
    document.addEventListener("contextmenu", this._onDocContextMenu);

    if (typeof MutationObserver !== "undefined") {
      this._themeObserver = new MutationObserver((mutations) => {
        this._updateThemeState();
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].attributeName === "lang") {
            this._resolveLangState(false);
            break;
          }
        }
      });
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: [
          "class",
          "data-theme",
          "data-scheme",
          "data-color-mode",
          "data-bs-theme",
          "style",
          "lang",
        ],
      });
      if (document.body) {
        this._themeObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ["class", "data-theme", "data-scheme", "style", "lang"],
        });
      }
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          if (this._connected && this.active && this._w > 0) {
            this.refresh();
          }
        })
        .catch(() => {});
    }

    const bootEngine = () => {
      this._idleHandle = null;
      if (!this._connected) return;
      this._handleResize();
      this._restorePersistSnapshot();
      this._syncModeState(true);
      this._applyInitialPreseed();
    };

    if (this._persistEnabled) {
      this._usingIdleCallback = false;
      this._idleHandle = window.setTimeout(bootEngine, 0);
    } else if (typeof window.requestIdleCallback === "function") {
      this._usingIdleCallback = true;
      this._idleHandle = window.requestIdleCallback(bootEngine);
    } else {
      this._usingIdleCallback = false;
      this._idleHandle = window.setTimeout(bootEngine, 120);
    }
  }

  disconnectedCallback() {
    this.flushTelemetry();
    this._savePersistSnapshot();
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
    window.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("pointercancel", this._onPointerCancel);
    window.removeEventListener("resize", this._onResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", this._onResize);
    }
    window.removeEventListener("pagehide", this._onPageHide);
    document.removeEventListener("visibilitychange", this._onVisibility);
    document.removeEventListener("click", this._onDocClickCapture, true);
    document.removeEventListener("click", this._onDocClick);
    document.removeEventListener("keydown", this._onDocKeyDown);
    document.removeEventListener("contextmenu", this._onDocContextMenu);
    this._syncGyroListeners();

    if (this._themeObserver) {
      this._themeObserver.disconnect();
      this._themeObserver = null;
    }

    this._cancelSnowballPack();
    this._clearCssVars();
    this._trackedElements.clear();
    this._controlRects = [];
    if (this._radial) this._radial.destroy();
    this._webgl.destroy();
    this._audio.destroy();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal || !this._connected) return;
    if (this._radial) this._radial.onExternalAttrMutated();
    switch (name) {
      case "mode":
        if (!this._syncingInitMode && newVal) {
          const cleanMode = newVal.trim().toLowerCase();
          if (MODES.includes(cleanMode) && cleanMode !== this._currentMode) {
            this._setModeInternal(cleanMode, false, false);
          }
        }
        break;
      case "flake-style":
        this._reassignFlakeKinds();
        break;
      case "z-index":
        this._syncZIndex();
        break;
      case "controls":
        this._syncControlsVisibility(true);
        break;
      case "controls-position":
        this._syncControlsVisibility(false);
        if (this._radial && this._radial.isOpen && this._radial.openedFromDock) {
          this._radial.reposition(true);
        }
        break;
      case "toggle-selector":
        this._syncToggleAttributes();
        this._refreshControlRects();
        break;
      case "lang":
        if (!this._syncingLangAttr) {
          this._userLang = "";
          this._resolveLangState(false);
        }
        break;
      case "theme":
        this._updateThemeState(true);
        break;
      case "persist": {
        const ss = safeStorage("sessionStorage");
        if (!this._syncingPersistAttr && ss) {
          try {
            const on = this._persistEnabled;
            ss.setItem(PERSIST_PREF_KEY, String(on));
            if (!on) ss.removeItem(PERSIST_SESSION_KEY);
          } catch (_) {}
        }
        break;
      }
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
      case "santa-reindeer":
      case "santa-elves":
        if (this._santaFlight && !this._santaFlight.done) {
          this._santaFlight.reindeer = clampSantaInt(
            this.getAttribute("santa-reindeer"),
            3,
            1,
            9
          );
          this._santaFlight.elves = clampSantaInt(
            this.getAttribute("santa-elves"),
            2,
            0,
            5
          );
        }
        break;
      case "santa-speed":
        if (this._santaFlight && !this._santaFlight.done) {
          const nextMult = parseSantaSpeed(newVal, 1);
          this._santaFlight.speedMult = nextMult;
          this._santaFlight.vx =
            this._santaFlight.dir * this._santaFlight.baseSpeed * nextMult;
        }
        this._scheduleNextSanta(false);
        break;
      case "santa-gifts":
        if (newVal && normalizeGiftMode(newVal) === "off") {
          this._santaGifts.length = 0;
        }
        if (this._santaFlight && !this._santaFlight.done) {
          rescheduleFlightGifts(this._santaFlight, newVal ?? "normal");
        }
        break;
      case "santa-defrost": {
        const nextDefrost = normalizeSantaDefrost(newVal);
        if (this._santaFlight && !this._santaFlight.done) {
          this._santaFlight.defrost = nextDefrost;
          this._santaFlight.drawOverFloor = nextDefrost !== "off";
          if (this._h > 0) {
            this._santaFlight.targetBaseY = computeSantaTargetY(
              this._h,
              this._santaFlight.scale,
              nextDefrost,
              this._floorEnabled ? this._maxFloorSnowHeight() : 0
            );
          }
        }
        if (nextDefrost !== "tunnel") {
          this._rudolphTunnels.length = 0;
        }
        break;
      }
      case "santa-audio-src":
        this._audio.setSantaAudioSrc(newVal || "");
        break;
      case "audio":
        this._audio.setSantaAudioSrc(this.getAttribute("santa-audio-src") || "");
        this._audio.setEnabled(this.active && this._audioEnabled);
        break;
      case "snowballs":
        if (!this._snowballsEnabled) this._cancelSnowballPack();
        break;
      case "gyro":
        this._syncGyroListeners();
        break;
      case "css-vars":
        if (!this._cssVarsEnabled) this._clearCssVars();
        else this.refresh();
        break;
      case "lights":
      case "light-sources":
      case "chimneys":
        this.refresh();
        break;
      case "frost":
        if (this._frostEnabled && this._w > 0) {
          this._frost.rebuild(this._w, this._h, this._isDark);
        }
        break;
      case "renderer":
        if (!this._ensureWebGL() && this._webglRequested && this._w > 0) {
          this._webgl.resize(this._w, this._h);
        }
        break;
      case "parallax":
        if (this._w > 0) this._parallax.resize(this._w, this._h);
        break;
      default:
        break;
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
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

  get lang() {
    if (!this._connected && typeof document !== "undefined") {
      return resolveSnowLang({
        savedLang: this._userLang,
        attrLang: this.getAttribute("lang"),
        docLang:
          (document.documentElement && document.documentElement.getAttribute("lang")) ||
          (document.body && document.body.getAttribute("lang")) ||
          "",
        navLang: typeof navigator !== "undefined" ? navigator.language : "",
      });
    }
    return this._resolvedLang || "en";
  }

  set lang(nextLang) {
    const raw = String(nextLang || "auto").trim().toLowerCase();
    this._userLang = "";
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        if (raw === "auto" || !raw) {
          ls.removeItem(`${key}-lang`);
        } else {
          const norm = normalizeLangCode(raw);
          if (norm) ls.setItem(`${key}-lang`, norm);
        }
      } catch (_) {}
    }
    this._syncingLangAttr = true;
    if (!raw) this.removeAttribute("lang");
    else this.setAttribute("lang", raw);
    this._syncingLangAttr = false;
    this._resolveLangState(false);
  }

  cycleLang() {
    const cur = this.lang;
    const idx = SUPPORTED_LANGS.indexOf(cur);
    const next = SUPPORTED_LANGS[(idx + 1) % SUPPORTED_LANGS.length] || "en";
    this._userLang = next;
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        ls.setItem(`${key}-lang`, next);
      } catch (_) {}
    }
    this._resolvedLang = next;
    this._syncToggleAttributes();
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
    }
    this.dispatchEvent(
      new CustomEvent("snow-drift:lang", {
        bubbles: true,
        composed: true,
        detail: { lang: next },
      })
    );
    return next;
  }

  get active() {
    return this._currentMode !== "off";
  }

  get isDark() {
    return this._isDark;
  }

  get santaFlying() {
    return Boolean(this._santaFlight && !this._santaFlight.done);
  }

  get stats() {
    return {
      activeSeconds: Math.round(this._activeMs / 1000),
      ...this._stats,
    };
  }

  recordWheelOpen() {
    this._stats.wheelOpens++;
  }

  flushTelemetry() {
    if (typeof window === "undefined") return null;
    if (this.active) this._everActive = true;

    const curActiveSec = Math.round(this._activeMs / 1000);
    const delta = {
      pageviews: this._viewFlushed ? 0 : 1,
      activeViews: !this._activeViewFlushed && this._everActive ? 1 : 0,
      activeSeconds: Math.max(0, curActiveSec - this._flushedStats.activeSeconds),
      flakesLanded: Math.max(0, this._stats.flakesLanded - this._flushedStats.flakesLanded),
      giftsDropped: Math.max(0, this._stats.giftsDropped - this._flushedStats.giftsDropped),
      giftsUnwrapped: Math.max(0, this._stats.giftsUnwrapped - this._flushedStats.giftsUnwrapped),
      snowballsThrown: Math.max(0, this._stats.snowballsThrown - this._flushedStats.snowballsThrown),
      santaHits: Math.max(0, this._stats.santaHits - this._flushedStats.santaHits),
      santaFlights: Math.max(0, this._stats.santaFlights - this._flushedStats.santaFlights),
      birdsSpooked: Math.max(0, this._stats.birdsSpooked - this._flushedStats.birdsSpooked),
      avalanches: Math.max(0, this._stats.avalanches - this._flushedStats.avalanches),
      iciclesShattered: Math.max(
        0,
        this._stats.iciclesShattered - this._flushedStats.iciclesShattered
      ),
      wheelOpens: Math.max(0, this._stats.wheelOpens - this._flushedStats.wheelOpens),
    };

    const hasActivity =
      delta.pageviews > 0 ||
      delta.activeViews > 0 ||
      delta.activeSeconds > 0 ||
      delta.flakesLanded > 0 ||
      delta.giftsDropped > 0 ||
      delta.giftsUnwrapped > 0 ||
      delta.snowballsThrown > 0 ||
      delta.santaHits > 0 ||
      delta.santaFlights > 0 ||
      delta.birdsSpooked > 0 ||
      delta.avalanches > 0 ||
      delta.iciclesShattered > 0 ||
      delta.wheelOpens > 0;

    if (!hasActivity) return null;

    this._viewFlushed = true;
    if (this._everActive) this._activeViewFlushed = true;
    this._flushedStats.activeSeconds = curActiveSec;
    for (const k of Object.keys(this._stats)) {
      this._flushedStats[k] = this._stats[k];
    }

    const payload = {
      site: (window.location && window.location.hostname) || "unknown",
      mode: this._currentMode,
      ...delta,
    };

    this.dispatchEvent(
      new CustomEvent("snow-drift:stats", {
        bubbles: true,
        composed: true,
        detail: { delta, totals: this.stats },
      })
    );

    const endpoint = (this.getAttribute("telemetry-endpoint") || "").trim();
    if (endpoint) {
      const json = JSON.stringify(payload);
      let sent = false;
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        try {
          sent = navigator.sendBeacon(
            endpoint,
            new Blob([json], { type: "text/plain;charset=UTF-8" })
          );
        } catch (_) {}
      }
      if (!sent && typeof fetch === "function") {
        try {
          fetch(endpoint, {
            method: "POST",
            body: json,
            keepalive: true,
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
          }).catch(() => {});
        } catch (_) {}
      }
    }

    if (
      parseBoolAttr(this.getAttribute("telemetry-gtag"), false) &&
      typeof window.gtag === "function"
    ) {
      try {
        window.gtag("event", "snow_drift_summary", {
          snow_mode: this._currentMode,
          active_seconds: delta.activeSeconds,
          flakes_landed: delta.flakesLanded,
          gifts_dropped: delta.giftsDropped,
          gifts_unwrapped: delta.giftsUnwrapped,
          snowballs_thrown: delta.snowballsThrown,
          santa_hits: delta.santaHits,
          santa_flights: delta.santaFlights,
          birds_spooked: delta.birdsSpooked,
          avalanches: delta.avalanches,
          icicles_shattered: delta.iciclesShattered,
          wheel_opens: delta.wheelOpens,
          transport_type: "beacon",
        });
      } catch (_) {}
    }

    return payload;
  }

  openMenu(anchorEl) {
    if (this._radial) this._radial.open(anchorEl);
  }

  closeMenu() {
    if (this._radial) this._radial.close();
  }

  toggleMenu(anchorEl) {
    if (this._radial) this._radial.toggle(anchorEl);
  }

  applyPreset(presetName) {
    if (!this._radial) return;
    if (!this._radial.overlay) this._radial.mount();
    this._radial.applyPreset(presetName);
  }

  wakeFromWheel() {
    if (!this.active) {
      this.mode = this._lastActiveMode || "normal";
    }
  }

  cycleMode() {
    const idx = MODES.indexOf(this._currentMode);
    const next = MODES[(idx + 1) % MODES.length];
    this._setModeInternal(next, true, true);
    return next;
  }

  clearDrifts() {
    this._didPreseed = true;
    this._didRestorePersist = true;
    const ss = safeStorage("sessionStorage");
    if (ss) {
      try {
        ss.removeItem(PERSIST_SESSION_KEY);
      } catch (_) {}
    }
    this._cancelSnowballPack();
    this._bottomBins.fill(0);
    this._chunks.length = 0;
    this._santaDust.length = 0;
    this._santaGifts.length = 0;
    this._rudolphTunnels.length = 0;
    this._iceShards.length = 0;
    this._iceDrips.length = 0;
    this._thawSteam.length = 0;
    this._snowballs.balls.length = 0;
    this._snowballs.splats.length = 0;
    for (const el of this._trackedElements) {
      if (!el) continue;
      el.__snowCrust = 0;
      el.__snowCorniceL = 0;
      el.__snowCorniceR = 0;
      if (Array.isArray(el.__snowIcicles)) {
        for (let i = 0; i < el.__snowIcicles.length; i++) {
          el.__snowIcicles[i].len = 0;
        }
      }
      if (el.__snowDriftStore) {
        const store = el.__snowDriftStore;
        for (const key of Object.keys(store)) {
          if (store[key] instanceof Float32Array) {
            store[key].fill(0);
          }
        }
      }
    }
    this._clearCssVars();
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
      const textScale = surf.shape === "text" ? 0.68 : 1;
      for (let b = surf.minBin; b <= surf.maxBin; b++) {
        const sf = slopeFactor(surf, b, BIN_PX);
        const wave = 0.78 + 0.22 * Math.sin(b * 0.28 + i * 1.7);
        surf.bins[b] = Math.max(surf.bins[b], surf.maxH * f * textScale * sf * wave);
      }
      surf.bins[surf.minBin] *= 0.35;
      surf.bins[surf.maxBin] *= 0.35;
    }

    if (this._floorEnabled && this._bottomBins.length > 2) {
      const seedCap = Math.min(
        this._maxBottomHeight(),
        Math.min(68, Math.max(30, this._h * 0.075))
      );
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
    if (target === "all" || (target && target.all === true)) {
      candidates = this._visibleSurfaces.filter(
        (s) => this._surfaceMaxSnow(s) > (s.shape === "text" ? 1.6 : 2.2)
      );
    } else if (typeof HTMLElement !== "undefined" && target instanceof HTMLElement) {
      candidates = this._visibleSurfaces.filter((s) => s.el === target);
    } else {
      let best = null;
      let bestScore = 1.6;
      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        const s = this._visibleSurfaces[i];
        const maxSnow = this._surfaceMaxSnow(s);
        const minReq = s.shape === "text" ? 1.6 : 2.2;
        if (maxSnow > minReq && maxSnow > bestScore) {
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
      if (peakVal > (surf.shape === "text" ? 1.5 : 2.0)) {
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
      reindeer:
        options.reindeer !== undefined
          ? options.reindeer
          : clampSantaInt(this.getAttribute("santa-reindeer"), 3, 1, 9),
      elves:
        options.elves !== undefined
          ? options.elves
          : clampSantaInt(this.getAttribute("santa-elves"), 2, 0, 5),
      speed:
        options.speed !== undefined
          ? parseSantaSpeed(options.speed, 1)
          : parseSantaSpeed(this.getAttribute("santa-speed"), 1),
      scale:
        options.scale !== undefined
          ? options.scale
          : parseNumAttr(this.getAttribute("santa-scale"), 1, 0.45, 2.2),
      gifts:
        options.gifts !== undefined
          ? options.gifts
          : this.getAttribute("santa-gifts") ?? "normal",
      defrost:
        options.defrost !== undefined
          ? options.defrost
          : this._santaDefrost,
      maxFloorSnow: this._floorEnabled ? this._maxFloorSnowHeight() : 0,
      direction: options.direction,
      message:
        options.message !== undefined
          ? options.message
          : this.getAttribute("santa-message") || "",
    };

    const flight = createSantaFlight(this._w, this._h, merged);
    if (Number.isFinite(options.altitude)) {
      flight.baseY = Number(options.altitude);
      flight.targetBaseY = flight.baseY;
      flight.y = flight.baseY;
    }
    if (Number.isFinite(options.progress) && options.progress > 0) {
      const p = Math.max(0, Math.min(0.95, Number(options.progress)));
      const totalDist = Math.abs(flight.endX - flight.startX);
      const targetSteps = Math.round((totalDist * p) / Math.max(0.5, Math.abs(flight.vx)));
      for (let i = 0; i < targetSteps; i++) {
        stepSantaFlight(flight, this._santaDust, 280, Math.random, this._santaGifts, MAX_GIFTS);
        if (this._santaDust.length > 0) stepSantaDust(this._santaDust, this._windCurrent);
        if (this._santaGifts.length > 0) this._stepGifts(this._maxBottomHeight(), []);
      }
    }
    this._santaFlight = flight;
    this._stats.santaFlights++;
    this._scheduleNextSanta(false);

    this.dispatchEvent(
      new CustomEvent("snow-drift:santa", {
        bubbles: true,
        composed: true,
        detail: {
          direction: flight.dir === 1 ? "right" : "left",
          reindeer: flight.reindeer,
          elves: flight.elves,
        },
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
    const isMobile = this._isMobileViewport;
    if (!sfVisible) this.refresh();

    // Target unoccluded on-screen card surfaces so presents land right in what the user sees!
    const stickyBlockers = this._collectStickyBlockers();
    let topHeaderBottom = 0;
    for (let sb = 0; sb < stickyBlockers.length; sb++) {
      if (stickyBlockers[sb].top <= 24 && stickyBlockers[sb].bottom < this._h * 0.35) {
        topHeaderBottom = Math.max(topHeaderBottom, stickyBlockers[sb].bottom);
      }
    }
    const visibleTargets = [];
    for (let s = 0; s < this._visibleSurfaces.length; s++) {
      const surf = this._visibleSurfaces[s];
      if (surf.shape === "text" || surf.isSticky) continue;
      if (surf.top < Math.max(28, topHeaderBottom + 18) || surf.top > this._h - 44) continue;
      const minVisX = Math.max(28, surf.left + (surf.minBin + 4) * BIN_PX);
      const maxVisX = Math.min(this._w - 28, surf.left + (surf.maxBin - 4) * BIN_PX);
      if (maxVisX - minVisX >= 24) {
        visibleTargets.push({ minX: minVisX, maxX: maxVisX, top: surf.top });
      }
    }

    const count = Math.max(1, Math.min(8, parseInt(options.count, 10) || 1));
    const baseGiftScale = (sf ? sf.scale : 1.15) * (isMobile ? 1.28 : 1);
    let lastGift = null;
    for (let i = 0; i < count; i++) {
      let gx;
      if (Number.isFinite(options.x)) {
        gx = Number(options.x) + (i - (count - 1) * 0.5) * 34;
      } else if (sfVisible) {
        gx = sackX + (-14 + Math.random() * 28);
      } else if (
        visibleTargets.length > 0 &&
        (isMobile || Math.random() < 0.72)
      ) {
        const tgt =
          visibleTargets[(i + Math.floor(Math.random() * visibleTargets.length)) % visibleTargets.length];
        gx = tgt.minX + Math.random() * (tgt.maxX - tgt.minX);
      } else {
        const pad = isMobile ? 28 : Math.max(36, this._w * 0.14);
        gx = pad + Math.random() * Math.max(40, this._w - pad * 2);
      }
      gx = Math.max(22, Math.min(this._w - 22, gx));

      const gy = Number.isFinite(options.y)
        ? Number(options.y)
        : sfVisible
        ? Math.max(16, sf.y - 10 * sf.scale)
        : Math.max(14, topHeaderBottom + 10) + Math.random() * 22;
      const gvx = sfVisible
        ? Math.max(-3.2, Math.min(3.2, sf.vx * 0.16)) + (-1.0 + Math.random() * 2.0)
        : -0.9 + Math.random() * 1.8;
      const gvy = sfVisible ? -2.0 - Math.random() * 1.2 : 0.85 + Math.random() * 1.1;

      lastGift = createGiftObject(gx, gy, gvx, gvy, baseGiftScale);
      this._pushGift(lastGift);
    }
    return lastGift;
  }

  refresh() {
    if (typeof window === "undefined" || !this._ctx) return;
    for (const el of this._trackedElements) {
      if (!el || !el.isConnected) this._trackedElements.delete(el);
    }
    this._lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const list = [];

    const textSel = (this.getAttribute("text-surfaces") || "").trim();
    if (textSel) {
      let textNodes = [];
      try {
        textNodes = document.querySelectorAll(textSel);
      } catch (_) {}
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
      } catch (_) {}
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

        if (el.__snowStickyCached === undefined || this._frameCounter % 120 === 0) {
          el.__snowStickyCached = detectFixedOrSticky(el);
        }

        list.push({
          el,
          shape,
          isSticky: Boolean(el.__snowStickyCached),
          elTop: r.top,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          radius: shape === "circle" ? r.width * 0.5 : 0,
          maxH,
          bins,
          baseProfile: null,
          minBin: padBins,
          maxBin,
          cooldownUntil: el.__snowCooldown || 0,
          crust: el.__snowCrust || 0,
          corniceL: el.__snowCorniceL || 0,
          corniceR: el.__snowCorniceR || 0,
        });
      }
    }

    list.sort((a, b) => a.top - b.top);
    this._visibleSurfaces = list;

    if (this._lightsEnabled) {
      this._domLights = collectDomLights(
        this.getAttribute("light-sources"),
        this._w,
        this._h
      );
    } else if (this._domLights.length > 0) {
      this._domLights = [];
    }

    this._chimneys.scan(
      this._chimneysEnabled,
      this._chimneysSelector,
      list,
      this._w,
      this._h
    );

    if (this._cssVarsEnabled && typeof document !== "undefined") {
      const windStr = this._windCurrent.toFixed(3);
      if (windStr !== this._lastCssWind) {
        this._lastCssWind = windStr;
        document.documentElement.style.setProperty("--snow-wind", windStr);
      }
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.el || s.shape === "text") continue;
        const maxSnow = this._surfaceMaxSnow(s);
        const loadNum = Math.min(1, maxSnow / Math.max(1, s.maxH));
        const loadStr = loadNum.toFixed(3);
        const pxStr = `${Math.round(maxSnow)}px`;
        if (s.el.__snowLastLoad !== loadStr) {
          s.el.style.setProperty("--snow-load", loadStr);
          s.el.__snowLastLoad = loadStr;
        }
        if (s.el.__snowLastPx !== pxStr) {
          s.el.style.setProperty("--snow-drift-px", pxStr);
          s.el.__snowLastPx = pxStr;
        }
        const elemH = s.bottom - s.top;
        const canSag =
          !s.isSticky &&
          elemH <= Math.max(440, this._h * 0.65) &&
          !s.el.hasAttribute("data-snow-no-sag") &&
          (!s.el.querySelector ||
            !s.el.querySelector("[data-snow-drift-toggle], [data-snow-drift-wheel]"));
        if (canSag && loadNum > 0.02) {
          const sagStr = `0 ${(loadNum * 5.5).toFixed(2)}px`;
          if (s.el.__snowLastSag !== sagStr) {
            s.el.style.setProperty("translate", sagStr);
            s.el.__snowLastSag = sagStr;
            s.el.__snowSagApplied = true;
          }
        } else if (s.el.__snowSagApplied) {
          s.el.style.removeProperty("translate");
          s.el.__snowLastSag = "";
          s.el.__snowSagApplied = false;
        }
        s.el.__snowCssTagged = true;
      }
    }

    this._syncToggleAttributes();
    this._refreshControlRects();
  }

  _refreshControlRects() {
    const rects = [];
    if (
      this._dockWrap &&
      this._dockWrap.getAttribute("data-visible") === "true" &&
      typeof this._dockWrap.getBoundingClientRect === "function"
    ) {
      const dr = this._dockWrap.getBoundingClientRect();
      if (dr.width > 0 && dr.height > 0) {
        rects.push({
          left: dr.left,
          top: dr.top,
          right: dr.right,
          bottom: dr.bottom,
          width: dr.width,
          height: dr.height,
          isDock: true,
          isFixed: true,
        });
      }
    }
    if (typeof document !== "undefined") {
      const seen = new Set();
      const nodes = [
        ...this._queryToggleButtons(),
        ...document.querySelectorAll("[data-snow-drift-wheel]"),
      ];
      for (let i = 0; i < nodes.length; i++) {
        const btn = nodes[i];
        if (!btn || seen.has(btn)) continue;
        seen.add(btn);
        if (!isElementRendered(btn)) continue;
        const r = btn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects.push({
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
            isDock: false,
            isFixed: detectFixedOrSticky(btn),
          });
        }
      }
    }
    this._controlRects = rects;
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
    if (raw === "true" || raw === "1" || raw === "always" || raw === "on") return true;
    if (raw === "false" || raw === "0" || raw === "never" || raw === "off" || raw === "no") {
      return false;
    }
    return this._currentMode === "blizzard";
  }

  get _flakeStyle() {
    return normalizeFlakeStyle(this.getAttribute("flake-style"));
  }

  get _santaDefrost() {
    return normalizeSantaDefrost(this.getAttribute("santa-defrost"));
  }

  _maxFloorSnowHeight() {
    if (!this._floorEnabled || this._bottomBins.length === 0) return 0;
    let peak = 0;
    for (let i = 0; i < this._bottomBins.length; i++) {
      if (this._bottomBins[i] > peak) peak = this._bottomBins[i];
    }
    return peak;
  }

  get _iciclesEnabled() {
    return parseBoolAttr(this.getAttribute("icicles"), false);
  }

  get _thawMode() {
    if (!this.hasAttribute("thaw")) return "off";
    const raw = (this.getAttribute("thaw") ?? "").trim().toLowerCase();
    if (raw === "cursor") return "cursor";
    if (
      raw === "" ||
      raw === "ambient" ||
      raw === "on" ||
      raw === "true" ||
      raw === "1" ||
      raw === "yes"
    ) {
      return "ambient";
    }
    return "off";
  }

  get _cornicesEnabled() {
    return parseBoolAttr(this.getAttribute("cornices"), false);
  }

  get _crustEnabled() {
    return parseBoolAttr(this.getAttribute("crust"), false);
  }

  get _frostEnabled() {
    return parseBoolAttr(this.getAttribute("frost"), false);
  }

  get _auroraEnabled() {
    return parseBoolAttr(this.getAttribute("aurora"), false);
  }

  get _lightsEnabled() {
    if (this.hasAttribute("lights")) {
      return parseBoolAttr(this.getAttribute("lights"), false);
    }
    return (
      this.hasAttribute("light-sources") &&
      Boolean((this.getAttribute("light-sources") || "").trim())
    );
  }

  get _almanacEnabled() {
    return parseBoolAttr(this.getAttribute("almanac"), false);
  }

  get _scrollPhysicsEnabled() {
    return parseBoolAttr(this.getAttribute("scroll-physics"), true);
  }

  get _snowballsEnabled() {
    return parseBoolAttr(this.getAttribute("snowballs"), false);
  }

  get _gyroEnabled() {
    return parseBoolAttr(this.getAttribute("gyro"), false);
  }

  get _hapticsEnabled() {
    if (this.hasAttribute("haptics")) {
      return parseBoolAttr(this.getAttribute("haptics"), false);
    }
    return this._gyroEnabled;
  }

  get _birdsEnabled() {
    return parseBoolAttr(this.getAttribute("birds"), false);
  }

  get _chimneysEnabled() {
    if (!this.hasAttribute("chimneys")) return false;
    const raw = (this.getAttribute("chimneys") || "").trim().toLowerCase();
    return raw !== "false" && raw !== "0" && raw !== "off" && raw !== "no";
  }

  get _chimneysSelector() {
    const raw = (this.getAttribute("chimneys") || "").trim();
    if (!raw || ["true", "1", "yes", "on", "false", "0", "off", "no"].includes(raw.toLowerCase())) {
      return "";
    }
    return raw;
  }

  get _cssVarsEnabled() {
    return parseBoolAttr(this.getAttribute("css-vars"), false);
  }

  get _persistEnabled() {
    return parseBoolAttr(this.getAttribute("persist"), false);
  }

  get _audioEnabled() {
    return parseBoolAttr(this.getAttribute("audio"), false);
  }

  get _parallaxEnabled() {
    return parseBoolAttr(this.getAttribute("parallax"), false);
  }

  get _webglRequested() {
    return (this.getAttribute("renderer") || "2d").trim().toLowerCase() === "webgl";
  }

  get _xrayEnabled() {
    return (
      parseBoolAttr(this.getAttribute("xray"), false) ||
      parseBoolAttr(this.getAttribute("debug"), false)
    );
  }

  _clearCssVars() {
    this._lastCssWind = "";
    if (typeof document !== "undefined") {
      document.documentElement.style.removeProperty("--snow-wind");
    }
    for (const el of this._trackedElements) {
      if (el && el.__snowCssTagged && el.style) {
        el.style.removeProperty("--snow-load");
        el.style.removeProperty("--snow-drift-px");
        if (el.__snowSagApplied) {
          el.style.removeProperty("translate");
          el.__snowLastSag = "";
          el.__snowSagApplied = false;
        }
        el.__snowLastLoad = "";
        el.__snowLastPx = "";
        el.__snowCssTagged = false;
      }
    }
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
    // In frequent mode without an explicit interval override, high-speed presets fly by more often
    if (mode === "frequent" && rawInterval === null) {
      const spd = parseSantaSpeed(this.getAttribute("santa-speed"), 1);
      if (spd > 1.5) {
        intervalSec = Math.max(2.6, intervalSec / Math.min(3.8, Math.sqrt(spd)));
      }
    }
    const waitSec = initialSoon
      ? Math.min(intervalSec, 3.2 + Math.random() * 3.5)
      : intervalSec <= 1.2
      ? intervalSec
      : intervalSec * (0.75 + Math.random() * 0.5);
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
    while ((textNode = walker.nextNode())) {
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
        if (
          typeof m.fontBoundingBoxAscent === "number" &&
          typeof m.actualBoundingBoxAscent === "number" &&
          typeof m.fontBoundingBoxDescent === "number" &&
          m.fontBoundingBoxAscent > 0
        ) {
          const fontBoxH = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
          const halfLeading = Math.max(0, (r.height - fontBoxH) * 0.5);
          inkOffset =
            halfLeading +
            Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent);
        } else {
          const isTall = /[A-Z0-9bdfhkltijĄĆĘŁŃÓŚŹŻÄÖÜß]/.test(ch);
          inkOffset = r.height * (isTall ? 0.17 : 0.34);
        }

        const charInfo = {
          left: r.left,
          right: r.right,
          top: r.top,
          inkY: r.top + inkOffset,
        };

        if (
          !currentWord ||
          Math.abs(r.top - currentWord.lineTop) > r.height * 0.45
        ) {
          currentWord = { lineTop: r.top, chars: [charInfo] };
          words.push(currentWord);
        } else {
          currentWord.chars.push(charInfo);
        }
      }
    }
    this._ctx.restore();

    if (el.__snowStickyCached === undefined || this._frameCounter % 120 === 0) {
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
        elTop: elRect.top,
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
        cooldownUntil: el.__snowCooldown || 0,
      });
    }
  }

  _syncZIndex() {
    const z = parseInt(this.getAttribute("z-index") || "9990", 10);
    const baseZ = Number.isFinite(z) ? z : 9990;
    this.style.setProperty("--snow-drift-z", String(baseZ));
    this.style.setProperty("--snow-drift-dock-z", String(Math.max(10010, baseZ + 10)));
    this.style.setProperty(
      "--snow-drift-auto-menu-z",
      String(Math.max(2147483000, baseZ + 30))
    );
  }

  _syncControlsVisibility(allowClose = false) {
    if (!this._dockWrap) return;
    const raw = this.getAttribute("controls");
    const clean = raw !== null ? raw.trim().toLowerCase() : "false";
    const hasControls =
      this.hasAttribute("controls") &&
      clean !== "false" &&
      clean !== "0" &&
      clean !== "off" &&
      clean !== "no";
    const posRaw = (this.getAttribute("controls-position") || "bottom-right").trim().toLowerCase();
    const pos = ["bottom-right", "bottom-left", "top-right", "top-left"].includes(posRaw)
      ? posRaw
      : "bottom-right";
    this._dockWrap.setAttribute("data-visible", String(hasControls));
    this._dockWrap.setAttribute("data-pos", pos);
    if (this._wheelBtn) {
      this._wheelBtn.setAttribute("data-hidden", String(clean === "pill"));
    }
    if (allowClose && !hasControls && this._radial && this._radial.isOpen) {
      this._radial.close();
    }
    if (this._connected) this._refreshControlRects();
  }

  _resolveLangState(fromConnected = false) {
    if (fromConnected && !this._userLang) {
      const key = this._storageKey;
      const ls = key ? safeStorage("localStorage") : null;
      if (ls) {
        try {
          const saved = ls.getItem(`${key}-lang`);
          if (saved) this._userLang = normalizeLangCode(saved);
        } catch (_) {}
      }
    }
    const docLang =
      typeof document !== "undefined"
        ? (document.documentElement && document.documentElement.getAttribute("lang")) ||
          (document.body && document.body.getAttribute("lang")) ||
          ""
        : "";
    const navLang = typeof navigator !== "undefined" ? navigator.language : "";
    const next = resolveSnowLang({
      savedLang: this._userLang,
      attrLang: this.getAttribute("lang"),
      docLang,
      navLang,
    });
    const changed = next !== this._resolvedLang;
    this._resolvedLang = next;
    if (changed && this._connected) {
      this._syncToggleAttributes();
      if (this._radial && this._radial.isOpen) {
        this._radial.syncUI();
      }
    }
  }

  _resolveInitialMode() {
    const respectRM = parseBoolAttr(this.getAttribute("respect-reduced-motion"), true);
    const prefersReduced =
      respectRM &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let saved = null;
    const key = this._storageKey;
    const ls = key ? safeStorage("localStorage") : null;
    if (ls) {
      try {
        saved = ls.getItem(key);
      } catch (_) {}
    }

    const attrMode = (this.getAttribute("mode") || "").trim().toLowerCase();
    if (MODES.includes(attrMode) && attrMode !== "off") {
      this._lastActiveMode = attrMode;
    }

    if (saved && MODES.includes(saved)) {
      this._currentMode = saved;
    } else if (prefersReduced) {
      this._currentMode = "off";
    } else if (MODES.includes(attrMode)) {
      this._currentMode = attrMode;
    } else {
      this._currentMode = "normal";
    }

    if (this._currentMode !== "off") {
      this._lastActiveMode = this._currentMode;
    }

    if (this.hasAttribute("mode") && this.getAttribute("mode") !== this._currentMode) {
      this._syncingInitMode = true;
      this.setAttribute("mode", this._currentMode);
      this._syncingInitMode = false;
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

  _updateThemeState(force = false) {
    const explicit = (this.getAttribute("theme") || "auto").trim().toLowerCase();
    let nextDark;
    if (explicit === "dark") {
      nextDark = true;
    } else if (explicit === "light") {
      nextDark = false;
    } else {
      nextDark = this._detectPageDark();
    }
    if (!force && nextDark === this._isDark && this._flakeAtlas) {
      return;
    }
    this._isDark = nextDark;
    if (this._dockWrap) {
      this._dockWrap.setAttribute("data-light", String(!this._isDark));
    }
    this._flakeAtlas = buildFlakeSpriteAtlas(this._isDark);
    if (this._frostEnabled && this._w > 0) {
      this._frost.rebuild(this._w, this._h, this._isDark);
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
    }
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

  _getToggleSelectorString() {
    const selectors = ["[data-snow-drift-toggle]"];
    const custom = (this.getAttribute("toggle-selector") || "").trim();
    if (custom) selectors.push(custom);
    return selectors.join(", ");
  }

  _matchToggleTarget(target) {
    if (!target || typeof target.closest !== "function") return null;
    try {
      return target.closest(this._getToggleSelectorString());
    } catch (_) {
      return target.closest("[data-snow-drift-toggle]");
    }
  }

  _handleDocClickCapture(e) {
    if (!this._lastGiftTap) return;
    if (Date.now() - this._lastGiftTap.t > 450) {
      this._lastGiftTap = null;
      return;
    }
    const target = e.target;
    if (
      target === this ||
      this._matchToggleTarget(target) ||
      (target &&
        typeof target.closest === "function" &&
        target.closest("[data-snow-drift-wheel]"))
    ) {
      return;
    }
    const dist = Math.hypot(
      (e.clientX || 0) - this._lastGiftTap.x,
      (e.clientY || 0) - this._lastGiftTap.y
    );
    this._lastGiftTap = null;
    if (dist < 48) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  _handleDocClick(e) {
    const target = e.target;
    if (!target || typeof target.closest !== "function") return;
    const wheelBtn = target.closest("[data-snow-drift-wheel]");
    if (wheelBtn) {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(wheelBtn);
      return;
    }
    const toggleBtn = this._matchToggleTarget(target);
    if (toggleBtn) {
      e.preventDefault();
      this.cycleMode();
    }
  }

  _handleDocKeyDown(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target;
    if (!target || typeof target.closest !== "function") return;
    const wheelBtn = target.closest("[data-snow-drift-wheel]");
    if (wheelBtn && wheelBtn.tagName !== "BUTTON") {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(wheelBtn);
      return;
    }
    const toggleBtn = this._matchToggleTarget(target);
    if (toggleBtn && toggleBtn.tagName !== "BUTTON") {
      e.preventDefault();
      this.cycleMode();
    }
  }

  _handleDocContextMenu(e) {
    const toggleBtn = this._matchToggleTarget(e.target);
    if (toggleBtn && !toggleBtn.hasAttribute("data-snow-no-wheel")) {
      e.preventDefault();
      e.stopPropagation();
      this.toggleMenu(toggleBtn);
    }
  }

  _queryToggleButtons() {
    if (typeof document === "undefined") return [];
    try {
      return document.querySelectorAll(this._getToggleSelectorString());
    } catch (_) {
      return document.querySelectorAll("[data-snow-drift-toggle]");
    }
  }

  _syncToggleAttributes() {
    const active = this.active;
    const dict = getLocaleDict(this.lang);
    const label = dict.modeLabel[this._currentMode] || "Snow: Normal";

    if (this._builtinBtn && this._builtinLabel) {
      this._builtinLabel.textContent = label;
      this._builtinBtn.setAttribute("aria-pressed", String(active));
      this._builtinBtn.setAttribute("data-snow-active", String(active));
      this._builtinBtn.setAttribute("data-snow-mode", this._currentMode);
    }
    if (this._wheelBtn) {
      this._wheelBtn.setAttribute("aria-label", dict.wheelAria);
      this._wheelBtn.setAttribute("title", dict.wheelTitle);
    }

    const toggleBtns = this._queryToggleButtons();
    for (let i = 0; i < toggleBtns.length; i++) {
      const btn = toggleBtns[i];
      if (btn.getAttribute("aria-pressed") !== String(active)) {
        btn.setAttribute("aria-pressed", String(active));
      }
      if (btn.getAttribute("data-snow-active") !== String(active)) {
        btn.setAttribute("data-snow-active", String(active));
      }
      if (btn.getAttribute("data-snow-mode") !== this._currentMode) {
        btn.setAttribute("data-snow-mode", this._currentMode);
      }
      const labelTarget = btn.querySelector("[data-snow-drift-label]");
      if (labelTarget && labelTarget.textContent !== label) {
        labelTarget.textContent = label;
      }
    }
  }

  _setModeInternal(nextMode, persist, emitEvent) {
    this._currentMode = nextMode;
    if (nextMode !== "off") {
      this._lastActiveMode = nextMode;
    }
    if (this.getAttribute("mode") !== nextMode) {
      this.setAttribute("mode", nextMode);
    }
    if (persist && this._storageKey) {
      const ls = safeStorage("localStorage");
      if (ls) {
        try {
          ls.setItem(this._storageKey, nextMode);
        } catch (_) {}
      }
    }
    this._syncModeState(false);
    if (emitEvent) {
      this.dispatchEvent(
        new CustomEvent("snow-drift:change", {
          bubbles: true,
          composed: true,
          detail: { mode: nextMode, active: this.active },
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
      this._everActive = true;
      if (this._w === 0) this._handleResize();
      else this.refresh();

      this._pickNewWeatherTargets(true);
      this._scheduleNextSanta(true);
      if (this._currentMode === "blizzard") {
        this._windTarget =
          (Math.random() < 0.5 ? -1 : 1) *
          (1.8 + Math.random() * 1.2) *
          this._windMultiplier;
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
      this._parallax.stepAndDraw(false, 0, 0, this._isDark);
      this._webgl.stepAndDraw(false, "off", 0, -9999, -9999, this._isDark);
      this._audio.setEnabled(false);
      this.clearDrifts();
      if (this._w > 0 && this._ctx) {
        this._ctx.clearRect(0, 0, this._w, this._h);
      }
    }
    if (this.active && this._audioEnabled) {
      this._audio.setEnabled(true);
    }
    if (this._radial && this._radial.isOpen) {
      this._radial.syncUI();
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
      spin: (-0.022 + Math.random() * 0.044),
      vy: 0.52 + r * 0.34 + Math.random() * 0.55,
      vx: -0.22 + Math.random() * 0.44,
      windSens: 0.65 + (3.8 - r) * 0.28,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.34 + Math.random() * 0.56,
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
    const webglScale = this._webglRequested && this._webgl.supported ? 0.92 : 1;
    const raw = Math.round(
      base * this._densityWaveFactor * this._densityMultiplier * webglScale
    );
    const cap = this._w < 768 ? 200 : MAX_POOL;
    return Math.max(14, Math.min(cap, raw));
  }

  _pickNewWeatherTargets(immediate) {
    const cfg = modeConfig(this._currentMode);
    this._densityTargetFactor =
      cfg.minMult + Math.random() * (cfg.maxMult - cfg.minMult);
    if (immediate) this._densityWaveFactor = this._densityTargetFactor;
    this._nextDensityShiftFrame =
      this._frameCounter + Math.round(360 + Math.random() * 620);
  }

  _updateWeather() {
    const cfg = modeConfig(this._currentMode);
    const windMult = this._windMultiplier;

    if (this._frameCounter >= this._nextDensityShiftFrame) {
      this._pickNewWeatherTargets(false);
    }
    this._densityWaveFactor +=
      (this._densityTargetFactor - this._densityWaveFactor) * 0.008;

    if (this._gustFramesLeft > 0) {
      this._gustFramesLeft--;
      if (this._gustFramesLeft === 0) {
        this._windTarget =
          (this._currentMode === "blizzard"
            ? (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.8)
            : -0.18 + Math.random() * 0.36) * windMult;
        this._nextGustFrame =
          this._frameCounter +
          Math.round(
            cfg.gustMinWait + Math.random() * (cfg.gustMaxWait - cfg.gustMinWait)
          );
      }
    } else if (this._frameCounter >= this._nextGustFrame) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const strength =
        (cfg.gustStrengthMin +
          Math.random() * (cfg.gustStrengthMax - cfg.gustStrengthMin)) *
        windMult;
      this._windTarget = dir * strength;
      this._gustFramesLeft = Math.round(160 + Math.random() * 260);
    }

    const gustFlutter =
      this._gustFramesLeft > 0
        ? Math.sin(this._frameCounter * 0.045) * 0.18 * windMult
        : 0;
    this._windCurrent +=
      (this._windTarget + gustFlutter - this._windCurrent) * 0.022;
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

    this._stats.avalanches++;
    const pan = ((surf.left + surf.width * 0.5) / Math.max(1, this._w)) * 2 - 1;
    this._audio.playAvalanche(pan);
    triggerMicroHaptic(this._hapticsEnabled, 16);

    this.dispatchEvent(
      new CustomEvent("snow-drift:avalanche", {
        bubbles: true,
        composed: true,
        detail: { element: surf.el || null, shape: surf.shape },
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
      if (
        hit &&
        (hit.ratio >= 1.02 || (hit.ratio >= 0.96 && Math.random() < 0.25))
      ) {
        this._runAvalancheOnSurface(surf, hit.peakIdx);
      }
    }
  }

  _drawSurfaceDrift(surf, isDark, palette) {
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
      grad.addColorStop(0, palette.top);
      grad.addColorStop(1, palette.bot);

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

    if (this._cornicesEnabled || this._crustEnabled) {
      drawCornicesAndCrust(ctx, surf, isDark);
    }
  }

  _drawBottomDrift(maxH, isDark, palette) {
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
    grad.addColorStop(0, palette.top);
    grad.addColorStop(0.45, palette.mid);
    grad.addColorStop(1, palette.bot);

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

    // Rudolph mole tunnel cutout (clipped strictly inside the bottom snowbank polygon!)
    if (this._rudolphTunnels.length > 0) {
      ctx.save();
      ctx.clip();
      ctx.globalCompositeOperation = "destination-out";
      for (let t = 0; t < this._rudolphTunnels.length; t++) {
        const seg = this._rudolphTunnels[t];
        if (seg.r <= 1.2) continue;
        const gradCut = ctx.createRadialGradient(
          seg.x,
          seg.y,
          seg.r * 0.8,
          seg.x,
          seg.y,
          seg.r * 1.06
        );
        gradCut.addColorStop(0, "rgba(0, 0, 0, 1)");
        gradCut.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = gradCut;
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, seg.r * 1.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      // Smooth continuous upper cavern ceiling shadow & lower snow lip (no internal ring seams!)
      if (this._rudolphTunnels.length >= 2) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = isDark ? "rgba(15, 34, 62, 0.55)" : "rgba(100, 138, 178, 0.45)";
        ctx.beginPath();
        let started = false;
        for (let t = 0; t < this._rudolphTunnels.length; t++) {
          const seg = this._rudolphTunnels[t];
          if (seg.r <= 3) {
            started = false;
            continue;
          }
          const prev = t > 0 ? this._rudolphTunnels[t - 1] : null;
          if (!started || (prev && Math.abs(seg.x - prev.x) > 36)) {
            ctx.moveTo(seg.x, seg.y - seg.r * 1.02);
            started = true;
          } else {
            ctx.lineTo(seg.x, seg.y - seg.r * 1.02);
          }
        }
        ctx.stroke();

        ctx.lineWidth = 2.0;
        ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.45)" : "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        started = false;
        for (let t = 0; t < this._rudolphTunnels.length; t++) {
          const seg = this._rudolphTunnels[t];
          if (seg.r <= 3) {
            started = false;
            continue;
          }
          const prev = t > 0 ? this._rudolphTunnels[t - 1] : null;
          if (!started || (prev && Math.abs(seg.x - prev.x) > 36)) {
            ctx.moveTo(seg.x, seg.y + seg.r * 0.98);
            started = true;
          } else {
            ctx.lineTo(seg.x, seg.y + seg.r * 0.98);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let p = 0; p < this._controlRects.length; p++) {
      const tr = this._controlRects[p];
      if (tr.isDock || tr.width < 16 || tr.height < 16) continue;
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

  get _isMobileViewport() {
    if (this._w > 0 && this._w < 768) return true;
    if (typeof window !== "undefined" && window.matchMedia) {
      try {
        return window.matchMedia("(pointer: coarse)").matches;
      } catch (_) {}
    }
    return false;
  }

  _collectStickyBlockers() {
    const out = [];
    for (let sb = 0; sb < this._visibleSurfaces.length; sb++) {
      const s = this._visibleSurfaces[sb];
      if (
        s.isSticky &&
        s.shape !== "text" &&
        s.bottom !== undefined &&
        s.bottom > 0 &&
        s.top < this._h
      ) {
        out.push(s);
      }
    }
    return out;
  }

  _pushGift(g) {
    if (this._santaGifts.length >= MAX_GIFTS) {
      const buriedIdx = this._santaGifts.findIndex(
        (item) => item.landed && ((item.burial || 0) >= item.size || (item.snowCap || 0) >= 0.99)
      );
      if (buriedIdx !== -1) this._santaGifts.splice(buriedIdx, 1);
      else {
        const landedIdx = this._santaGifts.findIndex((item) => item.landed);
        if (landedIdx !== -1) this._santaGifts.splice(landedIdx, 1);
        else this._santaGifts.shift();
      }
    }
    this._santaGifts.push(g);
  }

  _isPointNearSnowControl(x, y) {
    for (let i = 0; i < this._controlRects.length; i++) {
      const r = this._controlRects[i];
      const pad = r.isDock ? 18 : 14;
      if (
        x >= r.left - pad &&
        x <= r.right + pad &&
        y >= r.top - pad &&
        y <= r.bottom + pad
      ) {
        return true;
      }
    }
    return false;
  }

  _tryPopGiftAt(clientX, clientY, isTap, isTouch) {
    if (this._santaGifts.length === 0) return false;
    const stickyBlockers = this._collectStickyBlockers();
    let bestIdx = -1;
    let bestD2 = Infinity;

    for (let g = this._santaGifts.length - 1; g >= 0; g--) {
      const gift = this._santaGifts[g];
      if (
        gift.landed &&
        ((gift.burial || 0) > gift.size * 0.8 || (gift.snowCap || 0) > 0.82)
      ) {
        continue;
      }
      if (!isTap) {
        const minRest = isTouch ? 8 : 16;
        if (!gift.landed || gift.restFrames < minRest) continue;
      }
      const cy = gift.y - gift.size * 0.5;
      if (cy < -10 || cy > this._h + 10) continue;
      if (
        gift.landed &&
        !gift.isSticky &&
        isOccludedBySticky(gift.x, gift.y, { el: gift.surfaceEl, isSticky: false }, stickyBlockers)
      ) {
        continue;
      }
      const hitR = isTap
        ? isTouch
          ? Math.max(40, gift.size * 1.9)
          : Math.max(26, gift.size * 1.4)
        : isTouch
        ? Math.max(34, gift.size * 1.6)
        : Math.max(25, gift.size * 1.25);
      const gdx = clientX - gift.x;
      const gdy = clientY - cy;
      const d2 = gdx * gdx + gdy * gdy;
      if (d2 <= hitR * hitR && d2 < bestD2) {
        bestD2 = d2;
        bestIdx = g;
      }
    }

    if (bestIdx !== -1) {
      this._popGift(bestIdx);
      return true;
    }
    return false;
  }

  _popGift(idx) {
    const g = this._santaGifts[idx];
    if (!g) return;
    this._santaGifts.splice(idx, 1);
    this._stats.giftsUnwrapped++;
    this._audio.playChime((g.x / Math.max(1, this._w)) * 2 - 1, false);
    triggerMicroHaptic(this._hapticsEnabled, 12);
    for (let s = 0; s < 14 && this._santaDust.length < 300; s++) {
      const ang = (s / 14) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.1 + Math.random() * 2.4;
      this._santaDust.push({
        x: g.x,
        y: g.y - g.size * 0.5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        r: 1.4 + Math.random() * 2.0,
        alpha: 0.98,
        warm: s % 2 === 0,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
    this.dispatchEvent(
      new CustomEvent("snow-drift:gift", {
        bubbles: true,
        composed: true,
        detail: { action: "unwrapped", x: g.x, y: g.y },
      })
    );
  }

  _stepGifts(maxBottomH, stickyBlockers = []) {
    const floorOn = this._floorEnabled;
    const isMobile = this._isMobileViewport;
    const sideMargin = isMobile ? 20 : 14;
    const halfPi = Math.PI * 0.5;
    const cfg = modeConfig(this._currentMode);
    const ambientThaw = this._thawMode === "ambient";
    const warmCursor = this._thawMode === "cursor" || ambientThaw;
    const snowAccumRate = ambientThaw
      ? -0.008
      : Math.max(0.0003, 0.0011 * cfg.depositMult);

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
        let localSnowDepth = 0;
        if (g.surfaceEl) {
          if (!g.surfaceEl.isConnected) {
            g.surfaceEl = null;
            g.isSticky = false;
            g.landed = false;
            g.clipY = 0;
            continue;
          }
          let hostSurf = null;
          for (let s = 0; s < this._visibleSurfaces.length; s++) {
            if (this._visibleSurfaces[s].el === g.surfaceEl) {
              hostSurf = this._visibleSurfaces[s];
              break;
            }
          }
          if (hostSurf) {
            g.x = hostSurf.left + g.localXOffset;
            g.y = hostSurf.top + (g.localYOffset || 0);
            const curB = Math.max(
              hostSurf.minBin,
              Math.min(hostSurf.maxBin, Math.round(g.localXOffset / BIN_PX))
            );
            const cardBaseY0 = baseSurfaceY(hostSurf, curB, BIN_PX);
            localSnowDepth = hostSurf.bins[curB] || 0;
            const cardSnowY0 = cardBaseY0 - localSnowDepth + 1;
            let floorSnowY0 = this._h + 999;
            if (floorOn && this._bottomBins.length > 1) {
              const fb0 = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
              );
              floorSnowY0 = this._h - this._bottomBins[fb0] + 1;
            }
            g.burial = Math.max(0, g.y - Math.min(cardSnowY0, floorSnowY0));

            if (g.burial > Math.max(8, g.size * 0.55) || (g.snowCap || 0) > 0.72) {
              // Snow piled around/over the gift — pinned in place, never floats up!
              g.vx = 0;
              g.vrot = 0;
            } else {
              const slope = sampleSurfaceSlope(hostSurf, curB, BIN_PX);
              if (Math.abs(slope) > 0.045 || Math.abs(g.vx) > 0.05) {
                const nextVx = Math.max(
                  -4.8,
                  Math.min(4.8, (g.vx + slope * 0.68) * 0.945)
                );
                const nextLocalX = g.localXOffset + nextVx;
                const nextB = Math.max(
                  hostSurf.minBin,
                  Math.min(hostSurf.maxBin, Math.round(nextLocalX / BIN_PX))
                );
                const nextCardY =
                  baseSurfaceY(hostSurf, nextB, BIN_PX) - hostSurf.bins[nextB] + 1;
                const stepTol = Math.abs(g.vx) > 0.5 ? 8.5 : 5.5;
                if (nextCardY >= g.y - stepTol) {
                  g.vx = Math.abs(nextVx) < 0.035 && Math.abs(slope) <= 0.045 ? 0 : nextVx;
                  g.localXOffset = nextLocalX;
                  g.rot += g.vx / Math.max(6, g.size * 0.52);
                } else {
                  g.vx = 0;
                }
              } else {
                const targetRot = Math.round(g.rot / halfPi) * halfPi + Math.atan(slope);
                g.rot += (targetRot - g.rot) * 0.16;
              }

              const minLocal = (hostSurf.minBin + 1) * BIN_PX;
              const maxLocal = (hostSurf.maxBin - 1) * BIN_PX;
              g.x = hostSurf.left + g.localXOffset;
              if (g.localXOffset < minLocal || g.localXOffset > maxLocal) {
                // Rolled off the edge of the card/avatar — tumble into the air!
                g.surfaceEl = null;
                g.isSticky = false;
                g.landed = false;
                g.burial = 0;
                g.clipY = 0;
                g.vy = 0.45;
                g.vrot = g.vx / Math.max(7, g.size * 0.55);
                continue;
              }
            }

            const bIdx = Math.max(
              hostSurf.minBin,
              Math.min(hostSurf.maxBin, Math.round(g.localXOffset / BIN_PX))
            );
            const cardBaseY = baseSurfaceY(hostSurf, bIdx, BIN_PX);
            g.clipY = cardBaseY;
            localSnowDepth = hostSurf.bins[bIdx] || 0;
            const cardSnowY = cardBaseY - localSnowDepth + 1;
            let floorSnowY = this._h + 999;
            if (floorOn && this._bottomBins.length > 1) {
              const fb = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
              );
              floorSnowY = this._h - this._bottomBins[fb] + 1;
            }
            // Gravity ONLY pulls down if snow beneath was cleared/avalanched — never floats up!
            if (cardSnowY - g.y > 10 && floorSnowY > g.y + 4) {
              g.surfaceEl = null;
              g.isSticky = false;
              g.landed = false;
              g.burial = 0;
              g.clipY = 0;
              g.vy = 0.35;
              g.vrot = g.vx / Math.max(7, g.size * 0.55);
              continue;
            } else if (cardSnowY > g.y) {
              g.y = cardSnowY;
              g.localYOffset = g.y - hostSurf.top;
            }
            g.burial = Math.max(0, g.y - Math.min(cardSnowY, floorSnowY));
          }
          if (g.y < -48 || g.y > this._h + 48) {
            this._santaGifts.splice(i, 1);
            continue;
          }
        } else if (floorOn && this._bottomBins.length > 1) {
          g.clipY = 0;
          const fb0 = Math.max(
            0,
            Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
          );
          localSnowDepth = this._bottomBins[fb0] || 0;
          const rawSnowY0 = this._h - localSnowDepth + 1;
          const snowY0 = isMobile ? Math.min(rawSnowY0, this._h - 8) : rawSnowY0;
          g.burial = Math.max(0, g.y - snowY0);

          if (g.burial > Math.max(8, g.size * 0.55) || (g.snowCap || 0) > 0.72) {
            // Fresh snow has fallen over the gift — buried and pinned in place!
            g.vx = 0;
            g.vrot = 0;
          } else {
            const slope = sampleFloorSlope(this._bottomBins, fb0, BIN_PX);
            if (Math.abs(slope) > 0.035 || Math.abs(g.vx) > 0.05) {
              const nextVx = Math.max(
                -5.4,
                Math.min(5.4, (g.vx + slope * 0.78) * 0.955)
              );
              let nextX = g.x + nextVx;
              let bouncedVx = nextVx;
              if (nextX < sideMargin) {
                nextX = sideMargin;
                bouncedVx = Math.abs(nextVx) * 0.35;
              } else if (nextX > this._w - sideMargin) {
                nextX = this._w - sideMargin;
                bouncedVx = -Math.abs(nextVx) * 0.35;
              }
              const nextFb = Math.max(
                0,
                Math.min(this._bottomBins.length - 1, Math.round(nextX / BIN_PX))
              );
              const rawNextY = this._h - this._bottomBins[nextFb] + 1;
              const nextSnowY = isMobile ? Math.min(rawNextY, this._h - 8) : rawNextY;
              const stepTol = Math.abs(g.vx) > 0.5 ? 8.5 : 5.5;
              if (nextSnowY >= g.y - stepTol) {
                g.vx = Math.abs(bouncedVx) < 0.035 && Math.abs(slope) <= 0.035 ? 0 : bouncedVx;
                g.x = nextX;
                g.rot += g.vx / Math.max(6, g.size * 0.52);
                if (
                  Math.abs(g.vx) > 0.75 &&
                  Math.random() < 0.22 &&
                  this._chunks.length < MAX_CHUNKS
                ) {
                  this._chunks.push({
                    x: g.x - Math.sign(g.vx) * g.size * 0.35,
                    y: g.y - 2,
                    r: 1.2 + Math.random() * 1.2,
                    vx: -g.vx * 0.25 + (-0.3 + Math.random() * 0.6),
                    vy: -0.9 - Math.random() * 0.7,
                    alpha: 0.78,
                    originEl: null,
                  });
                }
              } else {
                g.vx = 0;
              }
            } else {
              const targetRot = Math.round(g.rot / halfPi) * halfPi + Math.atan(slope);
              g.rot += (targetRot - g.rot) * 0.16;
            }
          }

          const fb = Math.max(
            0,
            Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
          );
          localSnowDepth = this._bottomBins[fb] || 0;
          const rawFloorY = this._h - localSnowDepth + 1;
          const targetY = isMobile ? Math.min(rawFloorY, this._h - 8) : rawFloorY;
          // Gravity ONLY drops the gift if snow beneath was dug/melted away — never pushes it upward!
          if (targetY - g.y > 10) {
            g.landed = false;
            g.burial = 0;
            g.vy = 0.35;
            g.vrot = g.vx / Math.max(7, g.size * 0.55);
          } else if (targetY > g.y) {
            g.y = targetY;
            g.burial = 0;
          } else {
            g.burial = g.y - targetY;
          }
        }
        // Fallen snow slowly accumulates only when resting on real snow (rolling fast shakes powder off!)
        if (Math.abs(g.vx || 0) < 0.35 && (ambientThaw || localSnowDepth >= 5)) {
          g.snowCap = Math.max(0, Math.min(1, (g.snowCap || 0) + snowAccumRate));
        } else if (g.snowCap > 0 && Math.abs(g.vx || 0) >= 0.35) {
          g.snowCap = Math.max(0, g.snowCap - 0.03);
        }
        // Cursor brush or warm cursor sweeps accumulated snow off a buried gift
        if (
          g.snowCap > 0 &&
          (this._interactiveEnabled || warmCursor) &&
          this._mouseX > -100 &&
          Math.hypot(this._mouseX - g.x, this._mouseY - (g.y - g.size * 0.5)) <
            (warmCursor ? 64 : 44)
        ) {
          g.snowCap = Math.max(0, g.snowCap - (warmCursor ? 0.14 : 0.08));
        }
        continue;
      }

      // Airborne falling present physics (gentle parachute/flutter sway, kept inside viewport!)
      g.swayPhase += 0.07;
      g.vy = Math.min(3.8, g.vy + 0.075);
      const windPush = isMobile ? this._windCurrent * 0.008 : this._windCurrent * 0.018;
      g.vx = g.vx * 0.985 + windPush + Math.sin(g.swayPhase) * 0.035;
      g.x += g.vx;
      g.y += g.vy;
      g.rot += g.vrot;

      if (g.x < sideMargin) {
        g.x = sideMargin;
        g.vx = Math.abs(g.vx) * 0.45;
      } else if (g.x > this._w - sideMargin) {
        g.x = this._w - sideMargin;
        g.vx = -Math.abs(g.vx) * 0.45;
      }

      if (g.y > this._h + 40) {
        this._santaGifts.splice(i, 1);
        continue;
      }

      if (g.x >= 4 && g.x <= this._w - 4 && g.vy > 0) {
        const gBin = Math.max(
          0,
          Math.min(this._bottomBins.length - 1, Math.round(g.x / BIN_PX))
        );
        const rawGroundY = floorOn ? this._h - this._bottomBins[gBin] : this._h + 999;
        const groundY =
          floorOn && isMobile ? Math.min(rawGroundY, this._h - 8) : rawGroundY;

        // Check visible, unoccluded DOM surfaces first so gifts perch nicely on cards and avatars
        let hitSurf = null;
        let hitSlope = 0;
        for (let s = 0; s < this._visibleSurfaces.length; s++) {
          const surf = this._visibleSurfaces[s];
          if (surf.shape === "text") continue;
          if (surf.top < 24 || surf.top >= groundY || surf.top > this._h - 28) continue;
          const minX = surf.left + (surf.minBin + 2) * BIN_PX;
          const maxX = surf.left + (surf.maxBin - 2) * BIN_PX;
          if (g.x < minX || g.x > maxX) continue;

          const localBin = (g.x - surf.left) / BIN_PX;
          const bIdx = Math.max(surf.minBin, Math.min(surf.maxBin, Math.round(localBin)));
          const baseY = baseSurfaceY(surf, bIdx, BIN_PX);
          if (isOccludedBySticky(g.x, baseY, surf, stickyBlockers)) continue;
          const topY = baseY - surf.bins[bIdx];
          if (this._isPointNearSnowControl(g.x, topY)) continue;
          if (g.y >= topY - 2 && g.y <= baseY + 8) {
            hitSurf = surf;
            hitSlope = sampleSurfaceSlope(surf, bIdx, BIN_PX);
            g.y = topY + 1;
            g.clipY = baseY;
            break;
          }
        }

        if (hitSurf) {
          if (g.vy > 1.5 && (g.bounces || 0) < 1) {
            g.bounces = (g.bounces || 0) + 1;
            g.vy = -Math.min(2.2, g.vy * 0.32);
            g.vx = g.vx * 0.6 + hitSlope * 2.6;
            g.vrot = g.vx / Math.max(6, g.size * 0.55);
            this._emitLandingPuff(g.x, g.y);
            continue;
          }
          g.landed = true;
          g.surfaceEl = hitSurf.el || null;
          g.isSticky = Boolean(hitSurf.isSticky);
          g.localXOffset = g.x - hitSurf.left;
          g.localYOffset = g.y - hitSurf.top;
          g.burial = 0;
          g.snowCap = 0;
          g.vx = Math.abs(hitSlope) > 0.045 ? g.vx * 0.62 + hitSlope * 2.2 : g.vx * 0.18;
          g.vy = 0;
          g.vrot = 0;
          if (!g.countedLanded) {
            g.countedLanded = true;
            this._stats.giftsDropped++;
            this._emitLandingPuff(g.x, g.y);
            this.dispatchEvent(
              new CustomEvent("snow-drift:gift", {
                bubbles: true,
                composed: true,
                detail: { action: "landed", element: hitSurf.el || null, x: g.x, y: g.y },
              })
            );
          }
        } else if (floorOn && g.y >= groundY - 1) {
          const floorSlope = sampleFloorSlope(this._bottomBins, gBin, BIN_PX);
          if (g.vy > 1.5 && (g.bounces || 0) < 1) {
            g.bounces = (g.bounces || 0) + 1;
            g.y = groundY - 1;
            g.vy = -Math.min(2.4, g.vy * 0.34);
            g.vx = g.vx * 0.62 + floorSlope * 3.0;
            g.vrot = g.vx / Math.max(6, g.size * 0.55);
            this._emitLandingPuff(g.x, groundY);
            continue;
          }
          if (this._isPointNearSnowControl(g.x, groundY)) {
            g.x =
              g.x > this._w * 0.5
                ? Math.max(28, g.x - 92)
                : Math.min(this._w - 28, g.x + 92);
          }
          g.landed = true;
          g.surfaceEl = null;
          g.isSticky = true;
          g.y = groundY + 1;
          g.clipY = 0;
          g.burial = 0;
          g.snowCap = 0;
          g.vx = Math.abs(floorSlope) > 0.035 ? g.vx * 0.65 + floorSlope * 2.4 : g.vx * 0.18;
          g.vy = 0;
          g.vrot = 0;
          if (!g.countedLanded) {
            g.countedLanded = true;
            this._stats.giftsDropped++;
            this._emitLandingPuff(g.x, g.y);
            this.dispatchEvent(
              new CustomEvent("snow-drift:gift", {
                bubbles: true,
                composed: true,
                detail: { action: "landed", element: null, x: g.x, y: g.y },
              })
            );
          }
        }
      }
    }

    // Gentle gift-vs-gift horizontal separation for exposed tumbling floor gifts
    const nGifts = this._santaGifts.length;
    for (let a = 0; a < nGifts; a++) {
      const ga = this._santaGifts[a];
      if (!ga.landed || ga.surfaceEl || (ga.burial || 0) > 3 || (ga.snowCap || 0) > 0.25) continue;
      for (let b = a + 1; b < nGifts; b++) {
        const gb = this._santaGifts[b];
        if (!gb.landed || gb.surfaceEl || (gb.burial || 0) > 3 || (gb.snowCap || 0) > 0.25) continue;
        if (Math.abs(ga.y - gb.y) > 18) continue;
        const minSep = (ga.size + gb.size) * 0.46;
        const dx = gb.x - ga.x;
        if (Math.abs(dx) < minSep) {
          const push = (dx >= 0 ? 1 : -1) * (minSep - Math.abs(dx)) * 0.045;
          ga.vx -= push;
          gb.vx += push;
        }
      }
    }
  }

  _stepRudolphDefrost(sf) {
    if (!sf || sf.done || !sf.defrost || sf.defrost === "off") return;
    const nose = getRudolphNoseCoords(sf);
    if (!nose) return;

    const prevX = sf.prevNoseX !== null && sf.prevNoseX !== undefined ? sf.prevNoseX : nose.x;
    const prevY = sf.prevNoseY !== null && sf.prevNoseY !== undefined ? sf.prevNoseY : nose.y;
    sf.prevNoseX = nose.x;
    sf.prevNoseY = nose.y;

    if (nose.x < -60 || nose.x > this._w + 60) {
      sf.meltingNow = Math.max(0, (sf.meltingNow || 0) - 0.12);
      return;
    }

    const mode = sf.defrost;
    const s = sf.scale || 1;
    const boreR = 40 * s;
    const meltR = 64 * s;
    let didMelt = false;

    const emitNoseSteam = (sx, sy, count = 1) => {
      for (let k = 0; k < count && this._thawSteam.length < 95; k++) {
        this._thawSteam.push({
          x: sx + (-8 + Math.random() * 16),
          y: sy + (-6 + Math.random() * 12),
          vx: -sf.dir * (0.25 + Math.random() * 0.55) + this._windCurrent * 0.08,
          vy: -0.6 - Math.random() * 0.75,
          r: 4.5 + Math.random() * 6,
          alpha: 0.34,
        });
      }
      if (Math.random() < 0.25 && this._chunks.length < MAX_CHUNKS) {
        this._chunks.push({
          x: sx + (-6 + Math.random() * 12),
          y: sy + 6,
          r: 1.3 + Math.random() * 1.1,
          vx: -sf.dir * (0.3 + Math.random() * 0.5),
          vy: 0.9 + Math.random() * 1.2,
          alpha: 0.78,
          originEl: null,
          tunnel: mode === "tunnel",
          floorLimitY: sy + boreR + 8,
        });
      }
    };

    // Melt window corner frost along Rudolph's path
    if (this._frostEnabled && nose.x >= 0 && nose.x <= this._w) {
      this._frost.wipeAt(nose.x, nose.y, this._w, this._h);
    }

    // Shatter nearby icicles & melt card snowdrifts near Rudolph's warm nose
    if (this._iciclesEnabled) {
      shatterIciclesNear(this._visibleSurfaces, nose.x, nose.y, meltR, this._iceShards);
    }
    const segMinX = Math.min(prevX, nose.x) - meltR;
    const segMaxX = Math.max(prevX, nose.x) + meltR;
    for (let s = 0; s < this._visibleSurfaces.length; s++) {
      const surf = this._visibleSurfaces[s];
      if (surf.right < segMinX || surf.left > segMaxX) continue;
      if (Math.abs(surf.top - nose.y) > meltR + 28) continue;
      const bStart = Math.max(surf.minBin, Math.floor((segMinX - surf.left) / BIN_PX));
      const bEnd = Math.min(surf.maxBin, Math.ceil((segMaxX - surf.left) / BIN_PX));
      for (let b = bStart; b <= bEnd; b++) {
        if (surf.bins[b] <= 0.3) continue;
        const bx = surf.left + b * BIN_PX;
        const by = baseSurfaceY(surf, b, BIN_PX) - surf.bins[b];
        const dist = Math.hypot(bx - nose.x, by - nose.y);
        if (dist < meltR) {
          const cut = (1 - dist / meltR) * 4.2;
          surf.bins[b] = Math.max(0, surf.bins[b] - cut);
          didMelt = true;
        }
      }
    }

    // Floor snowbank interaction: "plow" (open-sky canyon melt) vs "tunnel" (underground mole cavern)
    if (this._floorEnabled && this._bottomBins.length > 2) {
      const len = this._bottomBins.length;
      if (mode === "plow") {
        // Thermal Plow: slices EVERYTHING from the top of the snowbank straight down to below the sleigh!
        const leadAheadX = nose.x + sf.dir * 32 * s;
        const minX = Math.min(prevX, nose.x, leadAheadX);
        const maxX = Math.max(prevX, nose.x, leadAheadX);
        const bStart = Math.max(0, Math.floor((minX - meltR) / BIN_PX));
        const bEnd = Math.min(len - 1, Math.ceil((maxX + meltR) / BIN_PX));
        for (let b = bStart; b <= bEnd; b++) {
          const bx = b * BIN_PX;
          const effDx = bx >= minX && bx <= maxX ? 0 : Math.min(Math.abs(bx - minX), Math.abs(bx - maxX));
          if (effDx >= meltR) continue;
          const plowBottomY =
            nose.y + 8 * s + Math.sqrt(Math.max(0, meltR * meltR - effDx * effDx)) * 0.85;
          const targetH = Math.max(0, this._h - plowBottomY);
          const curH = this._bottomBins[b];
          if (curH > targetH + 0.4) {
            const excess = curH - targetH;
            const cut = Math.min(excess, Math.max(32, excess * 0.85));
            this._bottomBins[b] = curH - cut;
            didMelt = true;
            if (excess > 16 && Math.random() < 0.14 && this._chunks.length < MAX_CHUNKS) {
              this._chunks.push({
                x: bx,
                y: this._h - curH + Math.random() * Math.min(excess, 56),
                r: 1.8 + Math.random() * 2.4,
                vx: -sf.dir * (0.6 + Math.random() * 1.4) + this._windCurrent * 0.12,
                vy: -0.9 - Math.random() * 1.3,
                alpha: 0.86,
                originEl: null,
              });
            }
          }
        }
        if (didMelt) {
          emitNoseSteam(nose.x + sf.dir * 16 * s, nose.y, 3);
        }
      } else if (mode === "tunnel") {
        // Mole Tunnel ("kret"): preserves intact white snow ceiling overhead and cuts a hollow cavern!
        const spanDist = Math.hypot(nose.x - prevX, nose.y - prevY);
        const steps = Math.max(1, Math.min(20, Math.ceil(spanDist / 10)));
        const maxBottomH = this._maxBottomHeight();
        for (let st = 1; st <= steps; st++) {
          const t = st / steps;
          const px = prevX + (nose.x - prevX) * t;
          const py = prevY + (nose.y - prevY) * t;
          if (px < -12 || px > this._w + 12) continue;
          const bIdx = Math.max(0, Math.min(len - 1, Math.round(px / BIN_PX)));
          const snowTopY = this._h - this._bottomBins[bIdx];

          if (snowTopY < py - boreR * 0.32) {
            // Intact snow roof overhead — carve a crisp hollow underground mole cavern!
            const last = this._rudolphTunnels[this._rudolphTunnels.length - 1];
            if (!last || Math.hypot(px - last.x, py - last.y) >= 9) {
              if (this._rudolphTunnels.length >= 220) this._rudolphTunnels.shift();
              this._rudolphTunnels.push({
                x: px,
                y: py + 6 * s,
                r: boreR,
                maxR: boreR,
                scale: s,
                dir: sf.dir,
                collapsing: false,
                settleLeft: boreR * 0.52,
                glow: 1,
              });
            }
            didMelt = true;
          } else if (snowTopY < py + boreR) {
            // Shallow snowbank without enough ceiling yet — heave up a molehill ridge like a mole!
            depositBottom(this._bottomBins, px / BIN_PX, 2.2, maxBottomH, 0.45);
            if (Math.random() < 0.28 && this._chunks.length < MAX_CHUNKS) {
              this._chunks.push({
                x: px + (-8 + Math.random() * 16),
                y: snowTopY - 2,
                r: 1.8 + Math.random() * 2.2,
                vx: -sf.dir * (0.5 + Math.random() * 1.1) + (-0.6 + Math.random() * 1.2),
                vy: -1.8 - Math.random() * 1.6,
                alpha: 0.9,
                originEl: null,
              });
            }
            didMelt = true;
          }
        }
        if (didMelt) {
          emitNoseSteam(nose.x, nose.y, 1);
        }
      }
    }

    sf.meltingNow = didMelt
      ? Math.min(1, (sf.meltingNow || 0) + 0.25)
      : Math.max(0, (sf.meltingNow || 0) - 0.08);
  }

  _stepRudolphTunnels(sf) {
    if (this._rudolphTunnels.length === 0) return;
    const tailX = sf && !sf.done ? getSleighTailX(sf) : null;
    const len = this._bottomBins.length;

    for (let i = this._rudolphTunnels.length - 1; i >= 0; i--) {
      const seg = this._rudolphTunnels[i];
      if (seg.glow > 0) seg.glow = Math.max(0, seg.glow - 0.025);

      if (!seg.collapsing) {
        // Keep the open cavern visibly trailing ~115px behind the sleigh before roof caves in!
        const trailLag = 115 * (seg.scale || 1);
        if (
          tailX === null ||
          (seg.dir === 1 && tailX > seg.x + trailLag) ||
          (seg.dir === -1 && tailX < seg.x - trailLag)
        ) {
          seg.collapsing = true;
        }
      }

      if (len > 1) {
        const midB = Math.max(0, Math.min(len - 1, Math.round(seg.x / BIN_PX)));
        const curSnowTopY = this._h - this._bottomBins[midB];
        if (curSnowTopY >= seg.y + seg.r * 0.55) {
          this._rudolphTunnels.splice(i, 1);
          continue;
        }

        if (seg.collapsing) {
          // Ceiling caves in from top down behind Santa like a real mole burrow ("kret")!
          const shrink = 0.36 + (1 - seg.r / Math.max(1, seg.maxR)) * 0.26;
          seg.r -= shrink;
          seg.y += shrink * 0.56;

          // Thick curtain of falling snow chunks breaking off the collapsing cavern roof
          if (seg.r > 4 && Math.random() < 0.52 && this._chunks.length < MAX_CHUNKS) {
            this._chunks.push({
              x: seg.x + (-0.6 + Math.random() * 1.2) * seg.maxR,
              y: seg.y - seg.r + 1,
              r: 2.0 + Math.random() * 2.2,
              vx: this._windCurrent * 0.08 + (-0.4 + Math.random() * 0.8),
              vy: 0.8 + Math.random() * 1.6,
              alpha: 0.94,
              originEl: null,
              tunnel: true,
              floorLimitY: seg.y + seg.r + 2,
            });
          }

          // Gently settle the snow surface overhead into a slumped mole furrow
          if (seg.settleLeft > 0) {
            const drop = Math.min(seg.settleLeft, shrink * 0.55);
            seg.settleLeft -= drop;
            const spanBins = Math.max(2, Math.round(seg.maxR / BIN_PX));
            for (let k = -spanBins; k <= spanBins; k++) {
              const idx = midB + k;
              if (idx < 0 || idx >= len) continue;
              const weight = Math.cos((k / (spanBins + 1)) * Math.PI * 0.5);
              this._bottomBins[idx] = Math.max(0, this._bottomBins[idx] - drop * weight * 0.28);
            }
          }

          if (seg.r <= 1.5) {
            this._rudolphTunnels.splice(i, 1);
          }
        }
      } else {
        this._rudolphTunnels.splice(i, 1);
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
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  _tick(nowMs) {
    if (!this.active || document.hidden || !this._connected) {
      this._rafId = null;
      return;
    }

    if (typeof nowMs === "number" && this._lastTickTime > 0) {
      const dt = nowMs - this._lastTickTime;
      if (dt > 2 && dt < 250) {
        this._fps += (1000 / dt - this._fps) * 0.12;
        this._activeMs += dt;
      }
    } else {
      this._activeMs += 16.67;
    }
    this._lastTickTime = typeof nowMs === "number" ? nowMs : 0;

    this._frameCounter++;
    if (this._frameCounter % 12 === 0) {
      this.refresh();
    }
    this._updateWeather();
    if (this._frameCounter % 15 === 0) {
      this._checkAvalanches();
    }

    const scrollKick = this._scrollImpulse;
    this._scrollImpulse *= 0.85;
    if (Math.abs(this._scrollImpulse) < 0.04) this._scrollImpulse = 0;

    const isDark = this._isDark;
    const maxBottomH = this._maxBottomHeight();
    const thawMode = this._thawMode;
    const iciclesOn = this._iciclesEnabled;
    const chimneysOn = this._chimneysEnabled;

    this._parallax.stepAndDraw(
      this._parallaxEnabled,
      this._windCurrent,
      scrollKick,
      isDark,
      this._mouseX
    );
    this._ensureWebGL();
    const webglActive = this._webgl.stepAndDraw(
      this._webglRequested,
      this._currentMode,
      this._windCurrent,
      this._mouseX,
      this._mouseY,
      isDark
    );

    // #3 & #4 Cornice overhanging snow lips & snowpack crust metamorphism
    if (this._cornicesEnabled || this._crustEnabled) {
      stepSurfaceCornicesAndCrust(
        this._visibleSurfaces,
        this._windCurrent,
        this._cornicesEnabled,
        this._crustEnabled,
        thawMode,
        this._chunks,
        MAX_CHUNKS
      );
    }

    // #1 & #2 Icicle growth/dripping/snapping & Thaw steam melting
    if (
      iciclesOn ||
      thawMode !== "off" ||
      this._iceShards.length > 0 ||
      this._iceDrips.length > 0 ||
      this._thawSteam.length > 0
    ) {
      stepIceAndThaw({
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        viewportW: this._w,
        viewportH: this._h,
        iciclesOn,
        thawMode,
        mouseX: this._mouseX,
        mouseY: this._mouseY,
        shards: this._iceShards,
        drips: this._iceDrips,
        steam: this._thawSteam,
        onSnapSound: (normX) => {
          this._stats.iciclesShattered++;
          this._audio.playChime(normX * 2 - 1, true);
          triggerMicroHaptic(this._hapticsEnabled, 8);
        },
      });
    }

    // Update automatic Santa sleigh flybys & stardust trail
    if (
      !this._santaFlight &&
      this._santaMode !== "off" &&
      this._frameCounter >= this._nextSantaFrame
    ) {
      const openSkyH = this._h - this._maxFloorSnowHeight();
      if (this._santaDefrost === "off" && openSkyH < 96) {
        // Screen is buried and Rudolph defrost is off: defer Santa until snow clears
        this._nextSantaFrame = this._frameCounter + 120;
      } else {
        this.flySanta();
      }
    }
    if (this._santaFlight) {
      const sf = this._santaFlight;
      const stillFlying = stepSantaFlight(
        sf,
        this._santaDust,
        280,
        Math.random,
        this._santaGifts,
        MAX_GIFTS
      );
      if (!stillFlying) {
        this._santaFlight = null;
        this._scheduleNextSanta(false);
      } else {
        // Rudolph's warm red nose defrost (Thermal Plow or Mole Tunnel)
        if (sf.defrost && sf.defrost !== "off") {
          this._stepRudolphDefrost(sf);
        }
        // #12 Precision Santa chimney present drop when flying overhead!
        if (
          chimneysOn &&
          this._chimneys.chimneys.length > 0 &&
          normalizeGiftMode(this.getAttribute("santa-gifts") ?? "normal") !== "off"
        ) {
          if (!sf._chimneyDrops) sf._chimneyDrops = new Set();
          const sackX = sf.x - sf.dir * 22 * sf.scale;
          const hitTol = Math.max(10, Math.abs(sf.vx) * 0.85);
          for (let ci = 0; ci < this._chimneys.chimneys.length; ci++) {
            const ch = this._chimneys.chimneys[ci];
            const key = ch.el || ci;
            if (!sf._chimneyDrops.has(key) && Math.abs(sackX - ch.x) <= hitTol) {
              sf._chimneyDrops.add(key);
              const gScale = sf.scale * (this._isMobileViewport ? 1.28 : 1);
              this._pushGift(
                createGiftObject(ch.x, Math.max(14, sf.y), 0, 1.6, gScale)
              );
            }
          }
        }

        if (this._avalanchesEnabled && (sf.speedMult >= 5 || this._frameCounter % 8 === 0)) {
          // Low-altitude or supersonic sleigh flyby can shake snow-heavy roofs into an avalanche
          const segMinX = Math.min(sf.prevX ?? sf.x, sf.x) - 36;
          const segMaxX = Math.max(sf.prevX ?? sf.x, sf.x) + 36;
          const reachY = (sf.speedMult >= 10 ? 105 : 56) * sf.scale;
          for (let s = 0; s < this._visibleSurfaces.length; s++) {
            const surf = this._visibleSurfaces[s];
            if (this._frameCounter < surf.cooldownUntil) continue;
            if (
              segMaxX >= surf.left &&
              segMinX <= surf.right &&
              sf.y >= surf.top - reachY &&
              sf.y <= surf.top + 18
            ) {
              const thresh = sf.speedMult >= 10 ? 0.35 : 0.58;
              if (this._surfaceMaxSnow(surf) > surf.maxH * thresh) {
                const mid = Math.round((surf.minBin + surf.maxBin) * 0.5);
                this._runAvalancheOnSurface(surf, mid);
              }
            }
          }
        }
      }
    }
    if (this._rudolphTunnels.length > 0) {
      this._stepRudolphTunnels(this._santaFlight);
    }
    if (this._santaDust.length > 0) {
      stepSantaDust(this._santaDust, this._windCurrent);
    }

    const stickyBlockers = this._collectStickyBlockers();
    if (this._santaGifts.length > 0) {
      this._stepGifts(maxBottomH, stickyBlockers);
    }

    // #11 Winter Birds, #12 Chimney Smoke, #9 Snowballs & #17 Web Audio Synth
    this._birds.step(
      this._birdsEnabled,
      this._visibleSurfaces,
      this._w,
      this._h,
      this._mouseX,
      this._mouseY,
      this._santaFlight,
      this._chunks,
      (normX) => {
        this._stats.birdsSpooked++;
        this._audio.playBirdChirp(normX * 2 - 1);
      },
      this._floorEnabled ? this._bottomBins : null
    );
    if (chimneysOn || this._chimneys.smoke.length > 0) {
      this._chimneys.step(chimneysOn, this._windCurrent, this._frameCounter);
    }
    if (
      this._snowballs.packing ||
      this._snowballs.balls.length > 0 ||
      this._snowballs.splats.length > 0
    ) {
      const shardsBefore = this._iceShards.length;
      this._snowballs.step({
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        viewportW: this._w,
        viewportH: this._h,
        windCurrent: this._windCurrent,
        chunks: this._chunks,
        shards: this._iceShards,
        santaFlight: this._santaFlight,
        onSantaHit: (bx, by) => {
          this._stats.santaHits++;
          this.dropGift({ x: bx, y: by, count: 2 });
          this._audio.playChime((bx / Math.max(1, this._w)) * 2 - 1, false);
        },
        onSplatter: (bx, by) => {
          this._audio.playCrunch((bx / Math.max(1, this._w)) * 2 - 1, 1.3);
          triggerMicroHaptic(this._hapticsEnabled, 12);
          if (this._birdsEnabled && this._birds.birds.length > 0) {
            this._birds.startleNear(
              bx,
              by,
              155,
              this._visibleSurfaces,
              this._w,
              this._h,
              this._chunks,
              (normX) => {
                this._stats.birdsSpooked++;
                this._audio.playBirdChirp(normX * 2 - 1);
              },
              this._floorEnabled ? this._bottomBins : null
            );
          }
        },
      });
      if (this._iceShards.length > shardsBefore) {
        this._stats.iciclesShattered += Math.max(
          1,
          Math.round((this._iceShards.length - shardsBefore) / 3)
        );
      }
    }
    if (this._audioEnabled) {
      this._audio.stepAmbient(this._windCurrent, this._santaFlight, this._w);
    }

    if (this._frameCounter % 2 === 0 && this._floorEnabled && this._bottomBins.length > 2) {
      for (let rp = 0; rp < 3; rp++) {
        relaxRange(this._bottomBins, 0, this._bottomBins.length - 1, maxBottomH);
      }
    }

    if (this._frameCounter % 10 === 0 && this._floorEnabled) {
      for (let cb = 0; cb < this._bottomBins.length; cb++) {
        if (this._bottomBins[cb] > maxBottomH) {
          this._bottomBins[cb] =
            maxBottomH + (this._bottomBins[cb] - maxBottomH) * 0.84;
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

    const ctx = this._ctx;
    ctx.clearRect(0, 0, this._w, this._h);

    const interactive = this._interactiveEnabled;
    const floorOn = this._floorEnabled;
    const sfActive = this._santaFlight;
    const palette = computeAlmanacPalette(isDark, this._almanacEnabled);

    const pushStickyMask = () => {
      if (stickyBlockers.length === 0) return false;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this._w, this._h);
      for (let sb = 0; sb < stickyBlockers.length; sb++) {
        const b = stickyBlockers[sb];
        ctx.rect(b.left, b.top, b.width, Math.max(0, b.bottom - b.top));
      }
      ctx.clip("evenodd");
      return true;
    };

    // #7 Aurora Borealis & Diamond Dust glints
    if (this._auroraEnabled) {
      drawAuroraAndDiamondDust(ctx, this._w, this._h, this._frameCounter, isDark);
    }

    // #12 Smoking DOM chimneys (clipped behind sticky bars when scrolling underneath)
    if (chimneysOn || this._chimneys.smoke.length > 0) {
      const masked = pushStickyMask();
      this._chimneys.draw(ctx, chimneysOn, isDark);
      if (masked) ctx.restore();
    }

    // #6 Volumetric DOM light cones & Santa sleigh headlight beam
    if (this._lightsEnabled && (this._domLights.length > 0 || sfActive)) {
      drawVolumetricLights(ctx, this._domLights, sfActive, isDark);
    }

    // Draw Santa convoy & stardust behind foreground snowflakes when flying in open sky.
    // When Rudolph defrost (plow/tunnel) is active, Santa renders after _drawBottomDrift
    // so he stays crisp inside the carved mole tunnel or steaming snowbank valley.
    const santaOverFloor = Boolean(sfActive && sfActive.drawOverFloor);
    if (!santaOverFloor) {
      if (this._santaDust.length > 0) {
        drawSantaDust(ctx, this._santaDust, isDark);
      }
      if (sfActive) {
        drawSantaFlight(ctx, sfActive, isDark);
      }
    }

    // 1. Falling snowflakes
    for (let i = 0; i < this._flakes.length; i++) {
      const f = this._flakes[i];
      if (!f.active) continue;

      f.phase += 0.014 * cfg.speedMult;
      f.y += f.vy * cfg.speedMult - scrollKick * (f.fg ? 0.42 : 0.24);
      f.x +=
        f.vx +
        this._windCurrent * f.windSens +
        Math.sin(f.phase) * 0.35 +
        (scrollKick !== 0 ? Math.sin(f.phase * 2.2) * Math.abs(scrollKick) * 0.07 : 0);

      // Sleigh aerodynamic slipstream & supersonic blast wave
      if (sfActive) {
        const relX = (f.x - sfActive.x) * sfActive.dir;
        const relY = f.y - sfActive.y;
        const spanFwd = (62 + sfActive.reindeer * 32) * sfActive.scale;
        const spanBack =
          ((sfActive.elves >= 3 ? 96 : 48) + Math.abs(sfActive.vx) * 2.2) *
          sfActive.scale;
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
        const rightGroundY =
          this._h - (this._bottomBins[this._bottomBins.length - 1] || 0);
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
          this._stats.flakesLanded++;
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
            if (isOccludedBySticky(f.x, baseY, surf, stickyBlockers)) continue;

            const topSurfaceY = baseY - surf.bins[bIdx];
            if (f.y >= topSurfaceY - f.r && f.y <= baseY + 4.5) {
              depositOnSurface(surf, localBin, f.r * 0.88, cfg.depositMult, BIN_PX);
              this._stats.flakesLanded++;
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

      f.rot += f.spin + this._windCurrent * 0.005;
      const sprite =
        this._flakeAtlas && f.kind !== "dot" ? this._flakeAtlas[f.kind] : null;
      if (sprite) {
        const halfSz =
          f.kind === "soft"
            ? Math.max(3.2, f.r * 2.2)
            : Math.max(5.6, f.r * 3.25);
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.translate(f.x, f.y);
        if (f.kind !== "soft") ctx.rotate(f.rot);
        ctx.drawImage(sprite, -halfSz, -halfSz, halfSz * 2, halfSz * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(232, 240, 248, ${f.alpha.toFixed(2)})`
          : `rgba(112, 152, 192, ${(f.alpha * 0.92).toFixed(2)})`;
        ctx.fill();
      }
    }

    // 2. Tumbling avalanche, brush spray & collapsing mole-tunnel snow chunks
    const tunnelChunks = [];
    for (let k = this._chunks.length - 1; k >= 0; k--) {
      const ch = this._chunks[k];
      ch.vy = Math.min(5.6, ch.vy + (ch.tunnel ? 0.115 : 0.095));
      ch.vx = ch.vx * 0.992 + this._windCurrent * 0.012;
      ch.x += ch.vx;
      ch.y += ch.vy;
      ch.alpha -= ch.tunnel ? 0.012 : 0.003;

      if (ch.tunnel) {
        if (
          ch.alpha <= 0.06 ||
          ch.y >= (ch.floorLimitY || this._h) ||
          ch.x < 0 ||
          ch.x > this._w
        ) {
          this._chunks.splice(k, 1);
        } else {
          tunnelChunks.push(ch);
        }
        continue;
      }

      if (
        ch.alpha <= 0.06 ||
        ch.x < 0 ||
        ch.x > this._w ||
        ch.y > this._h + 24
      ) {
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
        if (isOccludedBySticky(ch.x, cBase, cSurf, stickyBlockers)) continue;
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
          depositBottom(this._bottomBins, ch.x / BIN_PX, ch.r * 0.95, maxBottomH, 1.0);
          this._chunks.splice(k, 1);
          continue;
        }
      }

      ctx.beginPath();
      ctx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2);
      ctx.fillStyle = isDark
        ? `rgba(238, 246, 255, ${ch.alpha.toFixed(2)})`
        : `rgba(128, 166, 204, ${ch.alpha.toFixed(2)})`;
      ctx.fill();
    }

    // 3. Surface snowbanks, floor drift, icicles/steam, birds, gifts, snowballs, frost & X-Ray
    const nonStickySurfaces = [];
    const stickySurfaces = [];
    for (let d = 0; d < this._visibleSurfaces.length; d++) {
      const vs = this._visibleSurfaces[d];
      if (vs.isSticky) stickySurfaces.push(vs);
      else nonStickySurfaces.push(vs);
    }

    // Pass 3A: Scrolling background cards (clipped cleanly behind sticky toolbars/headers)
    // Landed card gifts render BEFORE _drawSurfaceDrift so fresh snow progressively buries them!
    const maskedCards = pushStickyMask();
    if (this._santaGifts.length > 0) {
      const nonStickyCardGifts = this._santaGifts.filter(
        (g) => g.landed && g.surfaceEl && !g.isSticky
      );
      if (nonStickyCardGifts.length > 0) {
        drawSantaGifts(ctx, nonStickyCardGifts, isDark);
      }
    }
    for (let d = 0; d < nonStickySurfaces.length; d++) {
      const vs = nonStickySurfaces[d];
      if (vs.top > -48 && vs.top < this._h + 24) {
        this._drawSurfaceDrift(vs, isDark, palette);
      }
    }
    if (iciclesOn || this._iceShards.length > 0 || this._iceDrips.length > 0) {
      drawIceAndSteam(
        ctx,
        nonStickySurfaces,
        this._iceShards,
        this._iceDrips,
        [],
        iciclesOn,
        isDark
      );
    }
    if (this._birds.birds.length > 0) {
      this._birds.draw(ctx);
    }
    if (maskedCards) ctx.restore();

    // Pass 3B: Sticky/fixed bars, floor snowbank & foreground airborne gifts (unclipped)
    if (this._santaGifts.length > 0) {
      const stickyCardGifts = this._santaGifts.filter(
        (g) => g.landed && g.surfaceEl && g.isSticky
      );
      if (stickyCardGifts.length > 0) {
        drawSantaGifts(ctx, stickyCardGifts, isDark);
      }
    }
    for (let d = 0; d < stickySurfaces.length; d++) {
      const vs = stickySurfaces[d];
      if (vs.top > -48 && vs.top < this._h + 24) {
        this._drawSurfaceDrift(vs, isDark, palette);
      }
    }
    if (iciclesOn && stickySurfaces.length > 0) {
      drawIceAndSteam(ctx, stickySurfaces, [], [], [], iciclesOn, isDark);
    }
    // Landed floor gifts render BEFORE _drawBottomDrift so rising snow progressively buries them!
    if (this._santaGifts.length > 0) {
      const floorGifts = this._santaGifts.filter((g) => g.landed && !g.surfaceEl);
      if (floorGifts.length > 0) {
        drawSantaGifts(ctx, floorGifts, isDark);
      }
    }
    this._drawBottomDrift(maxBottomH, isDark, palette);
    // Draw snow chunks falling from collapsing mole-tunnel ceiling right inside the cleared tunnel!
    if (tunnelChunks.length > 0) {
      for (let tc = 0; tc < tunnelChunks.length; tc++) {
        const ch = tunnelChunks[tc];
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(238, 246, 255, ${ch.alpha.toFixed(2)})`
          : `rgba(128, 166, 204, ${ch.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }
    if (santaOverFloor) {
      if (this._santaDust.length > 0) {
        drawSantaDust(ctx, this._santaDust, isDark);
      }
      if (sfActive) {
        drawSantaFlight(ctx, sfActive, isDark);
      }
    }
    if (this._thawSteam.length > 0) {
      drawIceAndSteam(ctx, [], [], [], this._thawSteam, false, isDark);
    }
    if (this._santaGifts.length > 0) {
      const airborneGifts = this._santaGifts.filter((g) => !g.landed);
      if (airborneGifts.length > 0) {
        drawSantaGifts(ctx, airborneGifts, isDark);
      }
    }

    if (
      this._snowballs.packing ||
      this._snowballs.balls.length > 0 ||
      this._snowballs.splats.length > 0
    ) {
      this._snowballs.draw(ctx, isDark);
    }

    // #5 Window corner fern frost (with warm-cursor wipe)
    this._frost.stepAndDraw(
      ctx,
      this._w,
      this._h,
      this._frostEnabled,
      isDark,
      thawMode !== "off"
    );

    // #21 Live Physics X-Ray wireframe & telemetry HUD
    if (this._xrayEnabled) {
      drawPhysicsXRay(ctx, {
        surfaces: this._visibleSurfaces,
        bottomBins: this._bottomBins,
        maxBottomH,
        w: this._w,
        h: this._h,
        fps: this._fps,
        activeFlakes: activeNow + (webglActive ? this._webgl.count : 0),
        webglActive,
        windCurrent: this._windCurrent,
        mode: this._currentMode,
        flakeStyle: this._flakeStyle,
      });
    }

    this._rafId = requestAnimationFrame(this._tickBound);
  }

  _handleScroll() {
    if (!this.active) return;
    const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const dy = curY - this._lastScrollY;
    this._lastScrollY = curY;
    if (dy !== 0) {
      if (this._scrollPhysicsEnabled) {
        this._scrollImpulse = Math.max(-18, Math.min(18, this._scrollImpulse + dy * 0.32));
      }
      let stickyRectCache = null;
      let stickyDeltas = null;

      for (let i = 0; i < this._visibleSurfaces.length; i++) {
        const surf = this._visibleSurfaces[i];
        let liveRect = null;
        if (surf.isSticky && surf.el && typeof surf.el.getBoundingClientRect === "function") {
          if (!stickyRectCache) stickyRectCache = new Map();
          liveRect = stickyRectCache.get(surf.el);
          if (!liveRect) {
            liveRect = surf.el.getBoundingClientRect();
            stickyRectCache.set(surf.el, liveRect);
          }
        }
        const moveDy = applyScrollToSurface(surf, dy, liveRect);
        if (surf.isSticky && surf.el) {
          if (!stickyDeltas) stickyDeltas = new Map();
          stickyDeltas.set(surf.el, moveDy);
        }
        if (
          moveDy !== 0 &&
          this._scrollPhysicsEnabled &&
          this._avalanchesEnabled &&
          Math.abs(moveDy) > 34 &&
          this._frameCounter >= surf.cooldownUntil &&
          this._surfaceMaxSnow(surf) > surf.maxH * 0.72
        ) {
          const mid = Math.round((surf.minBin + surf.maxBin) * 0.5);
          this._runAvalancheOnSurface(surf, mid);
        }
      }

      if (this._chimneys.chimneys.length > 0) {
        for (let c = 0; c < this._chimneys.chimneys.length; c++) {
          const ch = this._chimneys.chimneys[c];
          if (ch.el && stickyDeltas && stickyDeltas.has(ch.el)) {
            ch.y -= stickyDeltas.get(ch.el);
          } else {
            ch.y -= dy;
          }
        }
      }

      for (let g = 0; g < this._santaGifts.length; g++) {
        const gift = this._santaGifts[g];
        if (!gift.landed) continue;
        if (gift.isSticky) {
          if (gift.surfaceEl && stickyDeltas && stickyDeltas.has(gift.surfaceEl)) {
            gift.y -= stickyDeltas.get(gift.surfaceEl);
          }
        } else {
          gift.y -= dy;
        }
      }

      if (this._snowballs.splats.length > 0) {
        this._snowballs.shiftOnScroll(dy, stickyDeltas);
      }
      for (let c = 0; c < this._controlRects.length; c++) {
        const cr = this._controlRects[c];
        if (!cr.isFixed) {
          cr.top -= dy;
          cr.bottom -= dy;
        }
      }
    }
  }

  _handlePointerDown(e) {
    this._mouseX = e.clientX;
    this._mouseY = e.clientY;
    if (this.active && this._audioEnabled) this._audio.unlock();
    if (this.active && this._birdsEnabled && this._birds.birds.length > 0) {
      this._birds.startleNear(
        e.clientX,
        e.clientY,
        142,
        this._visibleSurfaces,
        this._w,
        this._h,
        this._chunks,
        (normX) => {
          this._stats.birdsSpooked++;
          this._audio.playBirdChirp(normX * 2 - 1);
        }
      );
    }
    if (
      this._gyroEnabled &&
      typeof DeviceOrientationEvent !== "undefined" &&
      typeof DeviceOrientationEvent.requestPermission === "function"
    ) {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    if (!this.active) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target === this) return;
    if (this._radial && this._radial.isOpen) return;

    const isTouch =
      e.pointerType === "touch" || e.pointerType === "pen" || this._isMobileViewport;
    const onControl = Boolean(
      this._matchToggleTarget(e.target) ||
        (e.target &&
          typeof e.target.closest === "function" &&
          e.target.closest("[data-snow-drift-wheel]"))
    );

    if (!onControl && this._tryPopGiftAt(e.clientX, e.clientY, true, isTouch)) {
      this._lastGiftTap = { t: Date.now(), x: e.clientX, y: e.clientY };
      return;
    }

    if (!this._snowballsEnabled) return;

    const packed = this._snowballs.tryStartPack(
      e.clientX,
      e.clientY,
      e.target,
      Boolean(e.altKey),
      this._visibleSurfaces,
      this._bottomBins,
      this._h
    );
    if (packed) {
      this._audio.playCrunch((e.clientX / Math.max(1, this._w)) * 2 - 1, 1.1);
      triggerMicroHaptic(this._hapticsEnabled, 10);
    }
  }

  _ensureWebGL() {
    if (!this.active || !this._webglRequested || this._webgl.canvas) return false;
    this._webgl.mount(this._shadow, this._canvas);
    if (this._w > 0) this._webgl.resize(this._w, this._h);
    return true;
  }

  _releaseSnowballDragLock() {
    if (this._snowballDragLock && typeof document !== "undefined") {
      document.documentElement.style.userSelect = "";
      document.documentElement.style.webkitUserSelect = "";
      this._snowballDragLock = false;
    }
  }

  _cancelSnowballPack() {
    this._releaseSnowballDragLock();
    this._snowballs.cancelPack();
  }

  _handlePointerUp() {
    this._releaseSnowballDragLock();
    if (!this._snowballs.packing) return;
    const thrown = this._snowballs.releasePack(this._w, this._h, this._bottomBins);
    if (thrown) {
      this._stats.snowballsThrown++;
      this._audio.playCrunch((thrown.x / Math.max(1, this._w)) * 2 - 1, 0.85);
      triggerMicroHaptic(this._hapticsEnabled, 9);
    }
  }

  _handlePointerMove(e) {
    const prevX = this._mouseX;
    this._mouseX = e.clientX;
    this._mouseY = e.clientY;
    if (!this.active) return;

    if (this._snowballs.packing) {
      const dragged = this._snowballs.movePack(e.clientX, e.clientY);
      if (dragged && typeof document !== "undefined") {
        if (!this._snowballDragLock) {
          document.documentElement.style.userSelect = "none";
          document.documentElement.style.webkitUserSelect = "none";
          this._snowballDragLock = true;
        }
        if (typeof window.getSelection === "function") {
          const sel = window.getSelection();
          if (sel && sel.removeAllRanges) sel.removeAllRanges();
        }
      }
    }
    if (this._frostEnabled) {
      this._frost.wipeAt(e.clientX, e.clientY, this._w, this._h);
    }
    if (this._birdsEnabled && this._birds.birds.length > 0) {
      this._birds.startleNear(
        e.clientX,
        e.clientY,
        142,
        this._visibleSurfaces,
        this._w,
        this._h,
        this._chunks,
        (normX) => {
          this._stats.birdsSpooked++;
          this._audio.playBirdChirp(normX * 2 - 1);
        }
      );
    }

    const isTouch =
      e.pointerType === "touch" || e.pointerType === "pen" || this._isMobileViewport;
    if (
      this._interactiveEnabled &&
      !(this._radial && this._radial.isOpen) &&
      !(this._snowballs.packing && this._snowballs.dragged)
    ) {
      this._tryPopGiftAt(e.clientX, e.clientY, false, isTouch);
    }

    // Pause cursor snowplow while aiming a snowball so dragging doesn't erase snowbanks!
    if (!this._interactiveEnabled || this._snowballs.packing) return;

    const vxHint =
      prevX > -9000 ? Math.max(-4, Math.min(4, (e.clientX - prevX) * 0.18)) : 0;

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
        this._audio.playCrunch((this._mouseX / Math.max(1, this._w)) * 2 - 1, 0.7);
        triggerMicroHaptic(this._hapticsEnabled, 6);
        this._chunks.push({
          x: this._mouseX + (-4 + Math.random() * 8),
          y: Math.min(this._h - 8, this._mouseY + 4),
          r: 1.4 + Math.random() * 1.8,
          vx: vxHint + (-0.8 + Math.random() * 1.6),
          vy: -1.4 - Math.random() * 1.4,
          alpha: 0.72,
          originEl: null,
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
        this._audio.playCrunch((this._mouseX / Math.max(1, this._w)) * 2 - 1, 0.7);
        triggerMicroHaptic(this._hapticsEnabled, 6);
        this._chunks.push({
          x: this._mouseX + (-3 + Math.random() * 6),
          y: this._mouseY - 2,
          r: 1.3 + Math.random() * 1.9,
          vx: vxHint + (-0.9 + Math.random() * 1.8),
          vy: -1.2 - Math.random() * 1.2,
          alpha: 0.74,
          originEl: surf.el || null,
        });
      }
    }
  }

  _handleResize() {
    if (!this._canvas || !this._ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const docEl = document.documentElement;
    let w = window.innerWidth || (docEl && docEl.clientWidth) || 1280;
    let h = window.innerHeight || (docEl && docEl.clientHeight) || 720;
    const vv = window.visualViewport;
    if (vv && (!vv.scale || Math.abs(vv.scale - 1) < 0.05)) {
      if (vv.width > 0) w = Math.min(w, Math.round(vv.width));
      if (vv.height > 0) h = Math.min(h, Math.round(vv.height));
    }
    this._w = w;
    this._h = h;
    this._canvas.width = Math.floor(this._w * dpr);
    this._canvas.height = Math.floor(this._h * dpr);
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._bottomBins = ensureBinsArray(this._bottomBins, this._w, BIN_PX);
    this._ensurePool(true);
    if (this._parallaxEnabled) this._parallax.resize(this._w, this._h);
    if (this._webglRequested && !this._ensureWebGL()) {
      this._webgl.resize(this._w, this._h);
    }
    if (this._frostEnabled) this._frost.rebuild(this._w, this._h, this._isDark);
    this.refresh();
    if (this._radial && this._radial.isOpen) {
      this._radial.reposition(true);
    }
  }

  _handleVisibility() {
    if (document.hidden) {
      this.flushTelemetry();
      this._savePersistSnapshot();
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    } else if (!document.hidden && this.active && this._rafId === null) {
      this.refresh();
      this._rafId = requestAnimationFrame(this._tickBound);
    }
  }

  _handlePageHide() {
    this.flushTelemetry();
    this._savePersistSnapshot();
  }

  _savePersistSnapshot() {
    const ss = this._persistEnabled ? safeStorage("sessionStorage") : null;
    if (!ss) return;
    try {
      const activeFlakes = [];
      for (let i = 0; i < this._flakes.length && activeFlakes.length < 64; i++) {
        const f = this._flakes[i];
        if (f.active) {
          activeFlakes.push([
            Math.round(f.x),
            Math.round(f.y),
            Math.round(f.r * 10) / 10,
          ]);
        }
      }
      const payload = {
        ts: Date.now(),
        w: this._w,
        mode: this._currentMode,
        bins: Array.from(this._bottomBins, (v) => Math.round(v * 10) / 10),
        flakes: activeFlakes,
      };
      ss.setItem(PERSIST_SESSION_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  _restorePersistSnapshot() {
    if (!this._persistEnabled || this._didRestorePersist) {
      return;
    }
    const ss = safeStorage("sessionStorage");
    if (!ss) return;
    this._didRestorePersist = true;
    try {
      const raw = ss.getItem(PERSIST_SESSION_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!snap || Date.now() - (snap.ts || 0) > 180000) return;
      if (Array.isArray(snap.bins) && snap.bins.length > 1 && this._bottomBins.length > 1) {
        const ratio = snap.bins.length / this._bottomBins.length;
        for (let i = 0; i < this._bottomBins.length; i++) {
          const srcIdx = Math.min(snap.bins.length - 1, Math.floor(i * ratio));
          this._bottomBins[i] = Number(snap.bins[srcIdx]) || 0;
        }
        this._enforceFloorCeiling();
      }
      if (Array.isArray(snap.flakes)) {
        for (let i = 0; i < snap.flakes.length && i < this._flakes.length; i++) {
          const item = snap.flakes[i];
          if (Array.isArray(item) && item.length >= 2) {
            this._flakes[i].active = true;
            this._flakes[i].x = Number(item[0]) || 0;
            this._flakes[i].y = Number(item[1]) || 0;
          }
        }
      }
    } catch (_) {}
  }

  _syncGyroListeners() {
    if (typeof window === "undefined") return;
    const want = this._connected && this._gyroEnabled;
    if (want && !this._gyroActive) {
      window.addEventListener("deviceorientation", this._onDeviceOrientation, { passive: true });
      window.addEventListener("devicemotion", this._onDeviceMotion, { passive: true });
      this._gyroActive = true;
    } else if (!want && this._gyroActive) {
      window.removeEventListener("deviceorientation", this._onDeviceOrientation);
      window.removeEventListener("devicemotion", this._onDeviceMotion);
      this._gyroActive = false;
    }
  }

  _handleDeviceOrientation(e) {
    if (!this.active || !this._gyroEnabled || typeof e.gamma !== "number") return;
    const clamped = Math.max(-45, Math.min(45, e.gamma));
    this._windTarget = (clamped / 16) * this._windMultiplier;
  }

  _handleDeviceMotion(e) {
    if (!this.active || !this._gyroEnabled || !e.accelerationIncludingGravity) return;
    const acc = e.accelerationIncludingGravity;
    const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
    if (mag > 23.5) {
      const now = Date.now();
      if (now - this._lastShakeAt < 1000) return;
      this._lastShakeAt = now;
      const n = this.triggerAvalanche("all");
      if (n > 0) triggerMicroHaptic(this._hapticsEnabled, 18);
    }
  }
}

export function defineSnowDrift(tagName = "snow-drift") {
  if (
    typeof window !== "undefined" &&
    typeof customElements !== "undefined" &&
    !customElements.get(tagName)
  ) {
    customElements.define(tagName, SnowDriftElement);
  }
  return SnowDriftElement;
}

defineSnowDrift();

export {
  BIN_PX,
  MODES,
  FLAKE_STYLES,
  SUPPORTED_LANGS,
  registerLocale,
  resolveSnowLang,
  classifySurfaceShape,
  parseBorderRadiusPx,
  parseFloorHeightCap,
  parseSantaSpeed,
  parseSantaInterval,
};
