/**
 * Procedural Canvas 2D Santa sleigh convoy with galloping reindeer, Rudolph's glowing nose,
 * pointy-hat elves (plus towed elf toboggan when elves >= 3), golden catenary reins,
 * shimmering stardust wake, and aerodynamic snowflake slipstream.
 */

const SANTA_SPEED_PRESETS = {
  slow: 0.4,
  chill: 0.4,
  cozy: 0.7,
  normal: 1.0,
  fast: 2.5,
  turbo: 6.5,
  supersonic: 16.0,
};

const SANTA_INTERVAL_PRESETS = {
  nonstop: 0.6,
  continuous: 0.6,
  often: 5,
  frequent: 8,
  normal: 18,
  chill: 35,
  rare: 60,
  epic: 180,
  manual: 0,
  off: 0,
  never: 0,
};

const GIFT_PALETTES = [
  { box: "#dc2626", lid: "#ef4444", ribbon: "#fde047" },
  { box: "#0284c7", lid: "#38bdf8", ribbon: "#f8fafc" },
  { box: "#15803d", lid: "#22c55e", ribbon: "#ef4444" },
  { box: "#7c3aed", lid: "#a78bfa", ribbon: "#fde047" },
  { box: "#d97706", lid: "#f59e0b", ribbon: "#fef08a" },
];

export function parseSantaSpeed(val, fallback = 1) {
  if (val === null || val === undefined || val === "") return fallback;
  const clean = String(val).trim().toLowerCase();
  if (Object.hasOwn(SANTA_SPEED_PRESETS, clean)) {
    return SANTA_SPEED_PRESETS[clean];
  }
  const n = parseFloat(clean);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.2, Math.min(25, n));
}

export function parseSantaInterval(val, fallback = 24) {
  if (val === null || val === undefined || val === "") return fallback;
  const clean = String(val).trim().toLowerCase();
  if (Object.hasOwn(SANTA_INTERVAL_PRESETS, clean)) {
    return SANTA_INTERVAL_PRESETS[clean];
  }
  const n = parseFloat(clean);
  if (!Number.isFinite(n)) return fallback;
  if (n <= 0) return 0;
  return Math.max(0.4, Math.min(3600, n));
}

export function normalizeGiftMode(val) {
  if (val === null || val === undefined) return "normal";
  const clean = String(val).trim().toLowerCase();
  if (clean === "false" || clean === "0" || clean === "off" || clean === "none") {
    return "off";
  }
  if (clean === "rare" || clean === "low") return "rare";
  if (clean === "rain" || clean === "party" || clean === "lots" || clean === "frequent") {
    return "rain";
  }
  return "normal";
}

export function normalizeSantaDefrost(val) {
  if (val === null || val === undefined || val === "") return "off";
  const clean = String(val).trim().toLowerCase();
  if (clean === "tunnel" || clean === "mole" || clean === "kret" || clean === "burrow" || clean === "dig") {
    return "tunnel";
  }
  if (clean === "plow" || clean === "melt" || clean === "heat" || clean === "thermal" || clean === "on" || clean === "true" || clean === "1") {
    return "plow";
  }
  return "off";
}

export function getRudolphNoseCoords(flight) {
  if (!flight || flight.done) return null;
  const s = flight.scale || 1;
  const pitch = Math.max(
    -0.28,
    Math.min(0.28, Math.atan2(flight.vy || 0, Math.abs(flight.vx || 1)))
  );
  const leadIdx = Math.max(0, (flight.reindeer || 1) - 1);
  const rx = 54 + leadIdx * 32;
  const ry = -2 + Math.sin((flight.gallopPhase || 0) - leadIdx * 0.85) * 3.4;
  const lx = rx + 18.8;
  const ly = ry - 11.5;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    x: flight.x + (lx * cosP - ly * sinP) * s * flight.dir,
    y: flight.y + (lx * sinP + ly * cosP) * s,
    r: 34 * s,
  };
}

export function getSleighTailX(flight) {
  if (!flight) return 0;
  const tailLocal = (flight.elves || 0) >= 3 ? 96 : 46;
  return flight.x - flight.dir * tailLocal * (flight.scale || 1);
}

/**
 * Computes the target flight altitude (baseY) based on Rudolph's defrost mode
 * and current snowbank height so Plow slices the upper bank open to the sky,
 * Mole Tunnel dives deep underground under an intact snow roof, and Off stays in clear sky.
 */
