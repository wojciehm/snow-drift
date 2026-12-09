# Security Policy

## Supported Versions

Security fixes are applied to the latest `2.x` release on the `main` branch:

| Version | Supported |
| :--- | :---: |
| `2.0.x` (latest release) | ✅ |
| `< 2.0.0` | ❌ *(upgrade to `>= 2.0.8` recommended)* |

## Security Architecture

- **Zero Runtime Supply-Chain Surface:** `@wojcieh/snow-drift` has `0` runtime npm dependencies and makes `0` external network requests at runtime.
- **Shadow DOM Encapsulation & Safe Selectors:** Internal UI and `<canvas>` layers are isolated inside Shadow DOM, user-supplied CSS selectors (`surfaces`, `text-surfaces`, `toggle-selector`, `light-sources`, `chimneys`) are guarded against invalid selector exceptions, and attribute values are rendered via `textContent` rather than unsanitized HTML injection.
- **OIDC Provenance Publishing:** Official npm releases are published via GitHub Actions OpenID Connect (OIDC) provenance without long-lived npm tokens.

## Reporting a Vulnerability

Please **do not** report security vulnerabilities (such as DOM XSS, Shadow DOM breakout, or prototype pollution vectors) in public GitHub issues.

Instead, use **[GitHub Private Vulnerability Reporting](https://github.com/wojciehm/snow-drift/security/advisories/new)** on this repository to submit a confidential report directly to the maintainer. You can expect an initial response within 7 days.
