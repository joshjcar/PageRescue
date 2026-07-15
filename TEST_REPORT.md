# PageRescue 1.0.0 Test Report

**Test date:** July 15, 2026  
**Browser smoke test:** Chromium 144.0.7559.96 on Debian 13

## Automated tests

Command:

```bash
npm test
```

Result: **10 of 10 tests passed**.

Coverage includes:

- HTTP/HTTPS URL validation and credential removal.
- External lookup fragment removal.
- Local IPv4 and IPv6 detection.
- Excluded-domain matching.
- Settings sanitization.
- Conservative HTTP and network-error activation rules.
- Search and Wayback URL construction.
- Archive response domain validation.
- Service-worker event registration.
- Automatic rescue for HTTP 404 and DNS failures.
- Non-activation for HTTP 503 by default, POST responses, and offline state.

## Package validation

Command:

```bash
npm run validate
```

Result: **passed**.

Validation checks include:

- Manifest V3 and required runtime files.
- Optional rather than mandatory bookmark permission.
- JavaScript syntax for every JS/MJS file.
- No remote scripts.
- No `eval` or dynamic `Function` construction.
- No inline JavaScript event handlers.

## Live browser smoke test

A local server returned an actual HTTP 404 response at a test hostname. Chromium loaded the unpacked extension, navigated to the missing URL, and PageRescue automatically replaced the failed navigation with:

```text
chrome-extension://<extension-id>/pages/rescue.html?token=<session-token>
```

The rendered recovery page showed the original URL and **404 — Page not found** state. No extension load errors or uncaught service-worker errors appeared in the Chromium log.

## Remaining publisher checks

The publisher should still perform a final interactive test in the exact stable Google Chrome build and operating systems targeted for release, especially the permission prompt, bookmark replacement confirmation, and Chrome Web Store listing flow.
