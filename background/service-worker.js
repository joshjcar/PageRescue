import {
  HISTORY_KEY,
  RESCUE_RECORD_PREFIX,
  RESCUE_RECORD_TTL_MS,
  buildArchiveTimelineUrl,
  isExcludedUrl,
  isHttpUrl,
  isLocalAddress,
  normalizeArchiveSnapshot,
  normalizeExternalTarget,
  normalizeHttpUrl,
  shouldAutoRescueHttpStatus,
  shouldAutoRescueNetworkError
} from "../shared/core.js";
import { ensureDefaultSettings, getSettings, patchSettings, saveSettings } from "../shared/settings.js";

const RECENT_HANDLE_WINDOW_MS = 8_000;
const recentHandles = new Map();

chrome.runtime.onInstalled.addListener(() => {
  void initializeExtension();
});

chrome.runtime.onStartup.addListener(() => {
  void cleanExpiredRecords();
});

chrome.webNavigation.onErrorOccurred.addListener((details) => {
  void handleNavigationError(details);
});

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    void handleHttpResponse(details);
  },
  { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] }
);

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void handleContextMenu(info, tab);
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "rescue-current-page") {
    void rescueActiveTab("keyboard");
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  void handleMessage(message, sender)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
  return true;
});

async function initializeExtension() {
  await ensureDefaultSettings();
  await createContextMenus();
  await cleanExpiredRecords();
}

async function createContextMenus() {
  await chrome.contextMenus.removeAll();

  chrome.contextMenus.create({
    id: "rescue-page",
    title: "Rescue this page",
    contexts: ["page"],
    documentUrlPatterns: ["http://*/*", "https://*/*"]
  });

  chrome.contextMenus.create({
    id: "rescue-link",
    title: "Rescue this link",
    contexts: ["link"],
    targetUrlPatterns: ["http://*/*", "https://*/*"]
  });
}

async function handleNavigationError(details) {
  if (details.frameId !== 0 || details.tabId < 0 || !isHttpUrl(details.url)) return;

  const settings = await getSettings();
  if (!shouldAutoRescueNetworkError(details.error, settings)) return;
  if (shouldSkipUrl(details.url, settings)) return;
  if (wasRecentlyHandled(details.tabId, details.url)) return;

  await createRescueRecord({
    tabId: details.tabId,
    originalUrl: details.url,
    causeType: "network",
    errorCode: details.error,
    source: "automatic"
  });
}

async function handleHttpResponse(details) {
  if (details.tabId < 0 || !isHttpUrl(details.url)) return;
  if (details.method && details.method !== "GET" && details.method !== "HEAD") return;

  const settings = await getSettings();
  if (!shouldAutoRescueHttpStatus(details.statusCode, settings)) return;
  if (shouldSkipUrl(details.url, settings)) return;
  if (wasRecentlyHandled(details.tabId, details.url)) return;

  await createRescueRecord({
    tabId: details.tabId,
    originalUrl: details.url,
    causeType: "http",
    statusCode: details.statusCode,
    source: "automatic"
  });
}

function shouldSkipUrl(url, settings) {
  if (settings.skipLocalAddresses && isLocalAddress(url)) return true;
  if (isExcludedUrl(url, settings.excludedDomains)) return true;

  const host = new URL(url).hostname.toLowerCase();
  return host === "archive.org" || host.endsWith(".archive.org");
}

function wasRecentlyHandled(tabId, url) {
  const now = Date.now();
  const key = `${tabId}:${url}`;
  const previous = recentHandles.get(key);

  for (const [storedKey, time] of recentHandles) {
    if (now - time > RECENT_HANDLE_WINDOW_MS) recentHandles.delete(storedKey);
  }

  if (previous && now - previous < RECENT_HANDLE_WINDOW_MS) return true;
  recentHandles.set(key, now);
  return false;
}

async function createRescueRecord({
  tabId = null,
  originalUrl,
  causeType,
  statusCode = null,
  errorCode = null,
  source = "manual",
  title = ""
}) {
  const normalizedUrl = normalizeHttpUrl(originalUrl);
  let resolvedTitle = String(title || "").trim();

  if (tabId !== null && tabId >= 0 && !resolvedTitle) {
    try {
      const tab = await chrome.tabs.get(tabId);
      resolvedTitle = String(tab.title || "").trim();
    } catch {
      // The tab may have closed between the navigation event and this lookup.
    }
  }

  const token = crypto.randomUUID();
  const record = {
    token,
    originalUrl: normalizedUrl,
    title: resolvedTitle,
    causeType,
    statusCode,
    errorCode,
    source,
    detectedAt: Date.now()
  };

  await chrome.storage.session.set({ [`${RESCUE_RECORD_PREFIX}${token}`]: record });
  await maybeStoreHistory(record);
  await cleanExpiredRecords();

  const rescueUrl = chrome.runtime.getURL(`pages/rescue.html?token=${encodeURIComponent(token)}`);

  if (tabId !== null && tabId >= 0) {
    await chrome.tabs.update(tabId, { url: rescueUrl });
  } else {
    await chrome.tabs.create({ url: rescueUrl });
  }

  return { token, rescueUrl, record };
}

