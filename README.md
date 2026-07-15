# PageRescue — Dead Page Recovery

PageRescue is a Chrome Manifest V3 extension that detects inaccessible top-level webpages and presents safe recovery options:

- Automatic recovery for network errors, HTTP 404, 410, and 451 responses.
- Optional automatic recovery for HTTP 500–599 server errors.
- Explicit, on-demand Wayback Machine availability checks.
- Search by page name, exact URL, or within the original domain.
- Retry, go back, and domain-home actions.
- Context-menu recovery for pages and links.
- Optional bookmark repair with runtime permission and confirmation.
- Optional local rescue history, disabled by default.
- No telemetry, advertising, accounts, remote code, or developer backend.

## Install locally

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Select the `dead-page-rescue` directory.
5. Open a deliberately missing URL, such as a known 404 page, to test automatic recovery.

## Validate

Requires Node.js 20 or newer.

```bash
npm test
npm run validate
```

## Package for the Chrome Web Store

Upload `page-rescue-web-store-v1.0.0.zip`, included beside the source package in the delivered artifacts. The ZIP contains only runtime files and has `manifest.json` at its root.

Before submission:

1. Replace the placeholder contact section in `privacy/privacy.html` and `PRIVACY_POLICY.md`.
2. Publish the privacy policy at a public HTTPS URL.
3. Replace any placeholder publisher details in `STORE_LISTING.md`.
4. Test the unpacked extension in the current stable Chrome release.
5. Complete the Chrome Web Store privacy disclosures accurately.
6. Enable two-step verification on the publisher Google account.

## Technical design

- `webNavigation.onErrorOccurred` detects failed main-frame navigation.
- `webRequest.onHeadersReceived` observes main-frame HTTP status codes without blocking or modifying requests.
- Rescue records are stored in `chrome.storage.session` using random tokens and expire after two hours.
- Settings use `chrome.storage.sync`.
- Optional history uses `chrome.storage.local` and never syncs.
- Bookmark access is declared under `optional_permissions` and requested only after a user gesture.
- Wayback lookups are made only after a user gesture and use `https://archive.org/wayback/available`.

## Known boundaries

- Soft 404 pages that return HTTP 200 are not automatically detected, avoiding unreliable body-text heuristics and false positives.
- Chrome internal pages, local files, browser error pages not associated with HTTP/HTTPS, and extension pages are not supported.
- An extension can be technically valid and still require changes after Chrome Web Store human or automated review. Store acceptance cannot be guaranteed by source code alone.

## License

MIT. See `LICENSE`.
