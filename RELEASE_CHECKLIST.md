# Release Checklist

## Code and browser checks

- [x] Manifest V3 package.
- [x] All executable code stored locally in the extension.
- [x] Automated unit and service-worker tests pass.
- [x] Static package validation passes.
- [x] Live Chromium HTTP 404 recovery smoke test passes.
- [ ] Test on the current stable Google Chrome release on the publisher's machine.
- [ ] Test DNS failure, 404, 410, 451, context menus, and keyboard shortcut.
- [ ] Test Wayback lookup while online.
- [ ] Test optional bookmark permission, replacement, and permission revocation.
- [ ] Test light and dark appearance.

## Publisher information

- [ ] Select a final publisher name.
- [ ] Provide a monitored support email or public support page.
- [ ] Host the privacy policy at a public HTTPS URL.
- [ ] Confirm the policy's effective date and contact wording.
- [ ] Enable two-step verification on the publisher Google account.

## Chrome Web Store listing

- [ ] Upload `page-rescue-web-store-v1.0.0.zip`.
- [ ] Use the copy in `STORE_LISTING.md` and edit it to match the final branding.
- [ ] Upload the 1280×800 screenshots.
- [ ] Upload optional promotional images if desired.
- [ ] Explain each requested permission using the prepared justifications.
- [ ] Complete privacy disclosures accurately, including the user-triggered Internet Archive request.
- [ ] Submit for review and address any review feedback without broadening permissions unnecessarily.
