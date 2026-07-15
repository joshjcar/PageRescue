import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  buildArchiveTimelineUrl,
  buildSearchQueries,
  buildSearchUrl,
  deriveSearchTerms,
  formatWaybackTimestamp,
  isExcludedUrl,
  isHttpUrl,
  isLocalAddress,
  normalizeArchiveSnapshot,
  normalizeExcludedDomains,
  normalizeExternalTarget,
  normalizeHttpUrl,
  sanitizeSettings,
  shouldAutoRescueHttpStatus,
  shouldAutoRescueNetworkError
} from "../shared/core.js";

test("HTTP URL validation and normalization", () => {
  assert.equal(isHttpUrl("https://example.com/a"), true);
  assert.equal(isHttpUrl("http://example.com"), true);
  assert.equal(isHttpUrl("chrome://settings"), false);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
  assert.equal(normalizeHttpUrl(" https://example.com/a "), "https://example.com/a");
  assert.equal(normalizeHttpUrl("https://user:secret@example.com/a"), "https://example.com/a");
  assert.equal(normalizeExternalTarget("https://example.com/a#private-fragment"), "https://example.com/a");
  assert.throws(() => normalizeHttpUrl("file:///tmp/test"));
});

test("local and private addresses are recognized", () => {
  for (const url of [
    "http://localhost:3000",
    "http://127.0.0.1",
    "http://10.0.0.2",
    "http://172.16.1.4",
    "http://172.31.255.1",
    "http://192.168.1.1",
    "http://169.254.5.2",
    "http://[::1]",
    "http://[fd00::1]",
    "http://[fe80::1]"
  ]) {
    assert.equal(isLocalAddress(url), true, url);
  }
  assert.equal(isLocalAddress("https://example.com"), false);
  assert.equal(isLocalAddress("http://172.32.0.1"), false);
});

test("excluded domains normalize and match subdomains", () => {
  assert.deepEqual(
    normalizeExcludedDomains("https://Example.com/path\n*.internal.test\nexample.com"),
    ["example.com", "internal.test"]
  );
  assert.equal(isExcludedUrl("https://docs.example.com/a", ["example.com"]), true);
  assert.equal(isExcludedUrl("https://notexample.com/a", ["example.com"]), false);
});

test("settings are sanitized", () => {
  const settings = sanitizeSettings({
    autoRescueEnabled: false,
    autoRescueServerErrors: true,
    preferredSearchEngine: "unknown",
    excludedDomains: ["Example.COM"]
  });
  assert.equal(settings.autoRescueEnabled, false);
  assert.equal(settings.autoRescueServerErrors, true);
  assert.equal(settings.preferredSearchEngine, DEFAULT_SETTINGS.preferredSearchEngine);
  assert.deepEqual(settings.excludedDomains, ["example.com"]);
});

test("HTTP auto-rescue policy is conservative", () => {
  const settings = sanitizeSettings(DEFAULT_SETTINGS);
  assert.equal(shouldAutoRescueHttpStatus(404, settings), true);
  assert.equal(shouldAutoRescueHttpStatus(410, settings), true);
  assert.equal(shouldAutoRescueHttpStatus(451, settings), true);
  assert.equal(shouldAutoRescueHttpStatus(500, settings), false);
  assert.equal(shouldAutoRescueHttpStatus(403, settings), false);
  assert.equal(shouldAutoRescueHttpStatus(200, settings), false);
});

test("network auto-rescue ignores user aborts and offline state", () => {
  const settings = sanitizeSettings(DEFAULT_SETTINGS);
  assert.equal(shouldAutoRescueNetworkError("net::ERR_NAME_NOT_RESOLVED", settings), true);
  assert.equal(shouldAutoRescueNetworkError("net::ERR_ABORTED", settings), false);
  assert.equal(shouldAutoRescueNetworkError("net::ERR_INTERNET_DISCONNECTED", settings), false);
});

test("search helpers derive useful and safely encoded searches", () => {
  assert.equal(deriveSearchTerms("https://example.com/guides/install-postgresql.html"), "install postgresql");
  const queries = buildSearchQueries("https://example.com/guides/install-postgresql.html", "Install PostgreSQL");
  assert.equal(queries.page, "Install PostgreSQL");
  assert.equal(queries.sameSite, "site:example.com Install PostgreSQL");
  assert.match(buildSearchUrl("duckduckgo", queries.page), /^https:\/\/duckduckgo\.com\/\?q=/);
});

test("Wayback URLs and responses are constrained to Archive domains", () => {
  assert.equal(
    buildArchiveTimelineUrl("https://example.com/a"),
    "https://web.archive.org/web/*/https://example.com/a"
  );
  assert.deepEqual(
    normalizeArchiveSnapshot({
      available: true,
      url: "http://web.archive.org/web/20200102030405/https://example.com/a",
      timestamp: "20200102030405",
      status: "200"
    }),
    {
      available: true,
      url: "https://web.archive.org/web/20200102030405/https://example.com/a",
      timestamp: "20200102030405",
      status: "200"
    }
  );
  assert.equal(normalizeArchiveSnapshot({ available: true, url: "https://evil.example/a" }), null);
});

test("Wayback timestamp formatting returns a readable UTC date", () => {
  assert.match(formatWaybackTimestamp("20200102030405"), /2020/);
  assert.equal(formatWaybackTimestamp("bad"), "Unknown capture date");
});
