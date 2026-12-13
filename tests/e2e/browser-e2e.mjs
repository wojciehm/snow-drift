/**
 * Full-browser & mobile-touchscreen End-to-End suite for <snow-drift>.
 * Runs against freshly built dist/snow-drift.min.js and demo/index.html in real Chromium
 * to catch minification/mangling regressions, WebGL2/Canvas2D bugs, layout clipping,
 * stacking-context traps, i18n issues, and mobile touch regressions on any package bump.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath.startsWith("/__fixture/")) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<!doctype html><html><head><meta charset='utf-8'></head><body></body></html>");
        return;
      }
      const rel = urlPath === "/" ? "/demo/index.html" : urlPath;
      const full = path.resolve(REPO_ROOT, "." + rel);
      if (!full.startsWith(REPO_ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(fs.readFileSync(full));
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function realHoldClick(page, selectorInShadow, holdMs = 210) {
  const pre = await page.evaluate((sel) => {
    const snow = document.querySelector("snow-drift");
    const target = snow.shadowRoot.querySelector(sel);
    if (!target) return { ok: false, reason: "missing_target" };
    const r = target.getBoundingClientRect();
    const x = r.left + r.width * 0.5;
    const y = r.top + r.height * 0.5;
    const hit = snow.shadowRoot.elementFromPoint(x, y);
    const norm = hit ? hit.closest("button, [role='button'], path") : null;
    window.__downRef = target;
    window.__clicks = 0;
    target.addEventListener("click", () => { window.__clicks++; }, { once: true });
    return { ok: norm === target, x, y, w: r.width, h: r.height };
  }, selectorInShadow);
  assert.equal(pre.ok, true, `Pre-mousedown hit-test failed for ${selectorInShadow}`);

  await page.mouse.move(pre.x, pre.y);
  await page.mouse.down();
  if (holdMs > 0) await page.waitForTimeout(holdMs);

  const mid = await page.evaluate(({ x, y }) => {
    const snow = document.querySelector("snow-drift");
    const hit = snow.shadowRoot.elementFromPoint(x, y);
    const norm = hit ? hit.closest("button, [role='button'], path") : null;
    return {
      sameNode: norm === window.__downRef,
      stillConnected: Boolean(window.__downRef && window.__downRef.isConnected),
    };
  }, pre);

  await page.mouse.up();
  const clicks = await page.evaluate(() => window.__clicks);
  return { ...pre, ...mid, clicks };
}

const pageErrors = [];
function trackErrors(page) {
  page.on("pageerror", (err) => {
    pageErrors.push(err.message || String(err));
  });
  return page;
}

const results = [];
async function check(id, desc, fn) {
  const errBefore = pageErrors.length;
  try {
    await fn();
    if (pageErrors.length > errBefore) {
      throw new Error(`Uncaught browser pageerror: ${pageErrors.slice(errBefore).join("; ")}`);
    }
    results.push({ id, desc, pass: true });
    console.log(`PASS [${id}] ${desc}`);
  } catch (err) {
    results.push({ id, desc, pass: false, err: err.message });
    console.error(`FAIL [${id}] ${desc}: ${err.message}`);
  }
}

const { server, port } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route("**/*googleapis.com/**", (r) => r.abort());
  await ctx.route("**/*gstatic.com/**", (r) => r.abort());
  await ctx.route("**/www.wojcieh.net/**", (r) => r.abort());

  // 1. 210ms hold clicks across all 7 sectors with css-vars="true" + active wind + host mutations
  await check("E2E-01", "210ms hold clicks succeed 7/7 during active wind with css-vars=true & HTML style mutations", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.goto(`http://127.0.0.1:${port}/demo/index.html`);
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.evaluate(() => {
      const snow = document.querySelector("snow-drift");
      snow.setAttribute("css-vars", "true");
      snow.mode = "blizzard";
      snow.openMenu(document.querySelector("[data-snow-drift-wheel]"));
      window.__mutTimer = setInterval(() => {
        document.documentElement.style.setProperty("--host-tick", String(Date.now()));
      }, 40);
    });

    const sectorTests = [
      { sec: "snow", chip: '[data-chip="parallax"]', attr: "parallax" },
      { sec: "ice", chip: '[data-chip="icicles"]', attr: "icicles" },
      { sec: "thaw", chip: '[data-chip="thaw-cursor"]', attr: "thaw" },
      { sec: "sky", chip: '[data-chip="frost"]', attr: "frost" },
      { sec: "santa", chip: '[data-chip="chimneys"]', attr: "chimneys" },
      { sec: "world", chip: '[data-chip="snowballs"]', attr: "snowballs" },
      { sec: "lab", chip: '[data-chip="audio"]', attr: "audio" },
    ];

    for (const st of sectorTests) {
      await realHoldClick(page, `.sd-sector[data-sector="${st.sec}"]`, 60);
      const before = await page.evaluate((a) => document.querySelector("snow-drift").getAttribute(a), st.attr);
      const res = await realHoldClick(page, st.chip, 210);
      assert.equal(res.sameNode, true, `DOM node destroyed mid-click in sector ${st.sec}`);
      assert.equal(res.stillConnected, true);
      assert.equal(res.clicks, 1, `Native click dropped in sector ${st.sec}`);
      const after = await page.evaluate((a) => document.querySelector("snow-drift").getAttribute(a), st.attr);
      assert.notEqual(after, before, `Attribute ${st.attr} did not change in sector ${st.sec}`);
    }
    await page.evaluate(() => clearInterval(window.__mutTimer));
    await page.close();
  });

  // 2. Dynamic resize & small viewports (320x568, 480x360, 667x260)
  await check("E2E-02", "Dynamic resize (1280->375->768) & small screens (320x568, 480x360, 667x260) stay inside viewport", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/resize`);
    await page.evaluate(() => {
      document.body.innerHTML = `<button id="w" data-snow-drift-wheel style="position:fixed;right:20px;top:20px">W</button><snow-drift controls="radial"></snow-drift>`;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.click("#w");

    for (const vp of [
      { width: 375, height: 667 },
      { width: 768, height: 1024 },
      { width: 320, height: 568 },
      { width: 480, height: 360 },
      { width: 667, height: 260 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(50);
      const box = await page.evaluate(() => {
        const sr = document.querySelector("snow-drift").shadowRoot;
        const closeR = sr.querySelector(".sd-close-x").getBoundingClientRect();
        const wheelR = sr.querySelector(".sd-wheel-box").getBoundingClientRect();
        const trayR = sr.querySelector(".sd-tray").getBoundingClientRect();
        const chipR = sr.querySelector(".sd-tray-body .sd-chip").getBoundingClientRect();
        return {
          closeIn: closeR.left >= 0 && closeR.right <= window.innerWidth && closeR.top >= 0 && closeR.bottom <= window.innerHeight,
          wheelIn: wheelR.left >= 0 && wheelR.right <= window.innerWidth && wheelR.top >= 0 && wheelR.bottom <= window.innerHeight,
          trayIn: trayR.left >= 0 && trayR.right <= window.innerWidth && trayR.top >= 0 && trayR.bottom <= window.innerHeight,
          chipIn: chipR.left >= 0 && chipR.right <= window.innerWidth && chipR.top >= 0 && chipR.bottom <= window.innerHeight,
        };
      });
      assert.equal(box.closeIn, true, `Close X clipped at ${vp.width}x${vp.height}`);
      assert.equal(box.wheelIn, true, `Wheel clipped at ${vp.width}x${vp.height}`);
      assert.equal(box.trayIn, true, `Tray clipped at ${vp.width}x${vp.height}`);
      assert.equal(box.chipIn, true, `First chip clipped at ${vp.width}x${vp.height}`);
    }
    await page.close();
  });

  // 3. Stationary cursor cyclic clicks & scroll stability
  await check("E2E-03", "Stationary cursor 6x clicks on cyclic chips never shift neighbors; zero scroll teleport", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/reflow`);
    await page.evaluate(() => {
      document.body.style.height = "2400px";
      document.body.innerHTML = `<button id="w" data-snow-drift-wheel style="margin-top:420px">Wheel</button><snow-drift mode="normal"></snow-drift>`;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.click("#w");

    await realHoldClick(page, '.sd-sector[data-sector="snow"]', 20);
    const flakeFlank = await page.evaluate(() => {
      const b = document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="flakes"]');
      const r = b.getBoundingClientRect();
      return { x: r.right - 4, y: r.top + r.height * 0.5 };
    });
    await page.mouse.move(flakeFlank.x, flakeFlank.y);
    for (let i = 0; i < 4; i++) {
      await page.mouse.down();
      await page.mouse.up();
    }
    const rendAfter = await page.evaluate(() => document.querySelector("snow-drift").getAttribute("renderer") || "2d");
    assert.equal(rendAfter, "2d", "Flakes click shifted WebGL2 Storm under cursor!");

    await realHoldClick(page, '.sd-sector[data-sector="santa"]', 20);
    const spdPt = await page.evaluate(() => {
      const b = document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="santa-speed"]');
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    await page.mouse.move(spdPt.x, spdPt.y);
    const seenSpeeds = new Set();
    for (let i = 0; i < 6; i++) {
      await page.mouse.down();
      await page.mouse.up();
      seenSpeeds.add(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("santa-speed")));
    }
    assert.equal(seenSpeeds.size, 6, `Expected 6 distinct speeds, got ${[...seenSpeeds]}`);

    const topBeforeScroll = await page.evaluate(() =>
      document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-panel").getBoundingClientRect().top
    );
    await page.evaluate(() => window.scrollBy(0, 300));
    await realHoldClick(page, '[data-chip="chimneys"]', 20);
    const topAfterScroll = await page.evaluate(() =>
      document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-panel").getBoundingClientRect().top
    );
    assert.equal(Math.round(topAfterScroll), Math.round(topBeforeScroll), "Panel teleported after scroll!");
    await page.close();
  });

  // 4. Stacking contexts, Top Layer popover, pointer-events: none wrapper
  await check("E2E-04", "Dock above header at z=45; Top Layer escapes transform/isolation & z=10500; dock works in pointer-events:none", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/stacking`);
    await page.evaluate(() => {
      document.body.innerHTML = `
        <header id="hdr" style="position:fixed;top:0;left:0;right:0;height:80px;z-index:100;background:#111">Header</header>
        <div id="modal" style="position:fixed;inset:0;z-index:10500;pointer-events:none"></div>
        <div id="wrap" style="position:relative;pointer-events:none;height:2200px">
          <snow-drift z-index="45" controls="radial" controls-position="top-right"></snow-drift>
        </div>
      `;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.evaluate(() => window.scrollTo(0, 700));
    await realHoldClick(page, ".sd-wheel-trigger", 30);
    assert.equal(
      await page.evaluate(() => document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-overlay").getAttribute("data-open")),
      "true"
    );

    await page.evaluate(() => {
      const snow = document.querySelector("snow-drift");
      snow.closeMenu();
      const wrap = document.getElementById("wrap");
      wrap.style.transform = "translateZ(0)";
      wrap.style.isolation = "isolate";
      wrap.style.zIndex = "1";
      snow.setAttribute("z-index", "10500");
      window.scrollTo(0, 700);
      snow.openMenu();
    });
    const panelRect = await page.evaluate(() =>
      document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-panel").getBoundingClientRect()
    );
    assert.ok(panelRect.top >= 8 && panelRect.bottom <= 712);
    const hubClick = await realHoldClick(page, ".sd-hub-btn", 30);
    assert.equal(hubClick.clicks, 1);
    await page.close();
  });

  // 5. Attribute precedence, presets, bury=off, Page Persist reload, Thaw toggle-off
  await check("E2E-05", "Attribute precedence, presets, bury=off failsafe, Page Persist reload, and Thaw toggle-off", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/logic`);
    await page.evaluate(() => {
      document.body.innerHTML = `
        <button id="fw" data-snow-drift-wheel style="position:fixed;bottom:16px;left:20px;z-index:10;width:44px;height:44px">W</button>
        <div data-snow-light style="position:fixed;top:60px;right:60px;width:30px;height:30px"></div>
        <div data-snow-chimney style="position:fixed;top:120px;left:120px;width:80px;height:40px"></div>
        <snow-drift light-sources="[data-snow-light]" debug="true" haptics="true" gyro="true" renderer="WEBGL" santa="frequent" chimneys=".custom-chim" thaw="true"></snow-drift>
      `;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.click("#fw");

    await realHoldClick(page, '[data-chip="webgl"]', 20);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("renderer")), "2d");

    await realHoldClick(page, '.sd-sector[data-sector="thaw"]', 20);
    assert.equal(
      await page.evaluate(() => document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="thaw-ambient"]').getAttribute("aria-pressed")),
      "true"
    );
    await realHoldClick(page, '[data-chip="thaw-ambient"]', 20);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("thaw")), "off");

    await realHoldClick(page, '.sd-sector[data-sector="sky"]', 20);
    await realHoldClick(page, '[data-chip="lights"]', 20);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("lights")), "false");

    await realHoldClick(page, '.sd-sector[data-sector="lab"]', 20);
    await realHoldClick(page, '[data-chip="xray"]', 20);
    const dbgAttrs = await page.evaluate(() => {
      const s = document.querySelector("snow-drift");
      return { xray: s.getAttribute("xray"), debug: s.getAttribute("debug") };
    });
    assert.equal(dbgAttrs.xray, "false");
    assert.equal(dbgAttrs.debug, "false");

    await realHoldClick(page, '.sd-sector[data-sector="santa"]', 20);
    await realHoldClick(page, '[data-chip="auto-sleigh"]', 20);
    await realHoldClick(page, '[data-chip="auto-sleigh"]', 20);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("santa")), "frequent");
    await realHoldClick(page, '[data-chip="chimneys"]', 20);
    await realHoldClick(page, '[data-chip="chimneys"]', 20);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("chimneys")), ".custom-chim");

    await realHoldClick(page, '[data-preset="arctic"]', 20);
    await realHoldClick(page, '[data-preset="cozy"]', 20);
    const cozyState = await page.evaluate(() => {
      const s = document.querySelector("snow-drift");
      s.mode = "blizzard";
      s.seedDrifts(1);
      return {
        renderer: s.getAttribute("renderer"),
        cornices: s.getAttribute("cornices"),
        bury: s.getAttribute("bury"),
      };
    });
    assert.equal(cozyState.renderer, "2d");
    assert.equal(cozyState.cornices, null);
    assert.equal(cozyState.bury, "off");

    await realHoldClick(page, '.sd-sector[data-sector="snow"]', 20);
    await realHoldClick(page, '[data-chip="persist"]', 20);
    await page.evaluate(() => {
      document.querySelector("snow-drift").seedDrifts(0.9);
      window.dispatchEvent(new Event("pagehide"));
    });
    const savedSnap = await page.evaluate(() => {
      const raw = sessionStorage.getItem("snow-drift-persist-v2");
      return raw ? JSON.parse(raw) : null;
    });
    assert.ok(savedSnap && Array.isArray(savedSnap.bins) && Math.max(...savedSnap.bins) > 15);
    await page.reload();
    await page.evaluate(() => {
      document.body.innerHTML = `<snow-drift mode="normal"></snow-drift>`;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.waitForTimeout(160);
    const restored = await page.evaluate(() => {
      const el = document.querySelector("snow-drift");
      const c = el.shadowRoot.querySelector('canvas[part="canvas"]');
      const ctx2d = c.getContext("2d");
      const stripH = Math.min(18, c.height);
      const px = ctx2d.getImageData(0, c.height - stripH, c.width, stripH).data;
      let nonZero = 0;
      for (let i = 3; i < px.length; i += 16) {
        if (px[i] > 20) nonZero++;
      }
      return { persist: el.getAttribute("persist"), nonZero };
    });
    assert.equal(restored.persist, "true");
    assert.ok(restored.nonZero > 40, `Expected restored floor drift pixels, got ${restored.nonZero}`);
    await page.close();
  });

  // 6. Keyboard Space/Escape, SPA wheel delegation, Avalanche in Light, oklch() theme, Demo sync
  await check("E2E-06", "Keyboard Space/Escape focus & isolation, SPA wheel button, oklch() light theme, and Playground sync", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/misc`);
    await page.evaluate(() => {
      document.body.style.backgroundColor = "oklch(0.984 0.003 247.858)";
      document.body.innerHTML = `<h1 style="font-size:32px">Winter Heading</h1><snow-drift mode="light" text-surfaces="h1" snowballs="true" preseed="0.8"></snow-drift>`;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.waitForTimeout(60);

    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").isDark), false);

    await page.evaluate(() => {
      const d = document.createElement("div");
      d.id = "spa-w";
      d.setAttribute("data-snow-drift-wheel", "");
      d.tabIndex = 0;
      d.textContent = "Wheel";
      d.style.cssText = "width:60px;height:32px;background:#ccc";
      document.body.appendChild(d);
    });
    await page.click("#spa-w");
    assert.equal(
      await page.evaluate(() => document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-overlay").getAttribute("data-open")),
      "true"
    );

    await realHoldClick(page, '.sd-sector[data-sector="ice"]', 20);
    await page.evaluate(() => document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="icicles"]').focus());
    await page.keyboard.press("Space");
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("icicles")), "true");
    await page.keyboard.press("Space");
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").getAttribute("icicles")), "false");

    await realHoldClick(page, '.sd-sector[data-sector="world"]', 20);
    await page.evaluate(() => {
      window.__avCount = 0;
      document.querySelector("snow-drift").addEventListener("snow-drift:avalanche", () => { window.__avCount++; });
      document.querySelector("snow-drift").clearDrifts();
    });
    await realHoldClick(page, '[data-chip="avalanche"]', 20);
    assert.ok((await page.evaluate(() => window.__avCount)) >= 1);

    await page.evaluate(() => {
      window.__hostModalClosed = false;
      window.addEventListener("keydown", (e) => { if (e.key === "Escape") window.__hostModalClosed = true; });
      document.body.appendChild(document.querySelector("snow-drift"));
    });
    await page.keyboard.press("Escape");
    const escRes = await page.evaluate(() => ({
      open: document.querySelector("snow-drift").shadowRoot.querySelector(".sd-radial-overlay").getAttribute("data-open"),
      hostModalClosed: window.__hostModalClosed,
    }));
    assert.equal(escRes.open, "false");
    assert.equal(escRes.hostModalClosed, false);

    await page.goto(`http://127.0.0.1:${port}/demo/index.html`);
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.click('[data-set-mode="off"]');
    await page.waitForTimeout(1050);
    assert.equal(await page.evaluate(() => document.querySelector("snow-drift").mode), "off");
    await page.close();
  });

  // 7. i18n (PL/DE/EN), Santa Drop Gifts & Team, WebGL2 Storm, Bokeh Parallax & CSS Card Sag
  await check("E2E-07", "Polish auto-detect, live 🌐 PL->DE->EN switcher, Drop Gifts! & Team controls, WebGL2/Parallax/Card Sag", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/v210`);
    await page.evaluate(() => {
      localStorage.clear();
      document.documentElement.setAttribute("lang", "pl");
      document.body.innerHTML = `
        <button id="tgl" data-snow-drift-toggle><span data-snow-drift-label>Snow</span></button>
        <button id="whl" data-snow-drift-wheel>◎</button>
        <div id="card1" class="card" style="margin-top:80px;width:280px;height:140px;background:#1e293b">Card</div>
        <snow-drift mode="light" surfaces=".card" santa="frequent" santa-reindeer="9" santa-elves="5"></snow-drift>
      `;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.waitForTimeout(80);

    assert.equal(await page.textContent("[data-snow-drift-label]"), "Śnieg: Lekki");

    await page.click("#whl");
    const plWheel = await page.evaluate(() => {
      const sr = document.querySelector("snow-drift").shadowRoot;
      return {
        langBtn: sr.querySelector(".sd-lang-btn").textContent.trim(),
        santaSector: sr.querySelector('[data-sector-label="santa"]').textContent.trim(),
        cozyPreset: sr.querySelector('[data-preset="cozy"]').textContent.trim(),
      };
    });
    assert.equal(plWheel.langBtn, "🌐 PL");
    assert.equal(plWheel.santaSector, "Mikołaj");
    assert.equal(plWheel.cozyPreset, "Przytulny");

    await realHoldClick(page, '.sd-sector[data-sector="santa"]', 20);
    await page.evaluate(() => {
      window.__landedGifts = 0;
      document.querySelector("snow-drift").addEventListener("snow-drift:gift", (e) => {
        if (e.detail.action === "landed") window.__landedGifts++;
      });
    });
    await realHoldClick(page, '[data-chip="drop-gifts"]', 20);
    await page.waitForFunction(() => window.__landedGifts >= 1, null, { timeout: 5000 });

    const teamPt = await page.evaluate(() => {
      const r = document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="santa-team"]').getBoundingClientRect();
      return { x: r.right - 4, y: r.top + r.height * 0.5 };
    });
    await page.mouse.move(teamPt.x, teamPt.y);
    const seenTeams = new Set();
    for (let i = 0; i < 4; i++) {
      await page.mouse.down();
      await page.mouse.up();
      seenTeams.add(await page.evaluate(() => {
        const s = document.querySelector("snow-drift");
        return `${s.getAttribute("santa-reindeer")}/${s.getAttribute("santa-elves")}`;
      }));
    }
    assert.equal(seenTeams.size, 4);

    await realHoldClick(page, ".sd-lang-btn", 20);
    assert.equal(await page.textContent("[data-snow-drift-label]"), "Schnee: Leicht");
    await realHoldClick(page, ".sd-lang-btn", 20);
    assert.equal(await page.textContent("[data-snow-drift-label]"), "Snow: Light");

    const webglBefore = await page.evaluate(() =>
      Boolean(document.querySelector("snow-drift").shadowRoot.querySelector('canvas[part="webgl-canvas"]'))
    );
    assert.equal(webglBefore, false, "WebGL canvas should mount lazily only when renderer=webgl");

    await realHoldClick(page, '.sd-sector[data-sector="snow"]', 20);
    await realHoldClick(page, '[data-chip="webgl"]', 20);
    await realHoldClick(page, '[data-chip="parallax"]', 20);
    await realHoldClick(page, '.sd-sector[data-sector="ice"]', 20);
    await realHoldClick(page, '[data-chip="css-vars"]', 20);
    await page.evaluate(() => {
      const s = document.querySelector("snow-drift");
      s.seedDrifts(0.95);
      s.refresh();
    });
    await page.waitForTimeout(120);

    const visualState = await page.evaluate(() => {
      const sr = document.querySelector("snow-drift").shadowRoot;
      const bgC = sr.querySelector('canvas[part="parallax-canvas"]');
      const glC = sr.querySelector('canvas[part="webgl-canvas"]');
      const bgZ = window.getComputedStyle(bgC).zIndex;
      const cardTranslate = document.getElementById("card1").style.getPropertyValue("translate");
      const px = bgC.getContext("2d").getImageData(0, 0, Math.min(400, bgC.width), Math.min(400, bgC.height)).data;
      let nonZeroAlpha = 0;
      for (let i = 3; i < px.length; i += 16) {
        if (px[i] > 5) nonZeroAlpha++;
      }
      return {
        bgDisplay: bgC.style.display,
        bgZ: Number(bgZ),
        glMounted: Boolean(glC),
        glDisplay: glC ? glC.style.display : "",
        glWidth: glC ? glC.width : 0,
        nonZeroAlpha,
        cardTranslate,
      };
    });
    assert.equal(visualState.bgDisplay, "block");
    assert.equal(visualState.bgZ, 9989);
    assert.equal(visualState.glMounted, true);
    assert.equal(visualState.glDisplay, "block");
    assert.ok(visualState.glWidth > 0);
    assert.ok(visualState.nonZeroAlpha > 20);
    assert.ok(
      (visualState.cardTranslate.startsWith("0 ") || visualState.cardTranslate.startsWith("0px ")) &&
        parseFloat(visualState.cardTranslate.split(" ")[1]) > 3
    );

    await realHoldClick(page, '[data-chip="css-vars"]', 20);
    assert.equal(await page.evaluate(() => document.getElementById("card1").style.getPropertyValue("translate")), "");
    await page.close();
  });

  // 8. Real Mobile Touchscreen E2E (393x852, hasTouch=true, isMobile=true, real touchscreen.tap)
  await check("E2E-08", "Real mobile touchscreen.tap unwraps landed & mid-air gifts, avoids sticky header/dock, and preserves gift-rain Easter egg", async () => {
    const mobileCtx = await browser.newContext({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = trackErrors(await mobileCtx.newPage());
    await mPage.goto(`http://127.0.0.1:${port}/__fixture/mobile-gifts`);
    await mPage.evaluate(() => {
      localStorage.clear();
      document.documentElement.setAttribute("lang", "pl");
      document.body.style.margin = "0";
      document.body.style.height = "2600px";
      document.body.innerHTML = `
        <header id="m-hdr" class="snow-s" style="position:fixed;top:0;left:0;right:0;height:72px;z-index:100;background:#0f172a;display:flex;align-items:center;justify-content:space-between;padding:0 16px;color:#fff">
          <span>Mobile Header</span>
          <button id="m-wheel" type="button" data-snow-drift-wheel style="width:40px;height:40px">◎</button>
        </header>
        <a id="hidden-under-hdr" class="snow-s" href="#navigated-wrong" style="display:block;margin-top:534px;margin-left:20px;width:340px;height:140px;background:#1e293b;color:#fff">Card Scrolled Under Sticky Header</a>
        <a id="visible-card" class="snow-s" href="#navigated-wrong" style="display:block;margin-top:110px;margin-left:20px;width:340px;height:180px;background:#1e293b;color:#fff">Visible Card In Viewport</a>
        <div class="snow-s" style="margin-top:900px;margin-left:20px;width:340px;height:180px;background:#1e293b">Below Fold Card</div>
        <snow-drift mode="normal" surfaces=".snow-s" snowballs="true" santa="off" controls="radial"></snow-drift>
      `;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await mPage.waitForFunction(() => customElements.get("snow-drift"));
    await mPage.waitForTimeout(80);

    await mPage.evaluate(() => {
      window.scrollTo(0, 500);
      document.querySelector("snow-drift").refresh();
    });
    await mPage.waitForTimeout(60);

    const wheelBtnPt = await mPage.evaluate(() => {
      const r = document.getElementById("m-wheel").getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    await mPage.touchscreen.tap(wheelBtnPt.x, wheelBtnPt.y);

    const santaSecPt = await mPage.evaluate(() => {
      const el = document.querySelector("snow-drift").shadowRoot.querySelector('.sd-sector[data-sector="santa"]');
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    await mPage.touchscreen.tap(santaSecPt.x, santaSecPt.y);

    const dropChipPt = await mPage.evaluate(() => {
      const el = document.querySelector("snow-drift").shadowRoot.querySelector('[data-chip="drop-gifts"]');
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    for (let i = 0; i < 8; i++) {
      await mPage.touchscreen.tap(dropChipPt.x, dropChipPt.y);
    }

    const closePt = await mPage.evaluate(() => {
      const r = document.querySelector("snow-drift").shadowRoot.querySelector(".sd-close-x").getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    await mPage.touchscreen.tap(closePt.x, closePt.y);

    await mPage.evaluate(() => {
      const s = document.querySelector("snow-drift");
      s.clearDrifts();
      window.__landedCoords = [];
      s.addEventListener("snow-drift:gift", (e) => {
        if (e.detail.action === "landed") {
          window.__landedCoords.push({
            x: e.detail.x,
            y: e.detail.y,
            id: e.detail.element ? e.detail.element.id : "floor",
          });
        }
      });
      s.dropGift({ wake: true, count: 6 });
    });

    await mPage.waitForFunction(() => window.__landedCoords.length >= 6, null, { timeout: 14000 });
    const landed = await mPage.evaluate(() => ({
      coords: window.__landedCoords,
      vh: window.innerHeight,
      dockRect: document.querySelector("snow-drift").shadowRoot.querySelector(".sd-dock-wrap").getBoundingClientRect(),
    }));

    for (const g of landed.coords) {
      assert.notEqual(g.id, "hidden-under-hdr", "Gift landed on card occluded behind sticky header");
      assert.ok(g.y > 74 && g.y <= landed.vh - 4, `Gift landed outside visible phone area: y=${g.y}`);
      const inDock =
        g.x >= landed.dockRect.left - 8 &&
        g.x <= landed.dockRect.right + 8 &&
        g.y >= landed.dockRect.top - 8 &&
        g.y <= landed.dockRect.bottom + 8;
      assert.equal(inDock, false, "Gift landed hidden under floating dock pill");
    }

    const targetGift = landed.coords[0];
    await mPage.touchscreen.tap(Math.min(375, targetGift.x + 22), targetGift.y - 10);
    await mPage.waitForTimeout(80);

    const afterTap = await mPage.evaluate(() => {
      const st = document.querySelector("snow-drift").stats;
      return {
        unwrapped: st.giftsUnwrapped,
        snowballs: st.snowballsThrown,
        hash: window.location.hash,
      };
    });
    assert.equal(afterTap.unwrapped, 1);
    assert.equal(afterTap.snowballs, 0);
    assert.notEqual(afterTap.hash, "#navigated-wrong");

    await mPage.evaluate(() => {
      document.querySelector("snow-drift").dropGift({ x: 195, y: 120, count: 1 });
    });
    await mPage.waitForTimeout(60);
    await mPage.touchscreen.tap(195, 138);
    await mPage.waitForTimeout(60);
    assert.equal(await mPage.evaluate(() => document.querySelector("snow-drift").stats.giftsUnwrapped), 2);

    await mobileCtx.close();
  });

  await check("E2E-09", "disconnectedCallback clears userSelect/translate, pointercancel aborts snowball, and reducedMotion defaults to off", async () => {
    const page = trackErrors(await ctx.newPage());
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`http://127.0.0.1:${port}/__fixture/lifecycle`);
    await page.evaluate(() => {
      localStorage.clear();
      document.body.innerHTML = `
        <div id="lc-card" class="lc-s" style="margin:80px;width:300px;height:120px;background:#1e293b">Card</div>
        <snow-drift mode="normal" surfaces=".lc-s" snowballs="true" css-vars="true" renderer="webgl"></snow-drift>
      `;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await page.waitForFunction(() => customElements.get("snow-drift"));
    await page.waitForTimeout(100);

    await page.evaluate(() => {
      const el = document.querySelector("snow-drift");
      el.seedDrifts(0.95);
      el.refresh();
    });

    await page.mouse.move(40, 40);
    await page.mouse.down();
    await page.mouse.move(90, 40);
    const duringDrag = await page.evaluate(() => ({
      userSelect: document.documentElement.style.userSelect,
      cardTranslate: document.getElementById("lc-card").style.getPropertyValue("translate"),
    }));
    assert.equal(duringDrag.userSelect, "none");
    assert.ok(duringDrag.cardTranslate.length > 0);

    await page.evaluate(() => {
      window.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
    });
    const afterCancel = await page.evaluate(() => ({
      userSelect: document.documentElement.style.userSelect,
      thrown: document.querySelector("snow-drift").stats.snowballsThrown,
    }));
    assert.equal(afterCancel.userSelect, "");
    assert.equal(afterCancel.thrown, 0);

    await page.mouse.move(40, 40);
    await page.mouse.down();
    await page.mouse.move(90, 40);
    assert.equal(await page.evaluate(() => document.documentElement.style.userSelect), "none");

    await page.evaluate(() => {
      document.querySelector("snow-drift").remove();
    });
    const afterDisconnect = await page.evaluate(() => ({
      userSelect: document.documentElement.style.userSelect,
      cardTranslate: document.getElementById("lc-card").style.getPropertyValue("translate"),
      snowLoad: document.getElementById("lc-card").style.getPropertyValue("--snow-load"),
    }));
    assert.equal(afterDisconnect.userSelect, "");
    assert.equal(afterDisconnect.cardTranslate, "");
    assert.equal(afterDisconnect.snowLoad, "");
    await page.close();

    const rmPage = trackErrors(await ctx.newPage());
    await rmPage.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await rmPage.setViewportSize({ width: 1280, height: 720 });
    await rmPage.goto(`http://127.0.0.1:${port}/__fixture/reduced-motion`);
    await rmPage.evaluate(() => {
      localStorage.clear();
      document.body.innerHTML = `<snow-drift mode="normal"></snow-drift>`;
      const s = document.createElement("script");
      s.src = "/dist/snow-drift.min.js";
      document.body.appendChild(s);
    });
    await rmPage.waitForFunction(() => customElements.get("snow-drift"));
    await rmPage.waitForTimeout(80);
    const rmState = await rmPage.evaluate(() => {
      const el = document.querySelector("snow-drift");
      return { mode: el.mode, active: el.active };
    });
    assert.equal(rmState.mode, "off");
    assert.equal(rmState.active, false);
    await rmPage.close();
  });

  await check(
    "E2E-10",
    "Rudolph defrost radial chip (plow & mole tunnel) melts/burrows buried snow & collapses behind Santa",
    async () => {
      const page = trackErrors(await ctx.newPage());
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`http://127.0.0.1:${port}/__fixture/rudolph-defrost`);
      await page.evaluate(() => {
        localStorage.clear();
        document.documentElement.lang = "pl";
        document.body.innerHTML = `<snow-drift mode="blizzard" controls="radial" lang="pl" bury="always" max-floor-height="100vh" santa="on" santa-gifts="normal" birds></snow-drift>`;
        const s = document.createElement("script");
        s.src = "/dist/snow-drift.min.js";
        document.body.appendChild(s);
      });
      await page.waitForFunction(() => customElements.get("snow-drift"));
      await page.waitForTimeout(100);

      // 1. Open radial menu -> Santa sector -> cycle Rudolph defrost chip (off -> plow -> tunnel -> off)
      await page.evaluate(() => document.querySelector("snow-drift").openMenu());
      await page.waitForTimeout(80);
      await page.evaluate(() => {
        const sr = document.querySelector("snow-drift").shadowRoot;
        sr.querySelector('[data-sector="santa"]').dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await page.waitForTimeout(60);

      const readChip = () =>
        page.evaluate(() => {
          const el = document.querySelector("snow-drift");
          const btn = el.shadowRoot.querySelector('[data-chip="santa-defrost"]');
          return {
            attr: el.getAttribute("santa-defrost"),
            text: btn ? btn.textContent : null,
            pressed: btn ? btn.getAttribute("aria-pressed") : null,
            flying: el.santaFlying,
          };
        });

      const clickDefrost = () =>
        page.evaluate(() => {
          const btn = document
            .querySelector("snow-drift")
            .shadowRoot.querySelector('[data-chip="santa-defrost"]');
          btn.click();
        });

      const s0 = await readChip();
      assert.equal(s0.text, "Rudolf: wył.");
      assert.equal(s0.pressed, "false");

      await clickDefrost();
      const s1 = await readChip();
      assert.equal(s1.attr, "plow");
      assert.equal(s1.text, "Rudolf: pług 🔥");
      assert.equal(s1.pressed, "true");
      assert.equal(s1.flying, true, "Enabling Rudolph plow launches Santa automatically");

      await clickDefrost();
      const s2 = await readChip();
      assert.equal(s2.attr, "tunnel");
      assert.equal(s2.text, "Rudolf: tunel (kret)");
      assert.equal(s2.pressed, "true");

      await clickDefrost();
      const s3 = await readChip();
      assert.equal(s3.attr, "off");
      assert.equal(s3.text, "Rudolf: wył.");
      assert.equal(s3.pressed, "false");

      await page.evaluate(() => document.querySelector("snow-drift").closeMenu());

      // 2. Bury viewport completely (660px snowbank via persist snapshot) and verify mole tunnel
      //    cuts a clear bore with snow overhead, then collapses back shut behind Santa!
      const mountBuried = async (defrostMode) => {
        await page.evaluate((mode) => {
          const bins = new Array(257).fill(660);
          sessionStorage.setItem(
            "snow-drift-persist-v2",
            JSON.stringify({ ts: Date.now(), w: 1280, mode: "blizzard", bins, flakes: [] })
          );
          document.body.innerHTML = `<snow-drift mode="blizzard" bury="always" max-floor-height="100vh" persist santa="off" santa-defrost="${mode}"></snow-drift>`;
        }, defrostMode);
        await page.waitForTimeout(100);
      };

      await mountBuried("tunnel");
      const tunnelCheck = await page.evaluate(async () => {
        const el = document.querySelector("snow-drift");
        const canvas = el.shadowRoot.querySelector('canvas[part="canvas"]');
        const ctx2d = canvas.getContext("2d");
        const dpr = canvas.width / 1280;
        const alphaAt = (x, y) =>
          ctx2d.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data[3];
        const minBandAlpha = (x, yStart, yEnd) => {
          let minA = 255;
          for (let y = yStart; y <= yEnd; y += 4) {
            const a = alphaAt(x, y);
            if (a < minA) minA = a;
          }
          return minA;
        };

        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const beforeMidAlpha = minBandAlpha(520, 310, 410);

        el.flySanta({
          wake: true,
          defrost: "tunnel",
          direction: "right",
          altitude: 360,
          speed: 5,
          reindeer: 4,
          elves: 2,
          gifts: "off",
        });

        let sawClearTunnel = false;
        let sawOverheadSnow = false;
        let sawCollapsedAfter = false;
        for (let f = 0; f < 240; f++) {
          await new Promise((r) => requestAnimationFrame(r));
          const bandMin = minBandAlpha(520, 300, 420);
          const topA = alphaAt(520, 120);
          if (!sawClearTunnel && bandMin < 60 && topA > 180) {
            sawClearTunnel = true;
            sawOverheadSnow = true;
          } else if (sawClearTunnel && bandMin > 160) {
            sawCollapsedAfter = true;
            break;
          }
        }
        return { beforeMidAlpha, sawClearTunnel, sawOverheadSnow, sawCollapsedAfter };
      });
      assert.ok(tunnelCheck.beforeMidAlpha > 180, `Expected buried snow before tunnel, got alpha=${tunnelCheck.beforeMidAlpha}`);
      assert.equal(tunnelCheck.sawClearTunnel, true, "Mole tunnel cut a clear window through buried snow");
      assert.equal(tunnelCheck.sawOverheadSnow, true, "Snow ceiling remained intact above the mole tunnel while Santa passed");
      assert.equal(tunnelCheck.sawCollapsedAfter, true, "Mole tunnel roof collapsed shut behind Santa");

      // 3. Verify Thermal Plow melts snow all the way from the top down!
      await mountBuried("plow");
      const plowCheck = await page.evaluate(async () => {
        const el = document.querySelector("snow-drift");
        el.flySanta({
          wake: true,
          defrost: "plow",
          direction: "right",
          altitude: 420,
          speed: 8,
          reindeer: 3,
          elves: 1,
          gifts: "off",
        });
        const canvas = el.shadowRoot.querySelector('canvas[part="canvas"]');
        const ctx2d = canvas.getContext("2d");
        const dpr = canvas.width / 1280;
        let minClearedSkyAlpha = 255;
        for (let f = 0; f < 100; f++) {
          await new Promise((r) => requestAnimationFrame(r));
          for (let y = 160; y <= 260; y += 20) {
            const a = ctx2d.getImageData(Math.round(640 * dpr), Math.round(y * dpr), 1, 1).data[3];
            if (a < minClearedSkyAlpha) minClearedSkyAlpha = a;
          }
          if (minClearedSkyAlpha < 40) break;
        }
        return { clearedSkyAlpha: minClearedSkyAlpha };
      });
      assert.ok(
        plowCheck.clearedSkyAlpha < 90,
        `Expected plow mode to melt snow above Santa's altitude, got alpha=${plowCheck.clearedSkyAlpha}`
      );

      // 4. Verify gifts get buried by rising snow instead of floating up on top of the snowbank!
      const burialCheck = await page.evaluate(async () => {
        document.body.innerHTML = "";
        const bins = new Array(257).fill(60);
        sessionStorage.setItem(
          "snow-drift-persist-v2",
          JSON.stringify({ ts: Date.now(), w: 1280, mode: "blizzard", bins, flakes: [] })
        );
        document.body.innerHTML = `<snow-drift mode="blizzard" bury="always" max-floor-height="100vh" interactive="false" persist santa="off"></snow-drift>`;
        await new Promise((r) => setTimeout(r, 90));
        const el = document.querySelector("snow-drift");
        let landedX = null;
        let landedY = null;
        el.addEventListener("snow-drift:gift", (e) => {
          if (e.detail.action === "landed") {
            landedX = e.detail.x;
            landedY = e.detail.y;
          }
        });
        el.dropGift({ wake: true, x: 640, y: 610, count: 1 });
        for (let f = 0; f < 90 && landedY === null; f++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        const canvas = el.shadowRoot.querySelector('canvas[part="canvas"]');
        const ctx2d = canvas.getContext("2d");
        const dpr = canvas.width / 1280;
        const sampleRedness = (cx, cy) => {
          let maxChroma = 0;
          for (let dx = -16; dx <= 16; dx += 4) {
            for (let dy = -22; dy <= 0; dy += 4) {
              const p = ctx2d.getImageData(
                Math.round((cx + dx) * dpr),
                Math.round((cy + dy) * dpr),
                1,
                1
              ).data;
              if (p[3] > 120) {
                const chroma = Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
                if (chroma > maxChroma) maxChroma = chroma;
              }
            }
          }
          return maxChroma;
        };
        const chromaExposed = landedX !== null ? sampleRedness(landedX, landedY) : 0;
        const snowPx = ctx2d.getImageData(Math.round(320 * dpr), Math.round(700 * dpr), 1, 1).data;
        const snowBaselineChroma = Math.max(snowPx[0], snowPx[1], snowPx[2]) - Math.min(snowPx[0], snowPx[1], snowPx[2]);
        return { landedX, landedY, chromaExposed, snowBaselineChroma };
      });
      assert.ok(burialCheck.landedY !== null && burialCheck.landedY > 640, `Expected gift to land near y=660, got ${burialCheck.landedY}`);
      assert.ok(
        burialCheck.chromaExposed > 95,
        `Expected vivid exposed gift right after landing, got chroma=${burialCheck.chromaExposed}`
      );

      // Drag-throw snowballs straight onto bottomBins at landedX to pile fresh snow ON TOP of the gift!
      await page.evaluate(() => document.querySelector("snow-drift").setAttribute("snowballs", "true"));
      for (let b = 0; b < 8; b++) {
        await page.mouse.move(Math.max(80, burialCheck.landedX - 80), 540);
        await page.mouse.down();
        await page.mouse.move(burialCheck.landedX, Math.min(712, burialCheck.landedY + 16), { steps: 3 });
        await page.mouse.up();
        await page.waitForTimeout(140);
      }
      // Wait for snowballs to land and bury the gift (frame-count loop so CI speed never races!)
      const afterBurial = await page.evaluate(async ({ lx, ly }) => {
        const el = document.querySelector("snow-drift");
        const canvas = el.shadowRoot.querySelector('canvas[part="canvas"]');
        const ctx2d = canvas.getContext("2d");
        const dpr = canvas.width / 1280;
        const scan = () => {
          let maxChroma = 0;
          for (let dx = -16; dx <= 16; dx += 4) {
            for (let dy = -60; dy <= 0; dy += 4) {
              const p = ctx2d.getImageData(
                Math.round((lx + dx) * dpr),
                Math.round((ly + dy) * dpr),
                1,
                1
              ).data;
              if (p[3] > 120) {
                const chroma = Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
                if (chroma > maxChroma) maxChroma = chroma;
              }
            }
          }
          return maxChroma;
        };
        let maxChroma = 255;
        for (let f = 0; f < 220; f++) {
          await new Promise((r) => requestAnimationFrame(r));
          maxChroma = scan();
          if (maxChroma < 95) break;
        }
        return { maxChroma };
      }, { lx: burialCheck.landedX, ly: burialCheck.landedY });
      assert.ok(
        afterBurial.maxChroma < 95,
        `Expected gift to be buried under snow instead of floating up, got chroma=${afterBurial.maxChroma}`
      );
      // Clicking where the gift was buried must NOT unwrap it while hidden under snow!
      await page.mouse.click(burialCheck.landedX, burialCheck.landedY - 8);
      await page.waitForTimeout(60);
      const unwrappedAfterClick = await page.evaluate(
        () => document.querySelector("snow-drift").stats.giftsUnwrapped
      );
      assert.equal(unwrappedAfterClick, 0, "Buried gift cannot be accidentally unwrapped while hidden under snow");

      await page.close();
    }
  );
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}

const failed = results.filter((r) => !r.pass);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} E2E verification suites passed.`);
if (failed.length > 0) process.exit(1);
