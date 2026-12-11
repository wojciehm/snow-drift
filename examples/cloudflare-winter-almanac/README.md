# Cloudflare Worker + D1 Winter Almanac Counter

Cookie-free first-party counter endpoint for `<snow-drift telemetry-endpoint="/api/winter-almanac">`, built on Cloudflare Workers and D1 SQLite.

- Stores only aggregate daily integers per hostname (`flakes_landed`, `gifts_dropped`, `gifts_unwrapped`, `snowballs_thrown`, `santa_hits`, `santa_flights`, `birds_spooked`, `avalanches`, `icicles_shattered`, `wheel_opens`, `pageviews`, `active_seconds`), with no cookies or personal identifiers.
- Runs on your own domain route (`/api/winter-almanac`) and receives `navigator.sendBeacon()` payloads on page hide.
- `GET /api/winter-almanac` returns live totals, `per_pageview` averages, and a daily `almanac_daily` array for end-of-winter recaps.

## HTML Usage

```html
<snow-drift
  surfaces=".card, .avatar"
  mode="light"
  telemetry-endpoint="/api/winter-almanac"
  telemetry-gtag="true"
></snow-drift>
```
