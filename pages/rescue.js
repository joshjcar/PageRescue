import {
  SEARCH_ENGINES,
  buildArchiveTimelineUrl,
  buildSearchQueries,
  buildSearchUrl,
  describeCause,
  formatWaybackTimestamp,
  hostnameFromUrl,
  isHttpUrl,
  safeDisplayUrl
} from "../shared/core.js";
import { openExternalUrl, sendRuntimeMessage } from "../shared/runtime.js";

const elements = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((element) => [element.id, element])
);

let record = null;
let settings = null;
let archiveResult = null;
let matchingBookmarks = [];

void initialize();

async function initialize() {
  try {
    const token = new URLSearchParams(location.search).get("token");
    if (!token) throw new Error("No rescue token was provided.");

    [record, settings] = await Promise.all([
      sendRuntimeMessage({ type: "GET_RESCUE_RECORD", token }),
      sendRuntimeMessage({ type: "GET_SETTINGS" })
    ]);

    renderRecord();
    bindEvents();
    elements["loading-panel"].classList.add("hidden");
    elements.content.classList.remove("hidden");
  } catch (error) {
    elements["loading-panel"].classList.add("hidden");
    elements["error-panel"].classList.remove("hidden");
    elements["session-error-message"].textContent = error instanceof Error ? error.message : String(error);
  }
}

function renderRecord() {
  const host = hostnameFromUrl(record.originalUrl);
  const queries = buildSearchQueries(record.originalUrl, record.title);
  const engine = SEARCH_ENGINES[settings.preferredSearchEngine] || SEARCH_ENGINES.google;

  document.title = `Rescue ${host || "page"} — PageRescue`;
  elements.cause.textContent = describeCause(record);
  elements.hostname.textContent = host;
  elements["original-url"].textContent = safeDisplayUrl(record.originalUrl, 500);
  elements["original-url"].title = record.originalUrl;
  elements["search-provider"].textContent = engine.name;
  elements["search-page-hint"].textContent = safeDisplayUrl(queries.page, 90);

  elements["search-page"].dataset.query = queries.page;
  elements["search-site"].dataset.query = queries.sameSite;
  elements["search-exact"].dataset.query = queries.exactUrl;
}

function bindEvents() {
  elements.retry.addEventListener("click", () => navigateCurrent(record.originalUrl));
  elements["go-back"].addEventListener("click", () => history.back());
  elements["open-home"].addEventListener("click", () => {
    const home = new URL(record.originalUrl);
    home.pathname = "/";
    home.search = "";
    home.hash = "";
    navigateCurrent(home.href);
  });

  elements["copy-url"].addEventListener("click", copyOriginalUrl);
  elements["check-archive"].addEventListener("click", lookupArchive);
  elements["retry-archive"].addEventListener("click", lookupArchive);
  elements["open-snapshot"].addEventListener("click", () => openExternalUrl(archiveResult.snapshot.url));
  elements["browse-captures"].addEventListener("click", openCaptureTimeline);
  elements["browse-captures-missing"].addEventListener("click", openCaptureTimeline);

  for (const id of ["search-page", "search-site", "search-exact"]) {
    elements[id].addEventListener("click", () => {
      const url = buildSearchUrl(settings.preferredSearchEngine, elements[id].dataset.query);
      void openExternalUrl(url);
    });
  }

  elements["find-bookmarks"].addEventListener("click", findMatchingBookmarks);
  elements["update-bookmarks"].addEventListener("click", updateMatchingBookmarks);
  elements["replacement-url"].addEventListener("input", refreshBookmarkButton);
}

function navigateCurrent(url) {
  location.assign(url);
}

async function copyOriginalUrl() {
  const button = elements["copy-url"];
  try {
    await navigator.clipboard.writeText(record.originalUrl);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => { button.textContent = "Copy original URL"; }, 1_500);
}

async function lookupArchive() {
  showArchiveState("loading");

  try {
    archiveResult = await sendRuntimeMessage({
      type: "LOOKUP_WAYBACK",
      originalUrl: record.originalUrl
    });

    if (archiveResult.snapshot) {
      elements["capture-date"].textContent = `Captured ${formatWaybackTimestamp(archiveResult.snapshot.timestamp)}`;
      elements["replacement-url"].value = archiveResult.snapshot.url;
      refreshBookmarkButton();
      showArchiveState("found");
    } else {
      showArchiveState("missing");
    }
  } catch (error) {
    elements["archive-error-message"].textContent = error instanceof Error ? error.message : String(error);
    showArchiveState("error");
  }
}

function showArchiveState(state) {
  const ids = ["archive-idle", "archive-loading", "archive-found", "archive-missing", "archive-error"];
  for (const id of ids) elements[id].classList.add("hidden");
  elements[`archive-${state}`].classList.remove("hidden");
}

function openCaptureTimeline() {
  const url = archiveResult?.timelineUrl || buildArchiveTimelineUrl(record.originalUrl);
  void openExternalUrl(url);
}

async function ensureBookmarkPermission() {
  return chrome.permissions.request({ permissions: ["bookmarks"] });
}

async function findMatchingBookmarks() {
  setBookmarkStatus("Requesting bookmark access…");

  try {
    const granted = await ensureBookmarkPermission();
    if (!granted) {
      setBookmarkStatus("Bookmark access was not granted. No bookmarks were read.", "error");
      return;
    }

    matchingBookmarks = await chrome.bookmarks.search({ url: record.originalUrl });
    const count = matchingBookmarks.length;
    setBookmarkStatus(
      count === 0
        ? "No bookmarks exactly match this URL."
        : `${count} matching bookmark${count === 1 ? "" : "s"} found.`,
      count > 0 ? "success" : ""
    );
    refreshBookmarkButton();
  } catch (error) {
    setBookmarkStatus(error instanceof Error ? error.message : String(error), "error");
  }
}

function refreshBookmarkButton() {
  elements["update-bookmarks"].disabled =
    matchingBookmarks.length === 0 || !isHttpUrl(elements["replacement-url"].value);
}

async function updateMatchingBookmarks() {
  const replacementUrl = elements["replacement-url"].value.trim();
  if (!isHttpUrl(replacementUrl)) {
    setBookmarkStatus("Enter a valid HTTP or HTTPS replacement URL.", "error");
    return;
  }

  const count = matchingBookmarks.length;
  const confirmed = confirm(
    `Replace ${count} matching bookmark${count === 1 ? "" : "s"} with:\n\n${replacementUrl}`
  );
  if (!confirmed) return;

  elements["update-bookmarks"].disabled = true;
  setBookmarkStatus("Updating bookmarks…");

  try {
    const results = await Promise.allSettled(
      matchingBookmarks.map((bookmark) => chrome.bookmarks.update(bookmark.id, { url: replacementUrl }))
    );
    const updated = results.filter((result) => result.status === "fulfilled").length;
    const failed = results.length - updated;

    setBookmarkStatus(
      failed === 0
        ? `${updated} bookmark${updated === 1 ? "" : "s"} updated.`
        : `${updated} updated; ${failed} could not be changed.`,
      failed === 0 ? "success" : "error"
    );
    matchingBookmarks = [];
  } catch (error) {
    setBookmarkStatus(error instanceof Error ? error.message : String(error), "error");
  } finally {
    refreshBookmarkButton();
  }
}

function setBookmarkStatus(message, kind = "") {
  const status = elements["bookmark-status"];
  status.textContent = message;
  status.className = `field-status${kind ? ` ${kind}` : ""}`;
}
