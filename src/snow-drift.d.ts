export type SnowDriftMode = "normal" | "blizzard" | "light" | "off";
export type SnowDriftFlakeStyle = "mixed" | "crystals" | "soft" | "dots";
export type SnowDriftGiftMode = "normal" | "rare" | "rain" | "off";
export type SnowDriftSantaDefrostMode = "off" | "plow" | "tunnel";
export type SnowDriftThawMode = "off" | "cursor" | "ambient";
export type SnowDriftRendererMode = "2d" | "webgl";
export type SnowDriftPreset = "cozy" | "wonderland" | "arctic" | "minimal";
export type SnowDriftLang = "auto" | "en" | "pl" | "de" | (string & {});
export type SnowDriftTheme = "auto" | "dark" | "light";
export type SnowDriftSurfaceShape = "flat" | "pill" | "circle" | "text";
export type SnowDriftControlsPosition =
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left";

export interface SnowDriftChangeEventDetail {
  mode: SnowDriftMode;
  active: boolean;
}

export interface SnowDriftAvalancheEventDetail {
  element: HTMLElement | null;
  shape: SnowDriftSurfaceShape;
}

export type SnowDriftSantaSpeedPreset =
  | "slow"
  | "chill"
  | "cozy"
  | "normal"
  | "fast"
  | "turbo"
  | "supersonic";

export interface SnowDriftSantaOptions {
  reindeer?: number;
  elves?: number;
  speed?: number | SnowDriftSantaSpeedPreset;
  scale?: number;
  gifts?: SnowDriftGiftMode;
  defrost?: SnowDriftSantaDefrostMode;
  direction?: "left" | "right";
  message?: string;
  altitude?: number;
  progress?: number;
  wake?: boolean;
}

export interface SnowDriftSantaEventDetail {
  direction: "left" | "right";
  reindeer: number;
  elves: number;
}

export interface SnowDriftGiftEventDetail {
  action: "landed" | "unwrapped";
  element?: HTMLElement | null;
  x: number;
  y: number;
}

export interface SnowDriftStats {
  activeSeconds: number;
  flakesLanded: number;
  giftsDropped: number;
  giftsUnwrapped: number;
  snowballsThrown: number;
  santaHits: number;
  santaFlights: number;
  birdsSpooked: number;
  avalanches: number;
  iciclesShattered: number;
  wheelOpens: number;
}

export interface SnowDriftStatsEventDetail {
  delta: SnowDriftStats & {
    pageviews: number;
    activeViews: number;
  };
  totals: SnowDriftStats;
}

export declare class SnowDriftElement extends HTMLElement {
  static readonly observedAttributes: readonly string[];
  static readonly supportedLangs: readonly string[];
  static registerLocale(code: string, dict: Record<string, unknown>): boolean;

  mode: SnowDriftMode;
  lang: SnowDriftLang;
  readonly active: boolean;
  readonly isDark: boolean;
  readonly santaFlying: boolean;
  readonly stats: SnowDriftStats;

  cycleMode(): SnowDriftMode;
  cycleLang(): string;
  wakeFromWheel(): void;
  recordWheelOpen(): void;
  flushTelemetry(): Record<string, unknown> | null;
  clearDrifts(): void;
  seedDrifts(fraction?: number): void;
  triggerAvalanche(target?: HTMLElement | "all" | { all?: boolean }): number;
  flySanta(options?: SnowDriftSantaOptions): object | null;
  dropGift(options?: { x?: number; y?: number; count?: number; wake?: boolean }): object | null;
  openMenu(anchorEl?: HTMLElement | null): void;
  closeMenu(): void;
  toggleMenu(anchorEl?: HTMLElement | null): void;
  applyPreset(presetName: SnowDriftPreset): void;
  refresh(): void;
}

export declare function defineSnowDrift(tagName?: string): typeof SnowDriftElement;
export declare function classifySurfaceShape(
  width: number,
  height: number,
  topLeftRadiusPx: number,
  topRightRadiusPx: number,
  explicitShape?: string
): "flat" | "pill" | "circle";
export declare function parseBorderRadiusPx(
  rawValue: string,
  referenceSize: number
): number;
export declare function parseFloorHeightCap(
  rawVal: string | number | null | undefined,
  viewportH: number,
  buryActive?: boolean
): number;
export declare function parseSantaSpeed(
  val: string | number | null | undefined,
  fallback?: number
): number;
export declare function parseSantaInterval(
  val: string | number | null | undefined,
  fallback?: number
): number;
export declare function parseRgbLuminance(
  cssColor: string | null | undefined
): number | null;

export declare const BIN_PX: number;
export declare const MODES: readonly SnowDriftMode[];
export declare const FLAKE_STYLES: readonly SnowDriftFlakeStyle[];
export declare const SUPPORTED_LANGS: readonly string[];
export declare function registerLocale(
  code: string,
  dict: Record<string, unknown>
): boolean;
export declare function resolveSnowLang(opts?: {
  savedLang?: string;
  attrLang?: string | null;
  docLang?: string;
  navLang?: string;
}): string;

declare global {
  interface HTMLElementTagNameMap {
    "snow-drift": SnowDriftElement;
  }

  interface GlobalEventHandlersEventMap {
    "snow-drift:change": CustomEvent<SnowDriftChangeEventDetail>;
    "snow-drift:lang": CustomEvent<{ lang: string }>;
    "snow-drift:avalanche": CustomEvent<SnowDriftAvalancheEventDetail>;
    "snow-drift:santa": CustomEvent<SnowDriftSantaEventDetail>;
    "snow-drift:gift": CustomEvent<SnowDriftGiftEventDetail>;
    "snow-drift:stats": CustomEvent<SnowDriftStatsEventDetail>;
  }
}
