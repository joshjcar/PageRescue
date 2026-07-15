# PageRescue Privacy Policy

**Effective date:** July 15, 2026

PageRescue is designed to recover inaccessible webpages without analytics, advertising, accounts, or developer-operated servers.

## Information processed

To detect a failed top-level navigation, PageRescue processes the page URL, the network error code, or the HTTP response status. It may also use the tab title when Chrome makes it available. The extension does not read webpage body text, passwords, form entries, cookies, or browsing activity unrelated to failed pages.

## Storage

Settings are stored with Chrome's extension storage. Short-lived rescue-session records are stored in session storage and expire automatically. Rescue history is disabled by default. When enabled, up to 50 failed URLs are stored locally in the current Chrome profile and are not synchronized.

## Internet Archive

PageRescue does not automatically contact the Internet Archive. When the user selects **Check the Wayback Machine**, the failed URL is sent directly from the extension to the Internet Archive's availability API. The Internet Archive's own terms and privacy practices apply.

## Search engines and external links

Search queries are not sent automatically. When the user selects a search or archive link, Chrome opens the chosen third-party website. That site's own privacy practices apply.

## Bookmarks

Bookmark access is optional and requested only when the user chooses bookmark repair. PageRescue searches for bookmarks that exactly match the failed URL and changes them only after the user enters a replacement address and confirms the operation.

## Collection and sharing

The developer does not collect, sell, rent, monetize, or receive user data. PageRescue contains no telemetry or advertising SDK and does not transfer data to a developer-operated service.

## Security

All executable code is included inside the extension package. PageRescue does not download or execute remote code. External URLs are validated before use, and archive API responses are restricted to Internet Archive domains.

## Contact

Contact the publisher through the **Support** link on the extension's Chrome Web Store listing.
