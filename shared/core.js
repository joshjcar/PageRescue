export const RESCUE_RECORD_PREFIX = "rescue:";
export const RESCUE_RECORD_TTL_MS = 2 * 60 * 60 * 1000;
export const HISTORY_KEY = "rescueHistory";
export const SETTINGS_KEY = "settings";

export const DEFAULT_SETTINGS = Object.freeze({
  autoRescueEnabled: true,
  autoRescueNetworkErrors: true,
  autoRescueNotFound: true,
  autoRescueLegalUnavailable: true,
  autoRescueServerErrors: false,
  skipLocalAddresses: true,
  historyEnabled: false,
  preferredSearchEngine: "google",
  excludedDomains: []
});

export const SEARCH_ENGINES = Object.freeze({
  google: {
    name: "Google",
    buildUrl(query) {
      return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    }
  },
  bing: {
    name: "Bing",
    buildUrl(query) {
      return `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
    }
  },
  duckduckgo: {
    name: "DuckDuckGo",
    buildUrl(query) {
      return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
    }
  }
});

const GENERIC_TITLES = new Set([
  "this site can’t be reached",
  "this site can't be reached",
  "page not found",
  "404 not found",
  "not found",
  "server error",
  "untitled"
]);

export function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeHttpUrl(value) {
  if (typeof value !== "string") {
    throw new TypeError("URL must be a string.");
  }

  const parsed = new URL(value.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new TypeError("Only HTTP and HTTPS URLs are supported.");
  }

  parsed.username = "";
  parsed.password = "";
  return parsed.href;
}

export function normalizeExternalTarget(value) {
  const parsed = new URL(normalizeHttpUrl(value));
  parsed.hash = "";
  return parsed.href;
}

export function hostnameFromUrl(value) {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function isLocalAddress(value) {
  const rawHost = hostnameFromUrl(value);
  if (!rawHost) return false;
  const host = rawHost.startsWith("[") && rawHost.endsWith("]") ? rawHost.slice(1, -1) : rawHost;

  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "::1" || host === "[::1]") return true;
  if (/^127\./.test(host)) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;

  const match172 = host.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }

  if (/^169\.254\./.test(host)) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(host)) return true;
  if (/^fe80:/i.test(host)) return true;

  return false;
}

export function normalizeExcludedDomains(value) {
  const source = Array.isArray(value) ? value : String(value ?? "").split(/[\n,]/);
  const unique = new Set();

  for (const item of source) {
    let domain = String(item).trim().toLowerCase();
    if (!domain) continue;

    domain = domain.replace(/^https?:\/\//, "");
    domain = domain.split("/")[0];
    domain = domain.replace(/^\*\./, "");
    domain = domain.replace(/^\.+|\.+$/g, "");

    if (/^[a-z0-9.-]+$/.test(domain) && !domain.includes("..")) {
      unique.add(domain);
    }
  }

  return [...unique].sort();
}

export function isExcludedUrl(value, excludedDomains) {
  const host = hostnameFromUrl(value);
  if (!host) return false;

  return normalizeExcludedDomains(excludedDomains).some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

export function sanitizeSettings(candidate = {}) {
  const preferredSearchEngine = Object.hasOwn(SEARCH_ENGINES, candidate.preferredSearchEngine)
    ? candidate.preferredSearchEngine
    : DEFAULT_SETTINGS.preferredSearchEngine;

  return {
    autoRescueEnabled: candidate.autoRescueEnabled !== false,
    autoRescueNetworkErrors: candidate.autoRescueNetworkErrors !== false,
    autoRescueNotFound: candidate.autoRescueNotFound !== false,
    autoRescueLegalUnavailable: candidate.autoRescueLegalUnavailable !== false,
    autoRescueServerErrors: candidate.autoRescueServerErrors === true,
    skipLocalAddresses: candidate.skipLocalAddresses !== false,
    historyEnabled: candidate.historyEnabled === true,
    preferredSearchEngine,
    excludedDomains: normalizeExcludedDomains(candidate.excludedDomains)
  };
}

export function shouldAutoRescueHttpStatus(statusCode, settings) {
  if (!settings.autoRescueEnabled) return false;
  if ((statusCode === 404 || statusCode === 410) && settings.autoRescueNotFound) return true;
  if (statusCode === 451 && settings.autoRescueLegalUnavailable) return true;
  if (statusCode >= 500 && statusCode <= 599 && settings.autoRescueServerErrors) return true;
  return false;
}

export function shouldAutoRescueNetworkError(errorCode, settings) {
  if (!settings.autoRescueEnabled || !settings.autoRescueNetworkErrors) return false;
  if (!errorCode || errorCode === "net::ERR_ABORTED" || errorCode === "net::ERR_INTERNET_DISCONNECTED") {
    return false;
  }
  return errorCode.startsWith("net::ERR_");
}

export function describeCause(record) {
  if (record.causeType === "http") {
    const status = Number(record.statusCode);
    const labels = {
      404: "404 — Page not found",
      410: "410 — Page permanently removed",
      451: "451 — Unavailable for legal reasons"
    };
    if (labels[status]) return labels[status];
    if (status >= 500 && status <= 599) return `${status} — Server error`;
    return `${status || "HTTP"} — Page could not be loaded`;
  }

  if (record.causeType === "network") {
    const code = String(record.errorCode || "Network error").replace(/^net::/, "");
    const labels = {
      ERR_NAME_NOT_RESOLVED: "Domain name could not be resolved",
      ERR_CONNECTION_REFUSED: "The server refused the connection",
      ERR_CONNECTION_TIMED_OUT: "The connection timed out",
      ERR_TIMED_OUT: "The request timed out",
      ERR_ADDRESS_UNREACHABLE: "The server address is unreachable",
      ERR_EMPTY_RESPONSE: "The server returned an empty response",
      ERR_TOO_MANY_REDIRECTS: "The page redirected too many times",
      ERR_CERT_DATE_INVALID: "The site certificate is expired or not yet valid",
      ERR_CERT_COMMON_NAME_INVALID: "The site certificate does not match the domain",
      ERR_SSL_PROTOCOL_ERROR: "A secure connection could not be established"
    };
    return labels[code] || code.replace(/^ERR_/, "").replaceAll("_", " ").toLowerCase();
  }

  return "Manual recovery request";
}

export function deriveSearchTerms(originalUrl, title = "") {
  const cleanTitle = String(title).trim();
  if (cleanTitle && !GENERIC_TITLES.has(cleanTitle.toLowerCase()) && cleanTitle.length >= 4) {
    return cleanTitle.slice(0, 180);
  }

  try {
    const parsed = new URL(originalUrl);
    const segments = parsed.pathname
      .split("/")
      .filter(Boolean)
      .map((segment) => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      });

    const last = segments.at(-1) || parsed.hostname;
    const cleaned = last
      .replace(/\.[a-z0-9]{1,6}$/i, "")
      .replace(/[-_+]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return cleaned || parsed.hostname;
  } catch {
    return originalUrl;
  }
}

export function buildSearchUrl(engineKey, query) {
  const engine = SEARCH_ENGINES[engineKey] || SEARCH_ENGINES.google;
  return engine.buildUrl(String(query).trim());
}

export function buildSearchQueries(originalUrl, title = "") {
  const parsed = new URL(originalUrl);
  const terms = deriveSearchTerms(originalUrl, title);
  return {
    page: terms,
    sameSite: `site:${parsed.hostname} ${terms}`,
    exactUrl: `"${normalizeExternalTarget(originalUrl)}"`
  };
}

export function buildArchiveTimelineUrl(originalUrl) {
  return `https://web.archive.org/web/*/${normalizeExternalTarget(originalUrl)}`;
}

export function normalizeArchiveSnapshot(snapshot) {
  if (!snapshot || snapshot.available !== true || !snapshot.url) return null;

  let parsed;
  try {
    parsed = new URL(snapshot.url);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "web.archive.org" && host !== "archive.org") return null;
  parsed.protocol = "https:";

  const timestamp = /^\d{1,14}$/.test(String(snapshot.timestamp || ""))
    ? String(snapshot.timestamp)
    : "";

  return {
    available: true,
    url: parsed.href,
    timestamp,
    status: String(snapshot.status || "")
  };
}

export function formatWaybackTimestamp(timestamp) {
  if (!/^\d{8,14}$/.test(String(timestamp))) return "Unknown capture date";
  const source = String(timestamp).padEnd(14, "0");
  const year = Number(source.slice(0, 4));
  const month = Number(source.slice(4, 6)) - 1;
  const day = Number(source.slice(6, 8));
  const hour = Number(source.slice(8, 10));
  const minute = Number(source.slice(10, 12));
  const second = Number(source.slice(12, 14));
  const date = new Date(Date.UTC(year, month, day, hour, minute, second));

  if (Number.isNaN(date.getTime())) return "Unknown capture date";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(date) + " UTC";
}

export function safeDisplayUrl(value, maxLength = 240) {
  const text = String(value || "");
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}
