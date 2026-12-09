# Cloudflare Worker + D1 Winter Almanac Counter

Optional, cookie-free, 100% first-party telemetry endpoint for `<snow-drift telemetry-endpoint="/api/winter-almanac">` using **Cloudflare Workers + D1 SQLite**.

- **Zero PII & Zero Cookies:** Stores only aggregate integer counters per hostname and UTC date (`flakes_landed`, `gifts_dropped`, `gifts_unwrapped`, `snowballs_thrown`, `santa_hits`, `santa_flights`, `birds_spooked`, `avalanches`, `icicles_shattered`, `wheel_opens`, `pageviews`, `active_seconds`).
- **AdBlock-Resilient:** Served on a first-party zone route (`/api/winter-almanac`) via `navigator.sendBeacon()`.
- **End-of-Winter Summary Ready:** `GET /api/winter-almanac` returns live totals, exact `per_pageview` averages, and a chronological daily breakdown (`almanac_daily`).

## HTML Usage

```html
<snow-drift
  surfaces=".card, .avatar"
  mode="light"
  telemetry-endpoint="/api/winter-almanac"
  telemetry-gtag="true"
></snow-drift>
```
