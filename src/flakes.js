/**
 * Pre-rendered offscreen sprite cache for diverse snowflake morphologies:
 * - "stellar": 6-branched dendritic ice crystal with V-chevrons
 * - "hexplate": 6-pointed star crystal with central hexagonal ice plate
 * - "sparkle": 4/8-pointed diamond frost glint
 * - "soft": radial-gradient bokeh powder puff
 * - "dot": classic crisp snow pellet (drawn directly or via sprite)
 *
 * Pre-rendering once per theme keeps per-frame rendering at a single GPU drawImage() blit.
 */

export const FLAKE_STYLES = ["mixed", "crystals", "soft", "dots"];

export function normalizeFlakeStyle(val) {
  const clean = String(val || "").trim().toLowerCase();
  if (FLAKE_STYLES.includes(clean)) return clean;
  return "mixed";
}

/**
 * Assigns a crystal variant ("dot" | "soft" | "stellar" | "hexplate" | "sparkle")
 * for a snowflake according to the active flake-style mode and flake radius.
 */
export function pickFlakeKind(style, radius, rng = Math.random) {
  if (style === "dots") return "dot";
  if (style === "soft") return "soft";
  if (style === "crystals") {
    const roll = rng();
    if (roll < 0.48) return "stellar";
    if (roll < 0.82) return "hexplate";
    return "sparkle";
  }
  // "mixed" (default): distant small flakes stay powder/bokeh for depth-of-field,
  // while medium & foreground flakes mix dendritic crystals, star plates, bokeh, and sparkles!
  if (radius < 1.55) {
    return rng() < 0.6 ? "dot" : "soft";
  }
  const roll = rng();
  if (roll < 0.30) return "stellar";
  if (roll < 0.50) return "hexplate";
  if (roll < 0.64) return "sparkle";
  if (roll < 0.84) return "soft";
  return "dot";
}

function makeOffscreenCanvas(sizePx) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = sizePx;
  c.height = sizePx;
  return c;
}

export function buildFlakeSpriteAtlas(isDark) {
  if (typeof document === "undefined") return null;

  const S = 64;
  const half = S * 0.5;
  const strokeMain = isDark ? "rgba(244, 250, 255, 0.96)" : "rgba(86, 132, 178, 0.95)";
  const fillSoftInner = isDark ? "rgba(248, 252, 255, 0.95)" : "rgba(104, 148, 192, 0.92)";
  const fillSoftMid = isDark ? "rgba(226, 240, 255, 0.48)" : "rgba(128, 168, 208, 0.45)";
  const fillSoftOuter = isDark ? "rgba(226, 240, 255, 0)" : "rgba(128, 168, 208, 0)";

  // 1. Stellar Dendrite (classic 6-arm branched snowflake)
  const stellar = makeOffscreenCanvas(S);
  if (stellar) {
    const g = stellar.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.lineCap = "round";
    g.lineJoin = "round";
    const armLen = 25;

    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);

      g.lineWidth = 3.6;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -armLen);
      g.stroke();

      // Inner & outer V-branches
      g.lineWidth = 2.9;
      for (const [pos, len] of [
        [10.5, 6.2],
        [17.8, 7.4],
        [22.2, 4.0],
      ]) {
        g.beginPath();
        g.moveTo(-len * 0.78, -pos - len * 0.62);
        g.lineTo(0, -pos);
        g.lineTo(len * 0.78, -pos - len * 0.62);
        g.stroke();
      }
      g.restore();
    }

    // Crisp center core
    g.fillStyle = strokeMain;
    g.beginPath();
    g.arc(0, 0, 3.2, 0, Math.PI * 2);
    g.fill();
  }

  // 2. Hexagonal Star-Plate Crystal
  const hexplate = makeOffscreenCanvas(S);
  if (hexplate) {
    const g = hexplate.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.lineCap = "round";

    // Central translucent hexagon
    g.fillStyle = isDark ? "rgba(224, 242, 254, 0.34)" : "rgba(125, 172, 216, 0.34)";
    g.lineWidth = 3.0;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const hx = Math.cos(a) * 9.5;
      const hy = Math.sin(a) * 9.5;
      if (i === 0) g.moveTo(hx, hy);
      else g.lineTo(hx, hy);
    }
    g.closePath();
    g.fill();
    g.stroke();

    // 6 outer star spikes with crossbars
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(0, -4);
      g.lineTo(0, -24);
      g.moveTo(-5.5, -16.5);
      g.lineTo(5.5, -16.5);
      g.stroke();

      g.fillStyle = strokeMain;
      g.beginPath();
      g.arc(0, -24.5, 2.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  // 3. 8-Pointed Frost Sparkle
  const sparkle = makeOffscreenCanvas(S);
  if (sparkle) {
    const g = sparkle.getContext("2d");
    g.translate(half, half);
    g.strokeStyle = strokeMain;
    g.fillStyle = strokeMain;
    g.lineCap = "round";

    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? 24 : 14.5;
      g.lineWidth = i % 2 === 0 ? 3.5 : 2.6;
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(0, len);
      g.stroke();
      g.restore();
    }

    g.beginPath();
    g.arc(0, 0, 3.6, 0, Math.PI * 2);
    g.fill();
  }

  // 4. Soft Bokeh Powder Puff
  const soft = makeOffscreenCanvas(S);
  if (soft) {
    const g = soft.getContext("2d");
    const grad = g.createRadialGradient(half, half, 2, half, half, 26);
    grad.addColorStop(0, fillSoftInner);
    grad.addColorStop(0.45, fillSoftMid);
    grad.addColorStop(1, fillSoftOuter);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(half, half, 26, 0, Math.PI * 2);
    g.fill();
  }

  return { stellar, hexplate, sparkle, soft };
}