async function maybeStoreHistory(record) {
  const settings = await getSettings();
  if (!settings.historyEnabled) return;

  const result = await chrome.storage.local.get(HISTORY_KEY);
  const current = Array.isArray(result[HISTORY_KEY]) ? result[HISTORY_KEY] : [];
  const next = [
    {
      originalUrl: record.originalUrl,
      title: record.title,
      causeType: record.causeType,
      statusCode: record.statusCode,
      errorCode: record.errorCode,
      detectedAt: record.detectedAt
    },
    ...current.filter((item) => item.originalUrl !== record.originalUrl)
  ].slice(0, 50);

  await chrome.storage.local.set({ [HISTORY_KEY]: next });
}

async function cleanExpiredRecords() {
  const all = await chrome.storage.session.get(null);
  const now = Date.now();
  const expiredKeys = Object.entries(all)
    .filter(([key, record]) =>
      key.startsWith(RESCUE_RECORD_PREFIX) &&
      (!record?.detectedAt || now - Number(record.detectedAt) > RESCUE_RECORD_TTL_MS)
    )
    .map(([key]) => key);

  if (expiredKeys.length) await chrome.storage.session.remove(expiredKeys);
}

async function handleContextMenu(info, tab) {
  if (info.menuItemId === "rescue-link" && isHttpUrl(info.linkUrl)) {
    await createRescueRecord({
      originalUrl: info.linkUrl,
      title: "",
      causeType: "manual",
      source: "context-link"
    });
    return;
  }

  if (info.menuItemId === "rescue-page" && tab?.id !== undefined && isHttpUrl(tab.url)) {
    await createRescueRecord({
      tabId: tab.id,
      originalUrl: tab.url,
      title: tab.title || "",
      causeType: "manual",
      source: "context-page"
    });
  }
}

async function rescueActiveTab(source = "popup") {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !isHttpUrl(tab.url)) {
    throw new Error("The active tab is not an HTTP or HTTPS webpage.");
  }

  return createRescueRecord({
    tabId: tab.id,
    originalUrl: tab.url,
    title: tab.title || "",
    causeType: "manual",
    source
  });
}

async function lookupWayback(originalUrl) {
  const url = normalizeExternalTarget(originalUrl);
  const endpoint = new URL("https://archive.org/wayback/available");
  endpoint.searchParams.set("url", url);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      credentials: "omit",
      redirect: "follow",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`The Internet Archive returned HTTP ${response.status}.`);
    }

    const body = await response.json();
    const snapshot = normalizeArchiveSnapshot(body?.archived_snapshots?.closest);

    return {
      snapshot,
      timelineUrl: buildArchiveTimelineUrl(url)
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The Internet Archive lookup timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function getRecord(token) {
  if (!/^[0-9a-f-]{36}$/i.test(String(token || ""))) {
    throw new Error("Invalid rescue token.");
  }

  const key = `${RESCUE_RECORD_PREFIX}${token}`;
  const result = await chrome.storage.session.get(key);
  const record = result[key];

  if (!record) throw new Error("This rescue session has expired.");
  return record;
}

async function handleMessage(message, sender) {
  switch (message?.type) {
    case "GET_SETTINGS":
      return getSettings();

    case "SAVE_SETTINGS":
      return saveSettings(message.settings || {});

    case "PATCH_SETTINGS":
      return patchSettings(message.patch || {});

    case "CREATE_RESCUE": {
      const tabId = Number.isInteger(message.tabId) ? message.tabId : null;
      return createRescueRecord({
        tabId,
        originalUrl: message.originalUrl,
        title: message.title || "",
        causeType: "manual",
        source: message.source || "manual"
      });
    }

    case "RESCUE_ACTIVE_TAB":
      return rescueActiveTab(message.source || "popup");

    case "GET_RESCUE_RECORD":
      return getRecord(message.token);

    case "LOOKUP_WAYBACK":
      return lookupWayback(message.originalUrl);

    case "GET_HISTORY": {
      const result = await chrome.storage.local.get(HISTORY_KEY);
      return Array.isArray(result[HISTORY_KEY]) ? result[HISTORY_KEY] : [];
    }

    case "CLEAR_HISTORY":
      await chrome.storage.local.remove(HISTORY_KEY);
      return true;

    case "OPEN_OPTIONS":
      await chrome.runtime.openOptionsPage();
      return true;

    default:
      throw new Error("Unknown extension request.");
  }
}