export function computeSantaTargetY(
  viewportH,
  scale = 1,
  defrost = "off",
  maxFloorSnow = 0,
  rng = Math.random
) {
  const mode = normalizeSantaDefrost(defrost);
  const snowH = Math.max(0, Number(maxFloorSnow) || 0);
  const snowTopY = viewportH - snowH;

  let minY = Math.max(68, viewportH * 0.11);
  let maxY = Math.max(minY + 40, Math.min(viewportH * 0.46, viewportH - 180));

  if (mode === "off" && snowH > 0) {
    const skyCeiling = snowTopY - 52 * scale;
    maxY = Math.min(maxY, skyCeiling);
    minY = Math.min(minY, Math.max(46, maxY - 24));
    if (maxY < minY) maxY = minY;
  } else if (mode === "tunnel") {
    if (snowH >= 115) {
      // Dive deep inside the snowbank so a thick white snow ceiling stays intact overhead!
      const ceilMargin = Math.max(76 * scale, snowH * 0.44);
      const deepY = Math.min(viewportH - 56 * scale, snowTopY + ceilMargin);
      minY = Math.max(snowTopY + 66 * scale, deepY - 18 * scale);
      maxY = Math.min(viewportH - 54 * scale, deepY + 18 * scale);
      if (minY > maxY) minY = maxY = deepY;
    } else {
      // Shallow drift: hug the bottom snowbank like a mole burrowing through a snow ridge
      minY = maxY = Math.max(68, viewportH - Math.max(44, snowH * 0.55));
    }
  } else if (mode === "plow") {
    if (snowH >= 55) {
      // Slice right through the upper-middle of the snowbank, opening a canyon to the sky!
      minY = Math.max(60, snowTopY + Math.min(34 * scale, snowH * 0.2));
      maxY = Math.min(viewportH - 68 * scale, snowTopY + Math.min(130 * scale, snowH * 0.52));
      if (minY > maxY) minY = maxY = Math.max(60, Math.min(viewportH - 68 * scale, snowTopY + 18));
    } else {
      minY = Math.max(68, viewportH - 96 * scale);
      maxY = Math.max(minY, viewportH - 64 * scale);
    }
  }

  return minY + rng() * Math.max(0, maxY - minY);
}

export function clampSantaInt(val, fallback, min, max) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function createSantaFlight(viewportW, viewportH, opts = {}, rng = Math.random) {
  const reindeer = clampSantaInt(opts.reindeer, 3, 1, 9);
  const elves = clampSantaInt(opts.elves, 2, 0, 5);
  const scale = Math.max(0.45, Math.min(2.2, Number(opts.scale) || 1));
  const speedMult = parseSantaSpeed(opts.speed, 1);
  const dir =
    opts.direction === "left"
      ? -1
      : opts.direction === "right"
      ? 1
      : rng() < 0.5
      ? 1
      : -1;

  const teamSpan = (58 + reindeer * 32 + (elves >= 3 ? 62 : 12)) * scale;
  const startX = dir === 1 ? -teamSpan - 40 : viewportW + teamSpan + 40;
  const endX = dir === 1 ? viewportW + teamSpan + 60 : -teamSpan - 60;

  const defrost = normalizeSantaDefrost(opts.defrost);
  const maxFloorSnow = Math.max(0, Number(opts.maxFloorSnow) || 0);
  const baseY = computeSantaTargetY(viewportH, scale, defrost, maxFloorSnow, rng);
  const waveAmp = (16 + rng() * 24) * scale;
  const waveFreq = 0.0032 + rng() * 0.0018;
  const wavePhase = rng() * Math.PI * 2;
  const climbSlope = defrost === "tunnel" ? 0 : -0.06 + rng() * 0.12;

  const baseSpeed = 2.55 + rng() * 0.65;
  const giftMode = normalizeGiftMode(opts.gifts);

  // Pre-schedule visible screen X positions [8% .. 92% of viewportW] where gifts drop!
  const dropXs = [];
  if (giftMode !== "off") {
    const count =
      giftMode === "rain"
        ? 8 + Math.floor(rng() * 4)
        : giftMode === "rare"
        ? 1
        : 3;
    const edgePad = viewportW < 640 ? 28 : 70;
    const usableW = Math.max(80, viewportW - edgePad * 2);
    for (let i = 0; i < count; i++) {
      const slotStart = edgePad + (usableW * i) / count;
      const slotSpan = (usableW / count) * 0.85;
      dropXs.push(slotStart + rng() * slotSpan);
    }
    dropXs.sort((a, b) => (dir === 1 ? a - b : b - a));
  }

  return {
    x: startX,
    prevX: startX,
    y: baseY,
    baseY,
    targetBaseY: baseY,
    startX,
    endX,
    viewportW,
    dir,
    scale,
    reindeer,
    elves,
    baseSpeed,
    speedMult,
    vx: dir * baseSpeed * speedMult,
    vy: 0,
    waveAmp,
    waveFreq,
    wavePhase,
    climbSlope,
    gallopPhase: rng() * Math.PI * 2,
    tick: 0,
    giftMode,
    defrost,
    meltingNow: 0,
    drawOverFloor: defrost !== "off",
    prevNoseX: null,
    prevNoseY: null,
    dropXs,
    nextDropIdx: 0,
    message: opts.message !== undefined ? String(opts.message) : "",
    done: false,
  };
}

/**
 * Updates scheduled gift drops mid-flight when santa-gifts changes dynamically.
 */
