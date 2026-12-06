export type SnowDriftMode = "normal" | "blizzard" | "light" | "off";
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

export declare class SnowDriftElement extends HTMLElement {
  static readonly observedAttributes: readonly string[];

  mode: SnowDriftMode;
  readonly active: boolean;

  cycleMode(): SnowDriftMode;
  clearDrifts(): void;
  seedDrifts(fraction?: number): void;
  triggerAvalanche(target?: HTMLElement | "all" | { all?: boolean }): number;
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

export declare const BIN_PX: number;
export declare const MODES: readonly SnowDriftMode[];

declare global {
  interface HTMLElementTagNameMap {
    "snow-drift": SnowDriftElement;
  }

  interface GlobalEventHandlersEventMap {
    "snow-drift:change": CustomEvent<SnowDriftChangeEventDetail>;
    "snow-drift:avalanche": CustomEvent<SnowDriftAvalancheEventDetail>;
  }
}
