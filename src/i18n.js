/**
 * Built-in internationalization (EN / PL / DE) + extensible locale registry
 * for <snow-drift> toggle pills, 360° Radial Effects Wheel, presets, and chips.
 */

const LOCALES = {
  en: {
    modeLabel: {
      normal: "Snow: Normal",
      blizzard: "Snow: Blizzard",
      light: "Snow: Light",
      off: "Snow: Off",
    },
    wheelAria: "Open 360-degree winter effects wheel",
    wheelTitle: "Open 360-degree Effects Wheel",
    wheelSvgAria: "360-degree winter effects wheel",
    hubTitle: "Click to cycle weather mode",
    hubActive: "Mode",
    hubPaused: "Paused",
    hubMode: {
      normal: "Normal",
      blizzard: "Blizzard",
      light: "Light",
      off: "Off",
    },
    closeAria: "Close effects wheel",
    langTitle: "Switch language (EN / PL / DE)",
    sectorAria: "{label} effects",
    sectors: {
      snow: "Snow",
      ice: "Ice",
      thaw: "Thaw",
      sky: "Sky",
      santa: "Santa",
      world: "World",
      lab: "Lab",
    },
    presets: {
      cozy: "Cozy",
      wonderland: "Wonderland ✨",
      arctic: "Arctic",
      minimal: "Minimal",
    },
    trayTitles: {
      snow: "❄ Snowfall & Render Engine",
      ice: "🧊 Ice, Cornices & Drift Physics",
      thaw: "🔥 Thaw & Warm Steam",
      sky: "🌌 Frost, Aurora & Winter Light",
      santa: "🎅 Santa Sleigh, Gifts & Chimneys",
      world: "⛄ Snowballs & Winter Birds",
      lab: "🔊 Audio Synth, Mobile & X-Ray",
    },
    chips: {
      flakes: "Flakes: {val}",
      webgl: "WebGL2 Storm",
      parallax: "BG Parallax",
      persist: "Page Persist",
      icicles: "Icicles",
      cornices: "Wind Cornices",
      crust: "Ice Crust",
      scroll: "Scroll Shake",
      "css-vars": "CSS Card Sag",
      "max-cap": "Max: {val}",
      "thaw-off": "Thaw: Off",
      "thaw-cursor": "Warm Cursor",
      "thaw-ambient": "Full Ambient Melt",
      "clear-drifts": "Clear All Drifts",
      frost: "Corner Frost",
      aurora: "Aurora & Glints",
      lights: "Light Cones",
      almanac: "Dusk Almanac",
      "auto-sleigh": "Auto Sleigh",
      "fly-now": "Fly Now!",
      "drop-gifts": "Drop Gifts! 🎁",
      "santa-gifts": "Gifts: {val}",
      "santa-defrost": "Rudolph: {val}",
      "santa-speed": "Speed: {val}",
      "santa-team": "Team: {val}",
      chimneys: "Chimneys",
      snowballs: "Throw Snowballs",
      birds: "Winter Birds",
      "pack-snow": "Pack Fresh Snow",
      avalanche: "Trigger Avalanche",
      audio: "Web Audio Synth",
      gyro: "Mobile Gyro & Haptics",
      xray: "Physics X-Ray HUD",
    },
    flakeVals: {
      mixed: "mixed",
      crystals: "crystals",
      soft: "soft",
      dots: "dots",
    },
    giftVals: {
      normal: "normal",
      rain: "rain",
      rare: "rare",
      off: "off",
    },
    defrostVals: {
      off: "off",
      plow: "plow 🔥",
      tunnel: "mole tunnel",
    },
    speedVals: {
      chill: "chill",
      cozy: "cozy",
      "1": "1x",
      fast: "fast",
      turbo: "turbo",
      supersonic: "Mach 16",
    },
  },
  pl: {
    modeLabel: {
      normal: "Śnieg: Normalny",
      blizzard: "Śnieg: Zamieć",
      light: "Śnieg: Lekki",
      off: "Śnieg: Wył.",
    },
    wheelAria: "Otwórz kółko efektów zimowych 360°",
    wheelTitle: "Otwórz kółko efektów 360°",
    wheelSvgAria: "Kółko efektów zimowych 360°",
    hubTitle: "Kliknij, aby zmienić tryb pogody",
    hubActive: "Tryb",
    hubPaused: "Pauza",
    hubMode: {
      normal: "Normalny",
      blizzard: "Zamieć",
      light: "Lekki",
      off: "Wył.",
    },
    closeAria: "Zamknij panel efektów",
    langTitle: "Zmień język (EN / PL / DE)",
    sectorAria: "Efekty: {label}",
    sectors: {
      snow: "Śnieg",
      ice: "Lód",
      thaw: "Odwilż",
      sky: "Niebo",
      santa: "Mikołaj",
      world: "Świat",
      lab: "Lab",
    },
    presets: {
      cozy: "Przytulny",
      wonderland: "Kraina czarów ✨",
      arctic: "Arktyka",
      minimal: "Minimalny",
    },
    trayTitles: {
      snow: "❄ Opady i silnik renderowania",
      ice: "🧊 Sople, nawisy i fizyka zasp",
      thaw: "🔥 Odwilż i ciepła para",
      sky: "🌌 Szron, zorza i światło",
      santa: "🎅 Mikołaj, prezenty i kominy",
      world: "⛄ Śnieżki, ptaszki i lawiny",
      lab: "🔊 Dźwięk, żyroskop i telemetria",
    },
    chips: {
      flakes: "Płatki: {val}",
      webgl: "Burza WebGL2",
      parallax: "Paralaksa głębi",
      persist: "Pamięć zasp",
      icicles: "Sople lodu",
      cornices: "Nawisy śnieżne",
      crust: "Skorupa lodowa",
      scroll: "Wstrząs przy scrollu",
      "css-vars": "Ugięcie kart (CSS)",
      "max-cap": "Limit: {val}",
      "thaw-off": "Odwilż: Wyłączona",
      "thaw-cursor": "Ciepły kursor",
      "thaw-ambient": "Pełne topnienie",
      "clear-drifts": "Zdmuchnij zaspy",
      frost: "Szron w rogach",
      aurora: "Zorza polarna",
      lights: "Snopy światła",
      almanac: "Pora dnia",
      "auto-sleigh": "Auto-kulig",
      "fly-now": "Leć teraz!",
      "drop-gifts": "Zrzuć prezenty! 🎁",
      "santa-gifts": "Prezenty: {val}",
      "santa-defrost": "Rudolf: {val}",
      "santa-speed": "Prędkość: {val}",
      "santa-team": "Zaprzęg: {val}",
      chimneys: "Kominy",
      snowballs: "Rzucanie śnieżkami",
      birds: "Zimowe ptaszki",
      "pack-snow": "Dosyp śniegu",
      avalanche: "Wywołaj lawinę",
      audio: "Dźwięk Web Audio",
      gyro: "Żyroskop i wibracje",
      xray: "Siatka fizyki X-Ray",
    },
    flakeVals: {
      mixed: "mieszane",
      crystals: "kryształy",
      soft: "miękkie",
      dots: "kropki",
    },
    giftVals: {
      normal: "zwykłe",
      rain: "deszcz",
      rare: "rzadko",
      off: "wył.",
    },
    defrostVals: {
      off: "wył.",
      plow: "pług 🔥",
      tunnel: "tunel (kret)",
    },
    speedVals: {
      chill: "relaks",
      cozy: "wolno",
      "1": "1x",
      fast: "szybko",
      turbo: "turbo",
      supersonic: "Mach 16",
    },
  },
  de: {
    modeLabel: {
      normal: "Schnee: Normal",
      blizzard: "Schnee: Sturm",
      light: "Schnee: Leicht",
      off: "Schnee: Aus",
    },
    wheelAria: "360°-Wintereffekte-Rad öffnen",
    wheelTitle: "360°-Effekte-Rad öffnen",
    wheelSvgAria: "360°-Wintereffekte-Rad",
    hubTitle: "Klicken, um Wettermodus zu wechseln",
    hubActive: "Modus",
    hubPaused: "Pause",
    hubMode: {
      normal: "Normal",
      blizzard: "Sturm",
      light: "Leicht",
      off: "Aus",
    },
    closeAria: "Effekte-Rad schließen",
    langTitle: "Sprache wechseln (EN / PL / DE)",
    sectorAria: "{label}-Effekte",
    sectors: {
      snow: "Schnee",
      ice: "Eis",
      thaw: "Wärme",
      sky: "Himmel",
      santa: "Santa",
      world: "Welt",
      lab: "Labor",
    },
    presets: {
      cozy: "Gemütlich",
      wonderland: "Wunderland ✨",
      arctic: "Arktis",
      minimal: "Minimal",
    },
    trayTitles: {
      snow: "❄ Schneefall & Render-Engine",
      ice: "🧊 Eiszapfen, Wechten & Physik",
      thaw: "🔥 Tauwetter & Dampf",
      sky: "🌌 Frost, Polarlicht & Licht",
      santa: "🎅 Schlitten, Geschenke & Kamine",
      world: "⛄ Schneebälle, Vögel & Lawinen",
      lab: "🔊 Audio-Synth, Gyro & X-Ray",
    },
    chips: {
      flakes: "Flocken: {val}",
      webgl: "WebGL2-Sturm",
      parallax: "Tiefen-Parallaxe",
      persist: "Schnee merken",
      icicles: "Eiszapfen",
      cornices: "Schneewechten",
      crust: "Eiskruste",
      scroll: "Scroll-Rütteln",
      "css-vars": "Karten-Biegung",
      "max-cap": "Max: {val}",
      "thaw-off": "Tauwetter: Aus",
      "thaw-cursor": "Warmer Cursor",
      "thaw-ambient": "Komplett abtauen",
      "clear-drifts": "Schnee räumen",
      frost: "Eckenfrost",
      aurora: "Polarlicht",
      lights: "Lichtkegel",
      almanac: "Tageszeit-Licht",
      "auto-sleigh": "Auto-Schlitten",
      "fly-now": "Jetzt fliegen!",
      "drop-gifts": "Geschenke abwerfen! 🎁",
      "santa-gifts": "Geschenke: {val}",
      "santa-defrost": "Rudolph: {val}",
      "santa-speed": "Tempo: {val}",
      "santa-team": "Gespann: {val}",
      chimneys: "Kamine",
      snowballs: "Schneebälle werfen",
      birds: "Wintervögel",
      "pack-snow": "Schnee aufschütten",
      avalanche: "Lawine auslösen",
      audio: "Web-Audio-Klang",
      gyro: "Gyro & Haptik",
      xray: "Physik-X-Ray-HUD",
    },
    flakeVals: {
      mixed: "gemischt",
      crystals: "Kristalle",
      soft: "weich",
      dots: "Punkte",
    },
    giftVals: {
      normal: "normal",
      rain: "Regen",
      rare: "selten",
      off: "aus",
    },
    defrostVals: {
      off: "aus",
      plow: "Pflug 🔥",
      tunnel: "Tunnel",
    },
    speedVals: {
      chill: "ruhig",
      cozy: "sanft",
      "1": "1x",
      fast: "schnell",
      turbo: "Turbo",
      supersonic: "Mach 16",
    },
  },
};