export function rescheduleFlightGifts(flight, rawMode, rng = Math.random) {
  if (!flight || flight.done) return;
  const giftMode = normalizeGiftMode(rawMode);
  flight.giftMode = giftMode;
  flight.dropXs = [];
  flight.nextDropIdx = 0;
  if (giftMode === "off") return;

  const vw = flight.viewportW || 1280;
  const edgePad = vw < 640 ? 28 : 70;
  const sackX = flight.x - flight.dir * 23 * flight.scale;
  const startBound =
    flight.dir === 1
      ? Math.max(edgePad, sackX + 20)
      : Math.min(vw - edgePad, sackX - 20);
  const endBound = flight.dir === 1 ? vw - edgePad : edgePad;
  const remSpan = (endBound - startBound) * flight.dir;
  if (remSpan < 40) return;

  const fullCount =
    giftMode === "rain" ? 9 : giftMode === "rare" ? 1 : 3;
  const frac = Math.min(1, remSpan / Math.max(80, vw - edgePad * 2));
  const count = Math.max(1, Math.round(fullCount * frac));

  for (let i = 0; i < count; i++) {
    const slotStart = startBound + flight.dir * ((remSpan * i) / count);
    const slotSpan = (remSpan / count) * 0.82;
    flight.dropXs.push(slotStart + flight.dir * rng() * slotSpan);
  }
  flight.dropXs.sort((a, b) => (flight.dir === 1 ? a - b : b - a));
}

export function createGiftObject(x, y, vx, vy, scale = 1, rng = Math.random) {
  const pal = GIFT_PALETTES[Math.floor(rng() * GIFT_PALETTES.length)];
  const size = (13.5 + rng() * 4.5) * Math.max(0.85, Math.min(1.75, scale));
  return {
    x,
    y,
    vx,
    vy,
    size,
    rot: (-0.25 + rng() * 0.5),
    vrot: (-0.045 + rng() * 0.09),
    swayPhase: rng() * Math.PI * 2,
    idlePhase: rng() * Math.PI * 2,
    palette: pal,
    landed: false,
    bounces: 0,
    countedLanded: false,
    surfaceEl: null,
    isSticky: false,
    localXOffset: 0,
    localYOffset: 0,
    burial: 0,
    snowCap: 0,
    restFrames: 0,
    maxRestFrames: 950 + Math.floor(rng() * 400),
    alpha: 1,
  };
}

export function stepSantaFlight(
  flight,
  dustList,
  maxDust = 280,
  rng = Math.random,
  giftList = null,
  maxGifts = 28
) {
  if (!flight || flight.done) return false;

  const prevX = flight.x;
  const prevY = flight.y;
  flight.prevX = prevX;
  flight.tick++;
  flight.x += flight.vx;
  const spdRatio = Math.max(0.5, Math.abs(flight.vx) / 2.7);
  flight.gallopPhase += 0.21 * Math.min(3.6, Math.pow(spdRatio, 0.72));

  if (Number.isFinite(flight.targetBaseY) && Math.abs(flight.targetBaseY - flight.baseY) > 0.4) {
    flight.baseY += (flight.targetBaseY - flight.baseY) * 0.085;
  }

  const distTraveled = (flight.x - flight.startX) * flight.dir;
  // Flatter, low-drag flight envelope at turbo/supersonic speeds or while burrowing underground
  const ampDamp = flight.defrost === "tunnel" ? 0.22 : flight.speedMult >= 5 ? 0.38 : 1;
  const slopeDamp = flight.defrost === "tunnel" ? 0 : ampDamp;
  flight.y =
    flight.baseY +
    Math.sin(distTraveled * flight.waveFreq + flight.wavePhase) * flight.waveAmp * ampDamp +
    distTraveled * flight.climbSlope * 0.14 * slopeDamp;
  flight.vy = flight.y - prevY;

  if (
    (flight.dir === 1 && flight.x > flight.endX) ||
    (flight.dir === -1 && flight.x < flight.endX)
  ) {
    flight.done = true;
    return false;
  }

  // Drop scheduled wrapped presents once the sleigh's toy sack is visibly inside the viewport!
  if (
    giftList &&
    flight.dropXs &&
    flight.nextDropIdx < flight.dropXs.length
  ) {
    const sackX = flight.x - flight.dir * 23 * flight.scale;
    while (flight.nextDropIdx < flight.dropXs.length) {
      const targetX = flight.dropXs[flight.nextDropIdx];
      const crossed =
        flight.dir === 1 ? sackX >= targetX : sackX <= targetX;
      if (!crossed) break;
      flight.nextDropIdx++;
      if (giftList.length < maxGifts) {
        const vw = flight.viewportW || 1280;
        const clampedX = Math.max(24, Math.min(vw - 24, sackX));
        const sackY = Math.max(16, flight.y - 12 * flight.scale);
        const tossVx =
          Math.max(-3.5, Math.min(3.5, flight.vx * 0.18)) + (-0.8 + rng() * 1.6);
        const tossVy = -2.1 - rng() * 1.1;
        const giftScale = flight.scale * (vw < 768 ? 1.28 : 1);
        giftList.push(
          createGiftObject(clampedX, sackY, tossVx, tossVy, giftScale, rng)
        );
      }
    }
  }

  // Spawn shimmering stardust along sleigh runners & lead reindeer hooves
  if (dustList && dustList.length < maxDust) {
    const s = flight.scale;
    const pitch = Math.max(-0.28, Math.min(0.28, Math.atan2(flight.vy, Math.abs(flight.vx))));
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const emitLocal = (lx, ly, warm) => {
      if (dustList.length >= maxDust) return;
      const wx = flight.x + (lx * cosP - ly * sinP) * s * flight.dir;
      const wy = flight.y + (lx * sinP + ly * cosP) * s;
      dustList.push({
        x: wx + (-2 + rng() * 4),
        y: wy + (-2 + rng() * 4),
        vx: -flight.vx * (0.12 + rng() * 0.14) + (-0.25 + rng() * 0.5),
        vy: -0.25 + rng() * 0.65,
        r: (1.0 + rng() * 1.9) * Math.min(1.3, s),
        alpha: 0.85 + rng() * 0.15,
        warm,
        twinkle: rng() * Math.PI * 2,
      });
    };

    const burstCount = flight.speedMult >= 10 ? 4 : flight.speedMult >= 4 ? 2 : 1;
    for (let b = 0; b < burstCount; b++) {
      const interp = burstCount > 1 ? b / burstCount : 0;
      const baseX = flight.x - (flight.x - prevX) * interp;
      const wx = baseX + (-28 * cosP - 14 * sinP) * s * flight.dir;
      const wy = flight.y + (-28 * sinP + 14 * cosP) * s;
      if (dustList.length < maxDust) {
        dustList.push({
          x: wx + (-2 + rng() * 4),
          y: wy + (-2 + rng() * 4),
          vx: -flight.vx * (0.08 + rng() * 0.1) + (-0.25 + rng() * 0.5),
          vy: -0.25 + rng() * 0.65,
          r: (1.1 + rng() * 1.9) * Math.min(1.35, s),
          alpha: 0.9,
          warm: b % 2 === 0,
          twinkle: rng() * Math.PI * 2,
        });
      }
    }
    if (flight.tick % 2 === 0) {
      const deerIdx = Math.floor(rng() * flight.reindeer);
      emitLocal(52 + deerIdx * 32, 11, rng() < 0.65);
    }
    if (flight.elves >= 3 && flight.tick % 3 === 0) {
      emitLocal(-76, 14, false);
    }
  }

  return true;
}

