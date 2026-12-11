/**
 * Cloudflare Worker + D1 anonymous Winter Almanac counter for @wojcieh/snow-drift.
 * - POST /api/winter-almanac : ingests navigator.sendBeacon() session deltas into D1
 * - GET  /api/winter-almanac : returns totals, per-pageview averages, and daily history
 * Zero cookies, zero stored IP addresses, 100% GDPR/TTDSG cookie-free.
 */

const ALLOWED_ORIGINS = new Set([
  "https://www.wojcieh.net",
  "https://wojcieh.net",
  "https://dev.wojcieh.net",
  "https://www.marusiak.pl",
  "https://marusiak.pl",
  "https://dev.marusiak.pl",
  "https://adwokat.marusiak.pl",
  "https://dev.adwokat.marusiak.pl",
  "https://wojciehm.github.io",
]);
const ALLOWED_SITES = new Set([...ALLOWED_ORIGINS].map((o) => new URL(o).hostname));

const WINDOW_MS = 60_000;
const MAX_BEACONS_PER_MIN = 35;
const MAX_RATE_BUCKETS = 1500;
const rateBuckets = new Map();
let lastPruneAt = 0;

function isRateLimited(ip) {
  if (!ip) return false;
  const now = Date.now();
  const prev = rateBuckets.get(ip) || [];
  const recent = prev.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_BEACONS_PER_MIN) {
    rateBuckets.delete(ip);
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.delete(ip);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    if (now - lastPruneAt >= 15_000) {
      lastPruneAt = now;
      for (const [k, ts] of rateBuckets.entries()) {
        const valid = ts.filter((t) => now - t < WINDOW_MS);
        if (valid.length === 0) rateBuckets.delete(k);
        else rateBuckets.set(k, valid);
      }
    }
    while (rateBuckets.size > MAX_RATE_BUCKETS) {
      rateBuckets.delete(rateBuckets.keys().next().value);
    }
  }
  return false;
}

function clampInt(val, max) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
}

function corsHeaders(origin) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

async function readBodyLimited(request, maxBytes) {
  const rawLen = request.headers.get("Content-Length");
  if (rawLen !== null) {
    const cl = Number(rawLen);
    if (!Number.isFinite(cl) || cl < 0 || cl > maxBytes) return null;
  }
  if (request.body && typeof request.body.getReader === "function") {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return new TextDecoder().decode(merged);
  }
  const text = await request.text();
  return new TextEncoder().encode(text).byteLength <= maxBytes ? text : null;
}

function round2(num) {
  return Math.round(num * 100) / 100;
}

function enrichRow(row) {
  const pv = Math.max(1, Number(row.pageviews) || 0);
  const av = Math.max(1, Number(row.active_views) || 0);
  return {
    ...row,
    per_pageview: {
      flakes_landed: round2((Number(row.flakes_landed) || 0) / pv),
      gifts_dropped: round2((Number(row.gifts_dropped) || 0) / pv),
      gifts_unwrapped: round2((Number(row.gifts_unwrapped) || 0) / pv),
      snowballs_thrown: round2((Number(row.snowballs_thrown) || 0) / pv),
      santa_hits: round2((Number(row.santa_hits) || 0) / pv),
      santa_flights: round2((Number(row.santa_flights) || 0) / pv),
      birds_spooked: round2((Number(row.birds_spooked) || 0) / pv),
      avalanches: round2((Number(row.avalanches) || 0) / pv),
      icicles_shattered: round2((Number(row.icicles_shattered) || 0) / pv),
      active_seconds: round2((Number(row.active_seconds) || 0) / pv),
    },
    per_active_view: {
      flakes_landed: round2((Number(row.flakes_landed) || 0) / av),
      gifts_unwrapped: round2((Number(row.gifts_unwrapped) || 0) / av),
      active_seconds: round2((Number(row.active_seconds) || 0) / av),
    },
  };
}

const UPSERT_TOTALS_SQL = `
INSERT INTO almanac_totals (
  site, pageviews, active_views, active_seconds, flakes_landed,
  gifts_dropped, gifts_unwrapped, snowballs_thrown, santa_hits,
  santa_flights, birds_spooked, avalanches, icicles_shattered, wheel_opens, updated_at
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
ON CONFLICT(site) DO UPDATE SET
  pageviews = pageviews + excluded.pageviews,
  active_views = active_views + excluded.active_views,
  active_seconds = active_seconds + excluded.active_seconds,
  flakes_landed = flakes_landed + excluded.flakes_landed,
  gifts_dropped = gifts_dropped + excluded.gifts_dropped,
  gifts_unwrapped = gifts_unwrapped + excluded.gifts_unwrapped,
  snowballs_thrown = snowballs_thrown + excluded.snowballs_thrown,
  santa_hits = santa_hits + excluded.santa_hits,
  santa_flights = santa_flights + excluded.santa_flights,
  birds_spooked = birds_spooked + excluded.birds_spooked,
  avalanches = avalanches + excluded.avalanches,
  icicles_shattered = icicles_shattered + excluded.icicles_shattered,
  wheel_opens = wheel_opens + excluded.wheel_opens,
  updated_at = excluded.updated_at;
`;

