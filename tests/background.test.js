import test from "node:test";
import assert from "node:assert/strict";

function createEvent() {
  const listeners = [];
  return {
    listeners,
    addListener(listener) {
      listeners.push(listener);
    }
  };
}

function createStorageArea(initial = {}) {
  const data = structuredClone(initial);
  return {
    data,
    async get(keys) {
      if (keys === null || keys === undefined) return structuredClone(data);
      if (typeof keys === "string") return { [keys]: structuredClone(data[keys]) };
      if (Array.isArray(keys)) {
        return Object.fromEntries(keys.map((key) => [key, structuredClone(data[key])]));
      }
      const result = {};
      for (const [key, fallback] of Object.entries(keys)) {
        result[key] = key in data ? structuredClone(data[key]) : fallback;
      }
      return result;
    },
    async set(values) {
      Object.assign(data, structuredClone(values));
    },
    async remove(keys) {
      for (const key of Array.isArray(keys) ? keys : [keys]) delete data[key];
    }
  };
}

async function waitFor(predicate, timeoutMs = 1000) {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error("Timed out waiting for condition.");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

test("service worker registers and rescues supported failures", async () => {
  const events = {
    onInstalled: createEvent(),
    onStartup: createEvent(),
    onMessage: createEvent(),
    navigationError: createEvent(),
    headersReceived: createEvent(),
    contextClicked: createEvent(),
    command: createEvent()
  };

  const sync = createStorageArea();
  const session = createStorageArea();
  const local = createStorageArea();
  const tabUpdates = [];
  const tabCreates = [];

  globalThis.chrome = {
    runtime: {
      onInstalled: events.onInstalled,
      onStartup: events.onStartup,
      onMessage: events.onMessage,
      getURL(path) {
        return `chrome-extension://test/${path}`;
      },
      async openOptionsPage() {}
    },
    webNavigation: { onErrorOccurred: events.navigationError },
    webRequest: { onHeadersReceived: events.headersReceived },
    contextMenus: {
      onClicked: events.contextClicked,
      async removeAll() {},
      create() {}
    },
    commands: { onCommand: events.command },
    storage: { sync, session, local },
    tabs: {
      async get(tabId) {
        return { id: tabId, title: "Missing guide", url: "https://example.com/missing" };
      },
      async update(tabId, changes) {
        tabUpdates.push({ tabId, changes });
        return { id: tabId, ...changes };
      },
      async create(changes) {
        tabCreates.push(changes);
        return { id: 99, ...changes };
      },
      async query() {
        return [{ id: 1, title: "Current", url: "https://example.com/current" }];
      }
    }
  };

  await import(`../background/service-worker.js?test=${Date.now()}`);

  assert.equal(events.navigationError.listeners.length, 1);
  assert.equal(events.headersReceived.listeners.length, 1);
  assert.equal(events.onMessage.listeners.length, 1);

  events.headersReceived.listeners[0]({
    tabId: 5,
    frameId: 0,
    type: "main_frame",
    url: "https://example.com/missing",
    statusCode: 404,
    method: "GET"
  });

  await waitFor(() => tabUpdates.length === 1);
  assert.equal(tabUpdates[0].tabId, 5);
  assert.match(tabUpdates[0].changes.url, /^chrome-extension:\/\/test\/pages\/rescue\.html\?token=/);
  assert.equal(Object.keys(session.data).some((key) => key.startsWith("rescue:")), true);


  events.headersReceived.listeners[0]({
    tabId: 9,
    frameId: 0,
    type: "main_frame",
    url: "https://example.com/form-result",
    statusCode: 404,
    method: "POST"
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(tabUpdates.length, 1, "POST responses must not be replaced by automatic recovery.");

  events.headersReceived.listeners[0]({
    tabId: 6,
    frameId: 0,
    type: "main_frame",
    url: "https://example.com/temporary-error",
    statusCode: 503
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(tabUpdates.length, 1, "Server errors are disabled by default.");

  events.navigationError.listeners[0]({
    tabId: 7,
    frameId: 0,
    url: "https://unreachable.example/path",
    error: "net::ERR_NAME_NOT_RESOLVED"
  });
  await waitFor(() => tabUpdates.length === 2);
  assert.equal(tabUpdates[1].tabId, 7);

  events.navigationError.listeners[0]({
    tabId: 8,
    frameId: 0,
    url: "https://offline.example/path",
    error: "net::ERR_INTERNET_DISCONNECTED"
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(tabUpdates.length, 2, "Offline state should not redirect to an unusable rescue page.");
  assert.equal(tabCreates.length, 0);
});