export function stepSantaDust(dustList, windCurrent = 0) {
  for (let i = dustList.length - 1; i >= 0; i--) {
    const d = dustList[i];
    d.x += d.vx + windCurrent * 0.08;
    d.y += d.vy;
    d.vy += 0.008;
    d.twinkle += 0.22;
    d.alpha -= 0.011;
    if (d.alpha <= 0.03) {
      dustList.splice(i, 1);
    }
  }
}

export function drawSantaDust(ctx, dustList, isDark) {
  if (!dustList || dustList.length === 0) return;
  ctx.save();
  for (let i = 0; i < dustList.length; i++) {
    const d = dustList[i];
    const pulse = 0.68 + 0.32 * Math.sin(d.twinkle);
    const a = Math.max(0, Math.min(1, d.alpha * pulse));
    if (d.warm) {
      ctx.fillStyle = isDark
        ? `rgba(253, 224, 71, ${a.toFixed(2)})`
        : `rgba(217, 119, 6, ${a.toFixed(2)})`;
    } else {
      ctx.fillStyle = isDark
        ? `rgba(186, 230, 253, ${a.toFixed(2)})`
        : `rgba(2, 132, 199, ${a.toFixed(2)})`;
    }
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (0.8 + 0.3 * pulse), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawElf(ctx, x, y, wavePhase, hatHue, isDark, scaleHint = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleHint, scaleHint);

  // Tunic
  ctx.fillStyle = hatHue === "teal" ? "#0d9488" : "#15803d";
  ctx.beginPath();
  ctx.moveTo(-4.5, 6);
  ctx.lineTo(-3.2, -3.5);
  ctx.lineTo(3.5, -3.5);
  ctx.lineTo(4.8, 6);
  ctx.closePath();
  ctx.fill();

  // Waving arm
  const armAng = -0.75 + Math.sin(wavePhase) * 0.48;
  ctx.strokeStyle = hatHue === "teal" ? "#0f766e" : "#166534";
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(1.5, -1.5);
  ctx.lineTo(1.5 + Math.cos(armAng) * 6.5, -1.5 + Math.sin(armAng) * 6.5);
  ctx.stroke();

  // White collar trim
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-3.6, -4.1, 7.2, 1.8);

  // Head
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0.4, -7.2, 3.3, 0, Math.PI * 2);
  ctx.fill();

  // Pointy curved elf hat
  ctx.fillStyle = hatHue === "teal" ? "#14b8a6" : "#22c55e";
  ctx.beginPath();
  ctx.moveTo(-3.4, -8.8);
  ctx.quadraticCurveTo(-1.5, -15.5, -7.2, -13.8);
  ctx.quadraticCurveTo(-2.5, -12.0, 3.6, -8.8);
  ctx.closePath();
  ctx.fill();

  // Hat pom-pom
  ctx.fillStyle = isDark ? "#fef08a" : "#ffffff";
  ctx.beginPath();
  ctx.arc(-7.3, -13.7, 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawReindeer(ctx, rx, ry, stridePhase, isRudolph, isDark, meltHeat = 0, defrostMode = "off") {
  ctx.save();
  ctx.translate(rx, ry);
  const pitch = Math.cos(stridePhase) * 0.065;
  ctx.rotate(pitch);

  const furMain = isDark ? "#b45309" : "#6b3410";
  const furDark = isDark ? "#78350f" : "#451a03";
  const antlerCol = isDark ? "#fde68a" : "#78350f";

  // Far-side legs
  const fA = Math.sin(stridePhase) * 0.62;
  const hA = Math.sin(stridePhase + Math.PI * 0.82) * 0.62;

  function drawLeg(ox, oy, ang, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.85;
    ctx.lineCap = "round";
    const kx = ox + Math.sin(ang) * 5.2;
    const ky = oy + Math.cos(ang) * 5.2;
    const fx = kx + Math.sin(ang - 0.35) * 4.8;
    const fy = ky + Math.cos(ang - 0.35) * 4.8;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }

  drawLeg(6.2, 2.5, fA + 0.28, furDark);
  drawLeg(-6.8, 2.5, hA - 0.22, furDark);

  // Torso
  ctx.fillStyle = furMain;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.8, 4.4, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Neck & Head
  ctx.beginPath();
  ctx.moveTo(5.5, -2.5);
  ctx.quadraticCurveTo(9.8, -8.5, 11.2, -12.2);
  ctx.lineTo(14.2, -10.5);
  ctx.quadraticCurveTo(12.2, -4.5, 8.2, 1.2);
  ctx.closePath();
  ctx.fill();

  // Snout / Head oval
  ctx.beginPath();
  ctx.ellipse(14.4, -12.0, 4.3, 2.5, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Ear
  ctx.beginPath();
  ctx.ellipse(10.2, -13.6, 2.1, 1.0, -0.65, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy white tail
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(-10.2, -2.4, 2.4, 1.5, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Near-side legs
  drawLeg(7.0, 2.6, -fA + 0.12, furMain);
  drawLeg(-5.8, 2.6, -hA - 0.1, furMain);

  // Branching Antlers
  ctx.strokeStyle = antlerCol;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(11.8, -14.0);
  ctx.quadraticCurveTo(9.5, -19.5, 5.8, -21.2);
  ctx.moveTo(9.6, -17.6);
  ctx.lineTo(12.4, -20.8);
  ctx.moveTo(7.9, -19.4);
  ctx.lineTo(8.8, -22.6);
  ctx.stroke();

  // Red velvet collar + golden jingle bell
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(6.8, -4.6);
  ctx.lineTo(9.5, 1.4);
  ctx.stroke();

  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(8.6, 1.8, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Rudolph's glowing red nose on the lead reindeer
  // - "plow": blazing forward thermal blowtorch cone melting snow open to the sky
  // - "tunnel": intense crimson-amber mole-borer headlamp cutting through underground snow
  if (isRudolph) {
    const heat = Math.max(0, Math.min(1, meltHeat || 0));
    if (defrostMode === "plow") {
      const jetLen = 46 + heat * 36;
      const jetSpread = 16 + heat * 14;
      const jetGrad = ctx.createLinearGradient(18.8, -11.5, 18.8 + jetLen, -11.5);
      jetGrad.addColorStop(0, "rgba(255, 251, 200, 0.92)");
      jetGrad.addColorStop(0.32, "rgba(249, 115, 22, 0.68)");
      jetGrad.addColorStop(0.7, "rgba(239, 68, 68, 0.28)");
      jetGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(18.8, -11.5);
      ctx.lineTo(18.8 + jetLen, -11.5 - jetSpread);
      ctx.quadraticCurveTo(18.8 + jetLen + 10, -11.5, 18.8 + jetLen, -11.5 + jetSpread);
      ctx.closePath();
      ctx.fill();
    } else if (defrostMode === "tunnel") {
      const digR = 20 + heat * 14;
      const digGrad = ctx.createRadialGradient(22, -11.5, 1, 22, -11.5, digR);
      digGrad.addColorStop(0, "rgba(255, 237, 213, 0.92)");
      digGrad.addColorStop(0.4, "rgba(239, 68, 68, 0.55)");
      digGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = digGrad;
      ctx.beginPath();
      ctx.arc(22, -11.5, digR, 0, Math.PI * 2);
      ctx.fill();
    }

    const glowR = 8.5 + heat * 15;
    const glow = ctx.createRadialGradient(18.8, -11.5, 0.5, 18.8, -11.5, glowR);
    glow.addColorStop(0, heat > 0.15 ? "rgba(255, 247, 205, 0.99)" : "rgba(254, 202, 202, 0.98)");
    glow.addColorStop(0.28, heat > 0.15 ? "rgba(249, 115, 22, 0.92)" : "rgba(239, 68, 68, 0.85)");
    glow.addColorStop(0.62, `rgba(239, 68, 68, ${(0.25 + heat * 0.45).toFixed(2)})`);
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(18.8, -11.5, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = defrostMode === "plow" ? "#fb923c" : "#ef4444";
    ctx.beginPath();
    ctx.arc(18.8, -11.5, 2.0 + heat * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawSantaFlight(ctx, flight, isDark) {
  if (!flight || flight.done) return;

  const pitch = Math.max(
    -0.28,
    Math.min(0.28, Math.atan2(flight.vy, Math.abs(flight.vx)))
  );

  ctx.save();
  ctx.translate(flight.x, flight.y);
  ctx.scale(flight.dir * flight.scale, flight.scale);
  ctx.rotate(pitch);

  const runnerCol = isDark ? "#cbd5e1" : "#475569";
  const goldCol = isDark ? "#fbbf24" : "#d97706";

  // 1. Optional towed Elf Mini-Toboggan when elves >= 3
  if (flight.elves >= 3) {
    const extraElves = Math.min(3, flight.elves - 2);
    const sledW = 24 + extraElves * 10;
    const sledLeft = -56 - sledW;
    const sledRight = -52;
    const bob = Math.sin(flight.gallopPhase * 1.1 + 1.4) * 1.8;

    // Tow rope from main sleigh rear runner to toboggan curl
    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-34, 9);
    ctx.quadraticCurveTo(-44, 14 + bob * 0.5, sledRight + 3, 9 + bob);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, bob);

    // Toboggan wooden runner + curled front
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sledLeft, 12);
    ctx.lineTo(sledRight, 12);
    ctx.quadraticCurveTo(sledRight + 6, 12, sledRight + 4, 6.5);
    ctx.stroke();

    for (let e = 0; e < extraElves; e++) {
      const ex = sledRight - 9 - e * 10.5;
      drawElf(
        ctx,
        ex,
        5.8,
        flight.gallopPhase * 1.3 + e * 1.7,
        e % 2 === 0 ? "green" : "teal",
        isDark,
        0.9
      );
    }
    ctx.restore();
  }

  // 2. Compute reindeer positions & draw continuous golden harness reins behind/across team
  const deerCoords = [];
  for (let i = 0; i < flight.reindeer; i++) {
    const rx = 54 + i * 32;
    const ry = -2 + Math.sin(flight.gallopPhase - i * 0.85) * 3.4;
    deerCoords.push({ rx, ry, stride: flight.gallopPhase - i * 0.85 });
  }

  ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.82)" : "rgba(180, 83, 9, 0.78)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(6, -7); // Santa's rein hand
  for (let i = 0; i < deerCoords.length; i++) {
    const dc = deerCoords[i];
    const prevX = i === 0 ? 6 : deerCoords[i - 1].rx + 8;
    const prevY = i === 0 ? -7 : deerCoords[i - 1].ry - 2;
    const midX = (prevX + dc.rx + 8) * 0.5;
    const midY = (prevY + dc.ry - 2) * 0.5 + 3.2; // natural catenary sag
    ctx.quadraticCurveTo(midX, midY, dc.rx + 8, dc.ry - 2);
  }
  ctx.stroke();

  // 3. Draw Reindeer Team
  for (let i = 0; i < deerCoords.length; i++) {
    const dc = deerCoords[i];
    drawReindeer(
      ctx,
      dc.rx,
      dc.ry,
      dc.stride,
      i === deerCoords.length - 1,
      isDark,
      flight.meltingNow || 0,
      flight.defrost || "off"
    );
  }

  // 4. Sleigh Steel Runners & Struts
  ctx.strokeStyle = runnerCol;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-39, 11.5);
  ctx.quadraticCurveTo(-35, 14, -28, 14);
  ctx.lineTo(19, 14);
  ctx.quadraticCurveTo(29, 14, 28, 5.5);
  ctx.quadraticCurveTo(27.2, 1.5, 23.2, 4.2);
  // Struts
  ctx.moveTo(-23, 14);
  ctx.lineTo(-23, 7);
  ctx.moveTo(8, 14);
  ctx.lineTo(8, 7);
  ctx.stroke();

  // 5. Bulging Gift Sack + Wrapped Presents in back of sleigh
  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.arc(-22, -7.5, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Colorful gift box peeking out
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(-17, -16, 6.5, 6.5);
  ctx.fillStyle = "#fde047";
  ctx.fillRect(-14.3, -16, 1.3, 6.5);

  // Elf #1 riding on the gift sack
  if (flight.elves >= 1) {
    drawElf(ctx, -24.5, -16.5, flight.gallopPhase * 1.25, "green", isDark, 0.94);
  }

  // 6. Santa (Mikołaj) in Cockpit
  // Red coat torso
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(-3.5, -6.5, 7.8, 8.2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // White fur coat trim + belt
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-10, -12.2, 12.5, 2.4);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-10.5, -5.2, 14, 2.2);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-1.5, -5.5, 2.8, 2.8);

  // Santa's waving arm
  const santaWave = -0.9 + Math.sin(flight.gallopPhase * 0.9) * 0.42;
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, -10.5);
  ctx.lineTo(-2 + Math.cos(santaWave) * 8.5, -10.5 + Math.sin(santaWave) * 8.5);
  ctx.stroke();

  // Mitten
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(
    -2 + Math.cos(santaWave) * 9.2,
    -10.5 + Math.sin(santaWave) * 9.2,
    2.0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Santa Head & Rosy Cheek
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(-2.5, -15.8, 4.3, 0, Math.PI * 2);
  ctx.fill();

  // Flowing White Beard streaming slightly back in slipstream
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(1.2, -14.8);
  ctx.quadraticCurveTo(2.8, -10.2, -2.5, -9.8);
  ctx.quadraticCurveTo(-8.8, -9.6, -9.8, -13.2);
  ctx.quadraticCurveTo(-6.2, -14.8, 1.2, -14.8);
  ctx.closePath();
  ctx.fill();

  // Santa Red Hat + Bobbing White Pom-Pom
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-6.8, -17.8);
  ctx.quadraticCurveTo(-4.2, -25.2, -11.8, -22.2);
  ctx.quadraticCurveTo(-5.8, -20.2, 1.8, -17.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-2.5, -17.8, 5.1, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-12.2, -22.0, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // Elf #2 perched on the front dashboard lookout
  if (flight.elves >= 2) {
    drawElf(ctx, 10.5, -9.5, flight.gallopPhase * 1.4 + 2.1, "teal", isDark, 0.88);
  }

  // 7. Carved Crimson Sleigh Body & Gold Gunwale Trim (drawn over lower legs so passengers sit inside!)
  const hullGrad = ctx.createLinearGradient(0, -13, 0, 9);
  hullGrad.addColorStop(0, "#ef4444");
  hullGrad.addColorStop(1, "#991b1b");
  ctx.fillStyle = hullGrad;

  ctx.beginPath();
  ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-38, -2, -31, 8.5);
  ctx.lineTo(15, 8.5);
  ctx.quadraticCurveTo(23, 8.5, 22, -8.5);
  ctx.quadraticCurveTo(16, -9.5, 11, -3.5);
  ctx.quadraticCurveTo(-4, -2.5, -15, -4.5);
  ctx.quadraticCurveTo(-25, -12.5, -34, -12);
  ctx.closePath();
  ctx.fill();

  // Gold decorative trim rail along sleigh curve
  ctx.strokeStyle = goldCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, -12);
  ctx.quadraticCurveTo(-25, -12.5, -15, -4.5);
  ctx.quadraticCurveTo(-4, -2.5, 11, -3.5);
  ctx.quadraticCurveTo(16, -9.5, 22, -8.5);
  ctx.stroke();

  // 8. Warm Glowing Brass Lantern on Sleigh Prow
  const lx = 23.5;
  const ly = -8.2;
  const lanternGlow = ctx.createRadialGradient(lx, ly, 0.8, lx, ly, 12);
  lanternGlow.addColorStop(0, "rgba(254, 249, 195, 0.98)");
  lanternGlow.addColorStop(0.35, "rgba(251, 191, 36, 0.65)");
  lanternGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(lx, ly, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // 8b. High-Speed Afterburner Streaks (Turbo >= 4x) & Mach Shockwave Cone (Supersonic >= 10x)
  if (flight.speedMult >= 4) {
    const streakLen = Math.min(150, 26 + flight.speedMult * 7.5);
    const tailAnchor = flight.elves >= 3 ? -92 : -40;
    const streakGrad = ctx.createLinearGradient(tailAnchor, 0, tailAnchor - streakLen, 0);
    streakGrad.addColorStop(0, isDark ? "rgba(253, 224, 71, 0.85)" : "rgba(234, 88, 12, 0.8)");
    streakGrad.addColorStop(0.45, isDark ? "rgba(56, 189, 248, 0.55)" : "rgba(2, 132, 199, 0.5)");
    streakGrad.addColorStop(1, "rgba(56, 189, 248, 0)");

    ctx.strokeStyle = streakGrad;
    ctx.lineCap = "round";
    ctx.lineWidth = flight.speedMult >= 10 ? 2.6 : 1.7;
    ctx.beginPath();
    ctx.moveTo(tailAnchor, 13.5);
    ctx.lineTo(tailAnchor - streakLen, 13.5);
    ctx.moveTo(-34, -4);
    ctx.lineTo(-34 - streakLen * 0.75, -4);
    ctx.stroke();
  }

  if (flight.speedMult >= 10 && deerCoords.length > 0) {
    const lead = deerCoords[deerCoords.length - 1];
    const noseX = lead.rx + 21;
    const noseY = lead.ry - 11;
    const coneLen = 68 + flight.reindeer * 28;
    const pulse = 0.85 + 0.15 * Math.sin(flight.tick * 0.9);

    // Prandtl-Glauert vapor condensation ring
    ctx.strokeStyle = isDark
      ? `rgba(224, 242, 254, ${(0.55 * pulse).toFixed(2)})`
      : `rgba(14, 116, 144, ${(0.45 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(noseX - 18, noseY + 4, 6.5, 22 * pulse, 0.12, 0, Math.PI * 2);
    ctx.stroke();

    // Mach shockwave cone sweeping back from Rudolph's nose
    const coneGrad = ctx.createLinearGradient(noseX, noseY, noseX - coneLen, noseY);
    coneGrad.addColorStop(0, isDark ? "rgba(186, 230, 253, 0.78)" : "rgba(2, 132, 199, 0.65)");
    coneGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.strokeStyle = coneGrad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(noseX + 3, noseY);
    ctx.lineTo(noseX - coneLen, noseY - 46);
    ctx.moveTo(noseX + 3, noseY);
    ctx.lineTo(noseX - coneLen, noseY + 52);
    ctx.stroke();
  }

  ctx.restore();

  // 9. Optional Greeting Callout (un-mirrored so text always reads left-to-right!)
  if (flight.message && flight.message.trim() && flight.message !== "none") {
    ctx.save();
    const labelX = flight.x - flight.dir * 18 * flight.scale;
    const labelY = flight.y - 34 * flight.scale;
    ctx.font = `600 ${Math.round(13 * Math.min(1.35, flight.scale))}px system-ui, -apple-system, sans-serif`;
    const text = flight.message.trim();
    const tw = ctx.measureText(text).width;
    const padX = 9;
    const boxW = tw + padX * 2;
    const boxH = 22;

    ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.88)";
    ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.45)" : "rgba(180, 83, 9, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(labelX - boxW * 0.5, labelY - boxH * 0.5, boxW, boxH, 999);
    } else {
      ctx.rect(labelX - boxW * 0.5, labelY - boxH * 0.5, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark ? "#fef08a" : "#92400e";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, labelX, labelY + 0.5);
    ctx.restore();
  }
}

export function drawSantaGifts(ctx, giftList, isDark) {
  if (!giftList || giftList.length === 0) return;

  for (let i = 0; i < giftList.length; i++) {
    const g = giftList[i];
    const sz = g.size;
    const burial = g.landed ? Math.max(0, g.burial || 0) : 0;
    const snowCap = g.landed ? Math.max(0, Math.min(1, g.snowCap || 0)) : 0;
    // Completely submerged under rising snowbank or blanketed in fallen snow — hidden until dug out!
    if (burial >= sz * 1.15 || snowCap >= 0.99) continue;
    const half = sz * 0.5;

    const rolling = g.landed && burial <= 3 && snowCap < 0.15 && Math.abs(g.vx || 0) > 0.06;
    const idleCycle = (g.restFrames + Math.floor((g.idlePhase || 0) * 22)) % 150;
    const wiggle =
      g.landed && burial <= 2.5 && snowCap < 0.15 && !rolling && idleCycle < 26
        ? Math.sin((idleCycle / 26) * Math.PI * 4) * 0.11
        : 0;
    // Square box lifts slightly on its corners while tumbling down a snow slope
    const cornerLift = rolling ? Math.abs(Math.sin(g.rot * 2)) * sz * 0.14 : 0;
    // Floor gifts sink smoothly behind the solid bottom snowbank; card gifts stay above the card edge and get snowed over in place
    const onFloor = g.landed && !g.surfaceEl;
    const snowSink = onFloor && snowCap > 0.2 ? ((snowCap - 0.2) / 0.8) * (sz * 1.2) : 0;
    const snowFade = !onFloor && snowCap > 0.65 ? Math.max(0, 1 - (snowCap - 0.65) / 0.34) : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, g.alpha * snowFade));
    ctx.translate(g.x, g.y - half * 0.85 - cornerLift + snowSink);
    ctx.rotate(g.rot + wiggle);

    // Subtle ground contact shadow when resting exposed on snow
    if (g.landed && burial <= 2 && snowCap < 0.25) {
      ctx.fillStyle = isDark ? "rgba(2, 6, 23, 0.38)" : "rgba(15, 23, 42, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, half + 0.8, half * 1.05, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Box body
    ctx.fillStyle = g.palette.box;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-half, -half + 1.5, sz, sz - 1.5, 2.2);
    } else {
      ctx.rect(-half, -half + 1.5, sz, sz - 1.5);
    }
    ctx.fill();

    ctx.fillStyle = g.palette.lid;
    ctx.fillRect(-half - 0.9, -half - 0.5, sz + 1.8, sz * 0.28);

    ctx.fillStyle = g.palette.ribbon;
    const ribW = Math.max(1.8, sz * 0.2);
    ctx.fillRect(-ribW * 0.5, -half - 0.5, ribW, sz + 0.5);
    ctx.fillRect(-half, -ribW * 0.35, sz, ribW * 0.85);

    ctx.strokeStyle = g.palette.ribbon;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.ellipse(-sz * 0.2, -half - 2.3, sz * 0.2, sz * 0.13, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(sz * 0.2, -half - 2.3, sz * 0.2, sz * 0.13, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Soft snow pillow accumulating on the gift lid (and enveloping card gifts cleanly into the card drift)
    if (snowCap > 0.04) {
      const capFrac = Math.min(1, snowCap / 0.55);
      const capH = sz * (0.09 + 0.19 * capFrac);
      const drapeY = -half + sz * (0.14 + (onFloor ? 0.34 : 0.86) * capFrac);
      ctx.fillStyle = isDark ? "rgba(236, 246, 255, 0.96)" : "rgba(214, 232, 250, 0.97)";
      ctx.beginPath();
      ctx.moveTo(-half - 1.4, drapeY);
      ctx.quadraticCurveTo(-half - 1.2, -half - capH * 0.5, 0, -half - capH);
      ctx.quadraticCurveTo(half + 1.2, -half - capH * 0.5, half + 1.4, drapeY);
      ctx.quadraticCurveTo(0, drapeY + 1.8, -half - 1.4, drapeY);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