const UPSERT_DAILY_SQL = `
INSERT INTO almanac_daily (
  site, day, pageviews, active_views, active_seconds, flakes_landed,
  gifts_dropped, gifts_unwrapped, snowballs_thrown, santa_hits,
  santa_flights, birds_spooked, avalanches, icicles_shattered, wheel_opens
) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
ON CONFLICT(site, day) DO UPDATE SET
  pageviews = pageviews + excluded.pageviews,
  active_views = active_views + excluded.active_views,
  active_seconds = active_seconds + excluded.active_seconds,
  flakes_landed = flakes_landed + excluded.flakes_landed,
  gifts_dropped = gifts_dropped + excluded.gifts_dropped,
  gifts_unwrapped = gifts_unwrapped + excluded.gifts_unwrapped,
  snowballs_thrown = snowballs_thrown + excluded.snowballs_thrown,
  santa_hits = santa_hits + excluded.santa_hits,
  santa_flights = santa_flights + excluded.santa_flights,
  birds_spooked = birds_spooked + excluded.birds_spooked,
  avalanches = avalanches + excluded.avalanches,
  icicles_shattered = icicles_shattered + excluded.icicles_shattered,
  wheel_opens = wheel_opens + excluded.wheel_opens;
`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const baseCors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: baseCors });
    }

    if (url.pathname !== "/api/winter-almanac") {
      return Response.json(
        { ok: false, error: "Not found" },
        { status: 404, headers: baseCors }
      );
    }

    if (request.method === "POST") {
      if (!origin || !ALLOWED_ORIGINS.has(origin)) {
        return Response.json(
          { ok: false, error: "Forbidden origin" },
          { status: 403, headers: baseCors }
        );
      }

      const ip = request.headers.get("CF-Connecting-IP") || "";
      if (isRateLimited(ip)) {
        return Response.json(
          { ok: false, error: "Rate limit exceeded" },
          { status: 429, headers: baseCors }
        );
      }

      const rawText = await readBodyLimited(request, 4096);
      if (rawText === null) {
        return Response.json(
          { ok: false, error: "Payload too large" },
          { status: 413, headers: baseCors }
        );
      }

      let body;
      try {
        body = JSON.parse(rawText);
      } catch {
        return Response.json(
          { ok: false, error: "Invalid JSON" },
          { status: 400, headers: baseCors }
        );
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return Response.json(
          { ok: false, error: "Invalid JSON" },
          { status: 400, headers: baseCors }
        );
      }

      const site = new URL(origin).hostname;

      const d = {
        pageviews: clampInt(body.pageviews, 1),
        activeViews: clampInt(body.activeViews, 1),
        activeSeconds: clampInt(body.activeSeconds, 7200),
        flakesLanded: clampInt(body.flakesLanded, 250000),
        giftsDropped: clampInt(body.giftsDropped, 500),
        giftsUnwrapped: clampInt(body.giftsUnwrapped, 500),
        snowballsThrown: clampInt(body.snowballsThrown, 500),
        santaHits: clampInt(body.santaHits, 200),
        santaFlights: clampInt(body.santaFlights, 300),
        birdsSpooked: clampInt(body.birdsSpooked, 500),
        avalanches: clampInt(body.avalanches, 500),
        iciclesShattered: clampInt(body.iciclesShattered, 1000),
        wheelOpens: clampInt(body.wheelOpens, 200),
      };

      const sum =
        d.pageviews +
        d.activeViews +
        d.activeSeconds +
        d.flakesLanded +
        d.giftsDropped +
        d.giftsUnwrapped +
        d.snowballsThrown +
        d.santaHits +
        d.santaFlights +
        d.birdsSpooked +
        d.avalanches +
        d.iciclesShattered +
        d.wheelOpens;

      if (sum === 0) {
        return new Response(null, { status: 204, headers: baseCors });
      }

      const nowIso = new Date().toISOString();
      const day = nowIso.slice(0, 10);

      const writePromise = env.DB.batch([
        env.DB.prepare(UPSERT_TOTALS_SQL).bind(
          site,
          d.pageviews,
          d.activeViews,
          d.activeSeconds,
          d.flakesLanded,
          d.giftsDropped,
          d.giftsUnwrapped,
          d.snowballsThrown,
          d.santaHits,
          d.santaFlights,
          d.birdsSpooked,
          d.avalanches,
          d.iciclesShattered,
          d.wheelOpens,
          nowIso
        ),
        env.DB.prepare(UPSERT_DAILY_SQL).bind(
          site,
          day,
          d.pageviews,
          d.activeViews,
          d.activeSeconds,
          d.flakesLanded,
          d.giftsDropped,
          d.giftsUnwrapped,
          d.snowballsThrown,
          d.santaHits,
          d.santaFlights,
          d.birdsSpooked,
          d.avalanches,
          d.iciclesShattered,
          d.wheelOpens
        ),
      ]).catch((err) => {
        console.error(
          JSON.stringify({
            event: "almanac_d1_error",
            site,
            error: String(err && err.message ? err.message : err),
          })
        );
      });

      ctx.waitUntil(writePromise);
      console.log(
        JSON.stringify({
          event: "almanac_ingest",
          site,
          flakesLanded: d.flakesLanded,
          giftsUnwrapped: d.giftsUnwrapped,
          snowballsThrown: d.snowballsThrown,
        })
      );

      return new Response(null, { status: 204, headers: baseCors });
    }

    if (request.method === "GET") {
      const filterSite = (url.searchParams.get("site") || "").trim().toLowerCase();
      if (filterSite && !ALLOWED_SITES.has(filterSite)) {
        return Response.json(
          { ok: false, error: "Invalid site" },
          { status: 400, headers: baseCors }
        );
      }

      const cache = typeof caches !== "undefined" && caches ? caches.default : null;
      const canonicalUrl = `${url.origin}/api/winter-almanac${
        filterSite ? `?site=${encodeURIComponent(filterSite)}` : ""
      }`;
      const cacheKey = new Request(canonicalUrl, { method: "GET" });
      if (cache) {
        const cached = await cache.match(cacheKey);
        if (cached) {
          const h = new Headers(cached.headers);
          h.delete("Access-Control-Allow-Origin");
          for (const [k, v] of Object.entries(baseCors)) h.set(k, v);
          return new Response(cached.body, { status: cached.status, headers: h });
        }
      }

      const totalsQuery = filterSite
        ? env.DB.prepare("SELECT * FROM almanac_totals WHERE site = ?1 ORDER BY pageviews DESC").bind(
            filterSite
          )
        : env.DB.prepare("SELECT * FROM almanac_totals ORDER BY pageviews DESC");
      const dailyQuery = filterSite
        ? env.DB.prepare(
            "SELECT * FROM almanac_daily WHERE site = ?1 ORDER BY day DESC LIMIT 120"
          ).bind(filterSite)
        : env.DB.prepare(
            "SELECT * FROM almanac_daily ORDER BY day DESC, site ASC LIMIT 240"
          );

      let totalsRes;
      let dailyRes;
      try {
        [totalsRes, dailyRes] = await env.DB.batch([totalsQuery, dailyQuery]);
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "almanac_d1_read_error",
            site: filterSite || "all",
            error: String(err && err.message ? err.message : err),
          })
        );
        return Response.json(
          { ok: false, error: "Database unavailable" },
          { status: 503, headers: baseCors }
        );
      }
      const rows = totalsRes.results || [];

      const combinedRaw = {
        pageviews: 0,
        active_views: 0,
        active_seconds: 0,
        flakes_landed: 0,
        gifts_dropped: 0,
        gifts_unwrapped: 0,
        snowballs_thrown: 0,
        santa_hits: 0,
        santa_flights: 0,
        birds_spooked: 0,
        avalanches: 0,
        icicles_shattered: 0,
        wheel_opens: 0,
      };
      for (const r of rows) {
        for (const k of Object.keys(combinedRaw)) {
          combinedRaw[k] += Number(r[k]) || 0;
        }
      }

      const responseData = {
        season: "Winter 2026/2027",
        generated_at: new Date().toISOString(),
        combined: enrichRow(combinedRaw),
        sites: rows.map(enrichRow),
        daily: dailyRes.results || [],
      };

      const resp = Response.json(responseData, {
        status: 200,
        headers: {
          ...baseCors,
          "Cache-Control": "public, max-age=15, s-maxage=15",
        },
      });
      if (cache) ctx.waitUntil(cache.put(cacheKey, resp.clone()));
      return resp;
    }

    return Response.json(
      { ok: false, error: "Method not allowed" },
      { status: 405, headers: baseCors }
    );
  },
};
