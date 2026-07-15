# Chrome Web Store listing copy

## Name

PageRescue — Dead Page Recovery

## Summary

Recover failed and missing webpages with archives, replacement searches, retries, and optional bookmark repair.

## Category

Productivity

## Detailed description

A dead link should not end your search.

PageRescue detects failed webpage navigations and gives you a focused recovery screen instead of leaving you at a dead end. It can help when a domain no longer resolves, a server refuses the connection, a page returns 404 or 410, or content has moved to a new address.

### Recovery tools

- Retry the original page.
- Open the website's home page.
- Check the Internet Archive for an available snapshot.
- Browse the complete Wayback Machine capture timeline.
- Search by page name, within the original website, or using the exact old URL.
- Rescue any page or link from Chrome's context menu.
- Replace bookmarks that exactly match a broken URL.

### Privacy by design

- No analytics or advertising.
- No account or developer-operated backend.
- No remote executable code.
- Archive checks and searches happen only after you select them.
- Bookmark permission is optional and requested only when you use bookmark repair.
- Rescue history is disabled by default and, when enabled, is stored only in the current Chrome profile.

PageRescue deliberately does not guess at “soft 404” pages that return HTTP 200, because doing so would require reading page content and could produce false positives.

## Permission justifications

### activeTab
Used when the user opens the extension popup and chooses to rescue the current page.

### contextMenus
Adds “Rescue this page” and “Rescue this link” actions.

### storage
Stores settings, short-lived rescue sessions, and optional local rescue history.

### webNavigation
Detects top-level network navigation failures, such as DNS failures and connection timeouts.

### webRequest and host access
Observes the URL and status code of top-level HTTP and HTTPS navigations so the extension can identify 404, 410, 451, and optionally 500–599 responses. PageRescue does not block, alter, or inspect response bodies.

### bookmarks — optional
Requested only after the user selects bookmark repair. Finds exact URL matches and changes them only after explicit confirmation.

## Privacy disclosure notes for the developer dashboard

- Do not claim the extension never handles browsing data: it necessarily processes failed-page URLs locally.
- State that URLs are not collected by or transmitted to the publisher.
- Disclose that a failed URL is sent to the Internet Archive only after the user presses the archive-check button.
- Disclose that search queries are sent to the chosen search provider only after the user selects a search action.
- State that optional bookmark data is used solely for the user-initiated bookmark-repair feature.

## Support URL

Publisher must supply a public support page or email.

## Privacy policy URL

Publisher must host `PRIVACY_POLICY.md` or equivalent at a public HTTPS URL.
