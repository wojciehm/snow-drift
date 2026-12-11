# Security Policy

## Supported Versions

Security fixes land on the latest `2.x` release from `main`:

| Version | Supported |
| :--- | :---: |
| `2.1.x` (latest) | ✅ |
| `< 2.1.0` | ❌ *(upgrade to `>= 2.1.1`)* |

## Design Notes

- `0` runtime npm dependencies and `0` outbound network calls unless the page author configures `telemetry-endpoint`.
- Internal controls and `<canvas>` elements live inside Shadow DOM. User-provided CSS selectors (`surfaces`, `text-surfaces`, `toggle-selector`, `light-sources`, `chimneys`) wrap `querySelectorAll` in `try/catch`, and UI labels write via `textContent` rather than raw HTML.
- npm releases publish from GitHub Actions with OpenID Connect (OIDC) provenance instead of long-lived npm tokens, and CI verifies that committed `dist/` files match a clean build from `src/`.

## Reporting a Vulnerability

Do not post security vulnerabilities (such as DOM XSS, Shadow DOM escapes, or prototype pollution) in public issues.

Submit a report through [GitHub Private Vulnerability Reporting](https://github.com/wojciehm/snow-drift/security/advisories/new). You will get an initial reply within 7 days.