export const SUPPORTED_LANGS = ["en", "pl", "de"];

export function normalizeLangCode(raw) {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toLowerCase();
  if (!clean || clean === "auto") return "";
  if (Object.hasOwn(LOCALES, clean)) return clean;
  const primary = clean.split(/[-_]/)[0];
  if (Object.hasOwn(LOCALES, primary)) return primary;
  return "";
}

export function registerLocale(code, dict) {
  if (!code || typeof code !== "string" || !dict || typeof dict !== "object") {
    return false;
  }
  const key = code.trim().toLowerCase().split(/[-_]/)[0];
  if (!key || key === "__proto__" || key === "constructor" || key === "prototype") {
    return false;
  }
  const base = Object.hasOwn(LOCALES, key) ? LOCALES[key] : LOCALES.en;
  LOCALES[key] = {
    ...base,
    ...dict,
    modeLabel: { ...base.modeLabel, ...(dict.modeLabel || {}) },
    hubMode: { ...base.hubMode, ...(dict.hubMode || {}) },
    sectors: { ...base.sectors, ...(dict.sectors || {}) },
    presets: { ...base.presets, ...(dict.presets || {}) },
    trayTitles: { ...base.trayTitles, ...(dict.trayTitles || {}) },
    chips: { ...base.chips, ...(dict.chips || {}) },
    flakeVals: { ...base.flakeVals, ...(dict.flakeVals || {}) },
    giftVals: { ...base.giftVals, ...(dict.giftVals || {}) },
    defrostVals: { ...base.defrostVals, ...(dict.defrostVals || {}) },
    speedVals: { ...base.speedVals, ...(dict.speedVals || {}) },
  };
  if (!SUPPORTED_LANGS.includes(key)) {
    SUPPORTED_LANGS.push(key);
  }
  return true;
}

export function resolveSnowLang({ savedLang, attrLang, docLang, navLang } = {}) {
  const fromSaved = normalizeLangCode(savedLang);
  if (fromSaved) return fromSaved;

  const rawAttr = typeof attrLang === "string" ? attrLang.trim().toLowerCase() : "";
  if (rawAttr && rawAttr !== "auto") {
    const fromAttr = normalizeLangCode(rawAttr);
    if (fromAttr) return fromAttr;
  }

  const fromDoc = normalizeLangCode(docLang);
  if (fromDoc) return fromDoc;

  const fromNav = normalizeLangCode(navLang);
  if (fromNav) return fromNav;

  return "en";
}

export function getLocaleDict(lang) {
  const norm = normalizeLangCode(lang);
  return norm && Object.hasOwn(LOCALES, norm) ? LOCALES[norm] : LOCALES.en;
}

export function formatChipLabel(lang, chipKey, val) {
  const dict = getLocaleDict(lang);
  const tpl = dict.chips[chipKey] || LOCALES.en.chips[chipKey] || chipKey;
  if (val === undefined || val === null) return tpl;
  return tpl.replace("{val}", String(val));
}
